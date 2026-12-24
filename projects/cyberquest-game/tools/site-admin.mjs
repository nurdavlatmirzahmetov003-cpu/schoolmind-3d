// Gives one site account a cabinet role in the local database: node tools/site-admin.mjs <email> [admin|teacher|parent|student]
// (default admin). On the host use the ADMIN_EMAILS Worker variable instead.
import { openD1 } from './site-cf.mjs';
const [email, role = 'admin'] = process.argv.slice(2);
if (!email || !['admin', 'teacher', 'parent', 'student'].includes(role)) { console.log('usage: node tools/site-admin.mjs <email> [admin|teacher|parent|student]'); process.exit(1); }
const db = openD1();
const u = await db.prepare('SELECT id,name FROM players WHERE email=?').bind(email.trim().toLowerCase()).first();
if (!u) { console.log('no account with that email — register on the site first'); process.exit(1); }
db.native.exec("CREATE TABLE IF NOT EXISTS academy_profiles (player_id TEXT PRIMARY KEY, grade INTEGER NOT NULL DEFAULT 8, role TEXT NOT NULL DEFAULT 'student', progress TEXT NOT NULL DEFAULT '{}', updated_at INTEGER NOT NULL)");
await db.prepare('INSERT OR IGNORE INTO academy_profiles (player_id,updated_at) VALUES (?,?)').bind(u.id, Date.now()).run();
await db.prepare('UPDATE academy_profiles SET role=? WHERE player_id=?').bind(role, u.id).run();
console.log(`${u.name}: ${role}`);
