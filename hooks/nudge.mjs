#!/usr/bin/env node
/* ultimate-frontend-skills UserPromptSubmit hook.
   Prints one paragraph, and only when the prompt is clearly about building or
   restyling a page, or says that one looks AI-generated. Silent otherwise, so it costs nothing on every other
   turn. Reads stdin, never blocks, never fails the prompt. */

import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

let raw = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (d) => { raw += d; if (raw.length > 65536) process.exit(0); });
process.stdin.on('end', () => {
  let prompt = '';
  try {
    prompt = String(JSON.parse(raw).prompt || '');
  } catch {
    prompt = raw;
  }
  const p = prompt.toLowerCase();

  // "It looks AI-generated" is a complaint about a page, whatever the page is called.
  const slop =
    /\b(?:ai[- ]?(?:slop|generated|made|looking)|vibe[- ]?coded|made by (?:an? )?ai)\b/.test(p) &&
    /\b(looks?|looking|feels?|design|page|site|website|blog|ui|section|gradient|colou?rs?|slop)\b/.test(p);

  // Must name a web surface...
  const surface =
    /\b(website|web ?site|web ?page|webpage|web ?app|landing ?page|homepage|home ?page|marketing site|microsite|portfolio site|one ?pager|splash page|site for|site about|front ?end|dashboard|hero section)\b/.test(p) ||
    /\b(index\.html|\.html\b|\.css\b|tailwind|next\.?js|astro|sveltekit|static site|localhost|127\.0\.0\.1)\b/.test(p) ||
    // ...a blog or a "UI" counts only beside a word about how it looks: "write a blog post about SQL" is not page work.
    (/\b(blog|ui|user interface|page)\b/.test(p) && /\b(looks?|design|redesign|restyle|layout|gradients?|backgrounds?|colou?rs?|fonts?|box(?:es)?|cards?|corners?|animat\w+|hover|scroll|section|spacing)\b/.test(p));
  if (!surface && !slop) return;

  // ...and ask for it to be made or changed.
  const intent =
    /\b(build|make|create|design|redesign|restyle|rebuild|generate|scaffold|write|code|put together|spin up|whip up|improve|polish|clean up|modernis|moderniz|revamp|refresh|style|lay ?out|look better|prettier|nicer|change|fix|update|add|remove|round|don'?t like|dislike|hate|weird|ugly)\b/.test(p);
  if (!intent && !slop) return;

  const at = `node "${resolve(dirname(fileURLToPath(import.meta.url)), '..').replace(/\\/g, '/')}/scripts/webdesign.mjs"`;
  process.stdout.write(
    (slop
      ? 'The user says it looks AI-generated. Adjusting the same page will not fix that; the usual cause is that nobody looked at a reference. Use the ultimate-frontend-skills skill, in this order: '
      : 'Use the ultimate-frontend-skills skill for this. It is the house art direction plus a ' +
        'copy-in CSS chassis, motion runtime, section library, scaffolder and audit. Before the first line of CSS: ') +
      `(1) look at three real pages of the same kind, ${at} study <url> <url> <url> --out <dir>, and open the pictures; ` +
      '(2) take the colour and the shapes from the subject itself, its logo, photograph or material; ' +
      `(3) when it is built, measure it, ${at} tells <url>, and change what fired. ` +
      'Follow the skill\'s rule zero: build the files, keep every word of design reasoning ' +
      'out of the reply.\n',
  );
});
process.stdin.on('error', () => process.exit(0));
