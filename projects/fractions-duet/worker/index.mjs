const questions = [
  { expression: "1 1/4 + 2 2/4", options: ["3 1/4", "2 3/4", "3 3/4", "4 1/4"], correct: 2 },
  { expression: "4 3/5 − 2 1/5", options: ["2 2/5", "2 3/5", "2 4/5", "1 2/5"], correct: 0 },
  { expression: "2 1/2 + 1 1/6", options: ["3 1/6", "3 1/3", "4 1/6", "3 2/3"], correct: 3 },
  { expression: "3 3/4 − 1 1/2", options: ["2 1/2", "2 1/4", "1 3/4", "2 3/4"], correct: 1 },
  { expression: "1 2/3 + 2 1/3", options: ["3 1/3", "4", "3 2/3", "3"], correct: 1 },
  { expression: "4 1/4 − 1 3/4", options: ["3 1/2", "2 1/4", "3 1/4", "2 1/2"], correct: 3 }
];
const day = 86_400_000;
const jsonHeaders = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };
const send = (data, status = 200) => Response.json(data, { status, headers: jsonHeaders });
const fail = (error, status) => send({ error }, status);
const rowsSql = `
  SELECT p.name, COUNT(a.question) AS answered, COALESCE(SUM(a.correct), 0) AS correct,
         MAX(a.answered_at) - p.joined_at AS elapsedMs
  FROM players p LEFT JOIN answers a ON a.player_id = p.id
  WHERE p.room_code = ?
  GROUP BY p.id
  ORDER BY correct DESC, answered DESC, elapsedMs ASC, p.joined_at ASC, p.id ASC
`;

async function input(request) {
  if (Number(request.headers.get("content-length")) > 4096) return null;
  try {
    const value = await request.text();
    return value.length <= 4096 ? JSON.parse(value) : null;
  } catch {
    return null;
  }
}

function playerQuestion(index) {
  const { expression, options } = questions[index];
  return { number: index, expression, options, image: "/assets/esep-0" + (index + 1) + ".webp" };
}

async function playerState(db, code, id, now) {
  const player = await db.prepare(`
    SELECT p.name, p.joined_at AS joinedAt, r.finished_at AS finishedAt,
           COUNT(a.question) AS answered, COALESCE(SUM(a.correct), 0) AS correct
    FROM players p JOIN rooms r ON r.code = p.room_code
    LEFT JOIN answers a ON a.player_id = p.id
    WHERE p.id = ? AND p.room_code = ? AND r.expires_at > ?
    GROUP BY p.id
  `).bind(id, code, now).first();
  if (!player) return fail("Қатысушы табылмады. QR арқылы қайта кір.", 404);
  const { name, answered, finishedAt, correct } = player;
  const status = finishedAt ? "finished" : answered === questions.length ? "waiting" : "playing";
  return send({
    status, name, answered, total: questions.length,
    question: status === "playing" ? playerQuestion(answered) : null,
    ...(finishedAt ? { score: correct } : {})
  });
}

async function roomApi(request, env, url) {
  const db = env.DB;
  const now = Date.now();
  const methods = request.method;
  if (url.pathname === "/api/rooms" && methods === "POST") {
    const code = crypto.randomUUID().replaceAll("-", "").slice(0, 10).toUpperCase();
    const token = crypto.randomUUID();
    await db.batch([
      db.prepare("DELETE FROM rooms WHERE expires_at < ?").bind(now - 6 * day),
      db.prepare("INSERT INTO rooms(code, host_token, opened_at, expires_at) VALUES (?, ?, ?, ?)")
        .bind(code, token, now, now + day)
    ]);
    return send({ code, token }, 201);
  }

  const match = url.pathname.match(/^\/api\/rooms\/([A-F0-9]{10})\/(join|board|finish|player|answer)$/);
  if (!match) return fail("Бет табылмады.", 404);
  const [, code, action] = match;
  const token = request.headers.get("Authorization")?.match(/^Bearer ([a-f0-9-]{36})$/)?.[1] ?? "";

  if (action === "join" && methods === "POST") {
    const data = await input(request);
    const name = typeof data?.name === "string" ? data.name.normalize("NFC").trim().replace(/\s+/g, " ") : "";
    if (name.length < 3 || name.length > 80 || !/^[\p{L}\p{M} .’'\-]+$/u.test(name) || !name.includes(" ")) {
      return fail("Аты-жөніңді толық жаз.", 400);
    }
    const id = crypto.randomUUID();
    const result = await db.prepare(`
      INSERT INTO players (id, room_code, name, joined_at)
      SELECT ?, code, ?, ? FROM rooms WHERE code = ? AND finished_at IS NULL AND expires_at > ?
        AND (SELECT COUNT(*) FROM players WHERE room_code = ?) < 150
    `).bind(id, name, now, code, now, code).run();
    if (!result.meta.changes) return fail("Бұл бөлме жабық немесе қатысушы саны толды.", 409);
    return send({ token: id }, 201);
  }

  if (action === "board" || action === "finish") {
    if ((action === "board" && methods !== "GET") || (action === "finish" && methods !== "POST")) {
      return fail("Бұл әрекетке рұқсат жоқ.", 405);
    }
    const room = await db.prepare("SELECT finished_at FROM rooms WHERE code = ? AND host_token = ? AND expires_at > ?")
      .bind(code, token, now).first();
    if (!room) return fail("Мұғалімнің сессиясы табылмады.", 403);
    if (action === "finish") {
      await db.prepare("UPDATE rooms SET finished_at = ? WHERE code = ? AND host_token = ? AND finished_at IS NULL")
        .bind(now, code, token).run();
    }
    const { results } = await db.prepare(rowsSql).bind(code).all();
    return send({ code, finished: action === "finish" || Boolean(room.finished_at), total: questions.length, results });
  }

  if (action === "player" && methods === "GET") return playerState(db, code, token, now);
  if (action !== "answer" || methods !== "POST") return fail("Бұл әрекетке рұқсат жоқ.", 405);
  const data = await input(request);
  const number = data?.number;
  const choice = data?.choice;
  if (!Number.isInteger(number) || number < 0 || number >= questions.length ||
      !Number.isInteger(choice) || choice < 0 || choice >= questions[number].options.length) {
    return fail("Жауап нұсқасын таңда.", 400);
  }
  await db.prepare(`
    INSERT OR IGNORE INTO answers (player_id, question, correct, answered_at)
    SELECT p.id, ?, ?, ? FROM players p JOIN rooms r ON r.code = p.room_code
    WHERE p.id = ? AND r.code = ? AND r.finished_at IS NULL AND r.expires_at > ?
      AND ? = (SELECT COUNT(*) FROM answers WHERE player_id = p.id)
  `).bind(number, Number(choice === questions[number].correct), now, token, code, now, number).run();
  return playerState(db, code, token, now);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/")) {
      const requestOrigin = request.headers.get("Origin");
      if (requestOrigin && requestOrigin !== url.origin) return fail("Бұл сұрауға рұқсат жоқ.", 403);
      try {
        return await roomApi(request, env, url);
      } catch (error) {
        console.error("Classroom request failed", error.message);
        return fail("Байланыс уақытша үзілді. Қайта көр.", 503);
      }
    }
    const entry = staticFiles[url.pathname === "/" ? "/index.html" : url.pathname];
    if (!entry || !Array.isArray(entry) || (request.method !== "GET" && request.method !== "HEAD")) {
      return new Response("Табылмады", { status: 404 });
    }
    return new Response(request.method === "HEAD" ? null : Uint8Array.from(atob(entry[1]), char => char.charCodeAt(0)), {
      headers: {
        "Content-Type": entry[0],
        "Cache-Control": url.pathname.startsWith("/assets/") ? "public, max-age=3600" : "no-cache",
        "X-Content-Type-Options": "nosniff",
        "Referrer-Policy": "same-origin"
      }
    });
  }
};
