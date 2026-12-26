// Comments for the Dance Nissim site. Anyone can read and write; only the holder of ADMIN_KEY can delete or switch comments off.
import { managePage } from './manage.js';

const SITES = ['https://unim3dia.github.io', 'http://localhost:8138'];
const NAME_MAX = 40, BODY_MAX = 500, BYTES_MAX = 6000, PAGE = 100, VIDEOS_MAX = 20;
const LIMITS = [{ within: 60_000, count: 3 }, { within: 86_400_000, count: 30 }]; // Per sender, against floods.
const VIDEO_ID = /^[\w-]{11}$/;
const LINK = /https?:|www\.|\b[\w-]+\.(com|net|org|ru|info|xyz|top|co|io|me|ly|shop|site|online)\b/i; // Nearly all comment spam carries a link.

const json = (data, status = 200) => Response.json(data, { status, headers: { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } });
const fail = (error, status) => json({ error }, status);
const clean = (text, max) => (typeof text === 'string' ? text : '').replace(/[\p{Cc}\u202a-\u202e\u2066-\u2069]/gu, (c) => (c === '\n' ? c : '')).replace(/\n{3,}/g, '\n\n').trim().slice(0, max);

async function digest(text) {
  return new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));
}
// Addresses are never stored, only a keyed fingerprint used for the limits above.
const senderOf = async (request, env) => [...(await digest(env.ADMIN_KEY + (request.headers.get('cf-connecting-ip') || 'local')))].slice(0, 12).map((b) => b.toString(16).padStart(2, '0')).join('');
async function isOwner(request, env) {
  if (!env.ADMIN_KEY) return false;
  const given = (request.headers.get('authorization') || '').replace(/^Bearer /, '');
  return crypto.subtle.timingSafeEqual(await digest(given), await digest(env.ADMIN_KEY));
}
const isOpen = async (env) => (await env.DB.prepare("SELECT value FROM settings WHERE key = 'open'").first('value')) !== '0';

async function list(url, env) {
  const videos = [...new Set((url.searchParams.get('v') || '').split(','))].filter((id) => VIDEO_ID.test(id)).slice(0, VIDEOS_MAX);
  if (!videos.length) return fail('video', 400);
  if (!(await isOpen(env))) return json({ open: false, comments: [] });
  const { results } = await env.DB.prepare(`SELECT id, name, body, created FROM comments WHERE video IN (${videos.map(() => '?').join()}) ORDER BY id DESC LIMIT ${PAGE}`).bind(...videos).all();
  return json({ open: true, comments: results });
}

async function add(request, env) {
  const raw = await request.text();
  if (raw.length > BYTES_MAX) return fail('long', 413);
  let sent;
  try { sent = JSON.parse(raw); } catch { return fail('format', 400); }
  if (!sent || typeof sent !== 'object') return fail('format', 400);
  if (sent.website) return json({ comment: null }, 201); // A field people never see. Only bots fill it in.
  const name = clean(sent.name, NAME_MAX).replace(/\n/g, ' '), body = clean(sent.body, BODY_MAX);
  if (!VIDEO_ID.test(sent.video) || !body) return fail('empty', 400);
  if (LINK.test(name + ' ' + body)) return fail('link', 422);
  if (!(await isOpen(env))) return fail('closed', 403);
  const sender = await senderOf(request, env), now = Date.now();
  for (const { within, count } of LIMITS) {
    const recent = await env.DB.prepare('SELECT COUNT(*) AS n FROM comments WHERE sender = ? AND created > ?').bind(sender, now - within).first('n');
    if (recent >= count) return fail('slow', 429);
  }
  const comment = await env.DB.prepare('INSERT INTO comments (video, name, body, sender, created) VALUES (?, ?, ?, ?, ?) RETURNING id, name, body, created').bind(sent.video, name, body, sender, now).first();
  return json({ comment }, 201);
}

async function manage(request, url, env) {
  if (!(await isOwner(request, env))) return fail('key', 401);
  if (request.method === 'GET') {
    const { results } = await env.DB.prepare('SELECT id, video, name, body, created FROM comments ORDER BY id DESC LIMIT 200').all();
    return json({ open: await isOpen(env), comments: results });
  }
  if (request.method === 'DELETE') {
    const { meta } = await env.DB.prepare('DELETE FROM comments WHERE id = ?').bind(Number(url.searchParams.get('id')) || 0).run();
    return json({ deleted: meta.changes });
  }
  if (request.method === 'PUT') {
    const open = url.searchParams.get('open') === '1' ? '1' : '0';
    await env.DB.prepare("INSERT INTO settings VALUES ('open', ?1) ON CONFLICT (key) DO UPDATE SET value = ?1").bind(open).run();
    return json({ open: open === '1' });
  }
  return fail('method', 405);
}

async function route(request, url, env) {
  const { method } = request;
  if (url.pathname === '/manage' && method === 'GET') return managePage();
  if (url.pathname === '/manage/api') return manage(request, url, env);
  if (url.pathname !== '/comments') return fail('missing', 404);
  if (method === 'GET') return list(url, env);
  if (method === 'POST') return SITES.includes(request.headers.get('origin')) ? add(request, env) : fail('origin', 403);
  return fail('method', 405);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url), origin = request.headers.get('origin');
    const shared = url.pathname === '/comments' && SITES.includes(origin);
    let response;
    if (shared && request.method === 'OPTIONS') response = new Response(null, { status: 204, headers: { 'access-control-allow-methods': 'GET, POST', 'access-control-allow-headers': 'content-type', 'access-control-max-age': '86400' } });
    else {
      try { response = await route(request, url, env); }
      catch (error) {
        console.error(error);
        response = fail('server', 500);
      }
    }
    if (shared) response.headers.set('access-control-allow-origin', origin);
    response.headers.append('vary', 'origin');
    return response;
  },
};
