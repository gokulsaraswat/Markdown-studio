// InkForge MDX layer checks. No dependencies: node tests/inkforge.test.mjs
import assert from 'node:assert';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';

const require = createRequire(import.meta.url);
const InkForge = require('../js/inkforge.js');

let passed = 0;
function check(name, fn) {
  fn();
  passed += 1;
  console.log('ok -', name);
}

const doc = [
  '---',
  'title: "Spring Notes"',
  'tags: [java, spring]',
  'type: blog',
  '---',
  '',
  '# Spring Notes',
  '',
  '<Callout type="tip" title="Remember">Use **constructor** injection.</Callout>',
  '',
  '<YouTube id="dQw4w9WgXcQ" title="Talk" />',
  '<Spotify url="https://open.spotify.com/track/abc123" />',
  '<Tweet url="https://x.com/user/status/1234567890" />',
  '<CodePen url="https://codepen.io/user/pen/AbCdEf" />',
  '<Mermaid title="Flow">graph TD\n  A --> B</Mermaid>',
  '<Image src="https://example.com/a.png" alt="Diagram" caption="Fig 1" />',
  '<Table caption="Scores">\n\n| K | V |\n| --- | --- |\n| Java | 80 |\n\n</Table>',
  '<Calendar date="2027-01-15" title="Exam" />',
  '<Chart title="Scores" data="Java:80,Spring:100" />',
  '<Quiz question="Pick one" options="a|b" answer="b" />',
  '<Timeline title="Journey">\n2024 — Start\n2025 — Ship\n</Timeline>',
  '',
  '<Evil onClick={alert(1)}>boom</Evil>',
  '<YouTube id="x" url="javascript:alert(1)" />',
  "import secret from './secret.js'",
  '',
  '```mdx',
  '<Callout>inside code, untouched</Callout>',
  '```',
  ''
].join('\n');

check('allowlist has all 17 components', () => {
  assert.deepEqual(InkForge.COMPONENTS.map((c) => c.name),
    ['Callout', 'YouTube', 'Spotify', 'Tweet', 'CodePen', 'Mermaid', 'Image', 'Table', 'Calendar', 'Chart', 'Quiz', 'Calculator', 'Accordion', 'Steps', 'Badge', 'Progress', 'Timeline']);
});

check('preview renders cards, never executes unknown JSX / directives', () => {
  const html = InkForge.transformMdx(doc);
  assert.match(html, /mdx-card--youtube/);
  assert.match(html, /md-callout--tip/);
  assert.match(html, /mdx-w-100/);
  assert.match(html, /mdx-placeholder/);
  assert.match(html, /&lt;Evil&gt;/);
  assert.doesNotMatch(html, /onClick|alert\(1\)|javascript:/);
  assert.doesNotMatch(html, /<iframe|<script/);
  assert.match(html, /<Callout>inside code, untouched<\/Callout>/); // fenced code untouched
});

check('expression props are dropped, not evaluated', () => {
  const html = InkForge.transformMdx('<Chart data={globalThis.pwned = 1} />');
  assert.doesNotMatch(html, /pwned/);
  assert.equal(globalThis.pwned, undefined);
});

check('embeds list extracts portfolio embeds only', () => {
  const embeds = InkForge.collectEmbeds(doc);
  assert.deepEqual(embeds.map((e) => e.type), ['youtube', 'spotify', 'tweet', 'codepen', 'mermaid', 'image']);
  assert.equal(embeds[0].url, 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
});

check('markdown-safe export converts components, drops unknown JSX', () => {
  const md = InkForge.toMarkdownSafe(doc);
  assert.match(md, /> \[!TIP\]/);
  assert.match(md, /\[Talk\]\(https:\/\/www\.youtube\.com\/watch\?v=dQw4w9WgXcQ\)/);
  assert.match(md, /```mermaid/);
  assert.match(md, /!\[Diagram\]\(https:\/\/example\.com\/a\.png\)/);
  const live = md.replace(/<!--[\s\S]*?-->/g, '').replace(/```[\s\S]*?```/g, '');
  assert.doesNotMatch(live, /<Evil|<YouTube|<Callout/);
});

check('portfolio export: frontmatter + .md/.mdx filenames', () => {
  const out = InkForge.buildPortfolioExport(doc, 'spring-notes.mdx');
  assert.equal(out.fileNameMdx, 'spring-notes.mdx');
  assert.equal(out.fileNameMd, 'spring-notes.md');
  assert.equal(out.frontmatter.title, 'Spring Notes');
  assert.deepEqual(out.frontmatter.tags, ['java', 'spring']);
  assert.equal(out.embeds.length, 6);
  assert.match(out.mdx, /^---\ntitle: "Spring Notes"/);
  assert.match(out.mdx, /embeds:\n {2}- type: "youtube"/);
  assert.match(out.markdown, /> \[!TIP\]/);
  JSON.parse(out.frontmatterJson);
  JSON.parse(out.embedsJson);
});

check('frontmatter defaults derived when missing', () => {
  const out = InkForge.buildPortfolioExport('# Hello World\n\nFirst para here.', 'x.md');
  assert.equal(out.frontmatter.title, 'Hello World');
  assert.equal(out.frontmatter.slug, 'hello-world');
  assert.equal(out.frontmatter.type, 'blog');
  assert.match(out.frontmatter.excerpt, /First para/);
});

check('sibling app cross-links are canonical https URLs', () => {
  assert.deepEqual(InkForge.APP_LINKS.map((l) => l.id), ['portfolio', 'admin', 'gspace', 'hub']);
  for (const l of InkForge.APP_LINKS) assert.match(l.url, /^https:\/\//);
});

check('publish check flags gaps and passes a complete doc', () => {
  const bad = InkForge.analyzeDocument('# Hi\n\n![](x.png) [a]() <Evil/>', 'x.md');
  assert.equal(bad.ready, false);
  assert.deepEqual(bad.unknownComponents, ['Evil']);
  assert.ok(bad.checks.find((c) => c.id === 'alt' && !c.ok));
  const good = InkForge.analyzeDocument('---\ntitle: "T"\nslug: "t-post"\nexcerpt: "A sufficiently long excerpt describing this post well."\ntags: [java]\ncover: "https://example.com/c.png"\n---\n\n# T\n\n## Intro\n\n![diagram](https://example.com/a.png)\n\nText.', 't.md');
  assert.equal(good.ready, true, JSON.stringify(good.checks));
  assert.ok(good.readingMinutes >= 1 && good.words > 0);
});

check('calculator/accordion/steps/badge/progress render + md export', () => {
  const src = '<Calculator title="Calc" />\n\n<Accordion title="More">\nHidden **text**\n</Accordion>\n\n<Steps title="How">\nOne\nTwo\n</Steps>\n\n<Badge label="Hard" tone="warning" />\n\n<Progress label="Done" value="40" />';
  const html = InkForge.transformMdx(src);
  assert.match(html, /data-calc-key="="/);
  assert.match(html, /<details class="mdx-accordion">/);
  assert.match(html, /mdx-badge--warning/);
  assert.match(html, /40%/);
  const md = InkForge.toMarkdownSafe(src);
  assert.match(md, /1\. One/);
  assert.match(md, /\*\*\[Hard\]\*\*/);
  assert.match(md, /Done: 40%/);
  assert.doesNotMatch(md.replace(/<!--[\s\S]*?-->/g, ''), /<Calculator|<Steps/);
});

check('safe calculator evaluator (no eval)', () => {
  assert.equal(InkForge.evaluateExpression('2+3*4'), 14);
  assert.equal(InkForge.evaluateExpression('(2+3)*4'), 20);
  assert.equal(InkForge.evaluateExpression('-5/2'), -2.5);
  assert.equal(InkForge.evaluateExpression('10%3'), 1);
  assert.equal(InkForge.evaluateExpression('1/0'), null);
  assert.equal(InkForge.evaluateExpression('alert(1)'), null);
  assert.equal(InkForge.evaluateExpression('2+'), null);
});

check('palette hide/show + hand-off round-trip', () => {
  const visible = InkForge.visibleComponents(['Quiz', 'Nope']);
  assert.equal(visible.length, 16);
  assert.ok(!visible.find((c) => c.name === 'Quiz'));
  const doc = '# Héllo ✓\n\n<Callout type="tip">x</Callout>';
  assert.equal(InkForge.decodeHandoff(InkForge.encodeHandoff(doc)), doc);
  assert.equal(InkForge.decodeHandoff('%%%bad'), null);
});

check('PWA shell: viewport-fit, install metas, manifest, safe-area, SW', () => {
  const index = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(index, /viewport-fit=cover/);
  assert.match(index, /name="mobile-web-app-capable" content="yes"/);
  assert.match(index, /name="apple-mobile-web-app-capable" content="yes"/);
  assert.match(index, /rel="manifest"/);
  assert.match(index, /rel="apple-touch-icon"/);
  const manifest = JSON.parse(readFileSync(new URL('../manifest.webmanifest', import.meta.url), 'utf8'));
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.start_url, './');
  assert.ok(manifest.icons.some((i) => i.sizes === '192x192'));
  assert.ok(manifest.icons.some((i) => i.sizes === '512x512'));
  const css = readFileSync(new URL('../styles/inkforge.css', import.meta.url), 'utf8');
  for (const inset of ['top', 'right', 'bottom', 'left']) assert.match(css, new RegExp('safe-area-inset-' + inset));
  const sw = readFileSync(new URL('../service-worker.js', import.meta.url), 'utf8');
  assert.match(sw, /markdown-studio-shell-v19/);
  assert.match(sw, /manifest\.webmanifest/);
});

check('design v2: dark soft-green default, flat canvas, no nested boxes', () => {
  const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  assert.match(app, /value: 'emerald', label: 'Emerald' \},\n    \{ value: 'sky'/); // emerald is default preset
  assert.match(app, /designV2/); // one-time migration, settings stay editable after
  const css = readFileSync(new URL('../styles/inkforge.css', import.meta.url), 'utf8');
  const v2 = css.split('DESIGN OVERHAUL v2')[1];
  assert.ok(v2, 'overhaul layer present');
  assert.match(v2, /\.app-frame \{[\s\S]*?border-radius: 0/);
  assert.match(v2, /\.pane \{[\s\S]*?box-shadow: none/);
  assert.match(v2, /\.preview-sheet \{[\s\S]*?border: 0/);
  assert.match(v2, /@media \(max-width: 760px\)/);
  assert.match(v2, /font-size: 16px/); // phone editor, no iOS zoom
  assert.doesNotMatch(v2, /#0ea5e9|#4f46e5|radial-gradient/); // no sky/indigo dirt
});

check('error states are honest, not dead/silent', () => {
  const sw2 = readFileSync(new URL('../service-worker.js', import.meta.url), 'utf8');
  assert.doesNotMatch(sw2, /cache\.addAll/); // one 404 must not kill precache
  assert.match(sw2, /response\.ok/); // error pages never cached as shell
  const auth = readFileSync(new URL('../js/auth.js', import.meta.url), 'utf8');
  assert.match(auth, /Sign in unavailable/);
  assert.match(auth, /notsetup/);
  assert.match(auth, /6000/); // session-check timeout -> guest fallback
  const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  assert.match(app, /Automatic disk sync failed\. /);
  assert.doesNotMatch(app, /disabled: props\.installed \|\| !props\.installSupported/);
});

console.log(`\n${passed}/15 InkForge checks passed`);
