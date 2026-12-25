/* The look people call AI-generated, read from the source as it is written.

   `webdesign.mjs tells` measures a rendered page and has to be asked; the audit
   runs at the end. On 2026-12-24 a page went out with a violet-to-blue
   gradient, glass panels, coloured glows and gradient numbers on every card,
   and nothing here said a word. These four checks are cheap enough to run on
   every write (hooks/slop-watch.mjs), and the audit runs them too.

   slopIn(text, name) -> [{ id, what, instead }]
   Colours are judged by their OKLCH hue, whatever notation they are in, and
   var() is resolved from the custom properties in the same text. */

const lin = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
function toLch([r, g, b]) {
  const R = lin(r), G = lin(g), B = lin(b);
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
  const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
  const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
  const a = 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s, bb = 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s;
  return { L: 0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s, C: Math.hypot(a, bb), H: (Math.atan2(bb, a) * 180 / Math.PI + 360) % 360 };
}
const hsl = (h, s, l) => { const f = (n) => { const k = (n + h / 30) % 12, a = s * Math.min(l, 1 - l); return 255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))); }; return [f(0), f(8), f(4)]; };
const num = (v, of = 1) => (/%$/.test(v) ? parseFloat(v) / 100 * of : parseFloat(v));

/* Every colour written in a value, as { L, C, H, a }. */
export function coloursIn(value) {
  const out = [];
  for (const m of String(value).matchAll(/#([0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})\b|\b(rgba?|hsla?|oklch)\(([^()]*)\)/gi)) {
    if (m[1]) {
      const h = m[1].length < 6 ? [...m[1]].map((c) => c + c).join('') : m[1], v = [0, 2, 4, 6].map((i) => parseInt(h.slice(i, i + 2) || 'ff', 16));
      out.push({ ...toLch(v), a: v[3] / 255 });
      continue;
    }
    const p = m[3].split(/[\s,/]+/).filter(Boolean), a = p[3] === undefined ? 1 : num(p[3]);
    if (p.length < 3 || p.slice(0, 3).some((x) => !/^-?[\d.]+(%|deg)?$/.test(x)) || Number.isNaN(a)) continue;
    if (/^oklch$/i.test(m[2])) out.push({ L: num(p[0]), C: num(p[1], 0.4), H: parseFloat(p[2]), a });
    else out.push({ ...toLch(/^hsl/i.test(m[2]) ? hsl(parseFloat(p[0]), num(p[1]), num(p[2])) : p.slice(0, 3).map((x) => num(x, 255))), a });
  }
  return out;
}
const violet = (c) => c.C >= 0.09 && c.H >= 285 && c.H <= 335;
const blue = (c) => c.C >= 0.09 && c.H >= 225 && c.H < 285;

/* The function call that starts at `from` (at its name), brackets balanced. */
function call(text, from) {
  let depth = 0;
  for (let i = text.indexOf('(', from); i < text.length && i >= 0; i++) {
    if (text[i] === '(') depth++;
    else if (text[i] === ')' && --depth === 0) return text.slice(from, i + 1);
  }
  return text.slice(from);
}
const gradients = (v) => [...v.matchAll(/(?:repeating-)?(?:linear|radial|conic)-gradient\(/g)].map((m) => call(v, m.index));

function rulesOf(text, name) {
  const html = /\.(html?|vue|svelte|astro)$/i.test(name) || /<style[\s>]/i.test(text);
  let css = html ? [...text.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)].map((m) => m[1]).join('\n') : /\.(css|scss|less)$/i.test(name) ? text : '';
  css = css.replace(/\/\*[\s\S]*?\*\//g, ' ');
  const rules = [...css.matchAll(/([^{};]+)\{([^{}]*)\}/g)].map((m) => ({ selector: m[1].trim(), body: m[2] }));
  if (!/\.(css|scss|less)$/i.test(name)) for (const m of text.matchAll(/\bstyle=(?:"([^"]*)"|'([^']*)')/gi)) rules.push({ selector: 'style=""', body: m[1] ?? m[2] });
  const props = new Map();
  for (const r of rules) for (const m of r.body.matchAll(/(--[\w-]+)\s*:\s*([^;]+)/g)) if (!props.has(m[1])) props.set(m[1], m[2].trim());
  const resolve = (v, depth = 0) => (depth > 4 ? v : v.replace(/var\(\s*(--[\w-]+)\s*(?:,\s*([^()]*))?\)/g, (all, key, other) => (props.has(key) ? resolve(props.get(key), depth + 1) : other || all)));
  return rules.map((r) => ({ ...r, body: resolve(r.body) }));
}
const valueOf = (body, prop) => [...body.matchAll(new RegExp('(?:^|;)\\s*' + prop + '\\s*:\\s*([^;]+)', 'gi'))].map((m) => m[1]).join(', ');
const count = (rules) => rules.reduce((n, r) => n + r.selector.split(',').length, 0);
const names = (rules) => rules.flatMap((r) => r.selector.split(',')).map((s) => s.trim().replace(/\s+/g, ' ')).slice(0, 4).join(', ');

export function slopIn(text, name = '') {
  const src = String(text), rules = rulesOf(src, name), found = [];
  const classes = [...src.matchAll(/\bclass(?:Name)?=(?:"([^"]*)"|'([^']*)'|\{`([^`]*)`\})/g)].map((m) => m[1] ?? m[2] ?? m[3]);

  const fades = rules.filter((r) => gradients(r.body).some((g) => { const c = coloursIn(g); return c.some(violet) && c.some(blue); }));
  const tw = classes.filter((c) => /\bbg-(?:gradient|linear|radial|conic)\b/.test(c) && /\b(?:from|via|to)-(?:violet|purple|fuchsia)-/.test(c) && /\b(?:from|via|to)-(?:blue|indigo|sky|cyan)-/.test(c));
  if (fades.length + tw.length) found.push({ id: 'violet-blue-gradient', what: `purple fading into blue (${names(fades) || tw.length + ' elements'})`, instead: "one flat colour that belongs to the subject: from its logo, its photograph, its material" });

  const glass = rules.filter((r) => !/\b(nav|header|dialog|modal|overlay|backdrop|scrim|toast|menu)\b|::backdrop/i.test(r.selector) && (/backdrop-filter\s*:[^;]*blur/i.test(r.body)
    || (parseFloat(valueOf(r.body, 'border-radius')) >= 12 && /(?:^|;)\s*background/i.test(r.body) && coloursIn(valueOf(r.body, 'background(?:-color|-image)?')).some((c) => c.a < 0.9) && shadows(valueOf(r.body, 'box-shadow')).some((s) => s.inset && s.c && s.c.L > 0.8 && s.c.a < 0.6))));
  const twGlass = classes.filter((c) => /\bbackdrop-blur\b/.test(c) && /\brounded/.test(c));
  if (count(glass) + twGlass.length >= 3) found.push({ id: 'glass-panels', what: `glass panels: see-through boxes with a light edge (${names(glass) || twGlass.length + ' elements'})`, instead: 'a solid ground, or no box at all: hairlines between rows carry a table or a list' });

  const lit = rules.filter((r) => [...shadows(valueOf(r.body, '(?:box|text)-shadow')), ...[...r.body.matchAll(/drop-shadow\(/g)].flatMap((m) => shadows(call(r.body, m.index).slice(12, -1)))]
    .some((s) => !s.inset && s.c && s.c.C >= 0.09 && s.c.a >= 0.2 && s.blur >= 14 && Math.abs(s.y) <= s.blur / 2));
  const twLit = classes.filter((c) => /\bshadow-\[0_0_\d/.test(c) || /\bshadow-(?:violet|purple|indigo|blue|fuchsia)-\d+/.test(c));
  if (lit.length + twLit.length >= 3) found.push({ id: 'coloured-glow', what: `coloured glows on ${lit.length + twLit.length} things (${names(lit) || 'class names'})`, instead: 'light on one thing at most, the one the page is about; the rest stands on contrast and size' });

  const letters = rules.filter((r) => /background-clip\s*:\s*text/i.test(r.body)), twLetters = classes.filter((c) => /\bbg-clip-text\b/.test(c));
  if (count(letters) + twLetters.length >= 3) found.push({ id: 'gradient-letters', what: `gradient letters in ${count(letters) + twLetters.length} places (${names(letters) || 'class names'})`, instead: 'one word on the page at most; numbers are plain ink' });
  return found;
}
function shadows(value) {
  const parts = []; let depth = 0, from = 0;
  for (let i = 0; i <= value.length; i++) { const ch = value[i]; if (ch === '(') depth++; else if (ch === ')') depth--; else if ((ch === ',' && !depth) || i === value.length) { parts.push(value.slice(from, i)); from = i + 1; } }
  return parts.map((p) => { const n = p.replace(/#[0-9a-f]+|\w+\([^()]*\)/gi, ' ').match(/-?[\d.]+(?:px|em|rem)?\b/g) || [], px = (v) => parseFloat(v) * (/em$/.test(v || '') ? 16 : 1); return { inset: /\binset\b/.test(p), y: px(n[1]) || 0, blur: px(n[2]) || 0, c: coloursIn(p)[0] }; });
}

/* What to say about it, for a hook or a person. root: where this plugin is. */
export function slopNote(findings, name, root) {
  return `ultimate-frontend-skills: ${name} has the look people call AI-generated.\n${findings.map((f) => `- ${f.what}. Instead: ${f.instead}.`).join('\n')}\n`
    + `Change it before you go on, unless the user asked for exactly this. First look at three real pages of the same kind and open the pictures: node "${root}/scripts/webdesign.mjs" study <url> <url> <url> --out <dir>. Then measure your own page: node "${root}/scripts/webdesign.mjs" tells <url>. Why, and what to do instead: ${root}/skills/ultimate-frontend-skills/references/tells.md`;
}
