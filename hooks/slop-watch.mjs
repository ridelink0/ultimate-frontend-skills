#!/usr/bin/env node
/* ultimate-frontend-skills PostToolUse and Stop hook.
   After a page or a stylesheet was written it reads that file, and before a
   turn ends it reads the pages and stylesheets git says have changed since the
   session began (a page written through a shell is never seen by the first).
   It speaks only when a file has the look people call AI-generated, once for
   each file and finding. Local files only; nothing leaves the machine; it never
   fails a tool or a turn. UFS_SLOP=off turns it off. */
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { slopIn, slopNote } from '../scripts/slop.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..').replace(/\\/g, '/');
const PAGE = new Set(['.html', '.htm', '.css', '.scss', '.less', '.vue', '.svelte', '.astro', '.jsx', '.tsx']);
const SKIP = /(^|[\\/])(node_modules|dist|build|out|coverage|vendor|fixtures|\.next|\.git)[\\/]|\.min\./;

export function watch(event, { env = process.env, now = Date.now, store = tmpdir() } = {}) {
  if (/^(off|0|false)$/i.test(env.UFS_SLOP || '') || !event?.session_id) return null;
  const dir = join(store, 'ufs-slop'), file = join(dir, createHash('sha256').update(String(event.session_id)).digest('hex').slice(0, 24) + '.json');
  let state = { since: now(), told: {} };
  try { state = JSON.parse(readFileSync(file, 'utf8')); } catch { /* the first call of this session */ }
  const save = () => { try { mkdirSync(dir, { recursive: true }); writeFileSync(file, JSON.stringify(state)); } catch { /* told again, at worst */ } };
  const look = (path) => {
    try {
      if (!PAGE.has(extname(path).toLowerCase()) || SKIP.test(path) || statSync(path).size > 1_500_000) return [];
      const told = state.told[path] || [], found = slopIn(readFileSync(path, 'utf8'), path).filter((f) => !told.includes(f.id));
      if (found.length) state.told[path] = [...told, ...found.map((f) => f.id)];
      return found;
    } catch { return []; }
  };
  const kind = event.hook_event_name;
  if (kind === 'UserPromptSubmit') { save(); return null; }
  if (kind === 'PostToolUse') {
    const path = event.tool_input?.file_path && resolve(event.cwd || '.', event.tool_input.file_path), found = path ? look(path) : [];
    save();
    return found.length ? { hookSpecificOutput: { hookEventName: 'PostToolUse', additionalContext: slopNote(found, basename(path), ROOT) } } : null;
  }
  if (kind !== 'Stop' || event.stop_hook_active) return null;
  let changed = [];
  try {
    const git = (args) => execFileSync('git', ['-C', event.cwd || '.', ...args], { encoding: 'utf8', timeout: 2500, windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] });
    const top = git(['rev-parse', '--show-toplevel']).trim();
    changed = git(['status', '--porcelain', '-z']).split('\0').filter((l) => /^.. /.test(l)).map((l) => join(top, l.slice(3))).filter((p) => PAGE.has(extname(p).toLowerCase()) && !SKIP.test(p)).slice(0, 60);
  } catch { return null; }
  const notes = [];
  for (const path of changed) {
    try { if (statSync(path).mtimeMs < state.since) continue; } catch { continue; }
    const found = look(path);
    if (found.length) notes.push(slopNote(found, basename(path), ROOT));
  }
  save();
  return notes.length ? { decision: 'block', reason: notes.slice(0, 2).join('\n\n') } : null;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  let raw = '';
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', (d) => { raw += d; });
  process.stdin.on('error', () => process.exit(0));
  process.stdin.on('end', () => {
    try { const out = watch(JSON.parse(raw)); if (out) process.stdout.write(JSON.stringify(out)); } catch { /* never in the way */ }
  });
}
