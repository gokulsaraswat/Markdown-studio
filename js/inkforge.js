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
    { id: 'admin', label: 'Super Admin', url: 'https://admin-eta-six-83.vercel.app/login' },
    { id: 'gspace', label: 'GSpace', url: 'https://g-space-mauve.vercel.app/' },
    { id: 'hub', label: 'G Mobilize', url: 'https://gokulmobilize.vercel.app/apps/' }
  ];

  var COMPONENTS = [
    { name: 'Callout', icon: '💡', label: 'Callout', description: 'Note / tip / warning box', snippet: '<Callout type="tip" title="Tip">\nWrite the callout text here.\n</Callout>' },
    { name: 'YouTube', icon: '▶', label: 'YouTube', description: 'Video embed card', snippet: '<YouTube id="dQw4w9WgXcQ" title="Video title" />' },
    { name: 'Spotify', icon: '♪', label: 'Spotify', description: 'Track / album / playlist card', snippet: '<Spotify url="https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC" title="Track title" />' },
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
    { name: 'Timeline', icon: '⏳', label: 'Timeline', description: 'Dated milestones, one per line', snippet: '<Timeline title="Journey">\n2024 — Started\n2025 — Shipped v1\n</Timeline>' }
  ];
  var ALLOWED = {};
  COMPONENTS.forEach(function (c) { ALLOWED[c.name] = c; });

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function safeHttpsUrl(value) {
    var url = String(value || '').trim();
    return /^https:\/\/[^\s"'<>]+$/i.test(url) ? url : '';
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

  // Find PascalCase JSX blocks outside fenced code. Returns segments.
  function scanComponents(source) {
    var text = String(source || '');
    var segments = []; // {type:'text'|'component'|'directive', ...}
    var fenceRe = /(^|\n)(```|~~~)[^\n]*\n[\s\S]*?(?:\n\2[^\n]*(?=\n|$)|$)/g;
    var chunks = [];
    var last = 0;
    var fm;
    while ((fm = fenceRe.exec(text))) {
      if (fm.index + fm[1].length > last) chunks.push({ code: false, text: text.slice(last, fm.index + fm[1].length) });
      chunks.push({ code: true, text: fm[0].slice(fm[1].length) });
      last = fenceRe.lastIndex;
    }
    if (last < text.length) chunks.push({ code: false, text: text.slice(last) });

    chunks.forEach(function (chunk) {
      if (chunk.code) { segments.push({ type: 'text', text: chunk.text }); return; }
      var s = chunk.text;
      var i = 0;
      var tagRe = /<([A-Z][A-Za-z0-9]*)(\s[^<>]*?)?(\/?)>/g;
      var dirRe = /^[ \t]*(import|export)\s[^\n]*$/gm;
      // directives first: mark ranges
      var directives = [];
      var dm;
      while ((dm = dirRe.exec(s))) directives.push({ start: dm.index, end: dm.index + dm[0].length, text: dm[0].trim() });

      function pushText(from, to) {
        if (to <= from) return;
        var slice = s.slice(from, to);
        var pos = 0;
        directives.forEach(function (d) {
          var ds = d.start - from;
          var de = d.end - from;
          if (de <= 0 || ds >= slice.length) return;
          if (ds > pos) segments.push({ type: 'text', text: slice.slice(pos, ds) });
          segments.push({ type: 'directive', text: d.text });
          pos = Math.max(pos, de);
        });
        if (pos < slice.length) segments.push({ type: 'text', text: slice.slice(pos) });
      }

      var m;
      while ((m = tagRe.exec(s))) {
        var name = m[1];
        var selfClose = m[3] === '/';
        var children = '';
        var end = tagRe.lastIndex;
        if (!selfClose) {
          // find matching close, counting same-name nesting
          var depth = 1;
          var scan = new RegExp('<(/?)' + name + '(\\s[^<>]*?)?(/?)>', 'g');
          scan.lastIndex = end;
          var sm;
          var found = false;
          while ((sm = scan.exec(s))) {
            if (sm[1] === '/') {
              depth -= 1;
              if (depth === 0) {
                children = s.slice(end, sm.index);
                end = scan.lastIndex;
                found = true;
                break;
              }
            } else if (sm[3] !== '/') depth += 1;
          }
          if (!found) continue; // unclosed tag: leave as plain text
        }
        pushText(i, m.index);
        segments.push({ type: 'component', name: name, props: parseProps(m[2] || ''), children: children, raw: s.slice(m.index, end) });
        i = end;
        tagRe.lastIndex = end;
      }
      pushText(i, s.length);
    });
    return segments;
  }

  /* ---------- embed normalisation ---------- */

  function embedFor(name, props) {
    var url = safeHttpsUrl(props.url || props.href || props.src || '');
    var title = String(props.title || props.caption || props.alt || '').trim();
    if (name === 'YouTube') {
      var id = String(props.id || '').trim();
      if (!id && url) {
        var ym = url.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{6,20})/);
        if (ym) id = ym[1];
      }
      if (!/^[A-Za-z0-9_-]{6,20}$/.test(id)) return null;
      return { type: 'youtube', id: id, url: 'https://www.youtube.com/watch?v=' + id, title: title || 'YouTube video' };
    }
    if (name === 'Spotify') {
      if (!/^https:\/\/open\.spotify\.com\/(track|album|playlist|episode|show)\/[A-Za-z0-9]+/.test(url)) return null;
      return { type: 'spotify', url: url, title: title || 'Spotify' };
    }
    if (name === 'Tweet') {
      if (!url && props.id && /^\d+$/.test(String(props.id))) url = 'https://x.com/i/status/' + props.id;
      if (!/^https:\/\/(x\.com|twitter\.com)\/[\w]+\/status\/\d+/.test(url)) return null;
      return { type: 'tweet', url: url, title: title || 'Post on X' };
    }
    if (name === 'CodePen') {
      if (!url && props.user && props.slug) url = 'https://codepen.io/' + props.user + '/pen/' + props.slug;
      if (!/^https:\/\/codepen\.io\/[\w-]+\/(pen|details|embed)\/[\w-]+/.test(url)) return null;
      return { type: 'codepen', url: url, title: title || 'CodePen pen' };
    }
    if (name === 'Image') {
      var src = safeHttpsUrl(props.src || props.url || '');
      if (!src) return null;
      return { type: 'image', url: src, title: title || String(props.alt || 'Image'), alt: String(props.alt || '') };
    }
    if (name === 'Mermaid') return { type: 'mermaid', title: title || 'Mermaid diagram' };
    return null;
  }

  function collectEmbeds(source) {
    var embeds = [];
    scanComponents(source).forEach(function (seg) {
      if (seg.type !== 'component' || !ALLOWED[seg.name]) return;
      var embed = embedFor(seg.name, seg.props);
      if (embed) embeds.push(embed);
      if (seg.children) embeds = embeds.concat(collectEmbeds(seg.children));
    });
    return embeds;
  }

  /* ---------- preview cards (HTML strings; DOMPurify runs after) ---------- */

  function innerMarkdownHtml(children) {
    var transformed = transformMdx(String(children || '').trim());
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
      (title ? '<strong class="mdx-card__title">' + escapeHtml(title) + '</strong>' : '');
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

  function chartHtml(props) {
    var pairs = String(props.data || '').split(',').map(function (part) {
      var bits = part.split(':');
      return { label: (bits[0] || '').trim(), value: Number(bits[1]) };
    }).filter(function (p) { return p.label && isFinite(p.value); });
    if (!pairs.length) return '<p class="mdx-card__muted">No chart data (use data="Label:10,Other:20").</p>';
    var max = Math.max.apply(null, pairs.map(function (p) { return Math.abs(p.value); }).concat([1]));
    return pairs.map(function (p) {
      var pct = Math.round((Math.abs(p.value) / max) * 100 / 5) * 5;
      return '<div class="mdx-chart__row"><span class="mdx-chart__label">' + escapeHtml(p.label) + '</span>' +
        '<span class="mdx-chart__track"><span class="mdx-chart__bar mdx-w-' + pct + '"></span></span>' +
        '<span class="mdx-chart__value">' + escapeHtml(p.value) + '</span></div>';
    }).join('');
  }

  function renderComponentPreview(seg) {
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
        var type = /^(note|tip|important|warning|caution)$/i.test(props.type || '') ? props.type.toLowerCase() : 'note';
        return '\n\n<blockquote class="md-callout md-callout--' + type + ' mdx-callout">' +
          '<div class="callout-label">' + escapeHtml(props.title || type) + '</div>' +
          innerMarkdownHtml(children) + '</blockquote>\n\n';
      }
      case 'YouTube':
      case 'Spotify':
      case 'Tweet':
      case 'CodePen':
        if (!embed) return placeholder(name, 'missing or non-https / unrecognised embed URL');
        return card(name, ALLOWED[name].icon, embed.title,
          '<span class="mdx-card__url">' + escapeHtml(embed.url) + '</span>', embed.url);
      case 'Image':
        if (!embed) return placeholder(name, 'image src must be an https URL');
        return card('Image', '🖼', embed.title,
          '<img class="mdx-card__img" src="' + escapeHtml(embed.url) + '" alt="' + escapeHtml(embed.alt || embed.title) + '" loading="lazy" />' +
          (props.caption ? '<span class="mdx-card__caption">' + escapeHtml(props.caption) + '</span>' : ''), embed.url);
      case 'Mermaid':
        return card('Mermaid', '◇', props.title || 'Diagram',
          '<pre class="mdx-card__code"><code>' + escapeHtml(children.trim()) + '</code></pre>');
      case 'Table':
        return card('Table', '▦', props.caption || props.title || '', innerMarkdownHtml(children));
      case 'Calendar': {
        var date = String(props.date || '').trim();
        return card('Calendar', '🗓', props.title || 'Event',
          (date ? '<span class="mdx-card__date">' + escapeHtml(date) + '</span>' : '') +
          (props.description ? '<p>' + escapeHtml(props.description) + '</p>' : '') +
          (children.trim() ? innerMarkdownHtml(children) : ''));
      }
      case 'Chart':
        return card('Chart', '📊', props.title || 'Chart', chartHtml(props));
      case 'Quiz': {
        var options = String(props.options || '').split('|').map(function (o) { return o.trim(); }).filter(Boolean);
        var body = '<p class="mdx-quiz__q">' + escapeHtml(props.question || children.trim() || 'Question') + '</p>' +
          (options.length ? '<ol class="mdx-quiz__options">' + options.map(function (o) { return '<li>' + escapeHtml(o) + '</li>'; }).join('') + '</ol>' : '') +
          (props.answer ? '<details class="mdx-quiz__answer"><summary>Show answer</summary><p>' + escapeHtml(props.answer) + '</p></details>' : '');
        return card('Quiz', '❓', props.title || '', body);
      }
      case 'Timeline': {
        var lines = children.split(/\r?\n/).map(function (l) { return l.trim().replace(/^[-*]\s*/, ''); }).filter(Boolean);
        var items = lines.map(function (line) {
          var bits = line.split(/\s+[—–-]\s+/);
          return '<li><strong>' + escapeHtml(bits[0]) + '</strong>' +
            (bits.length > 1 ? '<span>' + escapeHtml(bits.slice(1).join(' — ')) + '</span>' : '') + '</li>';
        }).join('');
        return card('Timeline', '⏳', props.title || 'Timeline',
          items ? '<ol class="mdx-timeline">' + items + '</ol>' : '<p class="mdx-card__muted">Add one milestone per line.</p>');
      }
      case 'Calculator': {
        var keys = ['7','8','9','/','4','5','6','*','1','2','3','-','0','.','=','+','C','(',')','%'];
        var buttons = keys.map(function (k) {
          return '<button type="button" class="mdx-calc__key" data-calc-key="' + k + '">' + k + '</button>';
        }).join('');
        return card('Calculator', '🧮', props.title || 'Calculator',
          '<div class="mdx-calc"><output class="mdx-calc__display" aria-live="polite">0</output>' +
          '<div class="mdx-calc__keys">' + buttons + '</div></div>');
      }
      case 'Accordion':
        return card('Accordion', '▸', '', '<details class="mdx-accordion"><summary>' +
          escapeHtml(props.title || 'Details') + '</summary>' + innerMarkdownHtml(children) + '</details>');
      case 'Steps': {
        var stepLines = children.split(/\r?\n/).map(function (l) { return l.trim().replace(/^[-*\d.]+\s*/, ''); }).filter(Boolean);
        return card('Steps', '☰', props.title || 'Steps',
          stepLines.length ? '<ol class="mdx-steps">' + stepLines.map(function (l) { return '<li>' + escapeHtml(l) + '</li>'; }).join('') + '</ol>'
            : '<p class="mdx-card__muted">Add one step per line.</p>');
      }
      case 'Badge': {
        var tone = /^(note|tip|important|warning|caution)$/i.test(props.tone || '') ? props.tone.toLowerCase() : 'note';
        return '\n\n<span class="mdx-badge mdx-badge--' + tone + '">' + escapeHtml(props.label || children.trim() || 'Badge') + '</span>\n\n';
      }
      case 'Progress': {
        var value = Math.max(0, Math.min(100, Number(props.value) || 0));
        var pct5 = Math.round(value / 5) * 5;
        return card('Progress', '▰', props.label || 'Progress',
          '<div class="mdx-chart__row"><span class="mdx-chart__track"><span class="mdx-chart__bar mdx-w-' + pct5 + '"></span></span>' +
          '<span class="mdx-chart__value">' + value + '%</span></div>');
      }
      default:
        return placeholder(name, '');
    }
  }

  // MDX -> Markdown with HTML cards, ready for marked + DOMPurify.
  function transformMdx(source) {
    return scanComponents(source).map(function (seg) {
      if (seg.type === 'text') return seg.text;
      if (seg.type === 'directive') return placeholder(seg.text.split(/\s/)[0], seg.text);
      return renderComponentPreview(seg);
    }).join('');
  }

  /* ---------- Markdown-safe conversion (portfolio .md target) ---------- */

  function componentToMarkdown(seg) {
    var props = seg.props;
    var children = String(seg.children || '').trim();
    if (!ALLOWED[seg.name]) return '<!-- InkForge: <' + seg.name + '> is not allowlisted; kept out of the .md export. -->';
    var embed = embedFor(seg.name, props);
    switch (seg.name) {
      case 'Callout': {
        var type = /^(note|tip|important|warning|caution)$/i.test(props.type || '') ? props.type.toUpperCase() : 'NOTE';
        var lines = ['> [!' + type + ']'];
        if (props.title) lines.push('> **' + props.title + '**');
        toMarkdownSafe(children).split(/\r?\n/).forEach(function (l) { lines.push('> ' + l); });
        return lines.join('\n');
      }
      case 'YouTube': case 'Spotify': case 'Tweet': case 'CodePen':
        return embed ? '[' + embed.title + '](' + embed.url + ')' : '<!-- InkForge: invalid ' + seg.name + ' embed omitted. -->';
      case 'Image':
        return embed ? '![' + (embed.alt || embed.title) + '](' + embed.url + ')' + (props.caption ? '\n\n*' + props.caption + '*' : '') : '<!-- InkForge: invalid Image omitted. -->';
      case 'Mermaid':
        return '```mermaid\n' + children + '\n```';
      case 'Table':
        return (props.caption ? '**' + props.caption + '**\n\n' : '') + toMarkdownSafe(children);
      case 'Calendar':
        return '**' + (props.date ? props.date + ' — ' : '') + (props.title || 'Event') + '**' +
          (props.description ? '\n\n' + props.description : '') + (children ? '\n\n' + toMarkdownSafe(children) : '');
      case 'Chart': {
        var rows = String(props.data || '').split(',').map(function (p) {
          var b = p.split(':'); return '| ' + (b[0] || '').trim() + ' | ' + (b[1] || '').trim() + ' |';
        }).filter(function (r) { return r.indexOf('|  |') === -1; });
        return (props.title ? '**' + props.title + '**\n\n' : '') + '| Label | Value |\n| --- | --- |\n' + rows.join('\n');
      }
      case 'Quiz': {
        var opts = String(props.options || '').split('|').map(function (o) { return o.trim(); }).filter(Boolean);
        return '**Quiz: ' + (props.question || children) + '**\n\n' +
          opts.map(function (o, idx) { return (idx + 1) + '. ' + o; }).join('\n') +
          (props.answer ? '\n\n<details><summary>Answer</summary>' + props.answer + '</details>' : '');
      }
      case 'Timeline':
        return (props.title ? '**' + props.title + '**\n\n' : '') + children.split(/\r?\n/)
          .map(function (l) { return l.trim(); }).filter(Boolean)
          .map(function (l) { return '- ' + l.replace(/^[-*]\s*/, ''); }).join('\n');
      case 'Calculator':
        return '<!-- InkForge: interactive <Calculator> has no Markdown equivalent; omitted from .md export. -->';
      case 'Accordion':
        return '<details><summary>' + (props.title || 'Details') + '</summary>\n\n' + toMarkdownSafe(children) + '\n\n</details>';
      case 'Steps':
        return (props.title ? '**' + props.title + '**\n\n' : '') + children.split(/\r?\n/)
          .map(function (l) { return l.trim().replace(/^[-*\d.]+\s*/, ''); }).filter(Boolean)
          .map(function (l, idx) { return (idx + 1) + '. ' + l; }).join('\n');
      case 'Badge':
        return '**[' + (props.label || children || 'Badge') + ']**';
      case 'Progress': {
        var v = Math.max(0, Math.min(100, Number(props.value) || 0));
        return '**' + (props.label || 'Progress') + ': ' + v + '%**';
      }
      default:
        return '';
    }
  }

  function toMarkdownSafe(source) {
    return scanComponents(source).map(function (seg) {
      if (seg.type === 'text') return seg.text;
      if (seg.type === 'directive') return '<!-- InkForge: MDX directive omitted from .md export: ' + seg.text.replace(/-->/g, '-- >') + ' -->';
      return '\n\n' + componentToMarkdown(seg) + '\n\n';
    }).join('').replace(/\n{3,}/g, '\n\n');
  }

  /* ---------- frontmatter + portfolio export ---------- */

  function parseFrontmatter(source) {
    var text = String(source || '');
    var match = text.match(/^---\r?\n([\s\S]*?)\r?\n---[ \t]*\r?\n?/);
    if (!match) return { attributes: {}, body: text, hasFrontmatter: false };
    var attrs = {};
    var currentKey = null;
    match[1].split(/\r?\n/).forEach(function (line) {
      var item = line.match(/^\s+-\s+(.*)$/);
      if (item && currentKey) {
        if (!Array.isArray(attrs[currentKey])) attrs[currentKey] = attrs[currentKey] ? [attrs[currentKey]] : [];
        attrs[currentKey].push(unquote(item[1].trim()));
        return;
      }
      var kv = line.match(/^([A-Za-z_][\w-]*)\s*:\s*(.*)$/);
      if (!kv) return;
      currentKey = kv[1];
      var value = kv[2].trim();
      if (/^\[.*\]$/.test(value)) {
        attrs[currentKey] = value.slice(1, -1).split(',').map(function (v) { return unquote(v.trim()); }).filter(Boolean);
      } else if (value === '') attrs[currentKey] = '';
      else if (value === 'true' || value === 'false') attrs[currentKey] = value === 'true';
      else if (/^-?\d+(\.\d+)?$/.test(value)) attrs[currentKey] = Number(value);
      else attrs[currentKey] = unquote(value);
    });
    return { attributes: attrs, body: text.slice(match[0].length), hasFrontmatter: true };
  }

  function unquote(value) {
    var v = String(value || '');
    if ((v.charAt(0) === '"' && v.charAt(v.length - 1) === '"') || (v.charAt(0) === "'" && v.charAt(v.length - 1) === "'")) {
      return v.slice(1, -1);
    }
    return v;
  }

  function yamlValue(value) {
    if (Array.isArray(value)) return '[' + value.map(function (v) { return JSON.stringify(String(v)); }).join(', ') + ']';
    if (typeof value === 'boolean' || typeof value === 'number') return String(value);
    return JSON.stringify(String(value == null ? '' : value));
  }

  function slugify(text) {
    return String(text || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '')
      .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'untitled';
  }

  function buildPortfolioExport(source, fileName) {
    var parsed = parseFrontmatter(source);
    var attrs = Object.assign({}, parsed.attributes);
    var body = parsed.body.replace(/^\s+/, '');
    var base = String(fileName || 'untitled.md').replace(/\.[^.]+$/, '');
    var h1 = body.match(/^#\s+(.+)$/m);
    if (!attrs.title) attrs.title = h1 ? h1[1].trim() : base.replace(/[-_]+/g, ' ');
    if (!attrs.slug) attrs.slug = slugify(attrs.title);
    if (!attrs.type) attrs.type = 'blog';
    if (!attrs.excerpt) {
      var para = body.replace(/^#.*$/gm, '').split(/\n\s*\n/).map(function (p) {
        return p.replace(/<[^>]+>/g, '').replace(/[#>*`\-]/g, '').trim();
      }).filter(Boolean)[0] || '';
      attrs.excerpt = para.slice(0, 180);
    }
    if (!attrs.tags) attrs.tags = [];
    if (typeof attrs.tags === 'string') attrs.tags = attrs.tags.split(',').map(function (t) { return t.trim(); }).filter(Boolean);
    if (!attrs.category) attrs.category = '';
    if (!attrs.cover) attrs.cover = '';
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
    var words = body.replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length;
    var headings = [];
    body.split(/\r?\n/).forEach(function (line) {
      var m = line.match(/^(#{1,6})\s+(.+)$/);
      if (m) headings.push({ level: m[1].length, text: m[2].trim() });
    });
    var unknown = scanComponents(body).filter(function (seg) {
      return seg.type === 'component' && !ALLOWED[seg.name];
    }).map(function (seg) { return seg.name; });
    var imagesNoAlt = (body.match(/!\[\s*\]\([^)]+\)/g) || []).length;
    var emptyLinks = (body.match(/\[[^\]]*\]\(\s*\)/g) || []).length;
    var checks = [
      { id: 'title', ok: !!fm.title, label: 'Title set', hint: 'Add frontmatter title or an H1.' },
      { id: 'slug', ok: /^[a-z0-9]+(-[a-z0-9]+)*$/.test(fm.slug || ''), label: 'Slug is URL-safe', hint: 'Use lowercase words separated by hyphens.' },
      { id: 'excerpt', ok: (fm.excerpt || '').length >= 40, label: 'Excerpt is descriptive (40+ chars)', hint: 'Write a one-line summary for cards and search.' },
      { id: 'tags', ok: Array.isArray(fm.tags) && fm.tags.length > 0, label: 'At least one tag', hint: 'Add tags in frontmatter, e.g. tags: [java, spring].' },
      { id: 'cover', ok: !!fm.cover, label: 'Cover image set', hint: 'Optional but recommended for portfolio cards.' },
      { id: 'headings', ok: headings.length > 0, label: 'Has headings for outline/TOC', hint: 'Add ## section headings.' },
      { id: 'unknown', ok: unknown.length === 0, label: 'No unknown MDX components', hint: unknown.length ? 'Unknown: ' + unknown.join(', ') + ' (kept out of .md export).' : '' },
      { id: 'alt', ok: imagesNoAlt === 0, label: 'All images have alt text', hint: imagesNoAlt + ' image(s) missing alt text.' },
      { id: 'links', ok: emptyLinks === 0, label: 'No empty links', hint: emptyLinks + ' link(s) with an empty URL.' }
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
    if (!text || !/^[0-9.+\-*/%()]+$/.test(text)) return null;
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
    function parseFactor() {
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

  /* Palette customisation (GATE-style hide/show), persisted locally. */
  var PALETTE_SETTINGS_KEY = 'inkforge.palette.hidden';
  function visibleComponents(hidden) {
    var set = {};
    (hidden || []).forEach(function (name) { set[name] = true; });
    return COMPONENTS.filter(function (c) { return !set[c.name]; });
  }
  function loadHiddenComponents() {
    try {
      var raw = global.localStorage && global.localStorage.getItem(PALETTE_SETTINGS_KEY);
      var parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.filter(function (n) { return ALLOWED[n]; }) : [];
    } catch (e) { return []; }
  }
  function saveHiddenComponents(hidden) {
    try { if (global.localStorage) global.localStorage.setItem(PALETTE_SETTINGS_KEY, JSON.stringify(hidden || [])); } catch (e) { /* storage unavailable */ }
  }

  /* Cross-app hand-off: #import=<base64url utf8> carries a document from
     GSpace/hub into InkForge without any token or server. */
  function encodeHandoff(text) {
    var bytes = new TextEncoder().encode(String(text || ''));
    var binary = '';
    bytes.forEach(function (b) { binary += String.fromCharCode(b); });
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function decodeHandoff(value) {
    try {
      var base64 = String(value || '').replace(/-/g, '+').replace(/_/g, '/');
      while (base64.length % 4) base64 += '=';
      var binary = atob(base64);
      var bytes = new Uint8Array(binary.length);
      for (var i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      return new TextDecoder().decode(bytes);
    } catch (e) { return null; }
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
    backdrop.addEventListener('keydown', function (event) { if (event.key === 'Escape') closeOverlay(); });
    document.body.appendChild(backdrop);
    var first = cardNode.querySelector('button:not([disabled])');
    if (first) first.focus();
    backdrop._returnFocus = previousFocus;
    return backdrop;
  }

  function closeOverlay() {
    var existing = document.getElementById('inkforge-overlay');
    if (!existing) return;
    var target = existing._returnFocus;
    existing.parentNode.removeChild(existing);
    if (target && target.focus) target.focus();
  }

  function openInsertMenu(onInsert) {
    openOverlay('Insert MDX component', 'Allowlisted components only — preview renders them as safe cards, never as code.', function (body, close) {
      var grid = el('div', 'inkforge-insert-grid');
      visibleComponents(loadHiddenComponents()).forEach(function (component) {
        var btn = el('button', 'inkforge-insert-item');
        btn.type = 'button';
        btn.appendChild(el('span', 'inkforge-insert-item__icon', component.icon));
        var text = el('span', 'inkforge-insert-item__text');
        text.appendChild(el('strong', null, component.label));
        text.appendChild(el('span', null, component.description));
        btn.appendChild(text);
        btn.addEventListener('click', function () {
          close();
          if (onInsert) onInsert(component.snippet, component);
        });
        grid.appendChild(btn);
      });
      body.appendChild(grid);
      var customise = el('details', 'inkforge-customise');
      customise.appendChild(el('summary', null, 'Customise palette (hide/show components)'));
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
        });
        label.appendChild(box);
        label.appendChild(el('span', null, component.icon + ' ' + component.label));
        toggles.appendChild(label);
      });
      customise.appendChild(toggles);
      customise.appendChild(el('p', 'inkforge-customise__note', 'Reopen Insert to apply. Saved on this device only.'));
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
      var area = document.createElement('textarea');
      area.value = text;
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      try { document.execCommand('copy'); } catch (e) { /* clipboard unavailable */ }
      area.parentNode.removeChild(area);
      if (done) done();
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { if (done) done(); }, fallback);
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
      action('⧉ Copy frontmatter JSON', function () { copyText(result.frontmatterJson, function () { toast('Frontmatter JSON copied.', 'success'); }); });
      action('⧉ Copy .mdx', function () { copyText(result.mdx, function () { toast('MDX copied.', 'success'); }); });
      action('⧉ Copy .md', function () { copyText(result.markdown, function () { toast('Markdown copied.', 'success'); }); });
      action('⧉ Copy hand-off link', function () {
        var link = location.origin + location.pathname + '#import=' + encodeHandoff(options.source || '');
        copyText(link, function () { toast('Hand-off link copied (' + link.length + ' chars). Opens this document in InkForge.', 'success'); });
      });
      action('⧉ Copy embeds list', function () { copyText(result.embedsJson, function () { toast('Embeds list copied (' + result.embeds.length + ').', 'success'); }); });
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
      btn.appendChild(el('span', 'inkforge-dock__icon', item.icon));
      btn.appendChild(el('span', 'inkforge-dock__label', item.label));
      btn.addEventListener('click', function () {
        if (item.id === 'edit' || item.id === 'preview') {
          document.body.classList.toggle('inkforge-show-preview', item.id === 'preview');
          dock.querySelectorAll('.inkforge-dock__btn').forEach(function (b) {
            b.classList.toggle('is-active', b.dataset.action === item.id);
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
    if (location.hash.indexOf('#import=') === 0) {
      var imported = decodeHandoff(location.hash.slice('#import='.length));
      if (imported != null) {
        var attempts = 0;
        var timer = setInterval(function () {
          attempts++;
          var actions = global.InkForgeActions || {};
          if (actions.load) {
            clearInterval(timer);
            actions.load(imported, 'handoff.mdx');
            history.replaceState(null, '', location.pathname + location.search);
          } else if (attempts > 40) clearInterval(timer);
        }, 250);
      }
    }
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
    encodeHandoff: encodeHandoff,
    decodeHandoff: decodeHandoff,
    slugify: slugify,
    openInsertMenu: openInsertMenu,
    openPortfolioExport: openPortfolioExport,
    closeOverlay: closeOverlay
  };
  global.InkForge = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
