const baseHeaders = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
  "Content-Security-Policy": "default-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
};
const roomCode = /^[A-Z2-9]{10}$/;
const uuid = /^[a-f0-9-]{36}$/;
const teams = ["1-топ","2-топ","3-топ","4-топ","Жеке"];
function json(data, status = 200) {
  return Response.json(data, {status, headers:{...baseHeaders, "Cache-Control":"no-store"}});
}
function failure(error, status) { return json({error}, status); }
async function readBody(request) {
  if (!request.headers.get("Content-Type")?.startsWith("application/json")) return null;
  const raw = await request.text();
  if (raw.length > 12000) return null;
  try { return JSON.parse(raw); } catch { return null; }
}
function makeCode() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return Array.from(crypto.getRandomValues(new Uint8Array(10)), (n) => alphabet[n % 32]).join("");
}
async function teacherAllowed(request, env) {
  const candidate = request.headers.get("X-Teacher-Key");
  if (!env.TEACHER_KEY || candidate?.length !== env.TEACHER_KEY.length) return false;
  const codec = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", codec.encode(env.TEACHER_KEY), {name:"HMAC", hash:"SHA-256"}, false, ["sign","verify"]);
  const challenge = codec.encode("classroom");
  const candidateKey = await crypto.subtle.importKey("raw", codec.encode(candidate), {name:"HMAC", hash:"SHA-256"}, false, ["sign"]);
  const signature = await crypto.subtle.sign("HMAC", candidateKey, challenge);
  return crypto.subtle.verify("HMAC", key, signature, challenge);
}
function validAnswers(answers) {
  return Array.isArray(answers) && answers.length === questions.length && answers.every((answer, index) => {
    const choices = questions[index].options;
    if (choices) return Number.isInteger(answer) && answer >= 0 && answer < choices.length;
    return typeof answer === "string" && answer.trim().length <= 500 && (index !== 5 || answer.trim().length > 0);
  });
}
async function api(request, env, parts) {
  const method = request.method;
  const db = env.DB;
  const [scope, code, action] = parts;
  if (scope === "teacher") {
    if (!await teacherAllowed(request, env)) return failure("Мұғалім кілті дұрыс емес.", 401);
    if (!code && method === "GET") {
      const {results} = await db.prepare("SELECT code, title, created_at FROM rooms ORDER BY created_at DESC LIMIT 100").all();
      return json(results);
    }
    if (!code && method === "POST") {
      const body = await readBody(request);
      const title = typeof body?.title === "string" ? body.title.trim() : "";
      if (!title || title.length > 80) return failure("Сынып атауын 1–80 таңбамен жазыңыз.", 400);
      for (let attempt = 0; attempt < 3; attempt++) {
        const newCode = makeCode();
        const created = await db.prepare("INSERT OR IGNORE INTO rooms VALUES (?, ?, ?)").bind(newCode, title, Date.now()).run();
        if (created.meta.changes === 1) return json({code:newCode, title}, 201);
      }
      return failure("Сынып кодын жасау мүмкін болмады. Қайталап көріңіз.", 503);
    }
    if (roomCode.test(code) && action === "feedback" && method === "GET") {
      const {results} = await db.prepare("SELECT answers, created_at FROM feedback WHERE room_code = ? ORDER BY created_at DESC").bind(code).all();
      return json(results.map((row) => ({...row, answers:JSON.parse(row.answers)})));
    }
  }
  if (scope !== "room" || !roomCode.test(code)) return failure("Сынып коды табылмады.", 404);
  const room = await db.prepare("SELECT title FROM rooms WHERE code = ?").bind(code).first();
  if (!room) return failure("Сынып коды табылмады. Кодты тексеріңіз.", 404);
  if (!action && method === "GET") return json(room);
  if (action === "notes" && method === "GET") {
    const {results} = await db.prepare("SELECT id, lane, team, note FROM notes WHERE room_code = ? ORDER BY created_at, id").bind(code).all();
    return json(results);
  }
  if (action === "notes" && method === "DELETE") {
    if (!await teacherAllowed(request, env)) return failure("Мұғалім кілті дұрыс емес.", 401);
    const id = parts[3];
    if (!uuid.test(id)) return failure("Жазба табылмады.", 404);
    await db.prepare("DELETE FROM notes WHERE room_code = ? AND id = ?").bind(code, id).run();
    return json({ok:true});
  }
  if (method === "POST" && (action === "notes" || action === "feedback")) {
    const body = await readBody(request);
    if (!body || typeof body.id !== "string" || !uuid.test(body.id)) return failure("Жазбаны тексеріңіз.", 400);
    if (action === "notes") {
      const note = typeof body.note === "string" ? body.note.trim() : "";
      if (!note || note.length > 400 || !teams.includes(body.team) || !Number.isInteger(body.lane) || body.lane < 0 || body.lane > 3) {
        return failure("Топ пен бағанды таңдап, 1–400 таңба жазыңыз.", 400);
      }
      await db.prepare("INSERT OR IGNORE INTO notes VALUES (?, ?, ?, ?, ?, ?)").bind(code, body.id, body.lane, body.team, note, Date.now()).run();
    } else {
      if (!validAnswers(body.answers)) return failure("Жауаптарыңызды тексеріңіз.", 400);
      const cleaned = body.answers.map((answer) => typeof answer === "string" ? answer.trim() : answer);
      await db.prepare("INSERT OR IGNORE INTO feedback VALUES (?, ?, ?, ?)").bind(code, body.id, JSON.stringify(cleaned), Date.now()).run();
    }
    return json({ok:true}, 201);
  }
  return failure("Сұраныс табылмады.", 404);
}
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    try {
      if (url.pathname.startsWith("/api/")) {
        if (request.method !== "GET" && request.headers.get("Origin") && request.headers.get("Origin") !== url.origin) {
          return failure("Сұранысқа рұқсат жоқ.", 403);
        }
        return await api(request, env, url.pathname.slice(5).split("/"));
      }
      const asset = assets[url.pathname];
      if (asset) return new Response(asset[1], {headers:{...baseHeaders, "Content-Type":asset[0] + "; charset=utf-8", "Cache-Control":"no-cache"}});
      if (["/", "/takta", "/pikir", "/mugalim"].includes(url.pathname.replace(/\/$/, "") || "/")) {
        return new Response(page, {headers:{...baseHeaders, "Content-Type":"text/html; charset=utf-8"}});
      }
      return new Response("Бет табылмады", {status:404, headers:{...baseHeaders,"Content-Type":"text/plain; charset=utf-8"}});
    } catch (error) {
      console.error(error.name, error.message);
      return failure("Байланыс үзілді. Қайталап көріңіз.", 503);
    }
  },
};
