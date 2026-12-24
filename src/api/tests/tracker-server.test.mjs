// The real tracker talking to the real collector. Needs a built server: `cargo build -p lite-cdp`
// (or LITE_CDP_BIN); `cargo test` builds it too.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { browser } from './tracker-browser.mjs';

const binary = process.env.LITE_CDP_BIN || fileURLToPath(new URL('../../../target/debug/lite-cdp', import.meta.url));
const skip = existsSync(binary) ? false : `no server binary at ${binary}`;
const password = 'throwaway-test-password';
let server, base, cookie, directory, sites = 0;

before(async () => {
  if (skip) return;
  directory = mkdtempSync(join(tmpdir(), 'lite-cdp-tracker-'));
  const env = Object.fromEntries(Object.entries(process.env).filter(([name]) => !/^(CDP|ACCESS)_/.test(name)));
  server = spawn(binary, [], { env: { ...env, CDP_BIND: '127.0.0.1:0', CDP_DATA_DIR: directory, CDP_RATE_LIMIT: '0', RUST_LOG: 'info' } });
  base = await new Promise((resolve, reject) => {
    let log = '';
    server.stdout.on('data', chunk => {
      log += chunk;
      const address = log.match(/http:\/\/127\.0\.0\.1:\d+/);
      if (address) resolve(address[0]);
    });
    server.on('exit', () => reject(new Error(log)));
  });
  const setup = await fetch(`${base}/api/auth/setup`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username: 'admin', password }) });
  assert.equal(setup.status, 200);
  cookie = setup.headers.get('set-cookie').split(';')[0];
});
after(async () => {
  if (!server) return;
  const stopped = new Promise(resolve => server.on('exit', resolve));
  server.kill('SIGTERM'); await stopped;
  rmSync(directory, { recursive: true, force: true });
});

async function api(path, body) {
  const response = await fetch(base + path, { method: body ? 'POST' : 'GET', headers: { cookie, 'content-type': 'application/json' }, body: body && JSON.stringify(body) });
  assert.equal(response.status, 200, path);
  return response.json();
}
// A new site, a way to open tabs of one browser on it, and who the collector says did what.
async function shop() {
  const site = await api('/api/sites', { name: `shop ${++sites}` }), shared = new Map();
  const open = async (options = {}) => {
    const tab = browser({}, { server: base, 'data-key': site.key, shared, ...options });
    await tab.settle(); await tab.flush(); return tab;
  };
  const did = async () => {
    const history = {};
    for (const person of (await api(`/api/sites/${site.id}/people`)).items) {
      const events = (await api(`/api/sites/${site.id}/people/${person.id}/events`)).items;
      (history[person.user_id || person.email || 'anonymous'] ??= []).push(...events.filter(e => e.type === 'custom').map(e => e.name));
    }
    for (const names of Object.values(history)) names.sort();
    return history;
  };
  return { site, open, did };
}
const login = async (tab, who) => { tab.window.cdp.identify(typeof who === 'string' ? { user_id: who } : who); tab.window.cdp.flush(); await tab.settle(); };
const act = async (tab, name) => { tab.window.cdp.track(name); tab.window.cdp.flush(); await tab.settle(); };
const dropped = tab => tab.window.cdp.status().dropped;

test('the same member in two tabs: both tabs keep recording', { skip }, async () => {
  for (const who of ['member-1', { email: 'amy@example.com' }]) {
    const { open, did } = await shop(), first = await open(), second = await open();
    await login(first, who); await login(second, who);
    await act(first, 'from-first'); await act(second, 'from-second'); await act(first, 'from-first-again');
    assert.deepEqual(await did(), { [who.email || who]: ['from-first', 'from-first-again', 'from-second'] });
    assert.equal(dropped(first) + dropped(second), 0);
  }
});
test('the same member in two tabs, the older login arriving last', { skip }, async () => {
  let release; const hold = new Promise(resolve => { release = resolve; });
  const { open, did } = await shop(), slow = await open({ hold: null }), fast = await open();
  slow.options.hold = hold;
  slow.window.cdp.identify({ user_id: 'member-1', name: 'Old name' }); slow.window.cdp.track('late'); slow.window.cdp.flush();
  for (let i = 0; i < 100; i++) await Promise.resolve();
  await login(fast, { user_id: 'member-1', name: 'New name' });
  release(); await slow.settle(); await act(slow, 'later');
  assert.deepEqual(await did(), { 'member-1': ['late', 'later'] });
  assert.equal(dropped(slow), 0);
});
test('a page restored from the back/forward cache keeps recording for the same member', { skip }, async () => {
  const { site, open, did } = await shop(), first = await open();
  await login(first, 'member-1'); first.fire('pagehide', { persisted: true });
  await login(await open(), 'member-1');
  first.fire('pageshow', { persisted: true }); await act(first, 'after-back');
  assert.deepEqual(await did(), { 'member-1': ['after-back'] });
  assert.equal((await api(`/api/sites/${site.id}/people`)).items[0].pageviews, 3);
  assert.equal(dropped(first), 0);
});
test('logout in one tab: later activity in the other tab is nobody\'s', { skip }, async () => {
  const { open, did } = await shop(), first = await open(), second = await open();
  await login(first, 'member-1'); await login(second, 'member-1'); await act(first, 'signed-in');
  second.window.cdp.reset(); await second.settle();
  await act(first, 'after-logout'); await act(second, 'also-after-logout');
  assert.deepEqual(await did(), { 'member-1': ['signed-in'], anonymous: ['after-logout', 'also-after-logout'] });
});
test('switching from A to B on a shared device: A\'s page never records for B', { skip }, async () => {
  const { open, did } = await shop(), first = await open(), second = await open();
  await login(first, 'A'); await act(first, 'a-1');
  await login(second, 'B'); await act(second, 'b-1');
  await act(first, 'a-after-switch');
  first.fire('pageshow', { persisted: true }); await first.flush();
  assert.equal(first.window.cdp.status().last_error, 'stale_identity');
  assert.equal(dropped(first), 2);
  assert.deepEqual(await did(), { A: ['a-1'], B: ['b-1'] });
  // A signs in again elsewhere: what A's old page does is A's.
  await login(await open(), 'A'); await act(first, 'a-again');
  await act(second, 'b-after-switch');
  assert.deepEqual(await did(), { A: ['a-1', 'a-again'], B: ['b-1'] });
});
test('one bad event does not take the batch with it', { skip }, async () => {
  const { open, did } = await shop(), tab = await open();
  tab.window.cdp.track('good'); tab.window.cdp.track('   '); await act(tab, 'also-good');
  assert.deepEqual(await did(), { anonymous: ['also-good', 'good'] });
  assert.equal(dropped(tab), 1); assert.equal(tab.window.cdp.status().last_error, 'events_rejected');
});
test('a visitor whose clock is a month off is still recorded, at the right time', { skip }, async () => {
  for (const clockOffset of [-30 * 864e5, 30 * 864e5]) {
    const { site, open, did } = await shop(), tab = await open({ clockOffset });
    await act(tab, 'here'); assert.deepEqual(await did(), { anonymous: ['here'] });
    const [person] = (await api(`/api/sites/${site.id}/people`)).items;
    const [event] = (await api(`/api/sites/${site.id}/people/${person.id}/events`)).items;
    assert.ok(Math.abs(Date.parse(event.happened_at) - Date.now()) < 10e3, event.happened_at);
  }
});
