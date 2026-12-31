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

check('allowlist has all 18 components', () => {
  assert.deepEqual(InkForge.COMPONENTS.map((c) => c.name),
    ['Callout', 'YouTube', 'Spotify', 'Tweet', 'CodePen', 'Mermaid', 'Image', 'Table', 'Calendar', 'Chart', 'Quiz', 'Calculator', 'Accordion', 'Steps', 'Badge', 'Progress', 'Timeline', 'Tabs']);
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
  assert.equal(visible.length, 17);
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
  assert.match(sw, /markdown-studio-shell-v62/);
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

check('perf: all head scripts deferred, palette synced with 18-component registry', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const tags = [...html.matchAll(/<script src="([^"]+)"([^>]*)><\/script>/g)];
  assert.equal(tags.length, 7); // supabase/auth chain is lazy (v2.3), not a src tag
  for (const [, src, attrs] of tags) assert.match(attrs, /defer/, src);
  const ink = readFileSync(new URL('../js/inkforge.js', import.meta.url), 'utf8');
  const names = [...ink.matchAll(/name: '([A-Za-z]+)', icon:/g)].map((m) => m[1]);
  assert.deepEqual(names.sort(), ['Accordion','Badge','Calculator','Calendar','Callout','Chart','CodePen','Image','Mermaid','Progress','Quiz','Spotify','Steps','Table','Tabs','Timeline','Tweet','YouTube']);
  for (const snippet of ['<Callout type="tip" title="Tip">', '<Chart type="bar" title="Scores" data="Java:80,Spring:90,Kafka:65" />', '<Quiz question="Which keyword creates a thread?" options="run|start|begin" answer="start" />', '<Progress label="Course progress" value="40" />', '<Badge label="Intermediate" tone="tip" />']) {
    assert.ok(ink.includes(snippet), snippet);
  }
});

check('design v2.1: phone content never overflows, quiet chrome', () => {
  const css = readFileSync(new URL('../styles/inkforge.css', import.meta.url), 'utf8');
  const v21 = css.split('v2.1 phone polish')[1];
  assert.ok(v21, 'v2.1 layer present');
  assert.match(v21, /\.markdown-body table \{[\s\S]*?overflow-x: auto/);
  assert.match(v21, /\.markdown-body img, \.markdown-body video, \.markdown-body iframe \{ max-width: 100%/);
  assert.match(v21, /status-cluster--hints \{ display: none/);
  assert.match(v21, /@media \(pointer: coarse\)[\s\S]*?min-height: 44px/);
  assert.match(v21, /orientation: landscape/);
  assert.doesNotMatch(v21, /radial-gradient|#0ea5e9|#4f46e5/);
});

check('v2.2 MDX edge cases: inline code, quoted >, relative image, steps/chart/frontmatter', () => {
  assert.equal(InkForge.transformMdx('Use `<Callout>x</Callout>` inline'), 'Use `<Callout>x</Callout>` inline');
  assert.match(InkForge.transformMdx('<Badge label="a > b" />'), /a &gt; b/);
  assert.match(InkForge.transformMdx('<Image src="/images/d.png" alt="D" />'), /mdx-card--image/);
  assert.match(InkForge.toMarkdownSafe('<Image src="./d.png" alt="D" />'), /!\[D\]\(\.\/d\.png\)/);
  assert.doesNotMatch(InkForge.transformMdx('<Image src="//evil.example/x.png" alt="D" />'), /mdx-card--image/);
  assert.match(InkForge.transformMdx('<Steps>\n1.5 hours setup\n2. Ship\n</Steps>'), /1\.5 hours setup/);
  assert.match(InkForge.transformMdx('<Chart data="10:30:5,Java:80" />'), /10:30/);
  assert.deepEqual(InkForge.parseFrontmatter('---\ntags: [a, "b, c"]\n---\n# T').attributes.tags, ['a', 'b, c']);
  const fenced = InkForge.analyzeDocument('---\ntitle: T\nslug: t\nexcerpt: "A sufficiently long excerpt describing this post well."\ntags: [java]\ncover: "https://example.com/c.png"\n---\n# T\n```md\n![](x) [a]()\n# not a heading\n```', 't.md');
  assert.equal(fenced.ready, true, JSON.stringify(fenced.checks));
  assert.equal(fenced.headings.length, 1);
  const ink = readFileSync(new URL('../js/inkforge.js', import.meta.url), 'utf8');
  assert.match(ink, /renderGrid\(\); \/\/ hide\/show applies immediately/);
  assert.match(ink, /All components are hidden/);
  assert.match(ink, /Show all components/);
});

check('v2.3 lazy auth, MDX validity, comment/bare-image/title fixes', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(!html.includes('<script src="vendor/supabase.js"'));
  assert.match(html, /requestIdleCallback\(load/);
  assert.match(html, /params\.has\('code'\)/);
  assert.match(html, /property="og:title"/);
  const sw = readFileSync(new URL('../service-worker.js', import.meta.url), 'utf8');
  assert.match(sw, /markdown-studio-shell-v62/);
  assert.match(InkForge.transformMdx('<Image src="diagram.png" alt="D" />'), /mdx-card--image/);
  assert.equal(InkForge.transformMdx('<!-- <Callout>x</Callout> -->'), '<!-- <Callout>x</Callout> -->');
  assert.equal(InkForge.buildPortfolioExport('# **Bold** [Link](https://x.com) Title\n\npara', 'x.md').frontmatter.slug, 'bold-link-title');
  const bad = InkForge.analyzeDocument('<Image src="https://e.com/a.png" alt="" /> <Quiz options="a|b" answer="c" /> <Calendar date="2027-13-40" />', 'x.md');
  assert.ok(bad.checks.find((c) => c.id === 'alt' && !c.ok));
  assert.match(bad.checks.find((c) => c.id === 'mdx').hint, /Quiz answer not in options.*Calendar date/);
  assert.match(InkForge.transformMdx('<Chart data="Loss:-50,Gain:100" />'), /mdx-chart__bar--neg/);
  assert.match(InkForge.transformMdx('<Progress value="40.567" />'), /40\.6%/);
});

check('v2.4 settings repair: font-size/preview-theme/zen live, contrast, print, SW shell guard', () => {
  const css = readFileSync(new URL('../styles/inkforge.css', import.meta.url), 'utf8');
  const v24 = css.split('v2.4 settings/design repair')[1];
  assert.ok(v24, 'v2.4 layer present');
  assert.match(v24, /\.editor-textarea \{ font-size: var\(--editor-font-size/);
  assert.match(v24, /max\(16px, var\(--editor-font-size/);
  assert.match(v24, /preview-theme--midnight \{ background:/);
  assert.match(v24, /is-zen \.toolbar-shell/);
  assert.match(v24, /--on-accent: #04120c/);
  assert.match(v24, /forced-colors: active/);
  assert.match(v24, /@media print[\s\S]*?\.pane--editor/);
  const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  for (const row of ['Spellcheck', 'Typewriter mode', 'Paragraph focus', 'Word goal']) assert.ok(app.includes(row), row);
  assert.match(app, /meta\[name="theme-color"\]/);
  const sw = readFileSync(new URL('../service-worker.js', import.meta.url), 'utf8');
  assert.match(sw, /shellPath && !url\.search/);
  const bad = InkForge.analyzeDocument('<Chart data="Java:80,Java:90" /> <Progress value="140" /> <Calendar title="x" /> <Quiz question="q" options="only" /> <Steps></Steps>', 'x.md');
  assert.match(bad.checks.find((c) => c.id === 'mdx').hint, /Chart data.*Progress value.*Calendar date missing.*Quiz needs 2\+ options.*Steps body empty/);
  assert.match(InkForge.toMarkdownSafe('<Quiz question="q" options="a|b" answer="</details><script>x</script>" />'), /&lt;\/details&gt;/);
  assert.match(InkForge.toMarkdownSafe('<YouTube id="dQw4w9WgXcQ" title="a]b" />'), /\[a\\\]b\]/);
});

check('v2.5 a11y/clipboard/hand-off: trap, honest copy, unclosed MDX, lean precache', () => {
  const ink = readFileSync(new URL('../js/inkforge.js', import.meta.url), 'utf8');
  assert.match(ink, /document\.addEventListener\('keydown', backdrop\._onKeydown, true\)/);
  assert.match(ink, /document\.body\.style\.overflow = 'hidden'/);
  assert.match(ink, /ok = document\.execCommand\('copy'\)/);
  assert.match(ink, /Copy failed/);
  assert.match(ink, /aria-pressed/);
  assert.match(ink, /payload\.length <= 750000/);
  assert.match(InkForge.transformMdx('<Progress label="Course" value="40" />'), /role="progressbar"[^>]*aria-valuenow="40"/);
  assert.match(InkForge.transformMdx('<Calculator />'), /aria-label="Divide"/);
  const unclosed = InkForge.analyzeDocument('<Callout type="tip">never closed', 'x.md');
  assert.match(unclosed.checks.find((c) => c.id === 'mdx').hint, /Unclosed <Callout>/);
  const stray = InkForge.analyzeDocument('text </Steps>', 'x.md');
  assert.match(stray.checks.find((c) => c.id === 'mdx').hint, /Stray <\/Steps>/);
  const commented = InkForge.analyzeDocument('<!-- <Callout>x -->\n\n# T', 'x.md');
  assert.equal(commented.checks.find((c) => c.id === 'mdx').ok, true);
  const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  assert.match(app, /'aria-pressed': props\.active/);
  assert.match(app, /cloneElement\(controls, \{ 'aria-label': title \}\)/);
  assert.match(app, /role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Workspace settings'/);
  assert.match(app, /'aria-label': 'Markdown editor'/);
  assert.match(app, /role: item\.tone === 'error' \? 'alert'/);
  assert.match(app, /Replace the current document with the hand-off document/);
  const sw = readFileSync(new URL('../service-worker.js', import.meta.url), 'utf8');
  assert.ok(!sw.includes("'vendor/supabase.js'"), 'auth chain not precached');
  assert.ok(!sw.includes("'js/auth.js'"), 'auth.js not precached');
});

check('v2.6 embed hosts, builders, SW scope, calculator depth', () => {
  // Lookalike/substring hosts must not become embeds.
  assert.deepEqual(InkForge.collectEmbeds('<Spotify url="https://openXspotify.com/track/abc" />'), []);
  assert.deepEqual(InkForge.collectEmbeds('<YouTube url="https://evil.example/youtube.com/watch?v=dQw4w9WgXcQ" />'), []);
  assert.deepEqual(InkForge.collectEmbeds('<Tweet url="https://x.com/u/status/123abc" />'), []);
  assert.deepEqual(InkForge.collectEmbeds('<Spotify url="https://open.spotify.com@evil.example/track/abc" />'), []);
  assert.equal(InkForge.collectEmbeds('<Spotify url="https://open.spotify.com/track/abc?si=x" />').length, 1);
  assert.equal(InkForge.evaluateExpression('('.repeat(5000) + '1'), null);
  assert.equal(InkForge.evaluateExpression('-'.repeat(500) + '1'), null);
  assert.deepEqual(InkForge.visibleComponents('Quiz').length, 18);
  assert.equal(InkForge.parseFrontmatter('---\n__proto__: [x]\ntitle: T\n---\n# T').attributes.title, 'T');
  assert.equal({}.polluted, undefined);
  const badCover = InkForge.analyzeDocument('---\ntitle: T\nslug: t\nexcerpt: "A sufficiently long excerpt describing this post well."\ntags: [java]\ncover: "javascript:alert(1)"\n---\n# T\n\nText.', 't.md');
  assert.equal(badCover.checks.find((c) => c.id === 'cover').ok, false);
  const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  assert.match(app, /markdownDestination/);
  assert.match(app, /navigator\.clipboard\.writeText\(text\)\.catch\(fallbackCopy\)/);
  assert.match(app, /0x800, true\); \/\/ UTF-8 filename flag/);
  assert.match(app, /longestRun/);
  const sw = readFileSync(new URL('../service-worker.js', import.meta.url), 'utf8');
  assert.match(sw, /startsWith\('markdown-studio-shell-'\)/);
  assert.match(sw, /own\.match\('404\.html'\)/);
  const manifest = JSON.parse(readFileSync(new URL('../manifest.webmanifest', import.meta.url), 'utf8'));
  assert.ok(manifest.icons.some((i) => i.purpose === 'maskable'));
  assert.ok(!manifest.icons.some((i) => i.purpose === 'any maskable'));
});

check('v2.7 export CSS breakout, SW range/own-cache, size caps, backup validation', () => {
  const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  assert.match(app, /safeCustomCss/);
  assert.doesNotMatch(app, /replace\('<\/style>', '\\n' \+ themeCss/);
  assert.match(app, /file\.size > 10 \* 1024 \* 1024/);
  assert.match(app, /file\.size > 4 \* 1024 \* 1024/);
  assert.match(app, /file\.size > 16 \* 1024 \* 1024/);
  assert.match(app, /patch5NormalizeEditorFontSize\(state\.editorFontSize\)/);
  assert.match(app, /\['studio', 'paper', 'midnight', 'terminal'\]/);
  const sw = readFileSync(new URL('../service-worker.js', import.meta.url), 'utf8');
  assert.match(sw, /markdown-studio-shell-v62/);
  assert.match(sw, /headers\.has\('range'\)/);
  assert.doesNotMatch(sw, /caches\.match\(request\)/);
});

check('v2.8 scanner/export/search/SW: fence-in-component, depth, escaping, unicode', () => {
  // A code fence inside a component used to split it so it never rendered.
  assert.match(InkForge.transformMdx('<Callout title="T">\n```js\nconst a=1;\n```\n</Callout>'), /md-callout/);
  assert.match(InkForge.transformMdx('````\n```\n<Callout>hi</Callout>\n```\n````'), /<Callout>hi<\/Callout>/);
  assert.doesNotMatch(InkForge.transformMdx('\\<Callout>hi</Callout>'), /md-callout/);
  assert.doesNotMatch(InkForge.transformMdx('<div title="<Callout>">x</div>'), /md-callout/);
  assert.match(InkForge.transformMdx('`code\n\n<Callout>hi</Callout>\n\nmore`'), /md-callout/);
  let deep = 'x';
  for (let i = 0; i < 2000; i++) deep = '<Callout>' + deep + '</Callout>';
  assert.ok(InkForge.transformMdx(deep).length > 0); // no stack overflow
  assert.ok(InkForge.toMarkdownSafe(deep).includes('nested too deeply'));
  // Plain-text props cannot become Markdown/HTML structure in .md export.
  const md = InkForge.toMarkdownSafe('<Callout title="x**\n# Evil <script>alert(1)</script>">body</Callout>');
  assert.doesNotMatch(md, /^# Evil/m);
  assert.doesNotMatch(md, /<script>/);
  assert.match(InkForge.toMarkdownSafe('<Image src="/a.png)[evil](https://evil.example" alt="x" />'), /%29/);
  assert.match(InkForge.toMarkdownSafe('<Chart data="A|B:10,C:nope" />'), /A\\\|B \| 10/);
  assert.doesNotMatch(InkForge.toMarkdownSafe('import x from "y" --!> <script>alert(1)</script>'), /--!>/);
  // Export: slug normalised, unsafe cover dropped, fenced # is not title.
  const exp = InkForge.buildPortfolioExport('---\ntitle: Hi\nslug: ../../Evil Path\ncover: javascript:alert(1)\n---\n# Hi\n\nbody', 'x.md');
  assert.equal(exp.frontmatter.slug, 'evil-path');
  assert.equal(exp.frontmatter.cover, '');
  assert.equal(InkForge.buildPortfolioExport('```\n# Not Title\n```\n\nReal body text here.', 'note.md').frontmatter.title, 'note');
  // Nested invalid/unknown components fail the publish check.
  assert.equal(InkForge.analyzeDocument('<Callout><Evil>x</Evil></Callout>').checks.find((c) => c.id === 'unknown').ok, false);
  assert.equal(InkForge.analyzeDocument('<Callout><YouTube id="x" /></Callout>').checks.find((c) => c.id === 'mdx').ok, false);
  assert.equal(InkForge.decodeHandoff(Buffer.from([0xff, 0xfe]).toString('base64url')), null);
  const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  assert.match(app, /new RegExp\(escaped, 'giu'\)/); // unicode-safe search indices
  assert.match(app, /schemeProbe/);
  assert.match(app, /taskBoxes\[t\]\.setAttribute\('disabled', ''\)/);
  const auth = readFileSync(new URL('../js/auth.js', import.meta.url), 'utf8');
  assert.match(auth, /parsedAvatar\.username/);
  const sw = readFileSync(new URL('../service-worker.js', import.meta.url), 'utf8');
  assert.match(sw, /markdown-studio-shell-v62/);
  assert.match(sw, /htmlForAsset/);
  assert.match(sw, /status: 404/);
});

check('v2.9 preview-media/custom-css/backup/auth/publish safety', () => {
  const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  assert.match(app, /FORBID_ATTR: \['style', 'autoplay'\]/); // no fixed-overlay inline style from a doc
  assert.match(app, /referrerpolicy', 'no-referrer'/);
  assert.match(app, /patch4SafeCustomCss/);
  assert.match(app, /browser-backup-auto/); // boot restore cannot overwrite typing
  assert.match(app, /Replace the current document and settings with this backup/);
  assert.match(app, /var promptEvent = this\.deferredInstallPrompt;/); // install consume-once
  const auth = readFileSync(new URL('../js/auth.js', import.meta.url), 'utf8');
  assert.match(auth, /r\.role === 'member' \|\| r\.role === 'editor'/); // revoked row is not member
  assert.match(auth, /accessSeq/); // stale access check cannot overwrite a new account
  assert.match(auth, /Could not start sign-in/);
  assert.match(auth, /slot\.isConnected/);
  const index = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(index, /<noscript>/);
  assert.match(index, /inkforge-loading/);
  assert.match(index, /highlight-dark\.css/);
  // Publish check: unsafe raw HTML / script links / raw img alt.
  const base = '---\ntitle: T\nslug: t\nexcerpt: "A sufficiently long excerpt describing this post well."\ntags: [java]\ncover: /c.png\n---\n# T\n\n';
  assert.equal(InkForge.analyzeDocument(base + '<script>alert(1)</script>').checks.find((c) => c.id === 'safe').ok, false);
  assert.equal(InkForge.analyzeDocument(base + '[x](javascript:alert(1))').checks.find((c) => c.id === 'safe').ok, false);
  assert.equal(InkForge.analyzeDocument(base + '<div style="position:fixed;inset:0">x</div>').checks.find((c) => c.id === 'safe').ok, false);
  assert.equal(InkForge.analyzeDocument(base + '```html\n<script>x</script>\n```').checks.find((c) => c.id === 'safe').ok, true);
  assert.equal(InkForge.analyzeDocument(base + '<img src="/x.png">').checks.find((c) => c.id === 'alt').ok, false);
  // Preview list caps (export keeps all).
  const steps = '<Steps>\n' + Array.from({ length: 500 }, (_, i) => 'Step ' + i).join('\n') + '\n</Steps>';
  assert.match(InkForge.transformMdx(steps), /\+300 more steps/);
  assert.ok(InkForge.toMarkdownSafe(steps).includes('Step 499'));
  const quiz = '<Quiz question="Q" options="' + Array.from({ length: 300 }, (_, i) => 'o' + i).join('|') + '" answer="o1" />';
  assert.match(InkForge.transformMdx(quiz), /\+100 more options/);
});

check('v3.0 class-redress/custom-css-url/proto-maps/frontmatter/hindi-slug/entity-scheme', () => {
  const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  // Raw chrome classes in a doc must not become fixed overlays; id/name stripped.
  assert.match(app, /modal-\|command-\|inkforge-/);
  assert.match(app, /node\.removeAttribute\('id'\)/);
  assert.match(app, /node\.removeAttribute\('name'\)/);
  // Custom CSS: external url() stripped like @import.
  assert.match(app, /url\("data:,"\).*custom|data:,/);
  assert.ok(app.includes('(?:https?:)?'));
  // Prototype-safe maps + mermaid cap + previewTheme boot validation.
  assert.match(app, /var nodes = Object\.create\(null\)/);
  assert.match(app, /var seen = Object\.create\(null\)/);
  assert.match(app, /lines\.length > 400/);
  assert.match(app, /indexOf\(persisted\.previewTheme\)/);
  const auth = readFileSync(new URL('../js/auth.js', import.meta.url), 'utf8');
  assert.match(auth, /lastRenderKey/); // token refresh must not drop focus
  assert.match(auth, /aria-expanded/);
  const sw = readFileSync(new URL('../service-worker.js', import.meta.url), 'utf8');
  assert.match(sw, /markdown-studio-shell-v62/);
  // Empty frontmatter is frontmatter, not body text.
  assert.equal(InkForge.parseFrontmatter('---\n---\n# Hi').hasFrontmatter, true);
  assert.equal(InkForge.parseFrontmatter('---\n---\n# Hi').body, '# Hi');
  // Quoted-title export->import round-trip is stable (no backslash growth).
  const out = InkForge.buildPortfolioExport('# T "quoted" title\n\nPara text here for excerpt length ok yes indeed more words here.', 'x.md');
  assert.equal(InkForge.buildPortfolioExport(out.mdx, 'x.md').frontmatter.title, 'T "quoted" title');
  assert.equal(InkForge.parseFrontmatter("---\ntitle: 'it''s'\n---\nbody").attributes.title, "it's");
  // Hindi titles slugify to Hindi, not a colliding 'untitled'.
  assert.equal(InkForge.slugify('गोकुल सारस्वत नोट्स'), 'गोकुल-सारस्वत-नोट्स');
  assert.equal(InkForge.slugify('Café Über'), 'cafe-uber');
  assert.equal(InkForge.buildPortfolioExport('# गोकुल नोट्स\n\nपैराग्राफ यहाँ है।', 'x.md').fileNameMdx, 'गोकुल-नोट्स.mdx');
  // Entity-encoded script schemes fail the publish check; legit entities pass.
  const base = '# T\n\n## H\n\n';
  assert.equal(InkForge.analyzeDocument(base + '[x](&#106;avascript:alert(1))').checks.find((c) => c.id === 'safe').ok, false);
  assert.equal(InkForge.analyzeDocument(base + '<a href="jav&#x09;ascript:alert(1)">y</a>').checks.find((c) => c.id === 'safe').ok, false);
  assert.equal(InkForge.analyzeDocument(base + '[x](https://example.com/?a=1&#38;b=2)').checks.find((c) => c.id === 'safe').ok, true);
  // Callout type whitespace consistent between preview and .md export.
  assert.ok(InkForge.toMarkdownSafe('<Callout type=" tip ">hi</Callout>').includes('[!TIP]'));
});



check('v3.1 slug/excerpt caps, embed id caps, publish-check gaps, anchor ids, SW precache guard', () => {
  // Long H1 slug must fit a filename; excerpt/tags bounded in export.
  const long = InkForge.buildPortfolioExport('# ' + 'word '.repeat(80) + '\n\nBody.', 'x.md');
  assert.ok(long.fileNameMdx.length <= 84, long.fileNameMdx);
  assert.ok(!long.frontmatter.slug.endsWith('-'));
  assert.equal(InkForge.buildPortfolioExport('---\ntitle: T\nexcerpt: ' + 'x'.repeat(5000) + '\n---\nbody', 'x.md').frontmatter.excerpt.length, 300);
  // Oversized embed ids/users are not embeds.
  assert.deepEqual(InkForge.collectEmbeds('<Tweet id="' + '1'.repeat(5000) + '" />'), []);
  assert.deepEqual(InkForge.collectEmbeds('<CodePen user="' + 'a'.repeat(300) + '" slug="b" />'), []);
  assert.equal(InkForge.collectEmbeds('<Tweet id="1234567890" />').length, 1);
  // Escaped quote in inline-array frontmatter keeps following items.
  assert.deepEqual(InkForge.parseFrontmatter('---\ntags: ["a\\"b", c]\n---\nx').attributes.tags, ['a"b', 'c']);
  // Publish check: reference image without alt, angle-empty link, svg data link.
  const base = '# T\n\n## H\n\n';
  assert.equal(InkForge.analyzeDocument(base + '![][i]\n\n[i]: https://e.com/a.png').checks.find((c) => c.id === 'alt').ok, false);
  assert.equal(InkForge.analyzeDocument(base + '[x](<>)').checks.find((c) => c.id === 'links').ok, false);
  assert.equal(InkForge.analyzeDocument(base + '[x](data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=)').checks.find((c) => c.id === 'safe').ok, false);
  // Exponent chart/progress values: preview and publish check agree.
  assert.equal(InkForge.analyzeDocument('<Chart data="A:1e3,B:2" /> <Progress value="1e2" />').checks.find((c) => c.id === 'mdx').ok, true);
  const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  assert.match(app, /inkforge-doc-/); // prefixed ids: anchors work, no lookup hijack
  assert.match(app, /\\p\{L\}\\p\{N\}\\p\{M\}/); // Hindi matras survive heading slugs
  assert.match(app, /r\.id === id/); // recents deduped by id
  const ink = readFileSync(new URL('../js/inkforge.js', import.meta.url), 'utf8');
  assert.match(ink, /previousFocus\.focus\(\)/); // fallback copy restores focus
  const sw = readFileSync(new URL('../service-worker.js', import.meta.url), 'utf8');
  assert.match(sw, /markdown-studio-shell-v62/);
  assert.doesNotMatch(sw, /cache\.add\(/); // precache validates content-type
});

check('v3.2 auth/SW/stats guards', () => {
  const auth = readFileSync(new URL('../js/auth.js', import.meta.url), 'utf8');
  assert.doesNotMatch(auth, /get\('error_description'\) \|\|/); // crafted text never shown verbatim
  assert.match(auth, /AUTH_ERROR_TEXT/);
  assert.match(auth, /access_token/); // hash token leftovers stripped
  assert.match(auth, /eventSessionSeen/); // timeout cannot overwrite a delivered session
  assert.match(auth, /withTimeout\(client\.from/); // bounded access check
  assert.match(auth, /identities\.map/); // every identity row, not first-per-provider
  const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  assert.match(app, /\\p\{L\}\\p\{N\}\\p\{M\}_/); // Hindi words count whole
  assert.match(app, /isNaN\(date\.getTime\(\)\)/); // invalid stored dates not rendered raw
  const sw = readFileSync(new URL('../service-worker.js', import.meta.url), 'utf8');
  assert.match(sw, /markdown-studio-shell-v62/);
  assert.match(sw, /registration\.scope/); // shell path is exact scope, not any folder
  assert.doesNotMatch(sw, /pathname\.endsWith\('\/'\)/);
  assert.match(sw, /!url\.search/); // query variants cannot poison the asset cache
});

check('v3.3 publish/sanitizer/auth/SW guards', () => {
  const base = '# T\n\n## H\n\n';
  // Reference definitions, autolinks, xlink:href/formaction script links.
  for (const doc of ['[x][a]\n\n[a]: javascript:alert(1)', '[x][a]\n\n[a]: &#106;avascript:alert(1)',
      '<javascript:alert(1)>', '<svg><a xlink:href="javascript:alert(1)">x</a></svg>',
      '<button formaction="javascript:alert(1)">x</button>']) {
    assert.equal(InkForge.analyzeDocument(base + doc).checks.find((c) => c.id === 'safe').ok, false, doc);
  }
  assert.equal(InkForge.analyzeDocument(base + '[x][a]\n\n[a]: https://e.com').checks.find((c) => c.id === 'safe').ok, true);
  // URL-form embed ids capped like the prop forms were in v3.1.
  assert.deepEqual(InkForge.collectEmbeds('<Spotify url="https://open.spotify.com/track/' + 'A'.repeat(500) + '" />'), []);
  assert.deepEqual(InkForge.collectEmbeds('<Tweet url="https://x.com/u/status/' + '1'.repeat(100) + '" />'), []);
  assert.equal(InkForge.collectEmbeds('<Spotify url="https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC" />').length, 1);
  // Calendar years below 100 are real dates; title/category bounded.
  assert.ok(!InkForge.transformMdx('<Calendar date="0099-01-15" />').includes('not a real date'));
  assert.equal(InkForge.buildPortfolioExport('---\ntitle: "' + 'T'.repeat(5000) + '"\n---\n# x', 'x.md').frontmatter.title.length, 300);
  const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  assert.match(app, /decodeURIComponent\(frag\)/); // Hindi anchors resolve
  assert.match(app, /FORBID_TAGS: \['style', 'form', 'dialog'\]/);
  assert.match(app, /'tabindex', 'accesskey', 'autofocus', 'contenteditable', 'popover'/);
  assert.match(app, /Content-Security-Policy/); // exported HTML cannot run scripts
  const auth = readFileSync(new URL('../js/auth.js', import.meta.url), 'utf8');
  assert.match(auth, /localhost\|local\|internal/); // private avatar hosts rejected
  assert.match(auth, /previousUserId/); // account switch reloads access
  const sw = readFileSync(new URL('../service-worker.js', import.meta.url), 'utf8');
  assert.match(sw, /markdown-studio-shell-v62/);
  assert.match(sw, /shell precache failed/); // failed shell keeps old SW/cache
  assert.match(sw, /Promise\.allSettled/); // activate claims despite delete failure
  assert.match(sw, /!response\.redirected/); // redirected responses never cached
});

check('v3.4 settings/snapshot/css/mermaid/parity/SW/print guards', () => {
  const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  // Corrupt stored settings ('null'/string/array) crashed mount via patch5/6/7 readers.
  assert.equal((app.match(/return readStoredSettings\(\);/g) || []).length, 4);
  assert.match(app, /typeof item\.markdown !== 'string'/); // null snapshot rows
  assert.match(app, /budget = 2000000/); // snapshot total cap
  assert.match(app, /@blocked-import/); // escaped @\\69mport
  assert.match(app, /image-set\|cross-fade/); // bare-string URL fetch
  assert.match(app, /levelIndex/); // mermaid RL/BT sparse levels
  assert.match(app, /MAX_RECENT_SNAPSHOT_CHARS \? entry\.markdown : null/);
  const sw = readFileSync(new URL('../service-worker.js', import.meta.url), 'utf8');
  assert.match(sw, /markdown-studio-shell-v62/);
  assert.match(sw, /critical\.every/); // index-only precache must not activate
  const auth = readFileSync(new URL('../js/auth.js', import.meta.url), 'utf8');
  assert.match(auth, /withTimeout\(client\.auth\.getUserIdentities\(\), 8000\)/);
  const css = readFileSync(new URL('../styles/inkforge.css', import.meta.url), 'utf8');
  assert.match(css, /preview-theme--midnight[\s\S]*?@media print|@media print[\s\S]*?\.mds-auth-backdrop/);
  // Renderer parity: +40. Progress, 5./1e3 Chart all render via Number().
  assert.ok(InkForge.analyzeDocument('# T\n\n<Progress value="+40." />', 'x.md').checks.find((c) => c.id === 'mdx').ok);
  assert.ok(InkForge.analyzeDocument('# T\n\n<Chart data="A:5." />', 'x.md').checks.find((c) => c.id === 'mdx').ok);
  assert.ok(InkForge.analyzeDocument('# T\n\n<Chart data="A:1e3" />', 'x.md').checks.find((c) => c.id === 'mdx').ok);
  // Export caps never leave a lone surrogate; slug respects byte limit.
  const out = InkForge.buildPortfolioExport('---\ntitle: "' + 'x'.repeat(299) + '\u{1F600}y"\n---\n# T', 'x.md');
  assert.doesNotMatch(out.frontmatter.title, /[\uD800-\uDBFF]$/);
  assert.ok(unescape(encodeURIComponent(InkForge.slugify('\u{1D518}'.repeat(100)))).length <= 200);
});

check('v3.5 SW/auth-return/handoff/image-host/spotify-intl/dialog-race guards', () => {
  const sw = readFileSync(new URL('../service-worker.js', import.meta.url), 'utf8');
  assert.match(sw, /markdown-studio-shell-v62/);
  assert.match(sw, /response\.status >= 500/); // 5xx shell falls back to cached shell
  assert.match(sw, /scopePath \+ '404\.html'/); // direct 404.html is 200, unknown is 404
  assert.match(sw, /!isPage \|\| \/text/); // precached pages must be HTML
  const index = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(index, /hashParams\.has/); // implicit-flow hash return loads auth now, not at idle
  const ink = readFileSync(new URL('../js/inkforge.js', import.meta.url), 'utf8');
  assert.match(ink, /split\('#'\)\[0\]\.split\('\?'\)/); // hand-off link carries no OAuth query
  assert.match(ink, /importHandledFor = null/); // same hand-off link can be pasted again
  // Spotify intl- locale URLs validate in platform; InkForge must render them.
  assert.equal(InkForge.collectEmbeds('<Spotify url="https://open.spotify.com/intl-en/track/4uLU6hMCjMI75M1A2tKUQC" />').length, 1);
  // Private/intranet image hosts and encoded-separator relative paths are not embeds.
  for (const src of ['https://127.0.0.1/x.png', 'https://router.lan/x.png', 'https://[::1]/x.png',
      '/%2f%2fevil.example/x.png', 'images/../secret.png', '../secret.png'])
    assert.deepEqual(InkForge.collectEmbeds(`<Image src="${src}" alt="x" />`), [], src);
  assert.equal(InkForge.collectEmbeds('<Image src="./diagram.png" alt="x" />').length, 1);
  assert.equal(InkForge.collectEmbeds('<Image src="/images/diagram.png" alt="x" />').length, 1);
  const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  assert.match(app, /dialogFileToken/); // slow file read cannot patch a reopened dialog
  const css = readFileSync(new URL('../styles/inkforge.css', import.meta.url), 'utf8');
  assert.match(css, /\.selection-toolbar button, \.utility-tab \{ min-height: 44px/);
});



check('v3.6 image-host completeness, preview caps, export fidelity, SW v36', () => {
  const sw = readFileSync(new URL('../service-worker.js', import.meta.url), 'utf8');
  assert.match(sw, /markdown-studio-shell-v62/);
  // Single-label/.home/.corp/.intranet/TEST-NET image hosts probe LAN DNS
  // exactly like the .lan forms v3.5 rejected.
  for (const src of ['https://nas/x.png', 'https://box.home/x.png', 'https://box.corp/x.png',
      'https://box.intranet/x.png', 'https://192.0.2.1/x.png', 'https://198.51.100.1/x.png'])
    assert.deepEqual(InkForge.collectEmbeds(`<Image src="${src}" alt="x" />`), [], src);
  assert.equal(InkForge.collectEmbeds('<Image src="https://example.com/x.png" alt="x" />').length, 1);
  // Preview display caps: huge label/option/source cannot build mega-nodes.
  assert.ok(InkForge.transformMdx('<Chart data="' + 'x'.repeat(100000) + ':1" />').length < 2000);
  assert.ok(InkForge.transformMdx('<Quiz question="q" options="' + 'x'.repeat(100000) + '|b" />').length < 3000);
  assert.ok(InkForge.transformMdx('<Mermaid>' + 'x\n'.repeat(50000) + '</Mermaid>').length < 6000);
  assert.match(InkForge.transformMdx('<Image src="https://example.com/x.png" alt="x" />'), /referrerpolicy="no-referrer"/);
  // Leading indented code survives portfolio export; blank lines still go.
  assert.match(InkForge.buildPortfolioExport('    code line\n    more', 'x.md').mdx, /---\n {4}code line/);
  assert.match(InkForge.buildPortfolioExport('\n\n# T', 'x.md').mdx, /---\n# T/);
  // Extra frontmatter values are capped like known fields.
  const out = InkForge.buildPortfolioExport('---\ntitle: T\ndescription: ' + 'x'.repeat(5000) + '\n---\n\n# T', 'x.md');
  assert.equal(out.frontmatter.description.length, 1000);
  // Empty reference definition is a dead link too.
  assert.equal(InkForge.analyzeDocument('# T\n\n[a][b]\n\n[b]: <>', 'x.md').checks.find((c) => c.id === 'links').ok, false);
  const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  assert.match(app, /printWindow\.closed/); // closed print window ends quietly
});

check('v3.7 v6 image hosts, embed variants, block scalars, decimal parity, SW v37', () => {
  const sw = readFileSync(new URL('../service-worker.js', import.meta.url), 'utf8');
  assert.match(sw, /markdown-studio-shell-v62/);
  assert.match(sw, /only-if-cached/);
  assert.match(sw, /cached && !url\.search/); // ?v= variant never gets stale canonical
  // Public v6 images render; special-use v6 / port 0 / reserved TLDs do not.
  assert.equal(InkForge.collectEmbeds('<Image src="https://[2606:4700:4700::1111]/a.png" />').length, 1);
  for (const src of ['https://[fec0::1]/a.png', 'https://[2001:2::1]/a.png',
      'https://[2002:7f00:1::]/a.png', 'https://[64:ff9b:1::7f00:1]/a.png',
      'https://example.com:0/a.png', 'https://box.test/a.png'])
    assert.deepEqual(InkForge.collectEmbeds(`<Image src="${src}" />`), [], src);
  // Real share-link forms render instead of placeholdering.
  for (const [name, url] of [['YouTube', 'https://www.youtube.com/watch?time_continue=1&v=dQw4w9WgXcQ'],
      ['YouTube', 'https://music.youtube.com/watch?v=dQw4w9WgXcQ'],
      ['YouTube', 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ'],
      ['Spotify', 'https://open.spotify.com/embed/track/abc123'],
      ['Tweet', 'https://www.x.com/u/status/123'],
      ['CodePen', 'https://codepen.io/u/full/AbCdEf']])
    assert.equal(InkForge.collectEmbeds(`<${name} url="${url}" />`).length, 1, url);
  assert.deepEqual(InkForge.collectEmbeds('<YouTube url="https://youtube.com.evil.example/watch?v=dQw4w9WgXcQ" />'), []);
  // YAML folded/literal block scalars keep their text.
  assert.equal(InkForge.parseFrontmatter('---\nexcerpt: >\n  folded text\n  more\n---\nx').attributes.excerpt, 'folded text more');
  assert.equal(InkForge.parseFrontmatter('---\nnote: |\n  line1\n  line2\n---\nx').attributes.note, 'line1\nline2');
  // Preview/publish decimal parity: hex is not a chart/progress value.
  assert.ok(!InkForge.transformMdx('<Chart data="A:0x10" />').includes('>16<'));
  assert.match(InkForge.transformMdx('<Progress value="0x10" />'), /aria-valuenow="0"/);
  // Leading C0-control entity is stripped by browsers before navigating.
  assert.equal(InkForge.analyzeDocument('# T\n[x](&#14;javascript:alert)').checks.find((c) => c.id === 'safe').ok, false);
  const auth = readFileSync(new URL('../js/auth.js', import.meta.url), 'utf8');
  assert.match(auth, /home\\\.arpa\|lan\|home\|corp\|intranet/); // avatar guard parity
});

check('v3.8 data-comma schemes, dead/reserved image hosts, relative escapes, publish caps, SW v40', () => {
  const safe = (b) => InkForge.analyzeDocument('# T\n\n' + b).checks.find((c) => c.id === 'safe').ok;
  // Plain data: URLs use a comma, not ; or : — all four forms passed.
  for (const b of ['[x](data:text/html,<h1>hi</h1>)', '[x](data:image/svg+xml,<svg></svg>)',
      '[a]: data:text/html,<h1>hi</h1>', '<a href="data:text/html,<b>x</b>">x</a>'])
    assert.equal(safe(b), false, b);
  assert.equal(safe('[x](https://example.com/)'), true);
  // .onion reserved, 254-char / underscore / hyphen-edge hosts dead.
  for (const src of ['https://x.onion/a.png', 'https://exa_mple.com/a.png',
      'https://-bad-.example.com/a.png',
      'https://' + 'a'.repeat(63) + '.' + 'b'.repeat(63) + '.' + 'c'.repeat(63) + '.' + 'd'.repeat(62) + '/a.png',
      '/images/..%3b/secret.png', '/%252f%252fevil.example/a.png', '/images/..%252fsecret.png'])
    assert.deepEqual(InkForge.collectEmbeds(`<Image src="${src}" alt="x" />`), [], src);
  assert.equal(InkForge.collectEmbeds('<Image src="/images/diagram.png" alt="x" />').length, 1);
  // Publish caps match the platform registry (Chart 50, Quiz 12, Steps 100).
  const mdx = (b) => InkForge.analyzeDocument('# T\n\n' + b).checks.find((c) => c.id === 'mdx').ok;
  assert.equal(mdx('<Chart data="' + Array.from({ length: 51 }, (_, i) => 'L' + i + ':' + i).join(',') + '" />'), false);
  assert.equal(mdx('<Quiz question="q" options="' + Array.from({ length: 13 }, (_, i) => 'o' + i).join('|') + '" answer="o1" />'), false);
  assert.equal(mdx('<Steps>' + Array.from({ length: 101 }, (_, i) => 's' + i).join('\n') + '</Steps>'), false);
  assert.equal(mdx('<Mermaid>' + Array.from({ length: 201 }, () => 'A-->B').join('\n') + '</Mermaid>'), false);
  // Embed title/alt capped in the export, not just the preview card.
  const ex = InkForge.buildPortfolioExport('# T\n\n<YouTube id="dQw4w9WgXcQ" title="' + 'x'.repeat(5000) + '" />');
  assert.ok(ex.embeds[0].title.length <= 201);
  const auth = readFileSync(new URL('../js/auth.js', import.meta.url), 'utf8');
  assert.match(auth, /fe\[c-f\]/); // fec0 site-local avatar hosts
  assert.match(auth, /test\|onion/);
});

check('Tabs component preview/export/publish cap', () => {
  const src = '# T\n\n<Tabs title="Install">\nmacOS :: brew install java\nLinux :: apt install default-jdk\n</Tabs>';
  const html = InkForge.transformMdx(src);
  assert.match(html, /macOS/); assert.match(html, /brew install java/);
  const ex = InkForge.buildPortfolioExport(src);
  assert.match(ex.markdown, /\*\*macOS:\*\*/);
  const mdx = (b) => InkForge.analyzeDocument('# T\n\n' + b).checks.find((c) => c.id === 'mdx').ok;
  assert.equal(mdx('<Tabs>' + Array.from({ length: 13 }, (_, i) => 'T' + i + ' :: x').join('\n') + '</Tabs>'), false);
  assert.equal(mdx('<Tabs>A :: x</Tabs>'), true);
});


check('v3.9 palette search/favourites/recents/density + Tabs snippet parity, SW v40', () => {
  // Snippet byte-identical to platform registry + portfolio admin.
  const tabs = InkForge.COMPONENTS.find((c) => c.name === 'Tabs');
  assert.equal(tabs.snippet, '<Tabs title="Install">\nmacOS :: brew install java\nLinux :: sudo apt install default-jdk\n</Tabs>');
  assert.equal(InkForge.searchComponents('').length, 18);
  assert.equal(InkForge.searchComponents('tabs')[0].name, 'Tabs');
  assert.deepEqual(InkForge.searchComponents('tab panel').map((c) => c.name), ['Tabs']);
  assert.ok(InkForge.searchComponents('video').some((c) => c.name === 'YouTube'));
  assert.deepEqual(InkForge.searchComponents('no-such-thing'), []);
  const ordered = InkForge.orderComponents({ hidden: ['Badge', 'Evil'], favourites: ['Quiz', 'Quiz'], recents: ['Chart', 'Quiz'] });
  assert.deepEqual(ordered.slice(0, 2).map((c) => c.name), ['Quiz', 'Chart']);
  assert.equal(ordered.length, 17);
  assert.equal(InkForge.orderComponents({ hidden: 'Badge' }).length, 18);
  const ink = readFileSync(new URL('../js/inkforge.js', import.meta.url), 'utf8');
  assert.match(ink, /inkforge\.palette\.favourites/);
  assert.match(ink, /inkforge\.palette\.recents/);
  assert.match(ink, /inkforge\.palette\.density/);
  const css = readFileSync(new URL('../styles/inkforge.css', import.meta.url), 'utf8');
  const v39 = css.split('v3.9 palette')[1];
  assert.ok(v39, 'v3.9 layer present');
  assert.match(v39, /\.inkforge-insert-star[\s\S]*?width: 44px/);
  assert.match(v39, /@media \(max-width: 760px\)[\s\S]*?font-size: 16px/);
  assert.doesNotMatch(v39, /radial-gradient|#0ea5e9|#4f46e5/);
});

check('v4.0 category chips, copy snippet, document insights, SW v41', () => {
  assert.deepEqual(InkForge.COMPONENT_CATEGORIES.map((c) => c.id),
    ['all', 'media', 'structure', 'learn', 'interactive']);
  // Every component in exactly one non-all category; counts add to 18.
  const counts = ['media', 'structure', 'learn', 'interactive']
    .map((c) => InkForge.filterComponents(InkForge.COMPONENTS, c).length);
  assert.deepEqual(counts, [6, 7, 4, 1]);
  assert.equal(counts.reduce((a, b) => a + b, 0), 18);
  assert.equal(InkForge.filterComponents(InkForge.COMPONENTS, 'all').length, 18);
  assert.equal(InkForge.filterComponents(null, 'media').length, 0);
  assert.equal(InkForge.componentCategory('Nope'), 'structure');
  const ins = InkForge.documentInsights(
    '---\ntitle: not body words here\n---\n# Hi\n\nhello world [x](https://e.com) ![a](i.png)\n' +
    '- [x] done\n- [ ] todo\n```js\n# not a heading [y](z)\n```\n<Callout>hi</Callout>');
  assert.equal(ins.headings, 1); assert.equal(ins.links, 1); assert.equal(ins.images, 1);
  assert.equal(ins.codeBlocks, 1); assert.equal(ins.tasksDone, 1); assert.equal(ins.tasksTotal, 2);
  assert.equal(ins.components, 1); assert.ok(ins.readingMinutes >= 1);
  assert.deepEqual(InkForge.documentInsights('').words, 0);
  const ink = readFileSync(new URL('../js/inkforge.js', import.meta.url), 'utf8');
  assert.match(ink, /inkforge\.palette\.category/);
  assert.match(ink, /Copy .* snippet without inserting/);
  const css = readFileSync(new URL('../styles/inkforge.css', import.meta.url), 'utf8');
  const v40 = css.split('v4.0 category chips')[1];
  assert.ok(v40, 'v4.0 layer present');
  assert.match(v40, /\.inkforge-palette-chip[\s\S]*?min-height: 44px/);
  assert.match(v40, /overflow-x: auto/);
  assert.doesNotMatch(v40, /radial-gradient|#0ea5e9|#4f46e5/);
});

check('v4.1 insights summary + characters/sentences, SW v54', () => {
  const ins = InkForge.documentInsights('# Hi\n\nHello world. \u0928\u092e\u0938\u094d\u0924\u0947 \u0926\u0941\u0928\u093f\u092f\u093e\u0964 [x](https://e.com)');
  assert.ok(ins.characters > 10); assert.equal(ins.sentences, 2);
  const line = InkForge.formatInsightsSummary(ins, '  My   Post ');
  assert.match(line, /^My Post — \d+ words · ~1 min read · 1 headings · 1 links/);
  assert.equal(InkForge.formatInsightsSummary(null), '0 words · ~0 min read · 0 headings · 0 links · 0 images · 0 code blocks · 0 MDX components');
  assert.match(InkForge.formatInsightsSummary({ tasksDone: 1, tasksTotal: 2 }), /tasks 1\/2$/);
  const ink = readFileSync(new URL('../js/inkforge.js', import.meta.url), 'utf8');
  assert.match(ink, /Copy insights summary/);
  const sw = readFileSync(new URL('../service-worker.js', import.meta.url), 'utf8');
  assert.match(sw, /markdown-studio-shell-v62/);
});

check('v4.2 copy outline, SW v54', () => {
  assert.equal(InkForge.documentOutline('---\ntitle: x\n---\n# A\n\n## B  ##\n\n```\n# not heading\n```\n### C'), '- A\n  - B\n    - C');
  assert.equal(InkForge.documentOutline(null), '');
  assert.equal(InkForge.documentOutline('no headings'), '');
  const ink = readFileSync(new URL('../js/inkforge.js', import.meta.url), 'utf8');
  assert.match(ink, /Copy outline/);
  const sw = readFileSync(new URL('../service-worker.js', import.meta.url), 'utf8');
  assert.match(sw, /markdown-studio-shell-v62/);
});

check('v4.3 component inventory parity + copy action, SW v54', () => {
  const doc = '<Quiz question="q?" options="a|b" answer="a" />\n<Accordion title="t"><Callout>hi</Callout></Accordion>\n<Callout>again</Callout>\n```\n<Chart data="A:1" />\n```\n<Evil />';
  assert.deepEqual(InkForge.componentInventory(doc), [
    { name: 'Callout', count: 2 }, { name: 'Quiz', count: 1 }, { name: 'Accordion', count: 1 }]);
  assert.equal(InkForge.formatComponentInventory(doc), 'Callout \u00d72 \u00b7 Quiz \u00b7 Accordion');
  assert.deepEqual(InkForge.componentInventory(null), []);
  assert.equal(InkForge.COMPONENTS.length, 18);
  const ink = readFileSync(new URL('../js/inkforge.js', import.meta.url), 'utf8');
  assert.match(ink, /Copy component inventory/);
  const sw = readFileSync(new URL('../service-worker.js', import.meta.url), 'utf8');
  assert.match(sw, /markdown-studio-shell-v62/);
});

check('v4.4 link inventory parity + copy action, SW v54', () => {
  const doc = '---\ntitle: [x](https://fm.example)\n---\n[a](https://e.com) [again](https://e.com) ![pic](i.png "t") [b](/local)\n```\n[c](https://fence.example)\n```';
  assert.deepEqual(InkForge.linkInventory(doc), [
    { kind: 'link', label: 'a', url: 'https://e.com' },
    { kind: 'image', label: 'pic', url: 'i.png' },
    { kind: 'link', label: 'b', url: '/local' }]);
  assert.match(InkForge.formatLinkInventory(doc), /^- a — https:\/\/e\.com\n- image: pic — i\.png/m);
  assert.deepEqual(InkForge.linkInventory(null), []);
  const ink = readFileSync(new URL('../js/inkforge.js', import.meta.url), 'utf8');
  assert.match(ink, /Copy links list/);
  const sw = readFileSync(new URL('../service-worker.js', import.meta.url), 'utf8');
  assert.match(sw, /markdown-studio-shell-v62/);
});

check('v4.5 phone one-line toolbar, SW v54', () => {
  const css = readFileSync(new URL('../styles/inkforge.css', import.meta.url), 'utf8');
  const v45 = css.split('v4.5 phone-first toolbar')[1];
  assert.ok(v45, 'v4.5 layer present');
  assert.match(v45, /flex-wrap: nowrap; overflow-x: auto/);
  assert.match(v45, /\.toolbar-label \{ display: none; \}/);
  assert.match(v45, /min-height: 44px/);
  assert.match(v45, /prefers-reduced-motion/);
  const sw = readFileSync(new URL('../service-worker.js', import.meta.url), 'utf8');
  assert.match(sw, /markdown-studio-shell-v62/);
});

check('v5 MD/MDX mode + de-box phone layer, SW v54', () => {
  assert.equal(InkForge.docMode('post.mdx', ''), 'mdx');
  assert.equal(InkForge.docMode('post.md', '# hi'), 'md');
  assert.equal(InkForge.docMode('post.md', '<Callout>hi</Callout>'), 'mdx');
  assert.equal(InkForge.modeFileName('my post.md', 'mdx'), 'my post.mdx');
  assert.equal(InkForge.modeFileName('my post.mdx', 'md'), 'my post.md');
  assert.equal(InkForge.modeFileName('', 'md'), 'untitled.md');
  const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  assert.match(app, /inkforge-mode-toggle/);
  assert.match(app, /MDX needs sign-in/);
  const css = readFileSync(new URL('../styles/inkforge.css', import.meta.url), 'utf8');
  const v5 = css.split('v5 Ft redo layer')[1];
  assert.ok(v5); assert.match(v5, /brand-subtitle, .brand-meta \{ display: none; \}/);
  assert.match(v5, /inkforge-rise/); assert.match(v5, /prefers-reduced-motion/);
  const sw = readFileSync(new URL('../service-worker.js', import.meta.url), 'utf8');
  assert.match(sw, /markdown-studio-shell-v62/);
});

check('v5.1 adaptive phone write/preview + live header toggle, SW v54', () => {
  const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  const liveHeader = app.slice(app.lastIndexOf('renderHeader = function'));
  assert.match(liveHeader, /inkforge-mode-toggle/);
  assert.match(liveHeader, /inkforge-pane-toggle/);
  assert.match(app, /handlePaneTouchEnd/);
  const css = readFileSync(new URL('../styles/inkforge.css', import.meta.url), 'utf8');
  const v51 = css.split('v5.1 adaptive editor')[1];
  assert.ok(v51); assert.match(v51, /focus-editor .pane--preview \{ display: none/);
  assert.match(v51, /max-width: 1024px/);
  const sw = readFileSync(new URL('../service-worker.js', import.meta.url), 'utf8');
  assert.match(sw, /markdown-studio-shell-v62/);
});

check('v6 block editor split/move/join + live Blocks button, SW v54', () => {
  const doc = '---\ntitle: x\n---\n# Head\n\nPara one.\n\n```js\nconst a = 1;\n\nconst b = 2;\n```\n\n<Callout>hi</Callout>\n\n- [ ] task';
  const blocks = InkForge.splitBlocks(doc);
  assert.deepEqual(blocks.map((b) => b.kind), ['frontmatter', 'heading', 'text', 'code', 'component', 'task']);
  assert.match(blocks[3].text, /const b = 2/);
  const moved = InkForge.moveBlock(blocks, 2, 1);
  assert.equal(moved[1].text, 'Para one.');
  assert.deepEqual(InkForge.moveBlock(blocks, 0, 99), blocks);
  assert.match(InkForge.joinBlocks(moved), /Para one\.\n\n# Head/);
  assert.deepEqual(InkForge.splitBlocks(null), []);
  const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  assert.match(app.slice(app.lastIndexOf('renderHeader = function')), /key: 'blocks'/);
  const sw = readFileSync(new URL('../service-worker.js', import.meta.url), 'utf8');
  assert.match(sw, /markdown-studio-shell-v62/);
});


check('v6.1 Notion blocks: component/table intact, turn/duplicate/insert, truncation honest, swipe guarded, SW v54', () => {
  const doc = '# Head\nPara\n\n<Callout type="tip">\n\nInner **bold**\n\n</Callout>\n\n| A | B |\n| --- | --- |\n| 1 | 2 |\n\n- [ ] one\n- [x] two';
  const blocks = InkForge.splitBlocks(doc);
  assert.deepEqual(blocks.map((b) => b.kind), ['heading', 'text', 'component', 'table', 'task']);
  assert.match(blocks[2].text, /Inner/);
  assert.equal(InkForge.turnBlock('Hello world', 'heading'), '## Hello world');
  assert.equal(InkForge.turnBlock('## Hello', 'task'), '- [ ] Hello');
  assert.equal(InkForge.turnBlock('- [x] Done', 'text'), 'Done');
  assert.match(InkForge.turnBlock('a ``` b', 'code'), /^````/);
  assert.equal(InkForge.duplicateBlock(blocks, 0)[1].text, '# Head');
  assert.equal(InkForge.insertBlockAfter(blocks, 0, '<Badge label="x" />')[1].kind, 'component');
  assert.equal(InkForge.blocksTruncated(doc), false);
  assert.equal(InkForge.blocksTruncated('x'.repeat(2000001)), true);
  const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  assert.match(app, /handlePaneTouchCancel/);
  assert.match(app, /Math\.abs\(dy\) > 48/);
  const ink = readFileSync(new URL('../js/inkforge.js', import.meta.url), 'utf8');
  assert.match(ink, /Turn into/); assert.match(ink, /Duplicate block/);
  assert.match(ink, /Too large to apply safely/);
  const css = readFileSync(new URL('../styles/inkforge.css', import.meta.url), 'utf8');
  assert.match(css, /pane-single\.focus-preview \.pane--editor/);
  const sw = readFileSync(new URL('../service-worker.js', import.meta.url), 'utf8');
  assert.match(sw, /markdown-studio-shell-v62/);
});


check('Ft answers: InkForge name kept, login anyone, no Admin UI words, notifications minimal + bell', () => {
  const auth = readFileSync(new URL('../js/auth.js', import.meta.url), 'utf8');
  assert.match(auth, /Anyone can sign in/);
  assert.doesNotMatch(auth, /Studio admin|Access pending approval|Access not approved/);
  const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  assert.match(app, /inkforge_notifications/);
  assert.match(app, /key: 'notify'/);
  assert.match(app, /notifications default off\/minimal/);
});


check('Ft blog/languages/colours/offline: template+sync, 8 langs, 12 themes, offline pill', () => {
  assert.equal(InkForge.LANGUAGES.length, 8);
  assert.equal(InkForge.COLOUR_THEMES.length, 12);
  const tpl = InkForge.blogTemplate({ title: 'Mera Post', lang: 'hinglish', date: '2027-01-01' });
  assert.match(tpl, /lang: hinglish/); assert.match(tpl, /draft: true/); assert.match(tpl, /slug: mera-post/);
  assert.match(InkForge.ensureBlogFrontmatter('# Hello\n\nBody', 'hi'), /^---[\s\S]*lang: hi/);
  assert.equal(InkForge.ensureBlogFrontmatter('---\ntitle: x\nlang: en\ntype: blog\n---\nBody'), '---\ntitle: x\nlang: en\ntype: blog\n---\nBody');
  const ink = readFileSync(new URL('../js/inkforge.js', import.meta.url), 'utf8');
  assert.match(ink, /Blog sync: copy \.mdx \+ open Studio/);
  assert.doesNotMatch(ink, /Super Admin/);
  const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  for (const k of ['startBlogPost', 'cycleColourTheme', 'cycleLanguage', 'inkforge-offline-pill']) assert.match(app, new RegExp(k));
  const css = readFileSync(new URL('../styles/inkforge.css', import.meta.url), 'utf8');
  assert.equal((css.match(/html\[data-colour=/g) || []).length, 12);
});


check('Ft sync/SSO/backup/font/cursor/motion/offline-changeable, SW v54', () => {
  const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  for (const k of ['cyclePref', 'inkforge_font', 'inkforge_cursor', 'inkforge_motion', 'inkforge_offline_msg', 'Saved ✓', "key: 'backup'"]) assert.match(app, new RegExp(k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  const auth = readFileSync(new URL('../js/auth.js', import.meta.url), 'utf8');
  assert.match(auth, /One login everywhere/);
  assert.match(auth, /One account, linked everywhere/);
  const css = readFileSync(new URL('../styles/inkforge.css', import.meta.url), 'utf8');
  assert.match(css, /data-motion='crazy'/); assert.match(css, /update: slow/);
  assert.match(css, /content-visibility: auto/);
});


check('Ft shortcuts/print/top/skeleton + 3-pass audit (phone/tablet/laptop, motion, print)', () => {
  const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  for (const k of ["k === 'b'", "k === 'w'", "k === 'v'", "k === 'p'", "k === 't'", "key: 'print'", "key: 'top'"]) assert.ok(app.includes(k), k);
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /GS · InkForge/); assert.match(html, /blur\(/);
  const css = readFileSync(new URL('../styles/inkforge.css', import.meta.url), 'utf8');
  assert.doesNotMatch(css + app, /scroll-progress|reading-progress/);
  for (const bp of ['max-width: 760px', 'max-width: 1024px', 'min-width: 1281px']) assert.ok(css.includes(bp) || readFileSync(new URL('../styles/app.css', import.meta.url), 'utf8').includes(bp), bp);
  assert.match(css, /prefers-reduced-motion/); assert.match(css, /forced-colors/); assert.match(css, /@media print/);
});

check('responsive human-eye: tablet split survives hover, swipe guards, divider touch+keys, blocks no-zoom', () => {
  const app2 = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  assert.match(app2, /setPaneSingle/);
  assert.doesNotMatch(app2, /setActivePane = function \(pane\) \{\s*this\.setState\(\{ activePane:[^}]*paneSingle/);
  for (const k of ['selecting', "clientX < 24", "dir === 'rtl'", 'handleDividerKeyDown', 'onPointerDown: this.startDividerDrag', "role: 'separator'"]) assert.ok(app2.includes(k), k);
  const css2 = readFileSync(new URL('../styles/inkforge.css', import.meta.url), 'utf8');
  for (const k of ['overflow-x: clip', '.drag-divider { touch-action: none', '.inkforge-block__text, .inkforge-block__turn { font-size: 16px', 'overscroll-behavior-x: contain']) assert.ok(css2.includes(k), k);
});

check('human-eye: MD|MDX toggle truthful, laptop split stays, phone topbar fits', () => {
  const app3 = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  assert.match(app3, /docModeOverride/);
  assert.match(app3, /components stay in the file as plain text/);
  assert.match(app3, /paneSingle: window\.innerWidth <= 1024/);
  const css3 = readFileSync(new URL('../styles/inkforge.css', import.meta.url), 'utf8');
  assert.match(css3, /max-width: 430px/);
  assert.match(css3, /\.topbar-doc-copy \{ display: none; \}/);
  assert.match(css3, /min-width: 761px\) and \(max-width: 1180px\)/);
  const sw = readFileSync(new URL('../service-worker.js', import.meta.url), 'utf8');
  assert.match(sw, /markdown-studio-shell-v62/);
});


check('pre-paint prefs/lang RTL, Spotify artist, findbar search semantics, SW v56', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  for (const k of ['inkforge_colour', 'inkforge_font', 'inkforge_motion', "root.dir = lang === 'ar'"]) assert.ok(html.includes(k), k);
  const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  assert.match(app, /role: 'search', 'aria-label': 'Find and replace'/);
  assert.match(app, /enterKeyHint: 'search'/);
  const ink = readFileSync(new URL('../js/inkforge.js', import.meta.url), 'utf8');
  assert.match(ink, /episode\|show\|artist/);
  const sw = readFileSync(new URL('../service-worker.js', import.meta.url), 'utf8');
  assert.match(sw, /markdown-studio-shell-v62/);
});

check('human-eye next: touch block drag, slash fits phone, SW v57', () => {
  const ink = readFileSync(new URL('../js/inkforge.js', import.meta.url), 'utf8');
  for (const k of ["pointerType === 'mouse'", 'pointermove', 'is-drop-target', 'moveBlock(blocks, i, target)']) assert.ok(ink.includes(k), k);
  assert.doesNotMatch(ink, /touchstart.*row\.draggable = false/);
  const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  assert.match(app, /viewport \* 0\.62/);
  assert.match(app, /slash-menu__item\.is-active/);
  const css = readFileSync(new URL('../styles/inkforge.css', import.meta.url), 'utf8');
  assert.match(css, /\.slash-menu__list \{ max-height: min\(288px, 38dvh\)/);
  const sw = readFileSync(new URL('../service-worker.js', import.meta.url), 'utf8');
  assert.match(sw, /markdown-studio-shell-v62/);
});

check('human-eye next2: dvh frame/modals, phone writing height, findbar one line, SW v58', () => {
  const css = readFileSync(new URL('../styles/inkforge.css', import.meta.url), 'utf8');
  for (const k of ['height: calc(100dvh - 16px)', 'max-height: min(88dvh', '.workspace-wrap { padding-bottom: 0; }', '.findbar { flex-wrap: nowrap; overflow-x: auto;', '.selection-toolbar { flex-wrap: nowrap;']) assert.ok(css.includes(k), k);
  const sw = readFileSync(new URL('../service-worker.js', import.meta.url), 'utf8');
  assert.match(sw, /markdown-studio-shell-v62/);
});

check('human-eye next3: block lazy-boundary focus, swipe surfaces, typing shortcuts, SW v59', () => {
  const ink = readFileSync(new URL('../js/inkforge.js', import.meta.url), 'utf8');
  assert.ok(ink.includes('shown = Math.max(shown, i + 2); focusIndex = i + 1'));
  assert.ok(ink.includes('shown = Math.max(shown, to + 1); focusIndex = to'));
  const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  for (const k of ['.findbar, .selection-toolbar, .slash-menu', "k === 'p' && !typing", "k === 't' && !typing", "event.key === '?' && !typing"]) assert.ok(app.includes(k), k);
  const css = readFileSync(new URL('../styles/inkforge.css', import.meta.url), 'utf8');
  for (const k of ['.toolbar-panel--patch8 { max-height: min(66dvh', '.view-segment__btn, .toolbar-btn', '.toast-wrap { z-index: 130; }']) assert.ok(css.includes(k), k);
  const sw = readFileSync(new URL('../service-worker.js', import.meta.url), 'utf8');
  assert.match(sw, /markdown-studio-shell-v62/);
});


check('human-eye next4: divider RTL+aria truth, block drag cancel, shortcut fields, landscape dock, SW v60', () => {
  const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  for (const k of ["ratio = 100 - ratio", 'dirSign', "'aria-valuemin': 38", "'aria-valuemax': 74", "closest('.editor-textarea, .inkforge-block__text')"]) assert.ok(app.includes(k), k);
  const ink = readFileSync(new URL('../js/inkforge.js', import.meta.url), 'utf8');
  for (const k of ['function onCancel() { onUp(true); }', "addEventListener('mouseup', function () { row.draggable = false; })"]) assert.ok(ink.includes(k), k);
  const css = readFileSync(new URL('../styles/inkforge.css', import.meta.url), 'utf8');
  assert.match(css, /orientation: landscape\) and \(max-width: 1024px\)[\s\S]*\.inkforge-dock__label \{ display: none; \}/);
  const sw = readFileSync(new URL('../service-worker.js', import.meta.url), 'utf8');
  assert.match(sw, /markdown-studio-shell-v62/);
});

check('human-eye next5: Alt letters via code (macOS), Alt+T calm, dock notch-safe, SW v61', () => {
  const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  assert.ok((app.match(/Key\[A-Z\]/g) || []).length >= 3, 'code fallback in all Alt handlers');
  assert.match(app, /dataset\.motion === 'off'/);
  assert.match(app, /event\.key === '\?' && !typing && !event\.ctrlKey/);
  const css = readFileSync(new URL('../styles/inkforge.css', import.meta.url), 'utf8');
  assert.match(css, /100dvw - 24px - env\(safe-area-inset-left\)/);
  const sw = readFileSync(new URL('../service-worker.js', import.meta.url), 'utf8');
  assert.match(sw, /markdown-studio-shell-v62/);
});

check('human-eye next6: modal/repeat shortcut guard, block control focus, bell honesty, SW v62', () => {
  const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  for (const k of ['if (event.repeat) return', ".inkforge-backdrop, .modal-backdrop, .command-backdrop",
    "Notification.permission === 'denied'", 'docModeOverride: { mode: \'md\'',
    "String(next).trim().slice(0, 80) || 'Offline", "cfg[3].indexOf(v) < 0"]) assert.ok(app.includes(k), k);
  assert.doesNotMatch(app, /inkforge-offline-pill', role: 'status'/);
  const ink = readFileSync(new URL('../js/inkforge.js', import.meta.url), 'utf8');
  for (const k of ["focusKind = 'up'", "focusKind = 'turn'", "focusKind = 'kind'", 'is-rerender']) assert.ok(ink.includes(k), k);
  const css = readFileSync(new URL('../styles/inkforge.css', import.meta.url), 'utf8');
  assert.ok(css.includes('margin-inline-end: auto') && css.includes('border-inline-start'));
  const sw = readFileSync(new URL('../service-worker.js', import.meta.url), 'utf8');
  assert.match(sw, /markdown-studio-shell-v62/);
});

console.log(`\n${passed}/59 InkForge checks passed`);
