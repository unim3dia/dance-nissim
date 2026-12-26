// Runs against `npx cf dev` with ADMIN_KEY=local-test-key. It empties the local comments table first.
import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';

const BASE = 'http://localhost:8139', SITE = 'http://localhost:8138', VIDEO = '7Wp1EQqQ0FI';
const owner = { authorization: 'Bearer local-test-key' };
const post = (body, headers = {}) => fetch(BASE + '/comments', { method: 'POST', headers: { origin: SITE, 'content-type': 'application/json', ...headers }, body: typeof body === 'string' ? body : JSON.stringify({ video: VIDEO, name: 'Dana', body: 'Lovely dance', ...body }) });
const list = async (v = VIDEO) => (await fetch(`${BASE}/comments?v=${v}`)).json();
const manage = (method, query = '', headers = owner) => fetch(BASE + '/manage/api' + query, { method, headers });

beforeEach(async () => {
  await manage('PUT', '?open=1');
  for (const { id } of (await (await manage('GET')).json()).comments) await manage('DELETE', '?id=' + id);
});

test('a comment is stored and listed with its dance only', async () => {
  const sent = await post({ name: '  דנה ', body: 'ריקוד נהדר\nתודה' });
  assert.equal(sent.status, 201);
  const [comment] = (await list('AAAAAAAAAAA,' + VIDEO)).comments;
  assert.deepEqual([comment.name, comment.body, 'sender' in comment], ['דנה', 'ריקוד נהדר\nתודה', false]);
  assert.equal((await list('AAAAAAAAAAA')).comments.length, 0);
});
test('markup is stored as plain text and overlong text is cut', async () => {
  await post({ body: '<img src=x onerror=alert(1)>' + 'x'.repeat(900), name: 'n'.repeat(90) });
  const [comment] = (await list()).comments;
  assert.ok(comment.body.startsWith('<img') && comment.body.length === 500 && comment.name.length === 40);
});
test('empty, malformed, oversized and link comments are refused', async () => {
  const codes = await Promise.all([post({ body: '   ' }), post({ video: "x' OR 1=1" }), post('{'), post('null'), post({ body: 'x'.repeat(7000) }), post({ body: 'see www.spam.example' }), post({ name: 'cheap.shop' })]);
  assert.deepEqual(codes.map((r) => r.status), [400, 400, 400, 400, 413, 422, 422]);
});
test('bots that fill the hidden field are ignored', async () => {
  assert.equal((await post({ website: 'spam' })).status, 201);
  assert.equal((await list()).comments.length, 0);
});
test('other websites cannot post', async () => {
  const sent = await post({}, { origin: 'https://evil.example' });
  assert.equal(sent.status, 403);
  assert.equal(sent.headers.get('access-control-allow-origin'), null);
});
test('a flood is stopped after three comments a minute', async () => {
  const codes = [];
  for (let i = 0; i < 4; i++) codes.push((await post({ body: 'n' + i })).status);
  assert.deepEqual(codes, [201, 201, 201, 429]);
});
test('only the owner can see the list, delete, or switch comments off', async () => {
  const { comment } = await (await post({})).json();
  for (const [method, query] of [['GET', ''], ['DELETE', '?id=' + comment.id], ['PUT', '?open=0']])
    for (const headers of [{}, { authorization: 'Bearer wrong' }]) assert.equal((await manage(method, query, headers)).status, 401);
  assert.equal((await list()).comments.length, 1);
  await manage('PUT', '?open=0');
  assert.deepEqual(await list(), { open: false, comments: [] });
  assert.equal((await post({})).status, 403);
  await manage('PUT', '?open=1');
  assert.deepEqual(await (await manage('DELETE', '?id=' + comment.id)).json(), { deleted: 1 });
  assert.equal((await list()).comments.length, 0);
});
