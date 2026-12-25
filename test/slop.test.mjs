/* The look people call AI-generated, caught while it is written (scripts/slop.mjs, hooks/slop-watch.mjs), and the
   reminder that has to hear how people really ask (hooks/nudge.mjs).

   The case is a real one, 2026-12-24: a launch post with violet running into blue, glass cards, glows and gradient
   numbers. The person said "this looks AI-generated" four times; the plugin was installed and said nothing, because
   the reminder listens for "website", the tells had no name for this look, and nothing reads a page after it is
   written. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { coloursIn, slopIn } from '../scripts/slop.mjs';
import { runAudit } from '../scripts/audit.mjs';
import { watch } from '../hooks/slop-watch.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const GLASS = `
:root { --run: linear-gradient(100deg, #D58BFF, #8A5CFF 38%, #4C82FF 72%, #63C4FF); --edge: rgba(200, 192, 255, 0.2); }
.grid, .box, .ask, .not { border-radius: 20px; background: linear-gradient(170deg, rgba(40, 40, 92, 0.62), rgba(12, 16, 38, 0.78) 62%);
  box-shadow: inset 0 0 0 1px var(--edge), inset 0 1px 0 rgba(238, 234, 255, 0.24), 0 30px 90px rgba(52, 30, 160, 0.26); }
.word, .times strong, .step::before { background: var(--run); -webkit-background-clip: text; background-clip: text; color: transparent; }
.dot { background: var(--run); box-shadow: 0 0 18px 3px rgba(140, 96, 255, 0.75); }
.best b { text-shadow: 0 0 22px rgba(168, 140, 255, 0.85); }
.word { filter: drop-shadow(0 0 0.94em rgba(130, 92, 255, 0.55)); }`;
const FLAT = `
:root { --ground: #0A1C4C; --one: #2563EB; --light: #93C5FD; --line: rgba(147, 197, 253, 0.24); }
.word { background: linear-gradient(180deg, var(--light) 0 31%, #3B82F6 31% 57%, var(--one) 57%); background-clip: text; color: transparent; }
.grid { border: 1px solid var(--line); border-radius: 14px; background: var(--ground); }
.grid .own { background: var(--one); color: #fff; }
.card { border-radius: 14px; background: #fff; box-shadow: 0 1px 2px rgba(20, 30, 60, 0.12), 0 12px 32px rgba(20, 30, 60, 0.1); }`;
const ids = (text, name = 'site.css') => slopIn(text, name).map((f) => f.id);

test('the page that was called AI-generated is, on all four counts, and the one that replaced it is not', () => {
  assert.deepEqual(ids(GLASS), ['violet-blue-gradient', 'glass-panels', 'coloured-glow', 'gradient-letters']);
  assert.deepEqual(ids(FLAT), []);
  for (const f of slopIn(GLASS, 'site.css')) assert.ok(f.what.length > 20 && f.instead.length > 20, f.id);
});

test('the colour is judged by its hue, in every notation, through custom properties, and in Tailwind classes', () => {
  const fade = (a, b) => `.a { background: linear-gradient(90deg, ${a}, ${b}); }`;
  for (const [a, b] of [['#7c3aed', '#2563eb'], ['hsl(262 83% 58%)', 'hsl(217, 91%, 60%)'], ['oklch(54% 0.25 293)', 'oklch(62% 0.21 260)'], ['rgb(168 85 247 / 80%)', 'rgb(59, 130, 246)']]) assert.deepEqual(ids(fade(a, b)), ['violet-blue-gradient'], a);
  for (const [a, b] of [['#93C5FD', '#1D4ED8'], ['#D97757', '#F4F1EA'], ['#ffffff', '#111111'], ['#7c3aed', '#c026d3']]) assert.deepEqual(ids(fade(a, b)), [], a);
  assert.deepEqual(ids(':root { --a: var(--b); --b: #8b5cf6; } .x { background: radial-gradient(var(--a), #3b82f6) }'), ['violet-blue-gradient']);
  assert.deepEqual(ids('<div className="bg-gradient-to-r from-violet-500 to-blue-500">', 'Hero.tsx'), ['violet-blue-gradient']);
  assert.deepEqual(ids('<div className="bg-gradient-to-r from-stone-100 to-stone-300">', 'Hero.tsx'), []);
  assert.equal(coloursIn('#fff')[0].L.toFixed(2), '1.00');
  assert.equal(Math.round(coloursIn('rgba(37, 99, 235, .5)')[0].H), Math.round(coloursIn('#2563eb')[0].H));
});

test('a frosted header, one glow and one gradient word are left alone', () => {
  assert.deepEqual(ids('.site-header, .nav, .menu-panel { backdrop-filter: blur(12px); background: rgba(255,255,255,.7) } dialog::backdrop { backdrop-filter: blur(4px) }'), []);
  assert.deepEqual(ids('.sun { box-shadow: 0 0 60px rgba(255, 170, 60, .8) } h1 em { background: linear-gradient(#f60, #fa0); background-clip: text }'), []);
  assert.deepEqual(ids('', 'empty.css'), []);
  assert.deepEqual(ids('.broken { background: linear-gradient(90deg, #7c3aed'), []);
});

test('what this plugin copies into a project does not set off its own alarm', () => {
  for (const f of ['core.css', 'sections.html']) assert.deepEqual(ids(readFileSync(join(root, 'skills', 'ultimate-frontend-skills', 'assets', f), 'utf8'), f), [], f);
});

const temp = (t) => { const dir = mkdtempSync(join(tmpdir(), 'ufs-slop-')); t.after(() => rmSync(dir, { recursive: true, force: true })); return dir; };
test('the audit names it, with what to do instead', (t) => {
  const dir = temp(t);
  writeFileSync(join(dir, 'index.html'), '<!doctype html><html lang="en"><head><title>x</title><link rel="stylesheet" href="site.css"></head><body><main><h1>One</h1></main></body></html>');
  writeFileSync(join(dir, 'site.css'), GLASS);
  const said = runAudit(dir).findings.map((f) => f.text).join('\n');
  for (const id of ids(GLASS)) assert.ok(said.includes(`[${id}]`), id);
});

test('after a write it says so once for each file and finding, with commands that name this plugin', (t) => {
  const store = temp(t), dir = temp(t), file = join(dir, 'site.css'), write = (css) => { writeFileSync(file, css); return watch({ hook_event_name: 'PostToolUse', session_id: 's1', cwd: dir, tool_name: 'Write', tool_input: { file_path: file } }, { env: {}, store }); };
  assert.equal(write(FLAT), null);
  const said = write(GLASS).hookSpecificOutput;
  assert.equal(said.hookEventName, 'PostToolUse');
  assert.match(said.additionalContext, /site\.css has the look people call AI-generated/);
  assert.match(said.additionalContext, /webdesign\.mjs" study <url>/); assert.match(said.additionalContext, /webdesign\.mjs" tells <url>/);
  assert.equal(write(GLASS + '\n.more { color: red }'), null, 'once is enough');
  assert.equal(watch({ hook_event_name: 'PostToolUse', session_id: 's2', cwd: dir, tool_input: { file_path: 'site.css' } }, { env: { UFS_SLOP: 'off' }, store }), null);
  assert.ok(watch({ hook_event_name: 'PostToolUse', session_id: 's2', cwd: dir, tool_input: { file_path: 'site.css' } }, { env: {}, store }), 'another session is told too, by a relative path');
  writeFileSync(join(dir, 'notes.md'), GLASS);
  assert.equal(watch({ hook_event_name: 'PostToolUse', session_id: 's3', cwd: dir, tool_input: { file_path: join(dir, 'notes.md') } }, { env: {}, store }), null, 'only pages and stylesheets');
});

test('a page written through a shell is caught before the turn ends, once, and only if it changed in this session', (t) => {
  const store = temp(t), dir = temp(t), git = (...a) => execFileSync('git', ['-C', dir, '-c', 'user.name=t', '-c', 'user.email=t@example.com', ...a], { stdio: 'ignore' }), ask = (kind, more) => watch({ hook_event_name: kind, session_id: 's', cwd: dir, ...more }, { env: {}, store });
  git('init', '-q'); mkdirSync(join(dir, 'src')); mkdirSync(join(dir, 'dist'));
  const old = join(dir, 'src', 'old.css'); writeFileSync(old, GLASS); utimesSync(old, new Date(Date.now() - 9e6), new Date(Date.now() - 9e6));
  writeFileSync(join(dir, 'src', 'keep.txt'), 'x'); git('add', 'src/keep.txt'); git('commit', '-qm', 'one');
  assert.equal(ask('UserPromptSubmit'), null);
  assert.equal(ask('Stop'), null, 'an old change of somebody else is not this turn');
  writeFileSync(join(dir, 'src', 'new.css'), GLASS); writeFileSync(join(dir, 'dist', 'built.css'), GLASS); git('add', 'src/new.css');
  assert.equal(ask('Stop', { stop_hook_active: true }), null, 'never twice in a row');
  const said = ask('Stop'); assert.equal(said.decision, 'block'); assert.match(said.reason, /new\.css/); assert.doesNotMatch(said.reason, /old\.css|built\.css/);
  assert.equal(ask('Stop'), null);
});

test('as a hook it prints JSON, and nothing at all when there is nothing to say or the input is broken', (t) => {
  const dir = temp(t), file = join(dir, 'a.css'); writeFileSync(file, GLASS);
  const run = (input) => spawnSync(process.execPath, [join(root, 'hooks', 'slop-watch.mjs')], { input, encoding: 'utf8', env: { ...process.env, TEMP: dir, TMP: dir, TMPDIR: dir, UFS_SLOP: '' } });
  assert.ok(JSON.parse(run(JSON.stringify({ hook_event_name: 'PostToolUse', session_id: 'x', cwd: dir, tool_input: { file_path: file } })).stdout).hookSpecificOutput);
  for (const input of ['', '{', '{}', JSON.stringify({ hook_event_name: 'Stop', session_id: 'x', cwd: dir }), JSON.stringify({ hook_event_name: 'PostToolUse', session_id: 'x', tool_input: {} })]) { const r = run(input); assert.equal(r.stdout, '', input); assert.equal(r.status, 0, input); }
});

test('the reminder hears how people ask, sends them to references first, and stays quiet otherwise', () => {
  const ask = (prompt) => spawnSync(process.execPath, [join(root, 'hooks', 'nudge.mjs')], { input: JSON.stringify({ prompt }), encoding: 'utf8' }).stdout;
  for (const p of ['Things to change in the blog post: the background should animate when you touch it', "maybe we could round the corners and make the UI look a little better", 'fix the page on http://127.0.0.1:4321/blog/x.html', 'build me a landing page', 'the dashboard looks weird, change the boxes']) {
    const said = ask(p); assert.match(said, /study <url> <url> <url>/, p); assert.match(said, /tells <url>/, p); assert.match(said, /Use the ultimate-frontend-skills skill/, p);
  }
  for (const p of ['Make it much better the blog. this looks AI-generated. Maybe it is the gradient', 'the section looks like ai slop', 'this site feels vibe coded']) assert.match(ask(p), /says it looks AI-generated\. Adjusting the same page will not fix that/, p);
  for (const p of ['write a blog post about SQL joins', 'fix the failing test in parser.py', 'which models are AI-made by Anthropic?', 'rename this function', 'summarise the page numbers in this pdf', '']) assert.equal(ask(p), '', p);
});
