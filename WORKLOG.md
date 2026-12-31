# WORKLOG: Markdown-studio

Master status of all repos: platform/docs/WORKLOG.md (see docs/PLATFORM-DOCS.md). Update this file after every step.

## Current state
- 2027-01-01 human-eye next6 (SW v62): Alt/? shortcuts ignore key-repeat and stay out while a modal/sheet owns the keyboard; block move/turn/drop focus their control (no phone keyboard pop, add/duplicate/Alt+arrows still land in text), rows rise only on first render; bell stays off when browser blocks notifications; Blog draft pins MD mode (toggle truthful vs .md name); restored junk colour/font/cursor/motion values fall back; offline pill trims to default + real button role + 44px coarse; Top honours motion-off; RTL logical margins/borders. Tests 59/59.
- 2027-01-01 human-eye next5 (SW v61): Alt+B/W/V/P/T + Alt+Shift+T/P/S/G + Ctrl+Alt+S now match physical key code (macOS Alt letters are symbols ∫/∑/√/π/†/ß, shortcuts were dead on Mac); Alt+T honours reduced-motion/motion-off; '?' help ignores Ctrl/Meta/Alt; phone dock/toast notch-safe width. Tests 58/58.
- 2027-01-01 human-eye (SW v55): MD|MDX toggle truthful (explicit choice wins over component sniffing; MD toast honest when components remain as text), Alt+W/V on laptop no longer arms tablet single-pane, phone topbar fits (doc copy yields ≤430px, toggles reachable, actions scroll), tablet/small-laptop action row one line. Tests 52/52.
- 2026-12-31 v3.9 palette (SW v40, LOCAL — not live): insert sheet gains search (token-AND, Enter inserts first match, clear + live count), ★ favourites + recents (pinned order, persisted), compact/comfortable density setting, clear favourites/recents; hide/show kept. Semantics mirror platform `searchMdxComponents`/`orderMdxComponents`; Tabs snippet now byte-identical to platform registry + portfolio admin (18 names parity). De-box hairline rows, 44px stars, 16px phone search, subtitle hidden on phone. Tests 36/36.
- 2026-12-31 v3.4 error-hunt (SW v34, LOCAL — not live): corrupt stored settings crashed mount (patch5/6/7 readers bypassed shape guard); null/object snapshot rows + unbounded snapshot/recents totals; custom-CSS escaped @import/u\\72l/image-set string-URL phone-home bypasses + 100k cap; mermaid RL/BT sparse levels off-canvas; BOM frontmatter preview parity; Chart/Progress publish-check renderer parity (5./+40./1e3 ok); export caps lone-surrogate + slug byte cap; SW critical-asset precache gate; auth identities timeout/null rows + avatar private ranges; print midnight headings + auth layers, coarse auth targets. Tests 30/30.
- 2026-12-31 v2.7 security/perf (SW v27, LOCAL — not live): custom CSS could break out of the exported/print <style> via a literal </style> (script injection into same-origin print window) + $& pattern expansion — neutralised, function replacer; SW answers Range from network, matches only its own cache (shared github.io origin), pathname cache keys (no ?v= bloat); size caps — document open 10MB, dialog/paste/drop embeds 4MB (+10 images), workspace-backup import 16MB; backup restore validates theme/previewTheme/sidebar tab/font size/fileName/timestamps (untrusted file). Tests 23/23.
- 2026-12-31 v2.3 perf/MDX error-hunt (SW v23, LOCAL — not live): Supabase+auth
  chain (~245KB) no longer loads with the editor — idle-loaded for guests,
  immediate on OAuth return (?code=/?error=) or saved session; OG/Twitter meta
  added. MDX fixes: bare-filename Image src renders, HTML comments stay literal
  (components inside no longer transform), derived title/slug strip Markdown
  formatting, publish check now flags <Image> empty alt + invalid embed/Calendar
  date/Quiz answer-not-in-options (new 'mdx' check), negative chart bars amber,
  Progress value rounded, image decoding=async, 44px coarse MDX link/summary
  targets. Tests 19/19.
- 2026-12-31 MDX/settings error-hunt v2.2 (SW v22, LOCAL — not live): inline-code
  components stay literal, quoted `>`/`<` in props parse, site-relative Image
  src renders + exports (protocol-relative/scheme still rejected), Steps keeps
  "1.5 hours", Chart labels may contain colons, frontmatter quoted array items
  keep commas, publish check ignores fenced/inline code, palette hide/show now
  applies live with all-hidden empty state + Show all. Tests 18/18.
- 2026-12-31 design v2.1 phone polish (SW v21, LOCAL — push approval pending, not live):
  preview tables/pre/media can no longer overflow a phone (scroll/max-width),
  long words wrap, statusbar keyboard hints hidden on phone, auth avatar/provider/
  close de-boxed (flat tint pills, 44px coarse), auth dialog = bottom sheet on
  phone, landscape-phone dock icon-only + statusbar hidden, tap-highlight/
  overscroll quiet. Tests 17/17.
- 2026-12-31 perf slice (SW v20): all 10 head scripts deferred (React/marked/purify/
  highlight/inkforge/app were render-blocking; defer preserves execution order, first
  paint no longer waits on ~860KB JS). MDX palette verified byte-identical snippets
  vs platform @gokulsaraswat/mdx registry, all 17 components; regression test locks
  names + key snippets + defer. Tests 16/16.
- 2026-12-31 error-hunt pass (SW v19): SW precache failure-tolerant (was all-or-nothing
  cache.addAll, silent), navigate no longer caches error pages as offline shell, shell
  assets stale-while-revalidate; auth: sign-in-unavailable honest state (was silently
  missing), 6s session timeout -> guest (was blank slot forever), pending-migration
  access state labelled not-set-up; disk-sync failure keeps dirty + reason; Install
  button never dead-disabled (explains iOS/browser); offline-cache label honest when
  SW unsupported. Tests 15/15.
- 2026-12-31 DESIGN OVERHAUL v2 (SW v18): Ft "very dirty/ganda, boxy". Root cause: app.css sky-blue
  SaaS gradients + nested rounded cards (frame 30px > pane 22px > preview-sheet 18px > chips) +
  shadows everywhere + default accent preset 'sky'. Fix: overhaul layer at end of styles/inkforge.css —
  one flat solid canvas (no frame/pane/sheet boxes), hairlines only, every card class = hairline row,
  glass ONLY topbar/toolbar/dock/sheets/modals, icon-first (subtitles/meta/hints hidden, phone toolbar
  labels hide when icon present), phone-first (44px targets, 16px editor, bottom-sheet modals, centred
  pill dock, gutter hidden ≤380px), tablet split, laptop sidebar as flat rail. Default = dark +
  emerald via one-time designV2 migration (Settings accent/theme stay editable after; sky/violet kept
  as choices). Fixed app.css ≤860px forcing 860px-tall workspace + page scroll on phones. Tests 14/14
  (added design-v2 regression). NOT screenshot-verified (no browser in subagent) — parent to verify.
- 2026-12-31 PWA phone polish (SW v17): viewport-fit=cover + mobile-web-app-capable/apple title metas,
  safe-area top/left/right/bottom on phone topbar/dock/sheets, 100dvh shell, manifest id/lang/display_override,
  iOS Share>Add to Home Screen install hint (no beforeinstallprompt on iOS), SW navigate cache awaited and
  asset-fetch failures no longer serve index.html. Tests 13/13 (added PWA shell check).
- 2026-12-31 InkForge — MDX Atelier (display name only; repo slug `Markdown-studio`, appId `studio`,
  storage keys unchanged): `.md`/`.mdx` open/save; allowlisted MDX components (Callout, YouTube, Spotify,
  Tweet, CodePen, Mermaid, Image, Table, Calendar, Chart, Quiz, Timeline) via Insert menu, slash items
  and command palette, previewed as static cards — unknown JSX/import/export/expression props are
  placeholders, never executed, no iframes, DOMPurify unchanged as final sanitizer. Export-for-Portfolio
  downloads `<slug>.mdx`/`<slug>.md` (Markdown-safe) and copies frontmatter JSON + embeds list (no tokens,
  no upload; portfolio admin paste is the staged push flow). Dark soft-green, glass nav/overlays,
  icon-first; phone single-column + bottom bar, tablet split, laptop outline/editor/preview three panes.
  New `js/inkforge.js` + `styles/inkforge.css` (SW cache v12, 25 shell files); README dead
  PATCH_9_DIFF/MANIFEST refs removed (MDS-D-005 narrowed). Verified: `node --check` app/inkforge/auth/SW,
  `node tests/inkforge.test.mjs` 7/7, marked-pipeline card render in node. NOT run: smoke walk
  (no Chrome/puppeteer-core in this environment) — fingerprint will differ intentionally (title, +12 slash
  items, +2 commands, precache count); re-run walk + refresh baseline on a Chrome machine before release.
Static vanilla JS app (React 16 UMD, no build step) deployed from `main` root to GitHub Pages:
https://gokulsaraswat.github.io/Markdown-studio/. Upgrade run phase A (inventory, kit fixes, smoke walk, baseline) done 2026-11-25.
Markdown Studio program (plan: workspace-root MARKDOWN-STUDIO-PLAN.md): Phase 0 DONE 2026-11-25 (security + a11y).
Next: Phase 1 = Vite + ES modules + React 19 refactor with an identical walk fingerprint; then CodeMirror 6 (phase 2).

## Done
- 2026-11-25 Phase 0: MDS-B-001 XSS fixed (DOMPurify 3.2.6 on all preview HTML, 98d7541; payload test 0 alerts);
  MDS-B-002..004 a11y (task checkbox labels, dark keyword contrast 5.7:1, view switch role=group + aria-pressed, b309f7a);
  FEATURES.md restored from the paused stash (a1f5ba4). Walk 48/48 every step; baseline changed only for +24 B HTML/DOCX export.
- 2026-11-25 kit fix: removed duplicated `docs/master/`, `docs/project/`, `WORKLOG-PROJECT.md` (23 tracked files,
  stale copies of platform/docs); added `docs/PLATFORM-DOCS.md` pointer; CLAUDE.md tracking rule now points to
  platform/docs/WORKLOG.md and keeps PRIVATE-*.md at the workspace root only.
- 2026-11-25 smoke: `tests/smoke/walk.mjs` (puppeteer-core from a scratch dir, not a dependency) walks boot, edit +
  preview, every keyboard shortcut, slash menu, file keys (pickers stubbed), TXT/HTML/DOCX/PDF export, copy,
  backup export/import/restore, theme, reload persistence, manifest, offline reload. 48/48 ok, 0 console errors;
  `tests/smoke/baseline.fingerprint.json` is the timing-free baseline (two runs identical).
- 2026-11-25 docs/ARCHITECTURE.md added (runtime, files, app.js patch layering, storage keys, SW strategy).
  Backlog: MDS-B-001 (P1, unsanitized preview HTML executes inline handlers, verified), MDS-B-002..004 (a11y),
  MDS-I-002/003, MDS-F-001, MDS-D-003..005.
- 2026-11-25 docs/FEATURES.md: do-not-break inventory with verify steps; baseline (at 82d9c77): no build/lint/unit
  tests exist; `node --check` js/app.js + service-worker.js ok; walk 48/48; app.js 512,484 B, vendor 343,891 B,
  CSS 125,671 B, precache 18 files 999,855 B; cold local load 11 req / 988 KB, app ready 264-502 ms;
  Lighthouse live mobile 93/86/100/100 (FCP 2.6 s, 229 KiB gzip), desktop 100/90/100/100.

- 2026-11-25 sign-in (shared platform contract, app id `studio`): optional Google/GitHub sign-in through Supabase
  (PKCE). Isolated for the planned refactor: `js/auth.js` (all logic, mounts a control into `.topbar-actions`,
  no edits to js/app.js), `js/supabase-config.js` (project URL + public anon key, RLS-protected), `styles/auth.css`,
  `vendor/supabase.js` (supabase-js 2.119.2 UMD). Guests keep everything incl. local save; signed-in menu shows
  account, access status (request_access('studio') filed once per load), Connected accounts (link/unlink, last one
  kept), sign out. SW: new files in APP_SHELL, CACHE_NAME v10. Walk 48/48, fingerprint identical; startup +4
  requests / +245 KB (deferred, after the editor). Needs in Supabase: redirect URLs
  `https://gokulsaraswat.github.io/Markdown-studio/**` and the local serving origin (e.g. `http://127.0.0.1:8765/**`).

## In progress / next
- Phase A (inventory) done. Next: phase B (fix MDS-B-001 sanitizer, a11y MDS-B-002..004, lazy-load highlight.js
  MDS-I-002), each proven with `tests/smoke/walk.mjs` against `tests/smoke/baseline.fingerprint.json`.
- Redesign (Margin flavor) goes on branch `redesign/Markdown-studio`, never merged to main.

## Blockers / requests to other repos
- platform: `platform/docs/CONTEXT.md` line 36 still says "then `docs/master/WORKLOG.md` if present". This repo's copy
  now points to `platform/docs/WORKLOG.md` via docs/PLATFORM-DOCS.md; update the master so sync-kit does not revert it.

## Assumptions
- No build/lint/test tooling exists, so the "green baseline" is `node --check` + the scripted walk + Lighthouse;
  no package.json was added (puppeteer-core and lighthouse stay in a scratch dir).
- Walk fingerprint records current behaviour as-is, including Esc not closing Settings (MDS-I-003).
- `docs/CONTEXT.md` is a synced copy, but its `docs/master/` pointer would dangle after the kit fix, so it was updated
  here (one line) and a request was logged for platform.

## Reminders
- Scope of this repo is not final; see docs/KICKOFF-PROMPT.md "Questions to ask me first".

- 2026-11-26 Upgrade program: status of all 7 repos and how to resume is in platform/docs/UPGRADE-PROGRAM.md (read it first).

## 2026-12-31 — v2.4 settings/design repair (LOCAL, not pushed)
- Dead settings revived: editor font-size (v2 CSS fixed 15px over the var; phone floor max(16px,var)), preview themes paper/midnight/terminal (background:none + descendant colour never matched the sheet — midnight headings near-white on light canvas), Zen (toolbar renamed, only padding tweaks remained; now hides toolbar/statusbar/dock, topbar = exit), focus mode de-boxed (dim only). Settings centre now also exposes spellcheck/typewriter/paragraph-focus/word-goal (existing toggles, previously command-palette only).
- Contrast: primary white-on-accent was 1.82:1 dark / 3.58:1 light -> --accent-fill/--on-accent AA both themes (dock/settings-toggle/brand too); light muted darkened. theme-color + color-scheme follow stored theme (pre-paint + applyTheme). Editor focus hairline, reduced-transparency, prefers-contrast, forced-colors, print = document only (was editor + 100dvh clip).
- MDX chain: publish check now flags Chart duplicate/invalid pairs, Progress out of range, missing Calendar date, Quiz <2/duplicate options + missing question, invalid Callout/Badge tone, empty component bodies (parity with platform validateMdxProps); .md export escapes brackets/raw HTML in link/alt/caption/answer/summary text.
- PWA: SW v24 — only shell path without query may become offline shell (sample.md/OAuth ?code= navigation overwrote/leaked into it); manifest categories valid W3C values. Tests 20/20.

## 2026-12-31 — v2.5 a11y/clipboard/hand-off/MDX (LOCAL, not pushed)
- MDX: bare self-closing tags with a space (`<Calculator />`, `<Steps />`) failed the scanner regex and rendered as raw text — fixed in scan + nested-close + publish-balance regexes. Publish check now flags unclosed/stray components (was silent pass, raw tag in preview, broken portfolio MDX); comments/code stay exempt. Progress = role=progressbar with value; Calculator keys named (Divide/Multiply/Clear…).
- A11y: InkForge overlay (Insert/Export) is a real modal — Tab trap, document-level Escape, body scroll-lock + focus restore (aria-modal was claimed, Tab escaped to editor). Settings toggles aria-pressed + named by row title (SR heard only "Enabled" xN; selects title-only), Settings role=dialog/aria-modal, editor textarea labelled, error toasts role=alert, toast close labelled, phone dock Edit/Preview aria-pressed.
- Error-hunt: Export copy fallback claimed success when execCommand failed/was denied — now honest error toast. Hand-off `#import=` capped at 750k chars, invalid payload clears hash (no freeze/retry loop), and loading over an existing non-default draft asks first (was silent overwrite + autosave).
- Perf/PWA: SW v25 precache drops the lazy auth chain (vendor/supabase.js ~221KB + auth.js/config) — guests never download it; fetch handler runtime-caches after first real sign-in load. Tests 21/21.

## 2026-12-31 — v2.6 embed-host/builder/SW-scope (LOCAL, not pushed)
- Security: embed host checks were substring/unescaped-dot regexes — `openXspotify.com`, `evil.example/youtube.com/watch?v=…`, `x.com/u/status/123abc` and credentialed `open.spotify.com@evil.example` all became embeds; now exact-host anchored with path boundaries, safeHttpsUrl rejects credentials/backslashes. Publish check cover must be a safe image URL (`javascript:` cover passed). Frontmatter `__proto__`/`constructor` keys skipped (prototype mutation), BOM frontmatter recognised.
- Error-hunt: insert-dialog link/image builders did not escape label brackets/newlines or destinations with spaces/parens, and `javascript:` typed URLs became live links — now escaped/angle-wrapped/neutralised (data: embeds kept); callout tone allowlisted; code-dialog fence grows past backticks inside the snippet; clipboard API rejection falls back to execCommand with focus restore (was failure toast only); recents normalisation type-guards stored rows; calculator length/nesting capped (stack-overflow throw on `((((…`); preview links: only http(s) opens a new tab (anchors/mailto/tel spawned tabs), script schemes neutralised.
- Export/PWA: zip/docx entries set the UTF-8 filename flag (non-ASCII names mojibake), docx title strips XML-invalid control chars; SW v26 deletes only its own `markdown-studio-shell-*` caches (CacheStorage is origin-wide, github.io shared), offline non-shell navigations get styled 404 instead of the app, runtime caching limited to static-asset extensions; og/twitter image absolute, pre-paint theme ignores junk stored values, manifest icon purposes split any/maskable. Tests 22/22.

## 2026-12-31 — v2.8 scanner/export/search/SW (LOCAL, not pushed)
- MDX scanner rewritten sequential: a code fence inside a component (`<Callout>` + ```js block) split the component so it never rendered in preview/export; 4+-backtick and indented fences, escaped `\<Callout>`, component strings inside HTML attributes, and inline-code spans across blank lines now handled. Nesting depth capped (24) in preview/collect/.md — 2000-deep nesting threw stack overflow.
- .md export: plain-text props (Callout/Table/Calendar/Chart/Quiz/Timeline/Steps/Badge/Progress titles, labels, questions, options) escaped — a title with newline/`**`/`<script>` became live Markdown/HTML; image/link destinations percent-encode parens (breakout link injection); Chart rows drop non-numeric pairs and escape `|`; Mermaid fence outgrows backtick runs in source; directive comment `--!>` breakout closed. Portfolio export: slug always normalised (`../../Evil Path` emitted raw), unsafe cover dropped, non-string frontmatter fields coerced, fenced `# comment` no longer becomes the title, excerpt keeps hyphens/link labels, lone surrogates cleaned for YAML.
- Publish check recurses into nested components (unknown/invalid inside `<Callout>` passed silently); Calendar date / Callout+Badge tone trim parity with preview. Hand-off: invalid UTF-8 rejected (fatal decode), chunked encode (quadratic concat), oversize link honest error, hashchange import works in an open tab, timeout/load-error clears the document from the URL. Overlay Escape stops propagation, focus lands on first body control, focus-restore checks containment.
- app.js: Find/Replace indices were wrong after length-changing lowercase (İ) — regex fold on original; outline ignores fenced `#` lines, CRLF offsets fixed, Unicode (Hindi) heading slugs kept; insert builders + preview renderer reject tab/control-smuggled `java\tscript:` and encode destination whitespace; callout heading escaped; preview task checkboxes disabled (toggles never wrote back); raw-HTML external links open in a new tab like Markdown links; stored settings shape-guarded (array/string/object fields).
- Auth avatar https-only/no-credentials with initial fallback on load error. SW v28: HTML SPA-fallback never cached as a .js/.css asset, explicit no-cache/no-store/reload bypasses SWR, offline unknown path replays styled 404 with real 404 status. Tests 24/24.

## 2026-12-31 — v2.9 preview/backup/auth/publish safety (LOCAL, not pushed)
- Security: preview sanitizer forbids inline `style`/`autoplay` (a document could `position:fixed` an overlay over the whole editor; imported/hand-off docs are untrusted) and raw media gets lazy/async/no-referrer + preload=metadata. Custom preview CSS `@import` stripped in-app and in HTML/PDF export (network phone-home, smuggleable via imported backup).
- Data-loss: backup import/manual restore now confirms before replacing document+settings (hand-off already did); boot auto-restore (`browser-backup-auto`) never overwrites text typed while IndexedDB resolves. Install prompt consume-once + synchronous-throw honest toast (double-tap called prompt() twice).
- MDX/publish: Quiz/Timeline/Steps preview DOM capped at 200 rows (+N more; .md export keeps all, Chart was already capped). Publish check gains `safe` check (script/iframe/object/embed/form/style/link/meta/base, on* handlers, inline style, javascript:/vbscript:/data:text/html links; code samples exempt) and raw `<img>` without alt counts.
- Auth: OAuth/link/unlink/identities/sign-out rejections are honest notices with buttons re-enabled (were unhandled + dead disabled button); access check role allowlist (revoked/unknown row no longer shows "Studio member") + stale-account race guard; displayName shape-coerced, grapheme initial; MutationObserver mount isConnected-cheap (was a topbar query per editor render).
- Shell: noscript message, loading placeholder with 8s honest-failure watchdog, hljs theme set pre-paint from stored theme (light code theme flashed on dark default). SW v29. Tests 25/25.

## 2026-12-31 — v3.0 class-redress/frontmatter/Hindi-slug/entity-scheme (LOCAL, not pushed)
- Security: inline style was forbidden in preview, but app-chrome classes were not — raw `<div class="modal-backdrop">` in an imported/hand-off document rendered as a fixed full-screen overlay over the editor. Sanitizer hook now strips chrome-prefixed classes (custom-CSS classes survive) plus `id`/`name` (getElementById hijack / window clobbering). Custom preview CSS external `url(...)` stripped like `@import`, judging the CSS-unescaped form (`https\3a//…` bypass).
- Error-hunt: mermaid node ids `constructor`/`__proto__` collided with Object.prototype (nodes vanished / "Unable to parse"); heading slug `constructor` broke outline ids — null-prototype maps. Mermaid preview capped at 400 lines (unbounded SVG per keystroke). Persisted previewTheme validated at boot like backup import already did.
- MDX/frontmatter: empty frontmatter (`---\n---`) was body text, not frontmatter; double-quoted YAML escapes now decoded (quoted titles gained a backslash layer on every export→import cycle), single-quote doubling handled. Hindi titles slugify to Hindi instead of colliding on `untitled.mdx` (Latin diacritics still fold); publish-check slug pattern is Unicode-aware. Entity-encoded script schemes (`&#106;avascript:`, `jav&#x09;ascript:`) now fail the publish `safe` check. Callout type whitespace parity between preview and .md export.
- Auth: hourly TOKEN_REFRESHED rebuilt the sign-in/avatar button and dropped keyboard focus — render skipped when nothing visible changed; avatar menu button carries `aria-expanded`. SW v30. Tests 26/26.

## 2026-12-31 — v3.3 publish/sanitizer/auth/SW (LOCAL, not pushed)
- Publish check `safe` blind spots closed: reference definitions (`[a]: javascript:…`, incl. entity-encoded), autolinks (`<javascript:…>`), `xlink:href` and `formaction` script links all passed before. URL-form embed ids capped like prop forms (Spotify/Tweet/CodePen 500-char ids became embeds); Calendar years 0000–0099 are real dates (Date.UTC 1900-mapping); title/category/type bounded in portfolio export; excerpt cut no longer splits a surrogate pair; empty `#import=` is not a document; hand-off link works from file:// (origin "null").
- Preview sanitizer: Hindi heading ids were stripped (ASCII-only id test) and percent-encoded fragments never rewritten, so every in-document anchor in a Hindi document was dead — Unicode ids + decoded-fragment prefixing now. Id-reference attributes (for/list/headers/usemap/popovertarget/aria-*) follow the prefix or are dropped (app-chrome activation/announcement); tabindex/accesskey/autofocus/contenteditable/popover stripped (keyboard-order/shortcut/focus hijack, editable preview); raw buttons/selects/textareas/inputs disabled (only Calculator keys + task checkboxes live); `<dialog>` forbidden (UA positions an open dialog over the editor); drop-/brand-/dark/hidden/chip chrome classes stripped. Standalone HTML/PDF export gains a CSP meta (no scripts/form posts/base hijack).
- Auth: avatar metadata gets the GSpace private-host/IPv6/length guard (loopback/internal probing via avatar_url) + dimensions; signing in as a different account without sign-out kept the previous user's access label — access reloads on user-id change; display name capped.
- PWA: SW v33 — failed shell precache fails install (old SW + good cache survive, parity with GSpace v13), precache bypasses HTTP cache and rejects redirected responses, activate claims despite old-cache delete failure, navigate/runtime never cache redirected responses, runtime cache trimmed to ~120 non-shell entries. Canonical/og:url/twitter title+description added. Tests 29/29.

## 2026-12-31 — v3.5 SW/auth-return/hand-off/image-host/dialog race (LOCAL, not pushed)
- SW v35: precached pages must be HTML (200 text/plain deploy error became the offline shell), 5xx/missing-shell 404 on the shell path falls back to the cached shell, direct /404.html offline replays 200 (unknown paths still real 404).
- Auth return: implicit-flow hash tokens/errors load the auth chain immediately (was idle-delayed, access_token sat in the URL); hand-off link strips the query string (shared link could carry ?code= OAuth params) and the same hand-off link can be pasted again in an open tab (handled-payload guard never reset).
- MDX/security: Spotify intl- locale URLs render (platform validator accepted, InkForge placeholdered — parity break); Image/cover https srcs reject loopback/private/intranet hosts (visitor browsers probing internal services) and relative srcs reject encoded-separator/dot-segment escapes.
- Error-hunt: slow dialog file read resolving after close/reopen patched its dataUrl into the new dialog — token+type guard. Phone: selection/utility controls 44px coarse, preview cards de-boxed on small screens. Tests 31/31.

## 2026-12-31 — v3.6 image-host/preview-cap/export-fidelity (LOCAL, not pushed)
- Security: Image/cover https guard completed — single-label (https://nas/…), .home/.corp/.intranet and TEST-NET hosts rejected like the .lan/private forms from v3.5 (visitor browsers probing LAN DNS); MDX preview image gains referrerpolicy=no-referrer.
- Perf: preview row counts were capped but text was not — one huge Chart label/Quiz option/Mermaid source built a mega-node per keystroke. Display caps (ellipsis, export keeps full text) on card/callout/accordion titles, chart labels, quiz question/options/answer, timeline/steps lines, badge/progress labels, calendar description, image alt/caption, embed URL and Mermaid source.
- MDX/export: portfolio export stripped all leading whitespace, destroying a leading indented code block (now blank lines only); extra frontmatter keys capped like known fields (1000-char strings, 50-item arrays); publish check flags empty reference definitions ([b]: <>). Copy-fallback textarea is 16px/aria-hidden/readonly (iOS zoom/SR); PDF print on a user-closed window ends quietly. SW v36. Tests 32/32.

## 2026-12-31 — v3.7 v6-host/embed-variant/block-scalar/SW (LOCAL, not pushed)
- Security: every public IPv6 image was placeholdered (single-label LAN rule had no v6 exemption); now hextet-parsed — public v6 renders, fec0 site-local/Teredo/6to4/2001::/23 special-use/local NAT64/SRv6/port-0/reserved-TLD hosts rejected. Auth avatar guard brought to parity (single-label/.home/.corp/.intranet/.lan, fec0/Teredo/6to4, port 0, long labels). Publish `safe` check: leading C0-control entity (`&#14;javascript:` — browsers strip it before navigating) now flagged; unknown-component hint capped.
- MDX: real share links render — YouTube m./music./nocookie//live/ and watch?v= not first param, Spotify embed/, Tweet www./mobile., CodePen full/debug (host anchoring unchanged). Chart/Progress preview is decimal-only like the publish check (0x10 rendered 16, then failed publish). Frontmatter YAML folded/literal block scalars (`excerpt: >`) keep their text instead of storing `>`.
- PWA: SW v37 — only-if-cached asset requests never fall through to network, ?v= variants go network-first instead of receiving the stale canonical copy, 5xx on unknown paths replays the styled 404. Tests 33/33.

## 2026-12-31 — v3.8 data-comma/dead-host/relative-escape/publish-cap/SW (LOCAL, not pushed)
- Security: publish `safe` check required `;`/`:` after data:text/html|image/svg+xml, so the plain comma form (`[x](data:text/html,<h1>…`, reference defs, raw hrefs) passed; preview/insert-dialog link probes also missed data:image/svg+xml. Image/cover https guard adds .onion, 253-char total hostname and DNS label shape (underscore/hyphen-edge dead hosts rendered); auth avatar guard parity plus fec0 site-local (fe[89a-f] was link-local only) and 2001::/23 special-use (2001:100:: passed).
- MDX/security: relative image srcs reject double-encoded separators (%252f) and `..%3b` dot segments (platform parity; both rendered before).
- Publish check caps match the platform registry: Chart >50 pairs, Quiz >12 options, Steps/Timeline >100 entries, Mermaid >200 lines now flag (preview showed them fine, portfolio validation rejected). Embed title/alt capped in the export itself (5000-char title rode into frontmatter YAML/JSON; preview card was capped, export was not). SW v38. Tests 34/34.

## 2026-12-31 — v4.0 category chips/copy-snippet/insights (feature round)
- Insert sheet: category chips All/Media(6)/Structure(7)/Learn(4)/Interactive(1), persisted (`inkforge.palette.category`), swipeable hairline row, 44px, aria-pressed, combines with search/favourites/hide/density; nothing removed.
- Copy-snippet button (⧉, 44px) per row copies without inserting, ✓/! feedback.
- Export sheet document insights: headings/links/images/code blocks/MDX components/tasks done-total (fenced code + frontmatter excluded from prose counts, Hindi marks kept in words).
- SW v41. Tests 37/37.

## 2026-12-31 — v4.1 insights summary (feature round)
- Export sheet: ⧉ Copy insights summary (one-line words/min/headings/links/images/code/MDX/tasks, title-prefixed); insights line now also shows characters + sentences (Hindi danda counted). Pure `formatInsightsSummary`, junk-safe. Tabular-number hairline polish, no box.
- SW v42. Tests 38/38.

## 2027-01-01 — v4.3 component inventory (SW v44)
- Export sheet: Components inventory line (hairline, de-boxed) + Copy component inventory; `componentInventory`/`formatComponentInventory` mirror platform `mdxComponentInventory` (18 registry order, nested counted, fenced/unknown excluded). Nothing removed. Tests 40/40.
- 2027-01-01 v4.4: link inventory (linkInventory/formatLinkInventory, platform mdxLinkInventory parity — links+images outside fences/frontmatter, deduped, cap 200) + Copy links list export action. SW v45. Tests 41/41.
- 2027-01-01 v4.5: phone toolbar one swipeable line (labels hidden, 44px, press feedback, reduced-motion/forced-colors). SW v46. Tests 42/42.
- 2027-01-01 v5 Ft redo layer: MD|MDX top toggle (MD guest, MDX sign-in required via MarkdownStudioAuth, Insert/Portfolio gated, extension swaps), phone de-box (subtitle/meta chips hidden, one-line topbar actions, borderless panes), entrance/press animation, reduced-motion/forced-colors/print. SW v47. Tests 43/43. Portfolio sync = existing export/hand-off + admin import; direct Supabase sync blocked (no service credentials in static Pages app — honest blocker).
- 2027-01-01 v5.1 adaptive: MD|MDX + Write|Preview toggles moved to LIVE header (earlier header was dead override — fixed), Insert/Portfolio actions in live header, phone single-pane write-first with swipe (64px, phone only), tablet split tightened, laptop split unchanged, slash/palette insertion kept. SW v48. Tests 44/44.
- 2027-01-01 v5.2: toggles/Insert/Portfolio verified in LIVE (last) renderHeader — test slices from last override; earlier copies in dead headers harmless. SW v49.
- 2027-01-01 v5.3 final adaptive: tablet Write|Preview toggle too (split optional), phone write+swipe, laptop split. SW v50.
- 2027-01-01 v6 block editor: splitBlocks/joinBlocks/moveBlock (frontmatter+fences intact, cap 500, lazy render 60), drag + arrow reorder, inline edit, +Text, /Component (login-gated), Apply only; raw MD/MDX + export unchanged. Blocks button in live header. SW v51. Tests 45/45.

## 2027-01-01 — v6.1 Notion blocks + Ft answers + blog/languages/colours (SW v52)
- Blocks: multi-line MDX components/tables/lists/quotes stay single blocks, heading own block, turn-into (text/heading/quote/task/list/code), duplicate, add-below, per-block / component (focus preserved), Alt+↑/↓, handle-only drag (text selection fixed), 5000-block cap honest (Apply disabled, nothing dropped).
- Phone swipe: vertical/diagonal/scrollable-surface/multi-touch/cancel guards; tablet Write|Preview really single-panes (Split restores split), laptop split untouched. MD|MDX toggle kept.
- Ft: name InkForge kept; login anyone (copy), no Admin words in UI (internal role names only); notifications off/minimal default + cute bell toggle; Blog button (frontmatter/lang/draft) + Blog sync copy-.mdx/open Studio in export sheet; 8 languages cycle (en/hi/hinglish/es/fr/de/ja/ar, header labels hi/hinglish); 12 colour themes accent-only; offline pill. Tests 48/48.
- 2027-01-01 v6.2 SW v53: one-login SSO copy + linked accounts, manual Backup button, Saved ✓ pill, font/cursor/transition cycle toggles (calm/crazy/off), offline message changeable (tap pill), shortcuts ?/Alt+B/W/V/P/T, Print + Top buttons, blurred GS loading skeleton, NO progress bar (test-enforced), content-visibility + slow-display speed balance, docs/APK.md (PWA+TWA, signing owner-only). Tests 50/50.

- 2027-01-01 responsive human-eye SW v54: tablet split no longer collapses on pane hover/click (setPaneSingle only via toggle/swipe/Alt+W/V), phone swipe selection/edge/RTL/link guards, divider touch-pointer + keyboard separator, block fields 16px no iOS zoom, sheets scroll in viewport, overflow-x clip. Tests 51/51.

- 2027-01-01 five-app next pass SW v56: colour/font/cursor/motion/language pre-paint in index.html (Arabic RTL + serif no longer flash default LTR/sans on reload), applyPrefs restores lang/dir; Spotify artist embeds; find bar is a real search region (type=search, enterkeyhint, live match count). Nothing removed. Tests 53/53.
- 2027-01-01 human-eye next SW v57: touch/pen Notion block drag on ⠿ handle (pointer events, drop highlight, sheet edge auto-scroll; mouse HTML5 drag + ↑↓/Alt+arrows kept), slash menu fits phone keyboard (38dvh list, 48px rows, subtitle yields, top clamp by viewport, arrow selection scrolls into view). Nothing removed. Tests 54/54.
- 2027-01-01 human-eye next2 SW v58: dvh frame/modal/palette (vh rules still won on short laptop/tablet landscape), phone pane height back (glass dock floats over editor scroll padding, no 78px shrink), findbar + selection toolbar one swipeable line on phone. Nothing removed. Tests 55/55.
- 2027-01-01 human-eye next3 SW v59: block move-down/Alt+↓ across lazy-render boundary keeps focus (shown expands, was focus lost to body), phone swipe starting on findbar/selection-toolbar/slash-menu no longer flips Write|Preview, Alt+P/T and ? never yank while typing (Alt+B/W/V writing flow kept), toolbar panel dvh (last vh surface), coarse 44px Write|Preview+toolbar targets, toast above sheets. Nothing removed. Tests 56/56.
- 2027-01-01 human-eye next4 SW v60: laptop/tablet split divider drag + ArrowLeft/Right correct in RTL (Arabic) and aria-valuemin/max/now match real 38-74 clamp (was 42/78, now could exceed), Notion block touch-drag pointercancel no longer drops/moves block, plain handle click no longer leaves row draggable hijacking text selection, Alt+B/W/V in findbar/title/search fields no longer yank focus (editor/block writing flow kept), landscape-phone dock compact icon-only 44px. MD|MDX toggle, phone swipe, laptop split unchanged. Nothing removed. Tests 57/57.
