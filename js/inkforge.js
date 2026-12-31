/*
 * InkForge — MDX Atelier (display name; repo slug / appId `studio` unchanged).
 *
 * Safe MDX layer for the static React 16 + marked editor:
 * - Only allowlisted PascalCase components render, as static cards.
 * - Unknown JSX, import/export lines and expression props are never executed;
 *   they become labelled placeholders.
 * - No iframes / scripts are emitted. Embeds are link cards, so the existing
 *   DOMPurify pass in app.js remains the final sanitizer for preview HTML.
 * - Export-for-Portfolio builds .md (Markdown-safe) / .mdx + frontmatter JSON
 *   + embeds list for paste into the portfolio admin. No tokens, no network.
 */
(function (global) {
  'use strict';

  var DISPLAY_NAME = 'InkForge — MDX Atelier';
  var SHORT_NAME = 'InkForge';

  /* Sibling apps (five-app cross-links; canonical live URLs). */
  var APP_LINKS = [
    { id: 'portfolio', label: 'Portfolio', url: 'https://bestportofolio.vercel.app/' },
    { id: 'admin', label: 'Studio ✦', url: 'https://admin-eta-six-83.vercel.app/login' },
    { id: 'gspace', label: 'GSpace', url: 'https://g-space-mauve.vercel.app/' },
    { id: 'hub', label: 'G Mobilize', url: 'https://gokulmobilize.vercel.app/apps/' }
  ];

  var COMPONENTS = [
    { name: 'Callout', icon: '💡', label: 'Callout', description: 'Note / tip / warning box', snippet: '<Callout type="tip" title="Tip">\nWrite the callout text here.\n</Callout>' },
    { name: 'YouTube', icon: '▶', label: 'YouTube', description: 'Video embed card', snippet: '<YouTube id="dQw4w9WgXcQ" title="Video title" />' },
    { name: 'Spotify', icon: '♪', label: 'Spotify', description: 'Track / album / playlist / artist card', snippet: '<Spotify url="https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC" title="Track title" />' },
    { name: 'Tweet', icon: '𝕏', label: 'Tweet / X', description: 'Post embed card', snippet: '<Tweet url="https://x.com/user/status/1234567890" />' },
    { name: 'CodePen', icon: '⬢', label: 'CodePen', description: 'Pen embed card', snippet: '<CodePen url="https://codepen.io/user/pen/AbCdEf" title="Pen title" />' },
    { name: 'Mermaid', icon: '◇', label: 'Mermaid', description: 'Diagram source card', snippet: '<Mermaid title="Flow">\ngraph TD\n  A[Start] --> B[Done]\n</Mermaid>' },
    { name: 'Image', icon: '🖼', label: 'Image', description: 'Image with caption', snippet: '<Image src="https://example.com/image.png" alt="Describe the image" caption="Caption" />' },
    { name: 'Table', icon: '▦', label: 'Table', description: 'Captioned Markdown table', snippet: '<Table caption="Results">\n\n| Column | Value |\n| --- | --- |\n| Row | 1 |\n\n</Table>' },
    { name: 'Calendar', icon: '🗓', label: 'Calendar', description: 'Date / event card', snippet: '<Calendar date="2027-01-15" title="Event title" description="What happens" />' },
    { name: 'Chart', icon: '📊', label: 'Chart', description: 'Simple bar chart (Label:value, …)', snippet: '<Chart type="bar" title="Scores" data="Java:80,Spring:90,Kafka:65" />' },
    { name: 'Quiz', icon: '❓', label: 'Quiz', description: 'Question with options + answer', snippet: '<Quiz question="Which keyword creates a thread?" options="run|start|begin" answer="start" />' },
    { name: 'Calculator', icon: '🧮', label: 'Calculator', description: 'Interactive calculator card', snippet: '<Calculator title="Calculator" />' },
    { name: 'Accordion', icon: '▸', label: 'Accordion', description: 'Collapsible section', snippet: '<Accordion title="More detail">\nHidden until opened.\n</Accordion>' },
    { name: 'Steps', icon: '☰', label: 'Steps', description: 'Numbered step list, one per line', snippet: '<Steps title="How to">\nFirst step\nSecond step\n</Steps>' },
    { name: 'Badge', icon: '🏷', label: 'Badge', description: 'Label chip (e.g. difficulty)', snippet: '<Badge label="Intermediate" tone="tip" />' },
    { name: 'Progress', icon: '▰', label: 'Progress', description: 'Progress bar 0-100', snippet: '<Progress label="Course progress" value="40" />' },
    { name: 'Timeline', icon: '⏳', label: 'Timeline', description: 'Dated milestones, one per line', snippet: '<Timeline title="Journey">\n2024 — Started\n2025 — Shipped v1\n</Timeline>' },
    { name: 'Tabs', icon: '🗂', label: 'Tabs', description: 'Tabbed panels, Label :: content per line', snippet: '<Tabs title="Install">\nmacOS :: brew install java\nLinux :: sudo apt install default-jdk\n</Tabs>' }
  ];
  var ALLOWED = {};
  COMPONENTS.forEach(function (c) { ALLOWED[c.name] = c; });

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  // Preview-only display cap: row counts were capped, but one huge
  // label/option/source still built a mega-node on every keystroke.
  // Exports keep the full text; the card shows an honest ellipsis.
  function capText(value, max) {
    var text = String(value == null ? '' : value);
    return text.length > max ? text.slice(0, max).replace(/[\uD800-\uDBFF]$/, '') + '…' : text;
  }

  // Link/alt/summary text in the .md export: brackets or raw HTML in a
  // title/answer must not break the link or break out of <details>.
  function escapeMdText(value) {
    return String(value == null ? '' : value)
      .replace(/\\/g, '\\\\').replace(/\[/g, '\\[').replace(/\]/g, '\\]')
      .replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  // Plain-text prop values (titles, labels, questions) in the .md export:
  // preview renders them escaped, so the export must not let a newline,
  // **, # or | in a title become Markdown structure / raw HTML there.
  function escapeMdInline(value) {
    return String(value == null ? '' : value)
      .replace(/\s+/g, ' ').trim()
      .replace(/\\/g, '\\\\')
      .replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/([`*_[\]|~#])/g, '\\$1');
  }

  // A URL with parentheses (…/a.png)[x](evil) would break out of the
  // Markdown link destination; percent-encode them instead of rejecting.
  function mdDestination(url) {
    return String(url || '').replace(/\(/g, '%28').replace(/\)/g, '%29');
  }

  function safeHttpsUrl(value) {
    var url = String(value || '').trim();
    if (url.length > 2048 || !/^https:\/\/[^\s"'<>\\]+$/i.test(url)) return '';
    // Credentials in an embed URL leak into exports/cards and can disguise
    // the real host (https://open.spotify.com@evil.example/...).
    try {
      var parsed = new URL(url);
      if (parsed.username || parsed.password) return '';
      // An <Image> src is fetched by every visitor: loopback/private/
      // intranet hosts would probe internal services (platform parity).
      var host = parsed.hostname.replace(/\.+$/, '').toLowerCase();
      var ip = /^(\d+)\.(\d+)\./.exec(host);
      var v6 = host.charAt(0) === '[' ? host.slice(1, -1) : '';
      // Expand the v6 literal to hextets: prefix string checks miss
      // normalised forms (fec0 site-local, Teredo/6to4 embedding a
      // private v4, 2001::/23 special-use, local-use NAT64, SRv6 SIDs).
      var groups = null;
      if (v6) {
        var halves = v6.split('::');
        var head = halves[0] ? halves[0].split(':') : [];
        var tail = halves.length > 1 && halves[1] ? halves[1].split(':') : [];
        var fill = [];
        for (var gi = head.length + tail.length; gi < 8; gi++) fill.push('0');
        groups = head.concat(halves.length > 1 ? fill : [], tail)
          .map(function (h) { return parseInt(h, 16) || 0; });
        if (groups.length !== 8) groups = null;
      }
      var priv6 = !v6 ? false : !groups ||
        groups.every(function (g) { return g === 0; }) || // ::
        (groups.slice(0, 7).every(function (g) { return g === 0; }) && groups[7] === 1) || // ::1
        (groups[0] & 0xffc0) === 0xfe80 || // link-local
        (groups[0] & 0xffc0) === 0xfec0 || // site-local (deprecated, still routed internally)
        (groups[0] & 0xfe00) === 0xfc00 || // ULA
        (groups[0] & 0xff00) === 0xff00 || // multicast
        (groups.slice(0, 5).every(function (g) { return g === 0; }) && groups[5] === 0xffff) || // v4-mapped
        groups[0] === 0x2002 || // 6to4 embeds a v4 target
        (groups[0] === 0x2001 && groups[1] < 0x0200) || // 2001::/23 special-use (Teredo/benchmark/ORCHID/…)
        (groups[0] === 0x0064 && groups[1] === 0xff9b) || // NAT64 (public + local-use) embeds a v4 target
        (groups[0] === 0x0100 && groups[1] === 0 && groups[2] === 0 && groups[3] === 0) || // discard-only
        groups[0] === 0x5f00; // SRv6 SIDs
      // A public v6 literal has no dot: the single-label LAN rule and
      // the 63-char label rule must not reject it (every v6 image was
      // placeholdered), and port 0 / reserved TLDs are never public.
      if (priv6 || parsed.port === '0' ||
          // Total DNS name caps at 253 chars (63/label alone let a
          // 254-char dead host through), labels are alnum/hyphen-edge
          // shaped (underscore/hyphen-edge hosts never resolve), and
          // .onion is reserved like .alt/.test (platform parity).
          (!v6 && (host.length > 253 || host.indexOf('.') === -1 ||
            host.split('.').some(function (label) { return label.length > 63; }) ||
            !/^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/.test(host))) ||
          host === 'localhost' || /\.(localhost|local|internal|home\.arpa|lan|home|corp|intranet|alt|example|invalid|test|onion)$/.test(host) ||
          (ip && ([0, 10, 127].indexOf(+ip[1]) !== -1 || +ip[1] >= 224 ||
            (+ip[1] === 100 && +ip[2] >= 64 && +ip[2] <= 127) ||
            (+ip[1] === 169 && +ip[2] === 254) ||
            (+ip[1] === 172 && +ip[2] >= 16 && +ip[2] <= 31) ||
            (+ip[1] === 192 && (+ip[2] === 168 || +ip[2] === 0)) ||
            (+ip[1] === 198 && (+ip[2] === 18 || +ip[2] === 19)) ||
            // TEST-NET documentation ranges are non-routable, never public.
            (+ip[1] === 192 && +ip[2] === 0 && +host.split('.')[2] === 2) ||
            (+ip[1] === 198 && +ip[2] === 51 && +host.split('.')[2] === 100) ||
            (+ip[1] === 203 && +ip[2] === 0 && +host.split('.')[2] === 113)))) return '';
    } catch (e) { return ''; }
    return url;
  }

  // Portfolio images are often site-relative (/images/..., ./diagram.png).
  // Allow those (never protocol-relative, a scheme, or quote/space breakouts).
  function safeImageUrl(value) {
    var https = safeHttpsUrl(value);
    if (https) return https;
    var url = String(value || '').trim();
    if (!url || url.indexOf('//') === 0 || /[\s"'<>\\]/.test(url)) return '';
    if (/^[a-z][a-z0-9+.-]*:/i.test(url)) return '';
    // Encoded separators/dot-segments decode back to // and ../ on many
    // servers: /%2f%2fevil.example/x.png is not a site-relative image.
    var pathPart = url.split(/[?#]/)[0];
    // Double-encoded too (%252f decodes twice to / on multi-decoding
    // servers), and '..%3b' is '..;' once decoded (platform parity).
    if (/%(2f|5c|0[0-9a-f]|1[0-9a-f]|7f|c0|c1|(?:25)+(2f|5c|2e|0[0-9a-f]|1[0-9a-f]|7f|c0|c1))/i.test(pathPart)) return '';
    if (pathPart.split('/').some(function (seg) { return /^(\.|%2e){1,2}((;|%3b).*)?$/i.test(seg) && seg !== '.'; })) {
      // A single leading ./ is fine; .. (raw or encoded) escapes the site.
      if (!/^\.\//.test(url) || pathPart.split('/').some(function (seg) { return /^(\.|%2e){2}((;|%3b).*)?$/i.test(seg); })) return '';
    }
    return /^(\/|\.\/|\.\.\/|[-\w.]+\/|[-\w]+\.[a-z0-9]{2,5}([?#].*)?$)/i.test(url) ? url : '';
  }

  /* ---------- props / component parsing (no eval, ever) ---------- */

  function parseProps(raw) {
    var props = {};
    var re = /([A-Za-z_][\w-]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|\{([^{}]*)\}))?/g;
    var m;
    while ((m = re.exec(String(raw || '')))) {
      if (m[2] != null) props[m[1]] = m[2];
      else if (m[3] != null) props[m[1]] = m[3];
      else if (m[4] != null) {
        var expr = m[4].trim();
        // Only literal strings/numbers/booleans inside {} are honoured.
        if (/^"[^"]*"$/.test(expr) || /^'[^']*'$/.test(expr)) props[m[1]] = expr.slice(1, -1);
        else if (/^-?\d+(\.\d+)?$/.test(expr) || expr === 'true' || expr === 'false') props[m[1]] = expr;
        else props[m[1]] = ''; // expression prop: dropped, never evaluated
      } else props[m[1]] = 'true';
    }
    return props;
  }

  // Find PascalCase JSX blocks outside fenced/inline code and comments.
  // Sequential scan (not pre-split chunks): a code fence INSIDE a
  // component (<Callout>\n```js…```\n</Callout>) used to split the
  // component in half so it never rendered; 4+-backtick fences, indented
  // fences, escaped \<Callout> and tags inside HTML attributes are also
  // handled. Returns segments.
  function scanComponents(source) {
    var text = String(source || '');
    var segments = []; // {type:'text'|'component'|'directive', ...}
    var tagRe = /^<([A-Z][A-Za-z0-9]*)((?:\s+(?:[^<>"'/]+|"[^"]*"|'[^']*'|\{[^{}]*\})+?)?)\s*(\/?)>/;
    var i = 0;
    var textStart = 0;
    // Bound total close-tag search work: thousands of unclosed tags in
    // a crafted/imported document made scanning quadratic (each open
    // rescanned to EOF) and froze the preview on every keystroke.
    var closeWork = 0;
    var closeBudget = 1500000;

    function flush(to) {
      if (to > textStart) segments.push({ type: 'text', text: text.slice(textStart, to) });
    }
    function lineStart(pos) { return pos === 0 || text.charAt(pos - 1) === '\n'; }
    function isEscapedPunct(pos) {
      return text.charAt(pos) === '\\' && /[!-/:-@\[-`{-~]/.test(text.charAt(pos + 1) || '');
    }
    // End index (after the closing line) if a fence opens at pos, else -1.
    function fenceEnd(pos) {
      if (!lineStart(pos)) return -1;
      var m = /^ {0,3}(`{3,}|~{3,})([^\n]*)(?:\r?\n|$)/.exec(text.slice(pos));
      if (!m) return -1;
      if (m[1].charAt(0) === '`' && m[2].indexOf('`') !== -1) return -1; // info string rule
      var rest = pos + m[0].length;
      if (rest >= text.length) return text.length;
      var closeRe = new RegExp('^ {0,3}' + (m[1].charAt(0) === '`' ? '`' : '~') +
        '{' + m[1].length + ',}[ \t]*(?:\r?\n|$)', 'gm');
      closeRe.lastIndex = rest;
      var cm = closeRe.exec(text);
      return cm ? closeRe.lastIndex : text.length;
    }
    function commentEnd(pos) {
      if (text.slice(pos, pos + 4) !== '<!--') return -1;
      var a = text.indexOf('-->', pos + 4);
      var b = text.indexOf('--!>', pos + 4);
      if (a === -1 && b === -1) return text.length;
      if (b !== -1 && (a === -1 || b < a)) return b + 4;
      return a + 3;
    }
    // Inline code span: exact-length backtick run, never across a blank
    // line (two stray backticks in different paragraphs are not a span).
    function inlineCodeEnd(pos) {
      var m = /^`+/.exec(text.slice(pos));
      if (!m) return -1;
      var ticks = m[0].length;
      var j = pos + ticks;
      while (j < text.length) {
        var c = text.charAt(j);
        if (c === '`') {
          var run = 0;
          while (text.charAt(j + run) === '`') run += 1;
          if (run === ticks) return j + run;
          j += run;
        } else if (c === '\n' && /^\n[ \t]*\n/.test(text.slice(j))) return -1;
        else j += 1;
      }
      return -1;
    }
    // Lowercase HTML tag / autolink span, so a component-looking string
    // inside an attribute value is never transformed.
    function htmlTagEnd(pos) {
      var m = /^<\/?[A-Za-z][A-Za-z0-9-]*/.exec(text.slice(pos));
      if (!m) return -1;
      var j = pos + m[0].length;
      var quote = '';
      while (j < text.length) {
        var c = text.charAt(j);
        if (quote) { if (c === quote) quote = ''; }
        else if (c === '"' || c === "'") quote = c;
        else if (c === '>') return j + 1;
        else if (c === '\n' && /^\n[ \t]*\n/.test(text.slice(j))) return -1;
        j += 1;
      }
      return -1;
    }
    // Matching close for `name`, counting same-name nesting and skipping
    // fences / inline code / comments inside the children.
    function findClose(name, from) {
      if (closeWork > closeBudget) return null;
      var depth = 1;
      var j = from;
      var closeRe = new RegExp('^</' + name + '\\s*>');
      while (j < text.length) {
        if ((closeWork += 1) > closeBudget) return null;
        var fe = fenceEnd(j);
        if (fe !== -1) { j = fe; continue; }
        var ce = commentEnd(j);
        if (ce !== -1) { j = ce; continue; }
        if (isEscapedPunct(j)) { j += 2; continue; }
        if (text.charAt(j) === '`') {
          var ie = inlineCodeEnd(j);
          if (ie !== -1) { j = ie; continue; }
        }
        if (text.charAt(j) === '<') {
          var cm = closeRe.exec(text.slice(j));
          if (cm) {
            depth -= 1;
            if (depth === 0) return { childrenEnd: j, end: j + cm[0].length };
            j += cm[0].length;
            continue;
          }
          var om = tagRe.exec(text.slice(j));
          if (om && om[1] === name && om[3] !== '/') { depth += 1; j += om[0].length; continue; }
          var he = htmlTagEnd(j);
          if (he !== -1) { j = he; continue; }
        }
        j += 1;
      }
      return null;
    }

    while (i < text.length) {
      var fe = fenceEnd(i);
      if (fe !== -1) { i = fe; continue; }
      var ce = commentEnd(i);
      if (ce !== -1) { i = ce; continue; }
      if (isEscapedPunct(i)) { i += 2; continue; }
      if (text.charAt(i) === '`') {
        var ie = inlineCodeEnd(i);
        i = ie !== -1 ? ie : i + 1;
        continue;
      }
      if (lineStart(i)) {
        var dm = /^[ \t]*(import|export)\s[^\n]*/.exec(text.slice(i));
        if (dm) {
          flush(i);
          segments.push({ type: 'directive', text: dm[0].trim() });
          i += dm[0].length;
          textStart = i;
          continue;
        }
      }
      if (text.charAt(i) === '<') {
        var m = tagRe.exec(text.slice(i));
        if (m) {
          if (m[3] === '/') {
            flush(i);
            segments.push({ type: 'component', name: m[1], props: parseProps(m[2] || ''), children: '', raw: m[0] });
            i += m[0].length;
            textStart = i;
            continue;
          }
          var close = findClose(m[1], i + m[0].length);
          if (close) {
            flush(i);
            segments.push({
              type: 'component', name: m[1], props: parseProps(m[2] || ''),
              children: text.slice(i + m[0].length, close.childrenEnd),
              raw: text.slice(i, close.end)
            });
            i = close.end;
            textStart = i;
            continue;
          }
          i += m[0].length; // unclosed tag: plain text; inner components still scan
          continue;
        }
        var he = htmlTagEnd(i);
        if (he !== -1) { i = he; continue; }
      }
      i += 1;
    }
    flush(text.length);
    return segments;
  }

  /* ---------- embed normalisation ---------- */

  function embedFor(name, props) {
    var url = safeHttpsUrl(props.url || props.href || props.src || '');
    // Embed titles/alts ride into the export frontmatter/JSON verbatim:
    // cap like the known fields (platform title 200 / alt 500), or one
    // pasted document becomes a megabyte embed title in every copy.
    var title = capText(String(props.title || props.caption || props.alt || '').trim(), 200);
    if (name === 'YouTube') {
      var id = String(props.id || '').trim();
      if (!id && url) {
        // Real share links: m./music. hosts, nocookie embeds, /live/,
        // and watch URLs where v= is not the first parameter
        // (?time_continue=…&v=…) all placeholdered before.
        var ym = url.match(/^https:\/\/(?:(?:www\.|m\.|music\.)?youtube\.com\/(?:shorts\/|embed\/|live\/|v\/)|(?:www\.)?youtube-nocookie\.com\/embed\/|youtu\.be\/)([A-Za-z0-9_-]{6,20})(?![A-Za-z0-9_-])/i) ||
          url.match(/^https:\/\/(?:www\.|m\.|music\.)?youtube\.com\/watch\?[^#]*?[?&]?v=([A-Za-z0-9_-]{6,20})(?![A-Za-z0-9_-])/i);
        if (ym) id = ym[1];
      }
      if (!/^[A-Za-z0-9_-]{6,20}$/.test(id)) return null;
      return { type: 'youtube', id: id, url: 'https://www.youtube.com/watch?v=' + id, title: title || 'YouTube video' };
    }
    if (name === 'Spotify') {
      if (!/^https:\/\/open\.spotify\.com\/(intl-[a-z]{2}(-[a-z]{2})?\/)?(embed\/)?(track|album|playlist|episode|show|artist)\/[A-Za-z0-9]{1,64}\/?(?:[?#].*)?$/i.test(url)) return null; // intl-/embed/ URLs validate in platform; placeholder here broke parity
      return { type: 'spotify', url: url, title: title || 'Spotify' };
    }
    if (name === 'Tweet') {
      if (!url && props.id && /^\d{1,25}$/.test(String(props.id))) url = 'https://x.com/i/status/' + props.id;
      if (!/^https:\/\/(www\.|mobile\.)?(x\.com|twitter\.com)\/[\w]{1,64}\/status\/\d{1,25}\/?(?:[?#].*)?$/i.test(url)) return null;
      return { type: 'tweet', url: url, title: title || 'Post on X' };
    }
    if (name === 'CodePen') {
      if (!url && /^[\w-]{1,64}$/.test(String(props.user || '')) && /^[\w-]{1,64}$/.test(String(props.slug || ''))) url = 'https://codepen.io/' + props.user + '/pen/' + props.slug;
      if (!/^https:\/\/codepen\.io\/[\w-]{1,64}\/(pen|details|embed|full|debug)\/[\w-]{1,64}\/?(?:[?#].*)?$/i.test(url)) return null;
      return { type: 'codepen', url: url, title: title || 'CodePen pen' };
    }
    if (name === 'Image') {
      var src = safeImageUrl(props.src || props.url || '');
      if (!src) return null;
      return { type: 'image', url: src, title: title || capText(String(props.alt || 'Image'), 200), alt: capText(String(props.alt || ''), 500) };
    }
    if (name === 'Mermaid') return { type: 'mermaid', title: title || 'Mermaid diagram' };
    return null;
  }

  var MAX_NESTING = 24;

  function collectEmbeds(source, depth) {
    if ((depth || 0) > MAX_NESTING) return [];
    var embeds = [];
    scanComponents(source).forEach(function (seg) {
      if (seg.type !== 'component' || !ALLOWED[seg.name]) return;
      var embed = embedFor(seg.name, seg.props);
      if (embed) embeds.push(embed);
      if (seg.children) embeds = embeds.concat(collectEmbeds(seg.children, (depth || 0) + 1));
    });
    return embeds;
  }

  /* ---------- preview cards (HTML strings; DOMPurify runs after) ---------- */

  function innerMarkdownHtml(children, depth) {
    var transformed = transformMdx(String(children || '').trim(), depth);
    if (global.marked && (global.marked.parse || global.marked.marked)) {
      try {
        return global.marked.parse ? global.marked.parse(transformed) : global.marked.marked(transformed);
      } catch (e) { /* fall through */ }
    }
    return '<p>' + escapeHtml(String(children || '').trim()) + '</p>';
  }

  function card(kind, icon, title, bodyHtml, href) {
    var head = '<span class="mdx-card__icon" aria-hidden="true">' + escapeHtml(icon) + '</span>' +
      '<span class="mdx-card__kind">' + escapeHtml(kind) + '</span>' +
      (title ? '<strong class="mdx-card__title">' + escapeHtml(capText(title, 200)) + '</strong>' : '');
    var link = href ? '<a class="mdx-card__link" href="' + escapeHtml(href) + '" target="_blank" rel="noopener noreferrer">Open ↗</a>' : '';
    return '\n\n<div class="mdx-card mdx-card--' + escapeHtml(kind.toLowerCase().replace(/[^a-z]+/g, '-')) + '">' +
      '<div class="mdx-card__head">' + head + link + '</div>' +
      (bodyHtml ? '<div class="mdx-card__body">' + bodyHtml + '</div>' : '') +
      '</div>\n\n';
  }

  function placeholder(name, detail) {
    return '\n\n<div class="mdx-placeholder" role="note">' +
      '<span class="mdx-placeholder__icon" aria-hidden="true">⬡</span>' +
      '<span><strong>&lt;' + escapeHtml(name) + '&gt;</strong> — not an allowlisted InkForge component, shown as a placeholder and never executed.' +
      (detail ? ' <span class="mdx-placeholder__detail">' + escapeHtml(detail) + '</span>' : '') +
      '</span></div>\n\n';
  }

  // Decimal only, matching the publish check: Number() also accepts
  // 0x10/0b101, so preview rendered values publish then rejected.
  function decimalValue(value) {
    var text = String(value == null ? '' : value).trim();
    return /^[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?$/.test(text) ? Number(text) : NaN;
  }

  function chartHtml(props) {
    var pairs = String(props.data || '').split(',').map(function (part) {
      var at = part.lastIndexOf(':');
      return at < 0 ? { label: '', value: NaN }
        : { label: part.slice(0, at).trim(), value: decimalValue(part.slice(at + 1)) };
    }).filter(function (p) { return p.label && isFinite(p.value); });
    pairs = pairs.slice(0, 60); // a pasted mega-series must not build thousands of DOM rows
    if (!pairs.length) return '<p class="mdx-card__muted">No chart data (use data="Label:10,Other:20").</p>';
    var max = Math.max.apply(null, pairs.map(function (p) { return Math.abs(p.value); }).concat([1]));
    return pairs.map(function (p) {
      var pct = Math.round((Math.abs(p.value) / max) * 100 / 5) * 5;
      return '<div class="mdx-chart__row"><span class="mdx-chart__label">' + escapeHtml(capText(p.label, 120)) + '</span>' +
        '<span class="mdx-chart__track"><span class="mdx-chart__bar' + (p.value < 0 ? ' mdx-chart__bar--neg' : '') + ' mdx-w-' + pct + '"></span></span>' +
        '<span class="mdx-chart__value">' + escapeHtml(p.value) + '</span></div>';
    }).join('');
  }

  function validIsoDate(value) {
    var m = String(value || '').trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return false;
    var d = new Date(Date.UTC(2000, +m[2] - 1, +m[3]));
    d.setUTCFullYear(+m[1]); // Date.UTC maps years 0-99 onto 1900-1999
    return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3];
  }

  function renderComponentPreview(seg, depth) {
    var name = seg.name;
    var props = seg.props;
    var children = String(seg.children || '');
    if (!ALLOWED[name]) {
      var detail = children.trim() ? children.trim().slice(0, 120) : '';
      return placeholder(name, detail);
    }
    var embed = embedFor(name, props);
    switch (name) {
      case 'Callout': {
        var type = /^(note|tip|important|warning|caution)$/i.test(String(props.type || '').trim()) ? String(props.type).trim().toLowerCase() : 'note';
        return '\n\n<blockquote class="md-callout md-callout--' + type + ' mdx-callout">' +
          '<div class="callout-label">' + escapeHtml(capText(props.title || type, 200)) + '</div>' +
          innerMarkdownHtml(children, (depth || 0) + 1) + '</blockquote>\n\n';
      }
      case 'YouTube':
      case 'Spotify':
      case 'Tweet':
      case 'CodePen':
        if (!embed) return placeholder(name, 'missing or non-https / unrecognised embed URL');
        return card(name, ALLOWED[name].icon, embed.title,
          '<span class="mdx-card__url">' + escapeHtml(capText(embed.url, 300)) + '</span>', embed.url);
      case 'Image':
        if (!embed) return placeholder(name, 'image src must be an https or site-relative URL');
        return card('Image', '🖼', embed.title,
          '<img class="mdx-card__img" src="' + escapeHtml(embed.url) + '" alt="' + escapeHtml(capText(embed.alt || embed.title, 300)) + '" loading="lazy" referrerpolicy="no-referrer" decoding="async" />' +
          (props.caption ? '<span class="mdx-card__caption">' + escapeHtml(capText(props.caption, 300)) + '</span>' : ''), embed.url);
      case 'Mermaid':
        return card('Mermaid', '◇', props.title || 'Diagram',
          '<pre class="mdx-card__code"><code>' + escapeHtml(capText(children.trim(), 4000)) + '</code></pre>');
      case 'Table':
        return card('Table', '▦', props.caption || props.title || '', innerMarkdownHtml(children, (depth || 0) + 1));
      case 'Calendar': {
        var date = String(props.date || '').trim();
        return card('Calendar', '🗓', props.title || 'Event',
          (date ? '<span class="mdx-card__date">' + escapeHtml(date) + (validIsoDate(date) ? '' : ' (not a real date — use YYYY-MM-DD)') + '</span>' : '') +
          (props.description ? '<p>' + escapeHtml(capText(props.description, 500)) + '</p>' : '') +
          (children.trim() ? innerMarkdownHtml(children, (depth || 0) + 1) : ''));
      }
      case 'Chart':
        return card('Chart', '📊', props.title || 'Chart', chartHtml(props));
      case 'Quiz': {
        var options = String(props.options || '').split('|').map(function (o) { return o.trim(); }).filter(Boolean);
        var shownOptions = options.slice(0, 200); // preview DOM cap; .md export keeps every option
        var body = '<p class="mdx-quiz__q">' + escapeHtml(capText(props.question || children.trim() || 'Question', 500)) + '</p>' +
          (options.length ? '<ol class="mdx-quiz__options">' + shownOptions.map(function (o) { return '<li>' + escapeHtml(capText(o, 200)) + '</li>'; }).join('') +
            (options.length > shownOptions.length ? '<li>+' + (options.length - shownOptions.length) + ' more options</li>' : '') + '</ol>' : '') +
          (props.answer ? '<details class="mdx-quiz__answer"><summary>Show answer</summary><p>' + escapeHtml(capText(props.answer, 500)) + '</p></details>' : '');
        return card('Quiz', '❓', props.title || '', body);
      }
      case 'Timeline': {
        var lines = children.split(/\r?\n/).map(function (l) { return l.trim().replace(/^[-*]\s*/, ''); }).filter(Boolean);
        var shownLines = lines.slice(0, 200); // preview DOM cap; export keeps all
        var items = shownLines.map(function (line) {
          var bits = line.split(/\s+[—–-]\s+/);
          return '<li><strong>' + escapeHtml(capText(bits[0], 200)) + '</strong>' +
            (bits.length > 1 ? '<span>' + escapeHtml(capText(bits.slice(1).join(' — '), 300)) + '</span>' : '') + '</li>';
        }).join('') + (lines.length > shownLines.length ? '<li>+' + (lines.length - shownLines.length) + ' more milestones</li>' : '');
        return card('Timeline', '⏳', props.title || 'Timeline',
          items ? '<ol class="mdx-timeline">' + items + '</ol>' : '<p class="mdx-card__muted">Add one milestone per line.</p>');
      }
      case 'Calculator': {
        var keys = ['7','8','9','/','4','5','6','*','1','2','3','-','0','.','=','+','C','(',')','%'];
        var keyLabels = { '/': 'Divide', '*': 'Multiply', '-': 'Minus', '+': 'Plus', '=': 'Equals', 'C': 'Clear', '%': 'Percent', '.': 'Decimal point', '(': 'Open bracket', ')': 'Close bracket' };
        var buttons = keys.map(function (k) {
          return '<button type="button" class="mdx-calc__key" data-calc-key="' + k + '" aria-label="' + (keyLabels[k] || k) + '">' + k + '</button>';
        }).join('');
        return card('Calculator', '🧮', props.title || 'Calculator',
          '<div class="mdx-calc"><output class="mdx-calc__display" aria-live="polite">0</output>' +
          '<div class="mdx-calc__keys">' + buttons + '</div></div>');
      }
      case 'Accordion':
        return card('Accordion', '▸', '', '<details class="mdx-accordion"><summary>' +
          escapeHtml(capText(props.title || 'Details', 200)) + '</summary>' + innerMarkdownHtml(children, (depth || 0) + 1) + '</details>');
      case 'Steps': {
        var stepLines = children.split(/\r?\n/).map(function (l) { return l.trim().replace(/^(?:[-*]\s+|\d+[.)]\s+)/, ''); }).filter(Boolean);
        var shownSteps = stepLines.slice(0, 200); // preview DOM cap; export keeps all
        return card('Steps', '☰', props.title || 'Steps',
          stepLines.length ? '<ol class="mdx-steps">' + shownSteps.map(function (l) { return '<li>' + escapeHtml(capText(l, 300)) + '</li>'; }).join('') +
            (stepLines.length > shownSteps.length ? '<li>+' + (stepLines.length - shownSteps.length) + ' more steps</li>' : '') + '</ol>'
            : '<p class="mdx-card__muted">Add one step per line.</p>');
      }
      case 'Badge': {
        var tone = /^(note|tip|important|warning|caution)$/i.test(String(props.tone || '').trim()) ? String(props.tone).trim().toLowerCase() : 'note';
        return '\n\n<span class="mdx-badge mdx-badge--' + tone + '">' + escapeHtml(capText(props.label || children.trim() || 'Badge', 200)) + '</span>\n\n';
      }
      case 'Progress': {
        var value = Math.round(Math.max(0, Math.min(100, decimalValue(props.value) || 0)) * 10) / 10;
        var pct5 = Math.round(value / 5) * 5;
        return card('Progress', '▰', props.label || 'Progress',
          '<div class="mdx-chart__row"><span class="mdx-chart__track" role="progressbar" aria-label="' + escapeHtml(capText(props.label || 'Progress', 200)) + '" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + value + '"><span class="mdx-chart__bar mdx-w-' + pct5 + '"></span></span>' +
          '<span class="mdx-chart__value">' + value + '%</span></div>');
      }
      case 'Tabs': {
        var tabLines = children.split(/\r?\n/).map(function (l) { return l.trim(); }).filter(Boolean).slice(0, 12);
        var panels = tabLines.map(function (line, idx) {
          var at = line.indexOf('::');
          var label = at >= 0 ? line.slice(0, at).trim() : 'Tab ' + (idx + 1);
          var body = at >= 0 ? line.slice(at + 2).trim() : line;
          return '<details class="mdx-accordion"' + (idx === 0 ? ' open' : '') + '><summary>' +
            escapeHtml(capText(label || 'Tab ' + (idx + 1), 100)) + '</summary><p>' +
            escapeHtml(capText(body, 1000)) + '</p></details>';
        }).join('');
        return card('Tabs', '🗂', props.title || 'Tabs',
          panels || '<p class="mdx-card__muted">Add one tab per line: Label :: content</p>');
      }
      default:
        return placeholder(name, '');
    }
  }

  // MDX -> Markdown with HTML cards, ready for marked + DOMPurify.
  function transformMdx(source, depth) {
    // A crafted/imported document nesting components thousands deep
    // recursed until the preview threw a stack overflow.
    if ((depth || 0) > MAX_NESTING) return placeholder('MDX', 'nested too deeply to render safely');
    return scanComponents(source).map(function (seg) {
      if (seg.type === 'text') return seg.text;
      if (seg.type === 'directive') return placeholder(seg.text.split(/\s/)[0], seg.text);
      return renderComponentPreview(seg, depth || 0);
    }).join('');
  }

  /* ---------- Markdown-safe conversion (portfolio .md target) ---------- */

  function componentToMarkdown(seg, depth) {
    var props = seg.props;
    var children = String(seg.children || '').trim();
    if (!ALLOWED[seg.name]) return '<!-- InkForge: <' + seg.name + '> is not allowlisted; kept out of the .md export. -->';
    var embed = embedFor(seg.name, props);
    switch (seg.name) {
      case 'Callout': {
        var type = /^(note|tip|important|warning|caution)$/i.test(String(props.type || '').trim()) ? String(props.type).trim().toUpperCase() : 'NOTE';
        var lines = ['> [!' + type + ']'];
        if (props.title) lines.push('> **' + escapeMdInline(props.title) + '**');
        toMarkdownSafe(children, (depth || 0) + 1).split(/\r?\n/).forEach(function (l) { lines.push('> ' + l); });
        return lines.join('\n');
      }
      case 'YouTube': case 'Spotify': case 'Tweet': case 'CodePen':
        return embed ? '[' + escapeMdInline(embed.title) + '](' + mdDestination(embed.url) + ')' : '<!-- InkForge: invalid ' + seg.name + ' embed omitted. -->';
      case 'Image':
        return embed ? '![' + escapeMdInline(embed.alt || embed.title) + '](' + mdDestination(embed.url) + ')' + (props.caption ? '\n\n*' + escapeMdInline(props.caption) + '*' : '') : '<!-- InkForge: invalid Image omitted. -->';
      case 'Mermaid': {
        // Fence must outgrow any backtick run in the diagram source, or
        // the rest of the source breaks out as live Markdown.
        var longestRun = 0;
        (children.match(/`+/g) || []).forEach(function (run) { longestRun = Math.max(longestRun, run.length); });
        var fence = new Array(Math.max(3, longestRun + 1) + 1).join('`');
        return fence + 'mermaid\n' + children + '\n' + fence;
      }
      case 'Table':
        return (props.caption ? '**' + escapeMdInline(props.caption) + '**\n\n' : '') + toMarkdownSafe(children, (depth || 0) + 1);
      case 'Calendar':
        return '**' + (props.date ? escapeMdInline(props.date) + ' — ' : '') + escapeMdInline(props.title || 'Event') + '**' +
          (props.description ? '\n\n' + escapeMdInline(props.description) : '') + (children ? '\n\n' + toMarkdownSafe(children, (depth || 0) + 1) : '');
      case 'Chart': {
        var rows = String(props.data || '').split(',').map(function (p) {
          var at = p.lastIndexOf(':');
          if (at < 0) return '';
          var label = p.slice(0, at).trim();
          var value = decimalValue(p.slice(at + 1));
          // Same validity rule as preview/publish check: non-numeric or
          // label-less pairs are dropped, and a | in a label cannot
          // split the table row into extra columns.
          return label && isFinite(value) ? '| ' + escapeMdInline(label) + ' | ' + value + ' |' : '';
        }).filter(Boolean).slice(0, 60);
        return (props.title ? '**' + escapeMdInline(props.title) + '**\n\n' : '') + '| Label | Value |\n| --- | --- |\n' + rows.join('\n');
      }
      case 'Quiz': {
        var opts = String(props.options || '').split('|').map(function (o) { return o.trim(); }).filter(Boolean);
        return '**Quiz: ' + escapeMdInline(props.question || children) + '**\n\n' +
          opts.map(function (o, idx) { return (idx + 1) + '. ' + escapeMdInline(o); }).join('\n') +
          (props.answer ? '\n\n<details><summary>Answer</summary>' + escapeMdInline(props.answer) + '</details>' : '');
      }
      case 'Timeline':
        return (props.title ? '**' + escapeMdInline(props.title) + '**\n\n' : '') + children.split(/\r?\n/)
          .map(function (l) { return l.trim(); }).filter(Boolean)
          .map(function (l) { return '- ' + escapeMdInline(l.replace(/^[-*]\s*/, '')); }).join('\n');
      case 'Calculator':
        return '<!-- InkForge: interactive <Calculator> has no Markdown equivalent; omitted from .md export. -->';
      case 'Accordion':
        return '<details><summary>' + escapeMdInline(props.title || 'Details') + '</summary>\n\n' + toMarkdownSafe(children, (depth || 0) + 1) + '\n\n</details>';
      case 'Steps':
        return (props.title ? '**' + escapeMdInline(props.title) + '**\n\n' : '') + children.split(/\r?\n/)
          .map(function (l) { return l.trim().replace(/^(?:[-*]\s+|\d+[.)]\s+)/, ''); }).filter(Boolean)
          .map(function (l, idx) { return (idx + 1) + '. ' + escapeMdInline(l); }).join('\n');
      case 'Badge':
        return '**[' + escapeMdInline(props.label || children || 'Badge') + ']**';
      case 'Progress': {
        var v = Math.round(Math.max(0, Math.min(100, decimalValue(props.value) || 0)) * 10) / 10;
        return '**' + escapeMdInline(props.label || 'Progress') + ': ' + v + '%**';
      }
      case 'Tabs':
        return (props.title ? '**' + escapeMdInline(props.title) + '**\n\n' : '') + children.split(/\r?\n/)
          .map(function (l) { return l.trim(); }).filter(Boolean).slice(0, 12)
          .map(function (l) {
            var at = l.indexOf('::');
            return at >= 0 ? '**' + escapeMdInline(l.slice(0, at).trim()) + ':** ' + escapeMdInline(l.slice(at + 2).trim())
              : escapeMdInline(l);
          }).join('\n\n');
      default:
        return '';
    }
  }

  function toMarkdownSafe(source, depth) {
    if ((depth || 0) > MAX_NESTING) return '<!-- InkForge: MDX nested too deeply; omitted from .md export. -->';
    return scanComponents(source).map(function (seg) {
      if (seg.type === 'text') return seg.text;
      // --!> closes an HTML comment too; either form would let the rest
      // of the directive line break out as live Markdown/HTML.
      if (seg.type === 'directive') return '<!-- InkForge: MDX directive omitted from .md export: ' + seg.text.replace(/--!?>/g, '-- >') + ' -->';
      return '\n\n' + componentToMarkdown(seg, depth || 0) + '\n\n';
    }).join('').replace(/\n{3,}/g, '\n\n');
  }

  /* ---------- frontmatter + portfolio export ---------- */

  function parseFrontmatter(source) {
    var text = String(source || '');
    var match = text.match(/^\uFEFF?---[ \t]*\r?\n(?:([\s\S]*?)\r?\n)?---[ \t]*\r?\n?/);
    if (!match) return { attributes: {}, body: text, hasFrontmatter: false };
    var attrs = {};
    var currentKey = null;
    var fmLines = (match[1] || '').split(/\r?\n/);
    for (var li = 0; li < fmLines.length; li++) {
      var line = fmLines[li];
      var item = line.match(/^\s+-\s+(.*)$/);
      if (item && currentKey) {
        if (!Array.isArray(attrs[currentKey])) attrs[currentKey] = attrs[currentKey] ? [attrs[currentKey]] : [];
        attrs[currentKey].push(unquote(item[1].trim()));
        continue;
      }
      var kv = line.match(/^([A-Za-z_][\w-]*)\s*:\s*(.*)$/);
      if (!kv) continue;
      // __proto__/constructor keys would mutate the attrs object's
      // prototype instead of storing a value (array form especially).
      if (kv[1] === '__proto__' || kv[1] === 'constructor' || kv[1] === 'prototype') { currentKey = null; continue; }
      currentKey = kv[1];
      var value = kv[2].trim();
      var blockScalar = value.match(/^([>|])[+-]?[ \t]*(?:#.*)?$/);
      if (blockScalar) {
        // YAML folded/literal scalars (excerpt: > + indented lines)
        // were stored as the literal '>' and the text dropped.
        var collected = [];
        var indent = null;
        while (li + 1 < fmLines.length && (/^[ \t]+\S/.test(fmLines[li + 1]) || /^[ \t]*$/.test(fmLines[li + 1]))) {
          li++;
          var rawLine = fmLines[li];
          if (rawLine.trim() && indent === null) indent = rawLine.match(/^[ \t]*/)[0].length;
          collected.push(indent ? rawLine.slice(indent) : rawLine.trim());
        }
        while (collected.length && !collected[collected.length - 1].trim()) collected.pop();
        attrs[currentKey] = blockScalar[1] === '|'
          ? collected.join('\n')
          : collected.join('\n').replace(/([^\n])\n(?=[^\n])/g, '$1 ');
        continue;
      }
      if (/^\[.*\]$/.test(value)) {
        var items = []; var buf = ''; var quote = '';
        var chars = value.slice(1, -1).split('');
        chars.forEach(function (ch, idx) {
          // An escaped quote inside a quoted item (\"a\\"b\") must not
          // end the string and swallow the following items.
          if (quote && ch === quote && chars[idx - 1] === '\\' && quote === '"') { buf += ch; }
          else if (quote) { buf += ch; if (ch === quote) quote = ''; }
          else if (ch === '"' || ch === "'") { quote = ch; buf += ch; }
          else if (ch === ',') { items.push(buf); buf = ''; }
          else buf += ch;
        });
        items.push(buf);
        attrs[currentKey] = items.map(function (v) { return unquote(v.trim()); }).filter(Boolean);
      } else if (value === '') attrs[currentKey] = '';
      else if (value === 'true' || value === 'false') attrs[currentKey] = value === 'true';
      else if (/^-?\d+(\.\d+)?$/.test(value)) attrs[currentKey] = Number(value);
      else attrs[currentKey] = unquote(value);
    }
    return { attributes: attrs, body: text.slice(match[0].length), hasFrontmatter: true };
  }

  function unquote(value) {
    var v = String(value || '');
    if (v.length >= 2 && v.charAt(0) === '"' && v.charAt(v.length - 1) === '"') {
      // Export writes JSON-escaped double-quoted YAML; without decoding
      // here every export->import cycle added another layer of
      // backslashes to titles containing quotes.
      try { return JSON.parse(v); } catch (e) { return v.slice(1, -1); }
    }
    if (v.length >= 2 && v.charAt(0) === "'" && v.charAt(v.length - 1) === "'") {
      return v.slice(1, -1).replace(/''/g, "'");
    }
    return v;
  }

  function yamlValue(value) {
    if (Array.isArray(value)) return '[' + value.map(function (v) { return JSON.stringify(cleanSurrogates(v)); }).join(', ') + ']';
    if (typeof value === 'boolean' || typeof value === 'number') return String(value);
    return JSON.stringify(cleanSurrogates(value == null ? '' : value));
  }

  function slugify(text) {
    // Keep Unicode letters/marks: a Hindi title used to slugify to
    // 'untitled' (every Hindi post collided on untitled.mdx). Latin
    // diacritics still fold via NFKD + combining-mark strip; Devanagari
    // vowel signs are marks too, so only the Latin block is stripped.
    var folded = String(text || '').toLowerCase().normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '');
    var slug;
    try {
      slug = folded.replace(/[^\p{L}\p{N}\p{M}]+/gu, '-').replace(/^-+|-+$/g, '');
    } catch (e) {
      slug = folded.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    }
    // A long H1 made a 400-char slug: the .mdx filename exceeded the
    // 255-byte filesystem limit and the download silently failed.
    slug = slug.slice(0, 80);
    // 80 astral letters are 320 UTF-8 bytes: cap bytes too (255-byte
    // filename limit), without splitting a surrogate pair.
    slug = slug.replace(/[\uD800-\uDBFF]$/, '');
    while (slug.length && unescape(encodeURIComponent(slug)).length > 200) slug = slug.replace(/.$/u, '');
    return slug.replace(/-+$/, '') || 'untitled';
  }

  // Code/comments are not content: a fenced `# comment` is not the title
  // and a fenced image is not the excerpt.
  function stripCodeAndComments(body) {
    return String(body || '')
      .replace(/(^|\n) {0,3}(`{3,}|~{3,})[^\n]*\n[\s\S]*?(?:\n {0,3}\2[^\n]*(?=\n|$)|$)/g, '$1')
      .replace(/<!--[\s\S]*?-->/g, ' ')
      .replace(/(`+)(?:(?!\1)[^\n]|\n(?!\s*\n))*?\1/g, ' ');
  }

  function cleanInlineText(value) {
    return String(value || '')
      .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
      .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
      .replace(/<[^>]+>/g, ' ')
      .replace(/(\*\*|__|~~|`)/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  // Lone surrogates (e.g. an excerpt sliced through an emoji) make
  // JSON.stringify emit \ud83d escapes that YAML parsers reject.
  function cleanSurrogates(value) {
    return String(value == null ? '' : value)
      .replace(/([\uD800-\uDBFF][\uDC00-\uDFFF])|[\uD800-\uDFFF]/g, function (m, pair) { return pair || '\uFFFD'; });
  }

  function buildPortfolioExport(source, fileName) {
    var parsed = parseFrontmatter(source);
    var attrs = Object.assign({}, parsed.attributes);
    // Strip blank lines only: /^\s+/ also ate the indentation of a
    // leading indented code block, turning it into a paragraph.
    var body = parsed.body.replace(/^(?:[ \t]*\r?\n)+/, '');
    var base = String(fileName || 'untitled.md').replace(/\.[^.]+$/, '');
    var prose = stripCodeAndComments(body);
    // Frontmatter values are untrusted shapes: a list/number title or a
    // javascript: cover must not ride into the portfolio export as-is,
    // and the slug is always normalised (../../Evil Path was emitted raw).
    ['title', 'excerpt', 'category', 'type', 'cover'].forEach(function (key) {
      if (attrs[key] != null && typeof attrs[key] !== 'string') {
        attrs[key] = typeof attrs[key] === 'number' || typeof attrs[key] === 'boolean' ? String(attrs[key]) : '';
      }
    });
    var h1 = prose.match(/^#\s+(.+)$/m);
    if (!attrs.title) attrs.title = h1 ? cleanInlineText(h1[1].replace(/\s+#+\s*$/, '')) : base.replace(/[-_]+/g, ' ');
    attrs.title = cleanSurrogates(cleanSurrogates(attrs.title).slice(0, 300)); // slice can split a pair at the cap
    attrs.slug = slugify(attrs.slug || attrs.title);
    if (!attrs.type) attrs.type = 'blog';
    if (!attrs.excerpt) {
      var para = prose.replace(/^#.*$/gm, '').split(/\n\s*\n/).map(function (p) {
        return cleanInlineText(p.replace(/^\s*(?:>|[-*+]|\d+[.)])\s+/gm, ''));
      }).filter(Boolean)[0] || '';
      attrs.excerpt = cleanSurrogates(para.slice(0, 180));
    } else attrs.excerpt = cleanSurrogates(attrs.excerpt.slice(0, 300));
    if (!attrs.tags) attrs.tags = [];
    if (typeof attrs.tags === 'string') attrs.tags = attrs.tags.split(',').map(function (t) { return t.trim(); }).filter(Boolean);
    if (Array.isArray(attrs.tags)) attrs.tags = attrs.tags.map(function (t) { return cleanSurrogates(String(t).trim().slice(0, 64)); }).filter(Boolean).slice(0, 20);
    else attrs.tags = [];
    attrs.category = cleanSurrogates(cleanSurrogates(attrs.category || '').slice(0, 80));
    attrs.type = cleanSurrogates(cleanSurrogates(attrs.type).slice(0, 40));
    attrs.cover = safeImageUrl(attrs.cover || '');
    attrs.lang = LANGUAGES.some(function (l) { return l.code === attrs.lang; }) ? attrs.lang : 'en';
    if (attrs.draft != null) attrs.draft = attrs.draft === true || attrs.draft === 'true';
    // Extra frontmatter keys ride into the export verbatim: cap their
    // shapes like the known fields, or one huge value bloats every
    // .mdx/.md/JSON copy the admin pastes.
    Object.keys(attrs).forEach(function (key) {
      if (['title', 'slug', 'type', 'excerpt', 'category', 'tags', 'cover'].indexOf(key) !== -1) return;
      var v = attrs[key];
      if (typeof v === 'string') attrs[key] = cleanSurrogates(cleanSurrogates(v).slice(0, 1000));
      else if (Array.isArray(v)) attrs[key] = v.slice(0, 50).map(function (item) {
        return typeof item === 'string' ? cleanSurrogates(cleanSurrogates(item).slice(0, 200)) : item;
      });
    });
    var embeds = collectEmbeds(body);
    attrs.embeds = embeds;

    var order = ['title', 'slug', 'type', 'excerpt', 'category', 'tags', 'cover'];
    var fmLines = ['---'];
    order.forEach(function (key) { fmLines.push(key + ': ' + yamlValue(attrs[key])); });
    Object.keys(attrs).forEach(function (key) {
      if (order.indexOf(key) !== -1 || key === 'embeds') return;
      fmLines.push(key + ': ' + yamlValue(attrs[key]));
    });
    if (embeds.length) {
      fmLines.push('embeds:');
      embeds.forEach(function (embed) {
        fmLines.push('  - type: ' + yamlValue(embed.type));
        if (embed.url) fmLines.push('    url: ' + yamlValue(embed.url));
        if (embed.id) fmLines.push('    id: ' + yamlValue(embed.id));
        fmLines.push('    title: ' + yamlValue(embed.title || ''));
      });
    } else {
      fmLines.push('embeds: []');
    }
    fmLines.push('---', '');
    var frontmatter = fmLines.join('\n');
    var slug = slugify(attrs.slug);
    return {
      frontmatter: attrs,
      frontmatterYaml: frontmatter,
      frontmatterJson: JSON.stringify(attrs, null, 2),
      embeds: embeds,
      embedsJson: JSON.stringify(embeds, null, 2),
      mdx: frontmatter + body,
      markdown: frontmatter + toMarkdownSafe(body),
      fileNameMdx: slug + '.mdx',
      fileNameMd: slug + '.md'
    };
  }


  /* Publish-readiness check: pure, no network. Used by Export for Portfolio. */
  function analyzeDocument(source, fileName) {
    var parsed = parseFrontmatter(source);
    var body = parsed.body || '';
    var exported = buildPortfolioExport(source, fileName);
    var fm = exported.frontmatter;
    // Code samples are not content: a fenced ![](x) or # comment must not
    // fail the publish check or inflate the outline.
    var prose = stripCodeAndComments(body);
    var words = prose.replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length;
    var headings = [];
    prose.split(/\r?\n/).forEach(function (line) {
      var m = line.match(/^(#{1,6})\s+(.+)$/);
      if (m) headings.push({ level: m[1].length, text: m[2].trim() });
    });
    var unknown = [];
    var imagesNoAlt = (prose.match(/!\[\s*\](?:\([^)]+\)|\[[^\]]*\])/g) || []).length;
    var mdxProblems = [];
    // Nested components are checked too: an invalid embed or unknown tag
    // inside a <Callout> used to pass the publish check silently.
    function walkComponents(segs, depth) {
      segs.forEach(function (seg) {
        if (seg.type !== 'component') return;
        if (!ALLOWED[seg.name]) unknown.push(seg.name);
        if (seg.name === 'Image' && !String(seg.props.alt || '').trim()) imagesNoAlt += 1;
        checkComponent(seg);
        if (seg.children && depth < MAX_NESTING) walkComponents(scanComponents(seg.children), depth + 1);
      });
    }
    function checkComponent(seg) {
      if (seg.type !== 'component' || !ALLOWED[seg.name]) return;
      if (['YouTube','Spotify','Tweet','CodePen','Image'].indexOf(seg.name) !== -1 && !embedFor(seg.name, seg.props)) mdxProblems.push(seg.name + ' embed URL');
      if (seg.name === 'Calendar' && seg.props.date && !validIsoDate(seg.props.date)) mdxProblems.push('Calendar date');
      if (seg.name === 'Quiz' && seg.props.answer) {
        var opts = String(seg.props.options || '').split('|').map(function (o) { return o.trim(); }).filter(Boolean);
        if (opts.length && opts.indexOf(String(seg.props.answer).trim()) === -1) mdxProblems.push('Quiz answer not in options');
      }
      if (seg.name === 'Chart') {
        var pairs = String(seg.props.data || '').split(',').map(function (part) {
          var at = part.lastIndexOf(':');
          return at < 0 ? null : { label: part.slice(0, at).trim(), value: part.slice(at + 1).trim() };
        });
        var labels = pairs.map(function (pair) { return pair && pair.label; });
        // Platform registry caps Chart at 50 pairs: 51-60 rendered in
        // preview (cap 60) and passed publish, then failed validation.
        if (pairs.length > 50) mdxProblems.push('Chart data (at most 50 pairs)');
        if (!pairs.length || pairs.some(function (pair) { return !pair || !pair.label || !/^[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?$/.test(pair.value) /* renderer Number() shape: 5. and 1e3 both render */ || !isFinite(Number(pair.value)); }) ||
            new Set(labels).size !== labels.length) mdxProblems.push('Chart data (unique Label:value pairs)');
      }
      if (seg.name === 'Progress') {
        var pv = /^[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?$/.test(String(seg.props.value || '').trim()) ? Number(seg.props.value) : NaN; // +40/40./1e2 render in preview
        if (!isFinite(pv) || pv < 0 || pv > 100) mdxProblems.push('Progress value 0-100');
      }
      if (seg.name === 'Calendar' && !String(seg.props.date || '').trim()) mdxProblems.push('Calendar date missing');
      if (seg.name === 'Quiz') {
        var qopts = String(seg.props.options || '').split('|').map(function (o) { return o.trim(); }).filter(Boolean);
        if (qopts.length > 12) mdxProblems.push('Quiz options (at most 12)');
        if (qopts.length < 2) mdxProblems.push('Quiz needs 2+ options');
        else if (new Set(qopts).size !== qopts.length) mdxProblems.push('Quiz duplicate options');
        if (!String(seg.props.question || seg.children || '').trim()) mdxProblems.push('Quiz question missing');
      }
      if (seg.name === 'Callout' && seg.props.type && !/^(note|tip|important|warning|caution)$/i.test(String(seg.props.type).trim())) mdxProblems.push('Callout type');
      if (seg.name === 'Badge') {
        if (seg.props.tone && !/^(note|tip|important|warning|caution)$/i.test(String(seg.props.tone).trim())) mdxProblems.push('Badge tone');
        if (!String(seg.props.label || seg.children || '').trim()) mdxProblems.push('Badge label missing');
      }
      if (['Callout', 'Mermaid', 'Table', 'Accordion', 'Steps', 'Timeline', 'Tabs'].indexOf(seg.name) !== -1 &&
          !String(seg.children || '').trim()) mdxProblems.push(seg.name + ' body empty');
      // Platform caps: Steps/Timeline 100 entries, Mermaid 200 lines.
      // Preview shows 200 rows, so over-cap bodies looked fine here
      // and only failed at portfolio validation.
      if ((seg.name === 'Steps' || seg.name === 'Timeline') &&
          String(seg.children || '').split(/\r?\n/).filter(function (l) { return l.trim(); }).length > 100)
        mdxProblems.push(seg.name + ' entries (at most 100)');
      if (seg.name === 'Tabs' && String(seg.children || '').split(/\r?\n/).filter(function (l) { return l.trim(); }).length > 12)
        mdxProblems.push('Tabs entries (at most 12)');
      if (seg.name === 'Mermaid' && String(seg.children || '').split(/\r?\n/).length > 200)
        mdxProblems.push('Mermaid source (at most 200 lines)');
    }
    walkComponents(scanComponents(body), 0);
    // Unclosed JSX renders as raw text in preview and breaks portfolio
    // MDX, yet scanComponents silently skips it: balance open/close tags
    // per name in prose (code already stripped) and flag any remainder.
    var tagBalance = Object.create(null);
    prose = prose.replace(/\\</g, ' ');
    var tagScan = /<(\/?)([A-Z][A-Za-z0-9]*)((?:\s+(?:[^<>"'/]+|"[^"]*"|'[^']*'|\{[^{}]*\})+?)?)\s*(\/?)>/g;
    var tm;
    while ((tm = tagScan.exec(prose))) {
      if (tm[4] === '/') continue;
      tagBalance[tm[2]] = (tagBalance[tm[2]] || 0) + (tm[1] === '/' ? -1 : 1);
    }
    Object.keys(tagBalance).forEach(function (name) {
      if (tagBalance[name] > 0) mdxProblems.push('Unclosed <' + name + '>');
      else if (tagBalance[name] < 0) mdxProblems.push('Stray </' + name + '>');
    });
    var emptyLinks = (prose.match(/\[[^\]]*\]\(\s*(?:<>)?\s*\)/g) || []).length +
      // An empty reference definition ([b]: <>) is the same dead link
      // one indirection away; inline-only matching passed it.
      (prose.match(/(?:^|\n)[ \t]{0,3}\[[^\]]+\]:[ \t]*(?:<>)?[ \t]*(?:\n|$)/g) || []).length;
    // Raw HTML the preview sanitizer strips must not sail through the
    // publish check into the portfolio: script/iframe/form/style tags,
    // on* handlers, inline style overlays and script-scheme links.
    // Browsers entity-decode hrefs before navigating, so
    // &#106;avascript: / jav&#x09;ascript: are live script links even
    // though the raw text never spells the scheme. Decode numeric and
    // the whitespace/colon named entities before scanning.
    var schemeDecoded = prose
      .replace(/&#(\d+);?/g, function (_, n) { return String.fromCharCode(Math.min(+n, 0x10ffff)); })
      .replace(/&#[xX]([0-9a-fA-F]+);?/g, function (_, h) { return String.fromCharCode(Math.min(parseInt(h, 16), 0x10ffff)); })
      .replace(/&(Tab|NewLine|colon);/gi, function (_, name) {
        return name.toLowerCase() === 'colon' ? ':' : name.toLowerCase() === 'tab' ? '\t' : '\n';
      });
    var schemeScan = schemeDecoded.replace(/[\t\r\n]/g, '');
    // Reference definitions need their line boundaries (schemeScan joins
    // lines, so "[x][a][a]: javascript:" has no space before the def).
    var schemeScanLines = schemeDecoded.replace(/[\t\r]/g, '').replace(/\n+/g, ' ');
    var unsafeRaw = /<\s*(script|iframe|object|embed|form|style|link|meta|base)\b/i.test(prose) ||
      /<[^>]+\son[a-z]+\s*=/i.test(prose) ||
      /<[^>]+\sstyle\s*=/i.test(prose) ||
      /\]\([\s\x00-\x1f\x7f]*<?[\s\x00-\x1f\x7f]*(?:(?:javascript|vbscript)\s*:|data\s*:\s*(?:text\/html|image\/svg\+xml)\s*[;:,])/i.test(schemeScan) ||
      // Reference definitions ([a]: javascript:...) and autolinks
      // (<javascript:...>) are live links too; neither spells ]( or href=.
      /(?:^|\s)\[[^\]]+\]:[\s\x00-\x1f\x7f]*<?[\s\x00-\x1f\x7f]*(?:(?:javascript|vbscript)\s*:|data\s*:\s*(?:text\/html|image\/svg\+xml)\s*[;:,])/i.test(schemeScanLines) ||
      /<\s*(?:(?:javascript|vbscript)\s*:|data\s*:\s*(?:text\/html|image\/svg\+xml)\s*[;:,])/i.test(schemeScan) ||
      /<[^>]+\s(?:href|src|action|xlink:href|formaction)\s*=\s*["']?\s*(?:(?:javascript|vbscript)\s*:|data\s*:\s*(?:text\/html|image\/svg\+xml)\s*[;:,])/i.test(schemeScan);
    imagesNoAlt += (prose.match(/<img\b(?![^>]*\balt\s*=\s*["'][^"']+["'])[^>]*>/gi) || []).length;
    var checks = [
      { id: 'title', ok: !!fm.title, label: 'Title set', hint: 'Add frontmatter title or an H1.' },
      { id: 'slug', ok: /^[\p{L}\p{N}\p{M}]+(-[\p{L}\p{N}\p{M}]+)*$/u.test(fm.slug || ''), label: 'Slug is URL-safe', hint: 'Use lowercase words separated by hyphens.' },
      { id: 'excerpt', ok: (fm.excerpt || '').length >= 40, label: 'Excerpt is descriptive (40+ chars)', hint: 'Write a one-line summary for cards and search.' },
      { id: 'tags', ok: Array.isArray(fm.tags) && fm.tags.length > 0, label: 'At least one tag', hint: 'Add tags in frontmatter, e.g. tags: [java, spring].' },
      { id: 'cover', ok: !!safeImageUrl(fm.cover || ''), label: 'Cover image set', hint: fm.cover ? 'Cover must be an https or site-relative image URL.' : 'Optional but recommended for portfolio cards.' },
      { id: 'headings', ok: headings.length > 0, label: 'Has headings for outline/TOC', hint: 'Add ## section headings.' },
      { id: 'unknown', ok: unknown.length === 0, label: 'No unknown MDX components', hint: unknown.length ? 'Unknown: ' + unknown.slice(0, 10).join(', ') + (unknown.length > 10 ? ' +' + (unknown.length - 10) + ' more' : '') + ' (kept out of .md export).' : '' },
      { id: 'alt', ok: imagesNoAlt === 0, label: 'All images have alt text', hint: imagesNoAlt + ' image(s) missing alt text.' },
      { id: 'links', ok: emptyLinks === 0, label: 'No empty links', hint: emptyLinks + ' link(s) with an empty URL.' },
      { id: 'mdx', ok: mdxProblems.length === 0, label: 'MDX components are valid', hint: mdxProblems.length ? 'Fix: ' + mdxProblems.join(', ') + '.' : '' },
      { id: 'safe', ok: !unsafeRaw, label: 'No unsafe raw HTML or script links', hint: unsafeRaw ? 'Remove script/iframe/form/style tags, on* handlers, inline styles and javascript:/data:text/html/data:image/svg+xml links.' : '' }
    ];
    var passed = checks.filter(function (c) { return c.ok; }).length;
    return {
      words: words,
      readingMinutes: Math.max(1, Math.round(words / 200)),
      headings: headings,
      embeds: exported.embeds.length,
      unknownComponents: unknown,
      checks: checks,
      score: passed + '/' + checks.length,
      ready: passed === checks.length
    };
  }


  /* Safe arithmetic evaluator for <Calculator>: numbers + - * / % ( ) only.
     Recursive descent; never eval(). Returns null on invalid input. */
  function evaluateExpression(input) {
    var text = String(input || '').replace(/\s+/g, '');
    // Cap length/nesting: '((((…' x100k recursed until the click handler
    // threw a stack overflow instead of showing Error.
    if (!text || text.length > 200 || !/^[0-9.+\-*/%()]+$/.test(text)) return null;
    var pos = 0;
    function peek() { return text.charAt(pos); }
    function parseExpr() {
      var value = parseTerm();
      while (peek() === '+' || peek() === '-') {
        var op = text.charAt(pos++);
        var rhs = parseTerm();
        if (value === null || rhs === null) return null;
        value = op === '+' ? value + rhs : value - rhs;
      }
      return value;
    }
    function parseTerm() {
      var value = parseFactor();
      while (peek() === '*' || peek() === '/' || peek() === '%') {
        var op = text.charAt(pos++);
        var rhs = parseFactor();
        if (value === null || rhs === null || (op !== '*' && rhs === 0)) return null;
        value = op === '*' ? value * rhs : op === '/' ? value / rhs : value % rhs;
      }
      return value;
    }
    var depth = 0;
    function parseFactor() {
      if (++depth > 50) { depth--; return null; }
      try {
        return parseFactorInner();
      } finally { depth--; }
    }
    function parseFactorInner() {
      if (peek() === '-') { pos++; var neg = parseFactor(); return neg === null ? null : -neg; }
      if (peek() === '+') { pos++; return parseFactor(); }
      if (peek() === '(') {
        pos++;
        var inner = parseExpr();
        if (inner === null || peek() !== ')') return null;
        pos++;
        return inner;
      }
      var match = text.slice(pos).match(/^(\d+(\.\d+)?|\.\d+)/);
      if (!match) return null;
      pos += match[0].length;
      return Number(match[0]);
    }
    var result = parseExpr();
    if (result === null || pos !== text.length || !isFinite(result)) return null;
    return Math.round(result * 1e10) / 1e10;
  }

  /* Palette customisation (GATE-style hide/show), persisted locally.
     Search/order semantics mirror @gokulsaraswat/mdx
     searchMdxComponents/orderMdxComponents so editor, platform and
     portfolio admin find/order the same 18 names the same way. */
  var PALETTE_SETTINGS_KEY = 'inkforge.palette.hidden';
  var PALETTE_FAVOURITES_KEY = 'inkforge.palette.favourites';
  var PALETTE_RECENTS_KEY = 'inkforge.palette.recents';
  var PALETTE_DENSITY_KEY = 'inkforge.palette.density';
  var PALETTE_CATEGORY_KEY = 'inkforge.palette.category';
  function cleanNames(value) {
    if (!Array.isArray(value)) return [];
    var seen = {};
    return value.filter(function (name) {
      if (typeof name !== 'string' || !ALLOWED[name] || seen[name]) return false;
      seen[name] = true; return true;
    });
  }
  function visibleComponents(hidden) {
    var set = {};
    cleanNames(hidden).forEach(function (name) { set[name] = true; });
    return COMPONENTS.filter(function (c) { return !set[c.name]; });
  }
  function foldSearch(value) {
    return String(value == null ? '' : value).slice(0, 200).normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '').toLowerCase()
      .replace(/ß/g, 'ss').replace(/æ/g, 'ae').replace(/œ/g, 'oe')
      .replace(/ø/g, 'o').replace(/đ/g, 'd').replace(/ł/g, 'l').replace(/þ/g, 'th');
  }
  function searchComponents(query) {
    var tokens = foldSearch(query).split(/\s+/).filter(Boolean).slice(0, 8);
    if (!tokens.length) return COMPONENTS.slice();
    var scored = [];
    COMPONENTS.forEach(function (component, index) {
      var haystack = foldSearch(component.name + ' ' + component.label + ' ' + component.description);
      if (!tokens.every(function (token) { return haystack.indexOf(token) !== -1; })) return;
      var joined = tokens.join(' ');
      var name = foldSearch(component.name);
      var score = name === joined ? 0 : name.indexOf(joined) === 0 ? 1
        : foldSearch(component.label).indexOf(joined) === 0 ? 2 : 3;
      scored.push({ component: component, score: score, index: index });
    });
    return scored.sort(function (a, b) { return a.score - b.score || a.index - b.index; })
      .map(function (row) { return row.component; });
  }
  function orderComponents(options) {
    var opts = options && typeof options === 'object' ? options : {};
    var hidden = {};
    cleanNames(opts.hidden).forEach(function (name) { hidden[name] = true; });
    var pinned = cleanNames([].concat(cleanNames(opts.favourites), cleanNames(opts.recents)))
      .filter(function (name) { return !hidden[name]; });
    var pinnedSet = {};
    pinned.forEach(function (name) { pinnedSet[name] = true; });
    return pinned.map(function (name) { return ALLOWED[name]; }).concat(
      COMPONENTS.filter(function (c) { return !hidden[c.name] && !pinnedSet[c.name]; }));
  }
  /* Category chips: one-tap phone filtering of the 18 components.
     Every component belongs to exactly one category; unknown = structure. */
  var COMPONENT_CATEGORIES = [
    { id: 'all', label: 'All' }, { id: 'media', label: 'Media' },
    { id: 'structure', label: 'Structure' }, { id: 'learn', label: 'Learn' },
    { id: 'interactive', label: 'Interactive' }
  ];
  var CATEGORY_BY_NAME = {
    YouTube: 'media', Spotify: 'media', Tweet: 'media', CodePen: 'media', Image: 'media', Mermaid: 'media',
    Callout: 'structure', Table: 'structure', Accordion: 'structure', Steps: 'structure',
    Badge: 'structure', Timeline: 'structure', Tabs: 'structure',
    Chart: 'learn', Quiz: 'learn', Calendar: 'learn', Progress: 'learn',
    Calculator: 'interactive'
  };
  function componentCategory(name) { return CATEGORY_BY_NAME[name] || 'structure'; }
  function filterComponents(list, category) {
    var rows = Array.isArray(list) ? list : [];
    if (!category || category === 'all') return rows.slice();
    return rows.filter(function (c) { return c && componentCategory(c.name) === category; });
  }
  /* Document insights for the export sheet: honest counts only.
     Fenced code is counted as blocks, not as headings/links/tasks;
     frontmatter is not body words. Hindi combining marks stay in words. */
  function documentInsights(source) {
    var text = String(source == null ? '' : source).slice(0, 2000000);
    var body = text;
    try { var fm = parseFrontmatter(text); if (fm && typeof fm.body === 'string') body = fm.body; } catch (e) {}
    var codeBlocks = 0;
    var prose = body.replace(/^[ \t]*(`{3,}|~{3,})[^\n]*\n[\s\S]*?^[ \t]*\1[ \t]*$/gm,
      function () { codeBlocks++; return ''; });
    var words = (prose.match(/[\p{L}\p{N}][\p{L}\p{M}\p{N}'-]*/gu) || []).length;
    var headings = (prose.match(/^#{1,6}[ \t]+\S/gm) || []).length;
    var images = (prose.match(/!\[[^\]]*\]\([^)]*\)/g) || []).length;
    var links = ((prose.match(/(^|[^!])\[[^\]]+\]\([^)]*\)/g) || []).length);
    var tasksTotal = (prose.match(/^[ \t]*[-*+] \[[ xX]\]/gm) || []).length;
    var tasksDone = (prose.match(/^[ \t]*[-*+] \[[xX]\]/gm) || []).length;
    var components = 0;
    try { components = scanComponents(body).filter(function (seg) { return seg.type === 'component'; }).length; } catch (e) {}
    var sentences = (prose.replace(/\]\([^)]*\)/g, ']').match(/[^.!?\u0964]+[.!?\u0964]+/g) || []).length; // link URLs are not sentences
    return { words: words, characters: prose.replace(/\s/g, '').length, sentences: sentences,
      readingMinutes: words ? Math.max(1, Math.round(words / 200)) : 0,
      headings: headings, links: links, images: images, codeBlocks: codeBlocks,
      tasksDone: tasksDone, tasksTotal: tasksTotal, components: components };
  }
  /* One-line, copy-ready insights summary (export sheet + clipboard).
     Junk input reads as zeroes; never throws. */
  function formatInsightsSummary(ins, title) {
    var n = function (v) { return typeof v === 'number' && isFinite(v) && v > 0 ? Math.floor(v) : 0; };
    var s = ins && typeof ins === 'object' ? ins : {};
    var head = String(title == null ? '' : title).replace(/\s+/g, ' ').trim().slice(0, 120);
    var parts = [n(s.words) + ' words', '~' + n(s.readingMinutes) + ' min read',
      n(s.headings) + ' headings', n(s.links) + ' links', n(s.images) + ' images',
      n(s.codeBlocks) + ' code blocks', n(s.components) + ' MDX components'];
    if (n(s.tasksTotal)) parts.push('tasks ' + n(s.tasksDone) + '/' + n(s.tasksTotal));
    return (head ? head + ' — ' : '') + parts.join(' · ');
  }
  /* Copy-ready heading outline (indented by level); fenced code and
     frontmatter never contribute headings. Junk input -> ''. */
  function documentOutline(source) {
    var text = String(source == null ? '' : source).slice(0, 2000000);
    var body = text;
    try { var fm = parseFrontmatter(text); if (fm && typeof fm.body === 'string') body = fm.body; } catch (e) {}
    var prose = body.replace(/^[ \t]*(`{3,}|~{3,})[^\n]*\n[\s\S]*?^[ \t]*\1[ \t]*$/gm, '');
    var out = [];
    prose.split('\n').forEach(function (line) {
      var m = line.match(/^(#{1,6})[ \t]+(.+?)\s*#*\s*$/);
      if (m) out.push(new Array(m[1].length).join('  ') + '- ' + m[2].replace(/\s+/g, ' ').trim().slice(0, 160));
    });
    return out.join('\n');
  }
  /* Component inventory (platform mdxComponentInventory parity): allowlisted
     usages only, nested included, registry order. Fenced examples are text
     segments in scanComponents, so they never count. Junk -> []. */
  function componentInventory(source) {
    var counts = {};
    var walk = function (text, depth) {
      if (depth > 8) return;
      scanComponents(text).forEach(function (seg) {
        if (seg.type !== 'component' || !ALLOWED[seg.name]) return;
        counts[seg.name] = (counts[seg.name] || 0) + 1;
        if (seg.children) walk(seg.children, depth + 1);
      });
    };
    try { walk(String(source == null ? '' : source).slice(0, 2000000), 0); } catch (e) {}
    return COMPONENTS.filter(function (c) { return counts[c.name]; })
      .map(function (c) { return { name: c.name, count: counts[c.name] }; });
  }
  function formatComponentInventory(source) {
    return componentInventory(source).map(function (e) {
      return e.name + (e.count > 1 ? ' \u00d7' + e.count : '');
    }).join(' \u00b7 ');
  }
  /* Link inventory (platform mdxLinkInventory parity): markdown links and
     images outside fenced code/frontmatter, deduped by kind+URL keeping the
     first label, capped at 200. Junk -> []. */
  function linkInventory(source) {
    var text = String(source == null ? '' : source).slice(0, 2000000);
    var body = text;
    try { var fm = parseFrontmatter(text); if (fm && typeof fm.body === 'string') body = fm.body; } catch (e) {}
    var prose = body.replace(/^[ \t]*(`{3,}|~{3,})[^\n]*\n[\s\S]*?^[ \t]*\1[ \t]*$/gm, '');
    var seen = {}, out = [], m;
    var re = /(!?)\[([^\]]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g;
    while ((m = re.exec(prose)) && out.length < 200) {
      var kind = m[1] ? 'image' : 'link', url = m[3].slice(0, 500), key = kind + ' ' + url;
      if (seen[key]) continue;
      seen[key] = 1;
      out.push({ kind: kind, label: m[2].replace(/\s+/g, ' ').trim().slice(0, 160), url: url });
    }
    return out;
  }
  function formatLinkInventory(source) {
    return linkInventory(source).map(function (e) {
      return '- ' + (e.kind === 'image' ? 'image: ' : '') + (e.label ? e.label + ' — ' : '') + e.url;
    }).join('\n');
  }
  /* MD / MDX mode: .mdx name or allowlisted components present = MDX.
     modeFileName swaps only the extension, never the document. */
  function docMode(fileName, source) {
    if (/\.mdx$/i.test(String(fileName || ''))) return 'mdx';
    return componentInventory(source).length ? 'mdx' : 'md';
  }
  function modeFileName(fileName, mode) {
    var name = String(fileName || 'untitled.md').slice(0, 255);
    var base = name.replace(/\.(md|mdx|markdown|txt)$/i, '') || 'untitled';
    return base + (mode === 'mdx' ? '.mdx' : '.md');
  }
  function loadPaletteList(key) {
    try {
      var raw = global.localStorage && global.localStorage.getItem(key);
      return cleanNames(raw ? JSON.parse(raw) : []);
    } catch (e) { return []; }
  }
  function savePaletteList(key, names) {
    try { if (global.localStorage) global.localStorage.setItem(key, JSON.stringify(cleanNames(names))); } catch (e) { /* storage unavailable */ }
  }
  function loadHiddenComponents() { return loadPaletteList(PALETTE_SETTINGS_KEY); }
  function saveHiddenComponents(hidden) { savePaletteList(PALETTE_SETTINGS_KEY, hidden); }
  function loadPaletteDensity() {
    try { return global.localStorage && global.localStorage.getItem(PALETTE_DENSITY_KEY) === 'compact' ? 'compact' : 'comfortable'; }
    catch (e) { return 'comfortable'; }
  }

  /* Cross-app hand-off: #import=<base64url utf8> carries a document from
     GSpace/hub into InkForge without any token or server. */
  function encodeHandoff(text) {
    var bytes = new TextEncoder().encode(String(text || ''));
    var binary = '';
    // Chunked: per-byte string concat is quadratic on a large document.
    for (var i = 0; i < bytes.length; i += 0x8000) {
      binary += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    }
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function decodeHandoff(value) {
    try {
      var base64 = String(value || '').replace(/-/g, '+').replace(/_/g, '/');
      while (base64.length % 4) base64 += '=';
      var binary = atob(base64);
      var bytes = new Uint8Array(binary.length);
      for (var i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      return new TextDecoder('utf-8', { fatal: true }).decode(bytes); // invalid UTF-8 is not a document
    } catch (e) { return null; }
  }

  /* Ft: blog writing + languages + colour themes (12). Blog sync is
     copy-.mdx + open Studio (admin import) — static Pages app holds no
     service credentials, so nothing uploads silently. */
  var LANGUAGES = [
    { code: 'en', label: 'English' }, { code: 'hi', label: 'हिन्दी' },
    { code: 'hinglish', label: 'Hinglish' }, { code: 'es', label: 'Español' },
    { code: 'fr', label: 'Français' }, { code: 'de', label: 'Deutsch' },
    { code: 'ja', label: '日本語' }, { code: 'ar', label: 'العربية' }
  ];
  var COLOUR_THEMES = [
    { id: 'mint', label: 'Mint', accent: '#34d399' }, { id: 'ocean', label: 'Ocean', accent: '#38bdf8' },
    { id: 'violet', label: 'Violet', accent: '#a78bfa' }, { id: 'rose', label: 'Rose', accent: '#fb7185' },
    { id: 'amber', label: 'Amber', accent: '#fbbf24' }, { id: 'lime', label: 'Lime', accent: '#a3e635' },
    { id: 'teal', label: 'Teal', accent: '#2dd4bf' }, { id: 'indigo', label: 'Indigo', accent: '#818cf8' },
    { id: 'peach', label: 'Peach', accent: '#fdba74' }, { id: 'sky', label: 'Sky', accent: '#7dd3fc' },
    { id: 'grape', label: 'Grape', accent: '#e879f9' }, { id: 'mono', label: 'Mono', accent: '#e5e7eb' }
  ];
  function blogTemplate(options) {
    var opts = options || {};
    var lang = LANGUAGES.some(function (l) { return l.code === opts.lang; }) ? opts.lang : 'en';
    var title = String(opts.title || 'Untitled post').replace(/[\r\n"]/g, ' ').trim().slice(0, 300) || 'Untitled post';
    var date = /^\d{4}-\d{2}-\d{2}$/.test(opts.date || '') ? opts.date : new Date().toISOString().slice(0, 10);
    return '---\ntitle: "' + title + '"\nslug: ' + slugify(title) + '\ntype: blog\nlang: ' + lang +
      '\ndate: ' + date + '\ntags: []\ndraft: true\n---\n\n# ' + title + '\n\nWrite your post here…\n';
  }
  function ensureBlogFrontmatter(source, lang) {
    var text = String(source == null ? '' : source);
    if (!text.trim()) return blogTemplate({ lang: lang });
    var parsed = parseFrontmatter(text);
    var attrs = parsed.attributes || {};
    if (attrs.title && attrs.lang && attrs.type) return text;
    var h1 = text.match(/^#\s+(.+)$/m);
    var title = typeof attrs.title === 'string' && attrs.title ? attrs.title : (h1 ? h1[1].trim() : 'Untitled post');
    var head = blogTemplate({ title: title, lang: attrs.lang || lang }).split('\n\n# ')[0] + '\n\n';
    return parsed.hasFrontmatter ? text : head + text.replace(/^\s+/, '');
  }

  /* Block editor (Notion-style, raw-safe): split on blank lines while
     keeping frontmatter, fenced code, multi-line MDX components, tables,
     lists/tasks and quotes intact as single blocks. Joining unedited
     blocks reproduces the document; reorder/edit only via explicit Apply.
     Caps are honest: blocksTruncated() lets the UI refuse Apply instead
     of silently dropping the tail of a huge document. */
  var BLOCK_LIMIT = 5000;
  function splitBlocks(source) {
    var text = String(source == null ? '' : source).replace(/\r\n?/g, '\n').slice(0, 2000000);
    var out = [], rest = text;
    var fm = text.match(/^---\n[\s\S]*?\n---\n?/);
    if (fm) { out.push({ kind: 'frontmatter', text: fm[0].replace(/\n$/, '') }); rest = text.slice(fm[0].length); }
    var lines = rest.split('\n'), cur = [], fence = null, jsxDepth = 0;
    var flush = function () { var t = cur.join('\n').trim(); if (t) out.push({ kind: blockKind(t), text: t }); cur = []; };
    var jsxDelta = function (line) {
      var delta = 0, m, re = /<(\/?)([A-Z][A-Za-z0-9]*)((?:[^>"']|"[^"]*"|'[^']*')*?)(\/?)>/g;
      while ((m = re.exec(line))) { if (m[1]) delta--; else if (!m[4]) delta++; }
      return delta;
    };
    lines.forEach(function (line) {
      var f = line.match(/^[ \t]*(`{3,}|~{3,})/);
      if (fence) { cur.push(line); if (f && f[1][0] === fence) { fence = null; flush(); } return; }
      if (jsxDepth > 0) {
        cur.push(line); jsxDepth = Math.max(0, jsxDepth + jsxDelta(line));
        if (jsxDepth === 0) flush();
        return;
      }
      if (f) { flush(); fence = f[1][0]; cur.push(line); return; }
      if (!line.trim()) { flush(); return; }
      // A heading is its own block even without a following blank line.
      if (/^#{1,6}[ \t]/.test(line) && cur.length) flush();
      cur.push(line);
      jsxDepth = Math.max(0, jsxDelta(line));
      if (jsxDepth === 0 && /^<[A-Z][A-Za-z0-9]*/.test(line.trim()) && /<\/[A-Z][A-Za-z0-9]*>[ \t]*$|\/>[ \t]*$/.test(line.trim())) flush();
      else if (/^#{1,6}[ \t]/.test(line)) flush();
    });
    flush();
    return out.slice(0, BLOCK_LIMIT);
  }
  function blocksTruncated(source) {
    var text = String(source == null ? '' : source);
    if (text.length > 2000000) return true;
    return splitBlocks(text).length >= BLOCK_LIMIT && joinBlocks(splitBlocks(text)).trim() !== text.replace(/\r\n?/g, '\n').trim();
  }
  function blockKind(text) {
    var t = String(text || '');
    if (/^#{1,6}[ \t]/.test(t)) return 'heading';
    if (/^[ \t]*(`{3,}|~{3,})/.test(t)) return 'code';
    if (/^<[A-Z][A-Za-z0-9]*/.test(t)) return 'component';
    if (/^[ \t]*[-*+] \[[ xX]\]/.test(t)) return 'task';
    if (/^[ \t]*[-*+] /.test(t) || /^[ \t]*\d+[.)] /.test(t)) return 'list';
    if (/^>/.test(t)) return 'quote';
    if (/^\|/.test(t) && /\n[ \t]*\|?[ \t:|-]+\|/.test(t)) return 'table';
    if (/^!\[|^<img/i.test(t)) return 'media';
    if (/^(?:-{3,}|\*{3,}|_{3,})[ \t]*$/.test(t.trim())) return 'divider';
    return 'text';
  }
  function joinBlocks(blocks) {
    return (Array.isArray(blocks) ? blocks : [])
      .map(function (b) { return b && typeof b.text === 'string' ? b.text.trim() : ''; })
      .filter(Boolean).join('\n\n') + '\n';
  }
  function moveBlock(blocks, from, to) {
    var rows = (Array.isArray(blocks) ? blocks : []).slice();
    if (from < 0 || from >= rows.length || to < 0 || to >= rows.length || from === to) return rows;
    var item = rows.splice(from, 1)[0];
    rows.splice(to, 0, item);
    return rows;
  }
  function duplicateBlock(blocks, index) {
    var rows = (Array.isArray(blocks) ? blocks : []).slice();
    if (index < 0 || index >= rows.length) return rows;
    rows.splice(index + 1, 0, { kind: rows[index].kind, text: rows[index].text });
    return rows;
  }
  function insertBlockAfter(blocks, index, text) {
    var rows = (Array.isArray(blocks) ? blocks : []).slice();
    var at = Math.max(-1, Math.min(index, rows.length - 1));
    var value = typeof text === 'string' && text.trim() ? text.trim() : 'New block';
    rows.splice(at + 1, 0, { kind: blockKind(value), text: value });
    return rows;
  }
  /* Notion "turn into": rewrap the block's own words, never invent or
     drop content. Component/frontmatter/code bodies stay untouched
     except an explicit turn to text/heading unwraps only the marker. */
  function turnBlock(text, kind) {
    var raw = String(text == null ? '' : text).trim();
    if (!raw) return raw;
    var lines = raw.split('\n');
    var bare = lines.map(function (l) {
      return l.replace(/^#{1,6}[ \t]+/, '').replace(/^>[ \t]?/, '')
        .replace(/^[ \t]*[-*+] \[[ xX]\][ \t]+/, '').replace(/^[ \t]*[-*+][ \t]+/, '')
        .replace(/^[ \t]*\d+[.)][ \t]+/, '');
    });
    if (kind === 'text') return bare.join('\n');
    if (kind === 'heading') return '## ' + bare.join(' ').replace(/\s+/g, ' ').trim();
    if (kind === 'quote') return bare.map(function (l) { return '> ' + l; }).join('\n');
    if (kind === 'task') return bare.filter(function (l) { return l.trim(); }).map(function (l) { return '- [ ] ' + l.trim(); }).join('\n');
    if (kind === 'list') return bare.filter(function (l) { return l.trim(); }).map(function (l) { return '- ' + l.trim(); }).join('\n');
    if (kind === 'code') {
      if (/^[ \t]*(`{3,}|~{3,})/.test(raw)) return raw;
      var ticks = '```'; while (raw.indexOf(ticks) !== -1) ticks += '`';
      return ticks + '\n' + raw + '\n' + ticks;
    }
    return raw;
  }

  /* ---------- overlay UI (insert menu / portfolio export / phone dock) ---------- */

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function openOverlay(title, subtitle, buildBody) {
    closeOverlay();
    var previousFocus = document.activeElement;
    var previousOverflow = document.body.style.overflow;
    var backdrop = el('div', 'inkforge-backdrop');
    backdrop.id = 'inkforge-overlay';
    var cardNode = el('div', 'inkforge-sheet');
    cardNode.setAttribute('role', 'dialog');
    cardNode.setAttribute('aria-modal', 'true');
    cardNode.setAttribute('aria-label', title);
    var head = el('div', 'inkforge-sheet__head');
    var copy = el('div');
    copy.appendChild(el('h3', 'inkforge-sheet__title', title));
    if (subtitle) copy.appendChild(el('p', 'inkforge-sheet__subtitle', subtitle));
    var closeBtn = el('button', 'inkforge-btn inkforge-btn--ghost', '✕ Close');
    closeBtn.type = 'button';
    closeBtn.addEventListener('click', closeOverlay);
    head.appendChild(copy);
    head.appendChild(closeBtn);
    var body = el('div', 'inkforge-sheet__body');
    buildBody(body, closeOverlay);
    cardNode.appendChild(head);
    cardNode.appendChild(body);
    backdrop.appendChild(cardNode);
    backdrop.addEventListener('click', function (event) { if (event.target === backdrop) closeOverlay(); });
    // aria-modal must be real: trap Tab inside, Escape works even if
    // focus escaped, and the editor behind cannot scroll on phones.
    backdrop._onKeydown = function (event) {
      if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); closeOverlay(); return; }
      if (event.key !== 'Tab') return;
      var focusable = cardNode.querySelectorAll('button:not([disabled]), a[href], input:not([disabled]), select, textarea, summary, [tabindex]:not([tabindex="-1"])');
      var visible = Array.prototype.filter.call(focusable, function (node) { return node.offsetParent !== null || node === document.activeElement; });
      if (!visible.length) { event.preventDefault(); return; }
      var firstNode = visible[0];
      var lastNode = visible[visible.length - 1];
      if (event.shiftKey && (document.activeElement === firstNode || !cardNode.contains(document.activeElement))) {
        event.preventDefault(); lastNode.focus();
      } else if (!event.shiftKey && (document.activeElement === lastNode || !cardNode.contains(document.activeElement))) {
        event.preventDefault(); firstNode.focus();
      }
    };
    document.addEventListener('keydown', backdrop._onKeydown, true);
    document.body.style.overflow = 'hidden';
    document.body.appendChild(backdrop);
    // Focus the first body control, not Close: keyboard/SR users landed
    // on the exit instead of the action they opened the sheet for.
    var first = body.querySelector('button:not([disabled]), a[href], input:not([disabled]), summary') ||
      cardNode.querySelector('button:not([disabled])');
    if (first) first.focus();
    backdrop._returnFocus = previousFocus;
    backdrop._previousOverflow = previousOverflow;
    return backdrop;
  }

  function closeOverlay() {
    var existing = document.getElementById('inkforge-overlay');
    if (!existing) return;
    var target = existing._returnFocus;
    if (existing._onKeydown) document.removeEventListener('keydown', existing._onKeydown, true);
    document.body.style.overflow = existing._previousOverflow || '';
    existing.parentNode.removeChild(existing);
    if (target && target.focus && document.contains(target)) target.focus();
  }

  function openBlockEditor(options) {
    var opts = options || {};
    var blocks = splitBlocks(opts.source || '');
    var truncated = blocksTruncated(opts.source || '');
    var shown = Math.max(60, Math.min(blocks.length, (opts.shown || 60))); // lazy render: big docs stay fast on phone
    openOverlay('Blocks', 'Drag ⠿ (touch too) or Alt+↑/↓ to reorder · + adds below · / inserts a component · Apply keeps raw MD/MDX as source of truth.', function (body, close) {
      var list = el('div', 'inkforge-blocks');
      var more = el('button', 'inkforge-btn inkforge-btn--ghost', 'Show more blocks');
      more.type = 'button';
      var focusIndex = typeof opts.focusIndex === 'number' ? opts.focusIndex : -1;
      var focusKind = 'text'; // move/turn/drop focus their control, not the textarea (phone keyboard pop)
      var renderedOnce = false;
      function render() {
        list.textContent = '';
        list.classList.toggle('is-rerender', renderedOnce); renderedOnce = true;
        blocks.slice(0, shown).forEach(function (block, i) {
          var row = el('div', 'inkforge-block');
          row.dataset.index = String(i);
          row.addEventListener('dragover', function (e) { e.preventDefault(); row.classList.add('is-drop-target'); });
          row.addEventListener('dragleave', function () { row.classList.remove('is-drop-target'); });
          row.addEventListener('drop', function (e) {
            e.preventDefault(); row.classList.remove('is-drop-target');
            var from = Number(e.dataTransfer.getData('text/plain'));
            blocks = moveBlock(blocks, from, i); focusIndex = i; focusKind = 'kind'; render();
          });
          var head = el('div', 'inkforge-block__head');
          var handle = el('button', 'inkforge-block__kind', '⠿ ' + block.kind);
          handle.type = 'button';
          handle.title = 'Drag to reorder block ' + (i + 1);
          handle.setAttribute('aria-label', 'Drag to reorder block ' + (i + 1) + ' (' + block.kind + ')');
          // Drag starts from the handle only: whole-row draggable broke
          // text selection/editing inside the block on laptop.
          handle.addEventListener('mousedown', function () { row.draggable = true; });
          // A plain click (no drag) left the row draggable forever,
          // hijacking later text selection inside the block.
          handle.addEventListener('mouseup', function () { row.draggable = false; });
          // Touch/pen: HTML5 drag never fires, so the handle itself
          // drags (Notion-style). Mouse keeps native drag above.
          handle.addEventListener('pointerdown', function (e) {
            if (e.pointerType === 'mouse') return;
            var startY = e.clientY, target = i, moved = false;
            row.classList.add('is-dragging');
            function rows() { return list.querySelectorAll('.inkforge-block'); }
            function onMove(ev) {
              if (Math.abs(ev.clientY - startY) > 6) moved = true;
              if (!moved) return;
              ev.preventDefault();
              var sheet = list.closest('.inkforge-sheet');
              if (sheet) { var sr = sheet.getBoundingClientRect();
                if (ev.clientY < sr.top + 56) sheet.scrollTop -= 14;
                else if (ev.clientY > sr.bottom - 56) sheet.scrollTop += 14; }
              rows().forEach(function (r, j) {
                var rect = r.getBoundingClientRect();
                var hit = ev.clientY >= rect.top && ev.clientY <= rect.bottom;
                r.classList.toggle('is-drop-target', hit && j !== i);
                if (hit) target = j;
              });
            }
            function onUp(cancelled) {
              document.removeEventListener('pointermove', onMove);
              document.removeEventListener('pointerup', onUp);
              document.removeEventListener('pointercancel', onCancel);
              rows().forEach(function (r) { r.classList.remove('is-drop-target'); });
              row.classList.remove('is-dragging');
              // pointercancel (OS gesture/scroll takeover) is not a
              // drop: the block must stay where it was.
              if (!cancelled && moved && target !== i) { blocks = moveBlock(blocks, i, target); focusIndex = target; focusKind = 'kind'; render(); }
            }
            function onCancel() { onUp(true); }
            document.addEventListener('pointermove', onMove, { passive: false });
            document.addEventListener('pointerup', onUp);
            document.addEventListener('pointercancel', onCancel);
          });
          row.addEventListener('dragstart', function (e) {
            e.dataTransfer.setData('text/plain', String(i));
            e.dataTransfer.effectAllowed = 'move';
            row.classList.add('is-dragging');
          });
          row.addEventListener('dragend', function () { row.draggable = false; row.classList.remove('is-dragging'); });
          head.appendChild(handle);
          var turn = document.createElement('select');
          turn.className = 'inkforge-block__turn';
          turn.setAttribute('aria-label', 'Turn block ' + (i + 1) + ' into');
          [['', 'Turn into…'], ['text', 'Text'], ['heading', 'Heading'], ['quote', 'Quote'],
           ['task', 'Task'], ['list', 'List'], ['code', 'Code']].forEach(function (cfg) {
            var o = document.createElement('option'); o.value = cfg[0]; o.textContent = cfg[1]; turn.appendChild(o);
          });
          turn.addEventListener('change', function () {
            if (!turn.value) return;
            block.text = turnBlock(block.text, turn.value);
            block.kind = blockKind(block.text); focusIndex = i; focusKind = 'turn'; render();
          });
          head.appendChild(turn);
          [['+', 'Add block below', function () { blocks = insertBlockAfter(blocks, i); shown = Math.max(shown, i + 2); focusIndex = i + 1; focusKind = 'text'; render(); }],
           ['/', 'Insert MDX component below (sign-in)', function () {
              if (typeof opts.onComponent !== 'function') return;
              opts.onComponent(function (snippet) {
                blocks = insertBlockAfter(blocks, i, snippet);
                openBlockEditor({ source: joinBlocks(blocks), onApply: opts.onApply, onComponent: opts.onComponent, shown: Math.max(shown, i + 2), focusIndex: i + 1 });
              });
            }],
           ['⧉', 'Duplicate block', function () { blocks = duplicateBlock(blocks, i); shown = Math.max(shown, i + 2); focusIndex = i + 1; focusKind = 'text'; render(); }],
           ['↑', 'Move block up', function () { blocks = moveBlock(blocks, i, i - 1); focusIndex = i - 1; focusKind = 'up'; render(); }],
           ['↓', 'Move block down', function () { blocks = moveBlock(blocks, i, i + 1); shown = Math.max(shown, i + 2); focusIndex = i + 1; focusKind = 'down'; render(); }]]
          .forEach(function (cfg) {
            var btn = el('button', 'inkforge-block__move', cfg[0]);
            btn.type = 'button'; btn.title = cfg[1]; btn.setAttribute('aria-label', cfg[1]);
            btn.dataset.act = cfg[0] === '↑' ? 'up' : cfg[0] === '↓' ? 'down' : '';
            if ((cfg[0] === '↑' && i === 0) || (cfg[0] === '↓' && i === blocks.length - 1)) btn.disabled = true;
            btn.addEventListener('click', cfg[2]);
            head.appendChild(btn);
          });
          var area = document.createElement('textarea');
          area.className = 'inkforge-block__text';
          area.value = block.text;
          area.rows = Math.min(10, Math.max(1, block.text.split('\n').length));
          area.setAttribute('aria-label', block.kind + ' block ' + (i + 1) + ' of ' + blocks.length);
          area.addEventListener('input', function () {
            block.text = area.value; block.kind = blockKind(area.value);
            handle.textContent = '⠿ ' + block.kind;
            area.rows = Math.min(10, Math.max(1, area.value.split('\n').length));
          });
          area.addEventListener('keydown', function (e) {
            if (!e.altKey || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return;
            e.preventDefault();
            var to = i + (e.key === 'ArrowUp' ? -1 : 1);
            if (to < 0 || to >= blocks.length) return;
            blocks = moveBlock(blocks, i, to); shown = Math.max(shown, to + 1); focusIndex = to; focusKind = 'text'; render();
          });
          row.appendChild(head); row.appendChild(area);
          list.appendChild(row);
        });
        more.hidden = blocks.length <= shown;
        more.textContent = 'Show more blocks (' + Math.min(shown, blocks.length) + '/' + blocks.length + ')';
        if (focusIndex >= 0) {
          var rowEl = list.querySelectorAll('.inkforge-block')[focusIndex];
          var sel = focusKind === 'turn' ? '.inkforge-block__turn'
            : focusKind === 'kind' ? '.inkforge-block__kind'
            : (focusKind === 'up' || focusKind === 'down') ? '[data-act="' + focusKind + '"]'
            : '.inkforge-block__text';
          var target = rowEl && rowEl.querySelector(sel);
          if (target && target.disabled) target = rowEl.querySelector('.inkforge-block__kind');
          focusIndex = -1; focusKind = 'text';
          if (target) { target.focus(); target.scrollIntoView({ block: 'nearest' }); }
        }
      }
      more.addEventListener('click', function () { shown += 60; render(); });
      var actions = el('div', 'inkforge-blocks__actions');
      var addText = el('button', 'inkforge-btn inkforge-btn--ghost', '+ Text');
      addText.type = 'button';
      addText.addEventListener('click', function () { blocks = insertBlockAfter(blocks, blocks.length - 1); shown = blocks.length; focusIndex = blocks.length - 1; render(); });
      var addComp = el('button', 'inkforge-btn inkforge-btn--ghost', '/ Component');
      addComp.type = 'button';
      addComp.addEventListener('click', function () {
        if (typeof opts.onComponent !== 'function') return;
        opts.onComponent(function (snippet) {
          blocks = insertBlockAfter(blocks, blocks.length - 1, snippet);
          openBlockEditor({ source: joinBlocks(blocks), onApply: opts.onApply, onComponent: opts.onComponent, shown: blocks.length, focusIndex: blocks.length - 1 });
        });
      });
      var apply = el('button', 'inkforge-btn inkforge-btn--primary', truncated ? 'Too large to apply safely' : 'Apply blocks');
      apply.type = 'button';
      apply.disabled = truncated;
      if (truncated) apply.title = 'Document exceeds the block-editor limit; edit raw MD/MDX so nothing is dropped.';
      apply.addEventListener('click', function () {
        if (truncated) return;
        if (typeof opts.onApply === 'function') opts.onApply(joinBlocks(blocks));
        close();
      });
      actions.appendChild(addText); actions.appendChild(addComp); actions.appendChild(apply);
      body.appendChild(actions);
      if (truncated) body.appendChild(el('p', 'inkforge-blocks__warn', 'This document is larger than the block editor can safely rewrite, so Apply is off — nothing will be dropped. Edit the raw MD/MDX instead.'));
      body.appendChild(list); body.appendChild(more);
      render();
    });
  }

  function openInsertMenu(onInsert) {
    openOverlay('Insert MDX component', 'Search, star favourites, hide what you never use — preview renders safe cards, never code.', function (body, close) {
      var searchWrap = el('div', 'inkforge-palette-search');
      searchWrap.appendChild(el('span', 'inkforge-palette-search__icon', '⌕'));
      var search = document.createElement('input');
      search.type = 'search';
      search.placeholder = 'Search components…';
      search.setAttribute('aria-label', 'Search MDX components');
      search.autocomplete = 'off';
      var clearSearch = el('button', 'inkforge-palette-search__clear', '✕');
      clearSearch.type = 'button';
      clearSearch.setAttribute('aria-label', 'Clear search');
      clearSearch.hidden = true;
      var count = el('span', 'inkforge-palette-search__count');
      count.setAttribute('aria-live', 'polite');
      searchWrap.appendChild(search);
      searchWrap.appendChild(clearSearch);
      searchWrap.appendChild(count);
      body.appendChild(searchWrap);
      var category = 'all';
      try { var savedCat = global.localStorage && global.localStorage.getItem(PALETTE_CATEGORY_KEY);
        if (COMPONENT_CATEGORIES.some(function (c) { return c.id === savedCat; })) category = savedCat; } catch (e) {}
      var chips = el('div', 'inkforge-palette-chips');
      chips.setAttribute('role', 'group'); chips.setAttribute('aria-label', 'Filter by category');
      COMPONENT_CATEGORIES.forEach(function (cat) {
        var chip = el('button', 'inkforge-palette-chip', cat.label);
        chip.type = 'button'; chip.dataset.category = cat.id;
        chip.setAttribute('aria-pressed', category === cat.id ? 'true' : 'false');
        chip.addEventListener('click', function () {
          category = cat.id;
          try { if (global.localStorage) global.localStorage.setItem(PALETTE_CATEGORY_KEY, category); } catch (e) {}
          chips.querySelectorAll('.inkforge-palette-chip').forEach(function (x) {
            x.setAttribute('aria-pressed', x.dataset.category === category ? 'true' : 'false'); });
          renderGrid();
        });
        chips.appendChild(chip);
      });
      body.appendChild(chips);

      var grid = el('div', 'inkforge-insert-grid');
      function insert(component) {
        var recents = loadPaletteList(PALETTE_RECENTS_KEY)
          .filter(function (name) { return name !== component.name; });
        recents.unshift(component.name);
        savePaletteList(PALETTE_RECENTS_KEY, recents.slice(0, 5));
        close();
        if (onInsert) onInsert(component.snippet, component);
      }
      function renderGrid() {
        grid.textContent = '';
        grid.classList.toggle('is-compact', loadPaletteDensity() === 'compact');
        var hidden = loadHiddenComponents();
        var favourites = loadPaletteList(PALETTE_FAVOURITES_KEY);
        var recents = loadPaletteList(PALETTE_RECENTS_KEY);
        var matched = {};
        searchComponents(search.value).forEach(function (c) { matched[c.name] = true; });
        var visible = filterComponents(orderComponents({ hidden: hidden, favourites: favourites, recents: recents })
          .filter(function (c) { return matched[c.name]; }), category);
        count.textContent = visible.length + ' of ' + COMPONENTS.length;
        clearSearch.hidden = !search.value;
        if (!visible.length) {
          grid.appendChild(el('p', 'inkforge-insert-empty', search.value
            ? 'No component matches “' + search.value.slice(0, 60) + '”. Clear the search or show hidden components below.'
            : category !== 'all' ? 'Nothing in this category is visible. Tap All or show hidden components below.'
            : 'All components are hidden. Show some below to insert again.'));
          return;
        }
        visible.forEach(function (component) {
          var row = el('div', 'inkforge-insert-row');
          var btn = el('button', 'inkforge-insert-item');
          btn.type = 'button';
          btn.appendChild(el('span', 'inkforge-insert-item__icon', component.icon));
          var text = el('span', 'inkforge-insert-item__text');
          var title = el('strong', null, component.label);
          if (favourites.indexOf(component.name) !== -1) title.textContent += ' ★';
          else if (recents.indexOf(component.name) !== -1) title.textContent += ' · recent';
          text.appendChild(title);
          text.appendChild(el('span', 'inkforge-insert-item__desc', component.description));
          btn.appendChild(text);
          btn.addEventListener('click', function () { insert(component); });
          var star = el('button', 'inkforge-insert-star',
            favourites.indexOf(component.name) !== -1 ? '★' : '☆');
          star.type = 'button';
          star.setAttribute('aria-pressed', favourites.indexOf(component.name) !== -1 ? 'true' : 'false');
          star.setAttribute('aria-label', (favourites.indexOf(component.name) !== -1
            ? 'Remove ' : 'Favourite ') + component.label);
          star.addEventListener('click', function () {
            var current = loadPaletteList(PALETTE_FAVOURITES_KEY);
            savePaletteList(PALETTE_FAVOURITES_KEY, current.indexOf(component.name) !== -1
              ? current.filter(function (name) { return name !== component.name; })
              : current.concat(component.name));
            renderGrid();
          });
          var copyBtn = el('button', 'inkforge-insert-copy', '⧉');
          copyBtn.type = 'button';
          copyBtn.setAttribute('aria-label', 'Copy ' + component.label + ' snippet without inserting');
          copyBtn.title = 'Copy snippet';
          copyBtn.addEventListener('click', function () {
            copyText(component.snippet, function (ok) {
              copyBtn.textContent = ok ? '✓' : '!';
              setTimeout(function () { copyBtn.textContent = '⧉'; }, 1600);
            });
          });
          row.appendChild(btn);
          row.appendChild(copyBtn);
          row.appendChild(star);
          grid.appendChild(row);
        });
      }
      search.addEventListener('input', renderGrid);
      search.addEventListener('keydown', function (event) {
        if (event.key !== 'Enter') return;
        event.preventDefault();
        var first = grid.querySelector('.inkforge-insert-item');
        if (first) first.click();
      });
      clearSearch.addEventListener('click', function () {
        search.value = ''; renderGrid(); search.focus();
      });
      renderGrid();
      body.appendChild(grid);
      var customise = el('details', 'inkforge-customise');
      customise.appendChild(el('summary', null, 'Customise palette (hide/show, density)'));
      var toggles = el('div', 'inkforge-customise__list');
      var hidden = loadHiddenComponents();
      COMPONENTS.forEach(function (component) {
        var label = el('label', 'inkforge-customise__item');
        var box = document.createElement('input');
        box.type = 'checkbox';
        box.checked = hidden.indexOf(component.name) === -1;
        box.addEventListener('change', function () {
          var current = loadHiddenComponents();
          if (box.checked) current = current.filter(function (n) { return n !== component.name; });
          else if (current.indexOf(component.name) === -1) current.push(component.name);
          saveHiddenComponents(current);
          renderGrid(); // hide/show applies immediately, no reopen needed
        });
        label.appendChild(box);
        label.appendChild(el('span', null, component.icon + ' ' + component.label));
        toggles.appendChild(label);
      });
      customise.appendChild(toggles);
      var density = el('button', 'inkforge-btn inkforge-btn--ghost');
      density.type = 'button';
      function paintDensity() {
        var compact = loadPaletteDensity() === 'compact';
        density.textContent = compact ? '▤ Comfortable rows' : '☰ Compact rows';
        density.setAttribute('aria-pressed', compact ? 'true' : 'false');
      }
      density.addEventListener('click', function () {
        try {
          if (global.localStorage) global.localStorage.setItem(PALETTE_DENSITY_KEY,
            loadPaletteDensity() === 'compact' ? 'comfortable' : 'compact');
        } catch (e) { /* storage unavailable */ }
        paintDensity(); renderGrid();
      });
      paintDensity();
      customise.appendChild(density);
      var showAll = el('button', 'inkforge-btn inkforge-btn--ghost', 'Show all components');
      showAll.type = 'button';
      showAll.addEventListener('click', function () {
        saveHiddenComponents([]);
        toggles.querySelectorAll('input[type="checkbox"]').forEach(function (box) { box.checked = true; });
        renderGrid();
      });
      customise.appendChild(showAll);
      var clearPins = el('button', 'inkforge-btn inkforge-btn--ghost', 'Clear favourites + recents');
      clearPins.type = 'button';
      clearPins.addEventListener('click', function () {
        savePaletteList(PALETTE_FAVOURITES_KEY, []);
        savePaletteList(PALETTE_RECENTS_KEY, []);
        renderGrid();
      });
      customise.appendChild(clearPins);
      customise.appendChild(el('p', 'inkforge-customise__note', 'Applies immediately. Saved on this device only.'));
      body.appendChild(customise);
    });
  }

  function download(name, content, type) {
    var blob = new Blob([content], { type: type || 'text/plain;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.parentNode.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  function copyText(text, done) {
    function fallback() {
      var previousFocus = document.activeElement;
      var area = document.createElement('textarea');
      area.value = text;
      area.style.position = 'fixed';
      area.style.opacity = '0';
      area.style.fontSize = '16px'; // smaller triggers iOS focus zoom
      area.setAttribute('aria-hidden', 'true');
      area.readOnly = true;
      document.body.appendChild(area);
      area.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      area.parentNode.removeChild(area);
      // select() stole focus into the helper: give it back or the
      // export sheet loses keyboard/SR place after a fallback copy.
      if (previousFocus && previousFocus.focus && document.contains(previousFocus)) previousFocus.focus();
      if (done) done(ok);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { if (done) done(true); }, fallback);
    } else fallback();
  }

  function openPortfolioExport(options) {
    var result = buildPortfolioExport(options.source || '', options.fileName || 'untitled.md');
    var toast = options.onToast || function () {};
    openOverlay('Export for Portfolio', 'Download .md / .mdx, or copy frontmatter + embeds into the portfolio admin. Nothing is uploaded.', function (body) {
      var actions = el('div', 'inkforge-actions');
      function action(label, fn, primary) {
        var btn = el('button', 'inkforge-btn' + (primary ? ' inkforge-btn--primary' : ''), label);
        btn.type = 'button';
        btn.addEventListener('click', fn);
        actions.appendChild(btn);
        return btn;
      }
      action('⇩ ' + result.fileNameMdx, function () { download(result.fileNameMdx, result.mdx, 'text/markdown;charset=utf-8'); toast('Downloaded ' + result.fileNameMdx + '.', 'success'); }, true);
      action('⇩ ' + result.fileNameMd, function () { download(result.fileNameMd, result.markdown, 'text/markdown;charset=utf-8'); toast('Downloaded ' + result.fileNameMd + ' (Markdown-safe).', 'success'); });
      action('⧉ Copy frontmatter JSON', function () { copyText(result.frontmatterJson, function (ok) { toast(ok ? 'Frontmatter JSON copied.' : 'Copy failed — select the preview text below instead.', ok ? 'success' : 'error'); }); });
      action('⧉ Copy .mdx', function () { copyText(result.mdx, function (ok) { toast(ok ? 'MDX copied.' : 'Copy failed — select the preview text below instead.', ok ? 'success' : 'error'); }); });
      action('⧉ Copy .md', function () { copyText(result.markdown, function (ok) { toast(ok ? 'Markdown copied.' : 'Copy failed — select the preview text below instead.', ok ? 'success' : 'error'); }); });
      action('⧉ Copy hand-off link', function () {
        var payload = encodeHandoff(options.source || '');
        if (payload.length > 750000) {
          toast('Document is too large for a hand-off link — download the .mdx instead.', 'error');
          return;
        }
        var link = location.href.split('#')[0].split('?')[0] + '#import=' + payload; // never carry ?code=/?error= OAuth params into a shared link
        copyText(link, function (ok) { toast(ok ? 'Hand-off link copied (' + link.length + ' chars). Opens this document in InkForge.' : 'Copy failed — clipboard unavailable in this browser.', ok ? 'success' : 'error'); });
      });
      action('✎ Blog sync: copy .mdx + open Studio', function () {
        copyText(result.mdx, function (ok) {
          toast(ok ? 'Blog .mdx copied — paste/import it in Studio to publish.' : 'Copy failed — download the .mdx instead.', ok ? 'success' : 'error');
          if (ok) window.open('https://admin-eta-six-83.vercel.app/login', '_blank', 'noopener');
        });
      }, true);
      action('⧉ Copy embeds list', function () { copyText(result.embedsJson, function (ok) { toast(ok ? 'Embeds list copied (' + result.embeds.length + ').' : 'Copy failed — clipboard unavailable in this browser.', ok ? 'success' : 'error'); }); });
      action('⧉ Copy outline', function () { var outline = documentOutline(options.source || ''); if (!outline) { toast('No headings yet — add ## sections first.', 'error'); return; } copyText(outline, function (ok) { toast(ok ? 'Outline copied (' + outline.split('\n').length + ' headings).' : 'Copy failed — clipboard unavailable in this browser.', ok ? 'success' : 'error'); }); });
      action('⧉ Copy component inventory', function () { var inv = formatComponentInventory(options.source || ''); if (!inv) { toast('No MDX components yet — insert one from the palette first.', 'error'); return; } copyText(inv, function (ok) { toast(ok ? 'Component inventory copied.' : 'Copy failed — clipboard unavailable in this browser.', ok ? 'success' : 'error'); }); });
      action('⧉ Copy links list', function () { var links = formatLinkInventory(options.source || ''); if (!links) { toast('No links or images yet — add [text](url) first.', 'error'); return; } copyText(links, function (ok) { toast(ok ? 'Links list copied (' + links.split('\n').length + ').' : 'Copy failed — clipboard unavailable in this browser.', ok ? 'success' : 'error'); }); });
      action('⧉ Copy insights summary', function () { copyText(formatInsightsSummary(documentInsights(options.source || ''), result.frontmatter && result.frontmatter.title), function (ok) { toast(ok ? 'Insights summary copied.' : 'Copy failed — clipboard unavailable in this browser.', ok ? 'success' : 'error'); }); });
      body.appendChild(actions);

      var links = el('nav', 'inkforge-applinks');
      links.setAttribute('aria-label', 'Open a sibling app');
      links.appendChild(el('span', 'inkforge-applinks__label', 'Open:'));
      APP_LINKS.forEach(function (link) {
        var a = el('a', 'inkforge-applinks__link', link.label);
        a.href = link.url;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        links.appendChild(a);
      });
      body.appendChild(links);

      function section(title, content) {
        var wrap = el('section', 'inkforge-export-section');
        wrap.appendChild(el('h4', null, title));
        var pre = el('pre', 'inkforge-export-pre', content);
        wrap.appendChild(pre);
        body.appendChild(wrap);
      }
      var health = analyzeDocument(options.source || '', options.fileName || 'untitled.md');
      var healthWrap = el('section', 'inkforge-export-section');
      healthWrap.appendChild(el('h4', null, 'Publish check ' + health.score + ' · ' + health.words + ' words · ~' + health.readingMinutes + ' min read · ' + health.embeds + ' embeds'));
      var list = el('ul', 'inkforge-checks');
      health.checks.forEach(function (check) {
        var item = el('li', 'inkforge-checks__item' + (check.ok ? ' is-ok' : ' is-warn'));
        item.appendChild(el('span', 'inkforge-checks__mark', check.ok ? '✓' : '!'));
        item.appendChild(el('span', null, check.label + (check.ok || !check.hint ? '' : ' — ' + check.hint)));
        list.appendChild(item);
      });
      healthWrap.appendChild(list);
      var ins = documentInsights(options.source || '');
      var stats = el('p', 'inkforge-insights', formatInsightsSummary(ins) +
        ' · ' + ins.characters + ' characters · ' + ins.sentences + ' sentences');
      healthWrap.appendChild(stats);
      var invLine = formatComponentInventory(options.source || '');
      if (invLine) healthWrap.appendChild(el('p', 'inkforge-insights inkforge-inventory', 'Components: ' + invLine));
      body.appendChild(healthWrap);
      section('Frontmatter', result.frontmatterYaml.trim());
      section('Embeds (' + result.embeds.length + ')', result.embedsJson);
      section('.md preview (Markdown-safe)', result.markdown.slice(0, 4000));
    });
    return result;
  }

  function initDock() {
    if (document.getElementById('inkforge-dock')) return;
    var dock = el('nav', 'inkforge-dock');
    dock.id = 'inkforge-dock';
    dock.setAttribute('aria-label', SHORT_NAME + ' quick actions');
    var items = [
      { id: 'edit', icon: '✎', label: 'Edit' },
      { id: 'preview', icon: '◉', label: 'Preview' },
      { id: 'insert', icon: '＋', label: 'Insert' },
      { id: 'portfolio', icon: '⇪', label: 'Portfolio' }
    ];
    items.forEach(function (item) {
      var btn = el('button', 'inkforge-dock__btn' + (item.id === 'edit' ? ' is-active' : ''));
      btn.type = 'button';
      btn.dataset.action = item.id;
      if (item.id === 'edit' || item.id === 'preview') btn.setAttribute('aria-pressed', item.id === 'edit' ? 'true' : 'false');
      btn.appendChild(el('span', 'inkforge-dock__icon', item.icon));
      btn.appendChild(el('span', 'inkforge-dock__label', item.label));
      btn.addEventListener('click', function () {
        if (item.id === 'edit' || item.id === 'preview') {
          document.body.classList.toggle('inkforge-show-preview', item.id === 'preview');
          dock.querySelectorAll('.inkforge-dock__btn').forEach(function (b) {
            b.classList.toggle('is-active', b.dataset.action === item.id);
            if (b.dataset.action === 'edit' || b.dataset.action === 'preview') {
              b.setAttribute('aria-pressed', b.dataset.action === item.id ? 'true' : 'false');
            }
          });
          return;
        }
        var actions = global.InkForgeActions || {};
        if (item.id === 'insert' && actions.insert) actions.insert();
        if (item.id === 'portfolio' && actions.portfolio) actions.portfolio();
      });
      dock.appendChild(btn);
    });
    document.body.appendChild(dock);
  }

  if (typeof document !== 'undefined') {
    document.addEventListener('click', function (event) {
      var key = event.target && event.target.closest ? event.target.closest('[data-calc-key]') : null;
      if (!key) return;
      var calc = key.closest('.mdx-calc');
      var display = calc && calc.querySelector('.mdx-calc__display');
      if (!display) return;
      var pressed = key.getAttribute('data-calc-key');
      var current = display.textContent === '0' || display.textContent === 'Error' ? '' : display.textContent;
      if (pressed === 'C') display.textContent = '0';
      else if (pressed === '=') {
        var result = evaluateExpression(current);
        display.textContent = result === null ? 'Error' : String(result);
      } else display.textContent = (current + pressed).slice(0, 40);
    });
    var importHandledFor = null;
    function handleImportHash() {
      if (location.hash.indexOf('#import=') !== 0) return;
      var payload = location.hash.slice('#import='.length);
      if (payload === importHandledFor) return;
      importHandledFor = payload;
      // A hand-off link is a document, not a database: cap it so a huge
      // or crafted hash cannot freeze the phone or blow local storage.
      var imported = payload && payload.length <= 750000 ? decodeHandoff(payload) : null;
      if (imported == null) {
        history.replaceState(null, '', location.pathname + location.search);
        importHandledFor = null; // pasting the same link again must retry, not sit in the URL
        return;
      }
      var attempts = 0;
      var timer = setInterval(function () {
        attempts++;
        var actions = global.InkForgeActions || {};
        if (actions.load) {
          clearInterval(timer);
          try { actions.load(imported, 'handoff.mdx'); }
          finally { history.replaceState(null, '', location.pathname + location.search); importHandledFor = null; }
        } else if (attempts > 40) {
          // Never leave the document sitting in the URL (history/share
          // leak) just because the editor never became ready.
          clearInterval(timer);
          history.replaceState(null, '', location.pathname + location.search);
          importHandledFor = null;
        }
      }, 250);
    }
    handleImportHash();
    // Pasting a hand-off link into an already-open tab must work too.
    window.addEventListener('hashchange', handleImportHash);
  }
  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initDock);
    else initDock();
  }

  var api = {
    DISPLAY_NAME: DISPLAY_NAME,
    SHORT_NAME: SHORT_NAME,
    COMPONENTS: COMPONENTS,
    APP_LINKS: APP_LINKS,
    ALLOWED: ALLOWED,
    escapeHtml: escapeHtml,
    parseProps: parseProps,
    scanComponents: scanComponents,
    collectEmbeds: collectEmbeds,
    transformMdx: transformMdx,
    toMarkdownSafe: toMarkdownSafe,
    parseFrontmatter: parseFrontmatter,
    buildPortfolioExport: buildPortfolioExport,
    analyzeDocument: analyzeDocument,
    evaluateExpression: evaluateExpression,
    visibleComponents: visibleComponents,
    searchComponents: searchComponents,
    orderComponents: orderComponents,
    COMPONENT_CATEGORIES: COMPONENT_CATEGORIES,
    componentCategory: componentCategory,
    filterComponents: filterComponents,
    documentInsights: documentInsights,
    formatInsightsSummary: formatInsightsSummary,
    documentOutline: documentOutline,
    componentInventory: componentInventory,
    formatComponentInventory: formatComponentInventory,
    linkInventory: linkInventory,
    formatLinkInventory: formatLinkInventory,
    docMode: docMode,
    modeFileName: modeFileName,
    encodeHandoff: encodeHandoff,
    decodeHandoff: decodeHandoff,
    slugify: slugify,
    splitBlocks: splitBlocks,
    blocksTruncated: blocksTruncated,
    joinBlocks: joinBlocks,
    moveBlock: moveBlock,
    duplicateBlock: duplicateBlock,
    insertBlockAfter: insertBlockAfter,
    turnBlock: turnBlock,
    blockKind: blockKind,
    LANGUAGES: LANGUAGES,
    COLOUR_THEMES: COLOUR_THEMES,
    blogTemplate: blogTemplate,
    ensureBlogFrontmatter: ensureBlogFrontmatter,
    openBlockEditor: openBlockEditor,
    openInsertMenu: openInsertMenu,
    openPortfolioExport: openPortfolioExport,
    closeOverlay: closeOverlay
  };
  global.InkForge = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
