// Stands in for `import {env} from 'cloudflare:workers'` when the site's routes run locally (tools/site-cf.mjs fills env.DB).
// ADMIN_EMAILS: comma-separated emails that always get the Әкімші cabinet (on the host: a Worker variable of the same name;
// locally: CQ_ADMIN_EMAILS in .env.local or the environment). `node tools/site-admin.mjs <email>` promotes one account instead.
import fs from 'node:fs';
import path from 'node:path';
function local(key) {
  try { const m = fs.readFileSync(path.resolve(import.meta.dirname, '..', '.env.local'), 'utf8').match(new RegExp('^' + key + '=(.*)$', 'm')); return m ? m[1].trim() : ''; } catch { return ''; }
}
export const env = { DB: null, ADMIN_EMAILS: process.env.CQ_ADMIN_EMAILS || local('CQ_ADMIN_EMAILS') };
