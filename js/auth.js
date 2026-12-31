/**
 * InkForge sign-in (shared platform contract: Google + GitHub through Supabase, PKCE).
 * Self-contained: mounts its own control into the top bar and never touches editor state.
 * Guests keep full use of the editor and its local save; signing in is identity only and
 * files an access request for the "studio" app so admins can approve it.
 */
(function () {
  'use strict';

  var cfg = window.MDS_SUPABASE_CONFIG;
  if (!cfg || !cfg.url || !cfg.anonKey || !window.supabase || typeof window.supabase.createClient !== 'function') {
    // Honest state instead of a silently missing button: the editor is
    // fully usable as a guest; only sign-in is unavailable in this build.
    var mountUnavailable = function () {
      // Observer fires on every editor render; once mounted, the
      // isConnected check avoids a topbar query per keystroke.
      var existingBtn = document.querySelector('.mds-auth-unavailable');
      if (existingBtn && existingBtn.isConnected) return;
      var host = document.querySelector('.app-topbar .topbar-actions');
      if (!host || host.querySelector('.mds-auth-unavailable')) return;
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'app-btn app-btn--secondary app-btn--compact mds-auth-unavailable';
      btn.title = 'Sign-in is not set up in this build. The editor and local saves work fully without an account.';
      btn.innerHTML = '<span>Sign in unavailable</span>';
      btn.addEventListener('click', function () {
        btn.title = 'Sign-in is not set up in this build yet — keep writing; local saves are unaffected.';
        btn.querySelector('span').textContent = 'Guest — local saves on';
      });
      host.appendChild(btn);
    };
    new MutationObserver(mountUnavailable).observe(document.getElementById('app') || document.body, { childList: true, subtree: true });
    mountUnavailable();
    return;
  }

  var PROVIDERS = [
    { id: 'google', label: 'Google' },
    { id: 'github', label: 'GitHub' }
  ];
  var ICONS = {
    google: '<svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>',
    github: '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 .5C5.65.5.5 5.65.5 12a11.5 11.5 0 0 0 7.86 10.92c.58.1.79-.25.79-.56v-2c-3.2.7-3.88-1.37-3.88-1.37-.52-1.33-1.28-1.69-1.28-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.29 1.19-3.1-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.77 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.84 1.19 3.1 0 4.42-2.69 5.39-5.26 5.68.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z"/></svg>'
  };
  var STATUS_TEXT = {
    admin: 'Signed in ✦',
    member: 'Signed in ✦',
    pending: 'Signed in ✦',
    denied: 'Signed in ✦',
    none: 'Signed in ✦',
    unknown: 'Signed in ✦',
    notsetup: 'Signed in ✦'
  };

  var client = window.supabase.createClient(cfg.url, cfg.anonKey, {
    auth: { flowType: 'pkce', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: 'markdown-studio-auth' }
  });

  var state = { session: null, access: 'unknown', ready: false };
  var slot = null;
  var openLayer = null;
  var returnFocus = null;

  function escapeHtml(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }

  function redirectUrl() {
    return window.location.origin + window.location.pathname;
  }

  var AUTH_ERROR_TEXT = {
    access_denied: 'Sign-in was cancelled.',
    identity_already_exists: 'That account is already linked to another user.',
    manual_linking_disabled: 'Account linking is switched off in Supabase.',
    provider_disabled: 'That sign-in provider is not enabled yet.'
  };

  function cleanAuthParams() {
    var url = new URL(window.location.href);
    var keys = ['code', 'error', 'error_code', 'error_description', 'state'];
    var hashParams = new URLSearchParams(url.hash.slice(1));
    var sensitiveHash = ['access_token', 'refresh_token', 'provider_token', 'provider_refresh_token', 'id_token'].concat(keys);
    var touched = keys.some(function (key) { return url.searchParams.has(key); }) ||
      sensitiveHash.some(function (key) { return hashParams.has(key); });
    if (!touched) return null;
    // error_description is attacker-controlled text on a crafted link:
    // never show it verbatim, only fixed wording for known codes.
    var code = url.searchParams.get('error_code') || url.searchParams.get('error') ||
      hashParams.get('error_code') || hashParams.get('error');
    var problem = code
      ? (Object.prototype.hasOwnProperty.call(AUTH_ERROR_TEXT, code) ? AUTH_ERROR_TEXT[code] : 'Sign-in did not finish. Try again.')
      : null;
    keys.forEach(function (key) { url.searchParams.delete(key); });
    if (sensitiveHash.some(function (key) { return hashParams.has(key); })) {
      sensitiveHash.forEach(function (key) { hashParams.delete(key); });
      var rest = hashParams.toString();
      url.hash = rest ? '#' + rest : '';
    }
    window.history.replaceState(window.history.state, document.title, url.pathname + url.search + url.hash);
    return problem;
  }

  function explain(error) {
    var raw = (error && (error.message || error.error_description)) || String(error || 'Unknown error');
    var text = String(raw).replace(/[\u0000-\u001f\u007f]/g, ' ').slice(0, 300);
    if (/manual linking/i.test(text)) return 'Account linking is switched off in Supabase (Authentication → "Allow manual linking").';
    if (/identity_already_exists|already linked/i.test(text)) return 'That account is already linked to another user.';
    return text;
  }

  function notice(message, tone) {
    var el = document.createElement('div');
    el.className = 'mds-auth-notice' + (tone ? ' is-' + tone : '');
    el.setAttribute('role', tone === 'error' ? 'alert' : 'status');
    el.textContent = message;
    el.title = 'Dismiss';
    el.addEventListener('click', function () { el.remove(); });
    document.body.appendChild(el);
    requestAnimationFrame(function () { el.classList.add('is-visible'); });
    // Errors need longer than a confirmation to read; click dismisses.
    setTimeout(function () {
      el.classList.remove('is-visible');
      setTimeout(function () { el.remove(); }, 300);
    }, tone === 'error' ? 12000 : 4200);
  }

  function user() {
    return state.session && state.session.user;
  }

  function displayName(u) {
    var meta = (u && u.user_metadata) || {};
    // Metadata shapes are user-controlled: a number/object name must
    // not crash render() on .charAt.
    var name = [meta.full_name, meta.name, meta.user_name, u && u.email]
      .find(function (v) { return typeof v === 'string' && v.trim(); });
    var capped = (name || 'Account').slice(0, 200);
    return /[\uD800-\uDBFF]$/.test(capped) ? capped.slice(0, -1) : capped; // no lone surrogate at cap
  }

  function initialOf(u) {
    // First grapheme, not first UTF-16 unit (emoji names split).
    var name = displayName(u).trim();
    try {
      var seg = new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(name);
      var first = seg[Symbol.iterator]().next().value;
      if (first && first.segment) return first.segment.toUpperCase();
    } catch (e) { /* older browser: code point below */ }
    return (Array.from(name)[0] || 'A').toUpperCase();
  }

  var accessSeq = 0;
  function withTimeout(promise, ms) {
    return Promise.race([
      Promise.resolve(promise),
      new Promise(function (_resolve, reject) {
        setTimeout(function () { reject(new Error('Access check timed out.')); }, ms);
      })
    ]);
  }
  async function loadAccess() {
    var seq = ++accessSeq;
    var u = user();
    if (!u) { state.access = 'unknown'; return; }
    try {
      var roles = await withTimeout(client.from('user_roles').select('app, role').eq('user_id', u.id), 8000);
      if (roles.error) throw roles.error;
      if (seq !== accessSeq || !user() || user().id !== u.id) return; // stale: account changed mid-check
      var rows = roles.data || [];
      var isSuper = rows.some(function (r) { return r.app === '*' && r.role === 'super_admin'; });
      var own = rows.filter(function (r) { return r.app === cfg.app; });
      if (isSuper || own.some(function (r) { return r.role === 'admin'; })) { state.access = 'admin'; return; }
      // Any row used to mean member — a revoked/pending/unknown role
      // still showed "Studio member". Allowlist real member roles.
      if (own.some(function (r) { return r.role === 'member' || r.role === 'editor'; })) { state.access = 'member'; return; }
      var request = await withTimeout(client.rpc('request_access', { p_app: cfg.app }), 8000);
      if (request.error) throw request.error;
      if (seq !== accessSeq || !user() || user().id !== u.id) return;
      var status = request.data && request.data.status;
      state.access = status === 'pending' ? 'pending' : status === 'denied' ? 'denied' : 'none';
    } catch (error) {
      if (seq !== accessSeq || !user() || user().id !== u.id) return; // stale failure must not overwrite the new account
      console.warn('[studio-auth] access check failed', error);
      // Pending Supabase migrations (request_access / user_roles) are a
      // known setup state, not a user error: say so plainly.
      var msg = String((error && (error.message || error.code)) || '');
      state.access = /PGRST202|42P01|does not exist|schema cache|Could not find the function/i.test(msg) ? 'notsetup' : 'unknown';
    }
  }

  function closeLayer() {
    if (!openLayer) return;
    var layer = openLayer;
    openLayer = null;
    layer.classList.remove('is-open');
    setTimeout(function () { layer.remove(); }, 200);
    document.removeEventListener('keydown', onLayerKey, true);
    document.removeEventListener('pointerdown', onOutside, true);
    if (slot) {
      var slotBtn = slot.querySelector('button[aria-expanded]');
      if (slotBtn) slotBtn.setAttribute('aria-expanded', 'false');
    }
    if (returnFocus && document.contains(returnFocus)) returnFocus.focus();
    returnFocus = null;
  }

  function onLayerKey(event) {
    if (!openLayer) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      closeLayer();
      return;
    }
    if (event.key === 'Tab') {
      var items = openLayer.querySelectorAll('button:not([disabled]), a[href]');
      if (!items.length) return;
      var first = items[0];
      var last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    }
  }

  function onOutside(event) {
    if (openLayer && !openLayer.contains(event.target) && !(slot && slot.contains(event.target))) closeLayer();
  }

  function showLayer(layer, focusTarget) {
    closeLayer();
    returnFocus = document.activeElement;
    openLayer = layer;
    document.body.appendChild(layer);
    requestAnimationFrame(function () {
      layer.classList.add('is-open');
      var target = focusTarget ? layer.querySelector(focusTarget) : layer.querySelector('button');
      if (target) target.focus();
    });
    document.addEventListener('keydown', onLayerKey, true);
    document.addEventListener('pointerdown', onOutside, true);
  }

  function dialog(title, subtitle, bodyHtml) {
    var layer = document.createElement('div');
    layer.className = 'mds-auth-backdrop';
    layer.innerHTML =
      '<div class="mds-auth-dialog" role="dialog" aria-modal="true" aria-labelledby="mds-auth-title">' +
        '<div class="mds-auth-dialog__head">' +
          '<div><h2 id="mds-auth-title">' + escapeHtml(title) + '</h2>' +
          (subtitle ? '<p>' + escapeHtml(subtitle) + '</p>' : '') + '</div>' +
          '<button type="button" class="mds-auth-close" data-close aria-label="Close">×</button>' +
        '</div>' +
        '<div class="mds-auth-dialog__body">' + bodyHtml + '</div>' +
      '</div>';
    layer.addEventListener('click', function (event) {
      if (event.target === layer || event.target.closest('[data-close]')) closeLayer();
    });
    return layer;
  }

  async function signIn(provider, button) {
    if (button) { button.disabled = true; button.querySelector('span').textContent = 'Opening ' + provider + '…'; }
    try {
      var result = await client.auth.signInWithOAuth({ provider: provider, options: { redirectTo: redirectUrl() } });
      if (result.error) throw result.error;
    } catch (error) {
      // A rejected OAuth call used to leave the button disabled forever
      // with an unhandled rejection and no explanation.
      notice('Could not start sign-in: ' + explain(error), 'error');
      if (button) { button.disabled = false; render(); }
    }
  }

  function openChooser() {
    var layer = dialog('Sign in to InkForge', 'One login everywhere ✦ Anyone can sign in — same Google/GitHub account links all your apps. Optional: editor + local saves work without an account.',
      '<div class="mds-auth-providers">' + PROVIDERS.map(function (p) {
        return '<button type="button" class="mds-auth-provider" data-provider="' + p.id + '">' + ICONS[p.id] + '<span>Continue with ' + p.label + '</span></button>';
      }).join('') + '</div>' +
      '<p class="mds-auth-foot">One account works across Gokul\'s apps. Google and GitHub with the same verified email link automatically.</p>');
    layer.addEventListener('click', function (event) {
      var button = event.target.closest('[data-provider]');
      if (button) signIn(button.getAttribute('data-provider'), button);
    });
    showLayer(layer, '[data-provider]');
  }

  async function openConnectedAccounts() {
    var layer = dialog('Connected accounts', 'One account, linked everywhere ✦ Sign in with any of these. The last one cannot be removed.', '<div class="mds-auth-list" data-list><p class="mds-auth-muted">Loading…</p></div>');
    showLayer(layer, '[data-close]');
    var list = layer.querySelector('[data-list]');
    var identities = [];

    async function load() {
      var result;
      try {
        result = await withTimeout(client.auth.getUserIdentities(), 8000); // hung read left 'Loading…' forever
      } catch (error) {
        list.innerHTML = '<p class="mds-auth-error">' + escapeHtml(explain(error)) + '</p>';
        return;
      }
      if (result.error) { list.innerHTML = '<p class="mds-auth-error">' + escapeHtml(explain(result.error)) + '</p>'; return; }
      identities = ((result.data && result.data.identities) || []).filter(function (i) { return i && typeof i.identity_id === 'string' && i.identity_id; }); // null rows crashed the row map
      // Every identity gets a row (two Google accounts, an email
      // identity): first-per-provider hid real sign-in methods.
      var labelFor = function (provider) {
        var known = PROVIDERS.find(function (p) { return p.id === provider; });
        return known ? known.label : provider === 'email' ? 'Email' : String(provider || 'Account').slice(0, 40);
      };
      var textOf = function (value) {
        return typeof value === 'string' && value.trim() ? value.trim().slice(0, 200) : '';
      };
      var rows = identities.map(function (identity) {
        var data = (identity && identity.identity_data) || {};
        var detail = textOf(data.email) || textOf(data.user_name) || 'Connected';
        var action = identities.length < 2
          ? '<span class="mds-auth-chip">Only way in</span>'
          : '<button type="button" class="app-btn app-btn--secondary app-btn--compact" data-unlink="' + escapeHtml(identity.identity_id) + '"><span>Unlink</span></button>';
        return '<div class="mds-auth-row"><span class="mds-auth-row__icon">' + (ICONS[identity.provider] || '') + '</span>' +
          '<span class="mds-auth-row__text"><strong>' + escapeHtml(labelFor(identity.provider)) + '</strong><small>' + escapeHtml(detail) + '</small></span>' + action + '</div>';
      });
      PROVIDERS.filter(function (p) {
        return !identities.some(function (i) { return i && i.provider === p.id; });
      }).forEach(function (p) {
        rows.push('<div class="mds-auth-row"><span class="mds-auth-row__icon">' + ICONS[p.id] + '</span>' +
          '<span class="mds-auth-row__text"><strong>' + p.label + '</strong><small>Not connected</small></span>' +
          '<button type="button" class="app-btn app-btn--primary app-btn--compact" data-link="' + p.id + '"><span>Link</span></button></div>');
      });
      list.innerHTML = rows.join('');
    }

    list.addEventListener('click', async function (event) {
      var link = event.target.closest('[data-link]');
      var unlink = event.target.closest('[data-unlink]');
      if (link) {
        link.disabled = true;
        try {
          var linked = await client.auth.linkIdentity({ provider: link.getAttribute('data-link'), options: { redirectTo: redirectUrl() } });
          if (linked.error) throw linked.error;
        } catch (error) { notice('Could not link: ' + explain(error), 'error'); link.disabled = false; }
        return;
      }
      if (unlink) {
        var identity = identities.find(function (i) { return i.identity_id === unlink.getAttribute('data-unlink'); });
        if (!identity || identities.length < 2) return;
        if (!window.confirm('Unlink ' + identity.provider + '? You can still sign in with your other account.')) return;
        unlink.disabled = true;
        var removed;
        try {
          removed = await client.auth.unlinkIdentity(identity);
        } catch (error) { notice('Could not unlink: ' + explain(error), 'error'); unlink.disabled = false; return; }
        if (removed.error) { notice('Could not unlink: ' + explain(removed.error), 'error'); unlink.disabled = false; return; }
        notice('Account unlinked', 'success');
        load();
      }
    });
    load();
  }

  function openMenu() {
    var u = user();
    if (!u) return;
    var layer = document.createElement('div');
    layer.className = 'mds-auth-menu';
    layer.setAttribute('role', 'menu');
    layer.setAttribute('aria-label', 'Account');
    layer.innerHTML =
      '<div class="mds-auth-menu__who"><strong>' + escapeHtml(displayName(u)) + '</strong><small>' + escapeHtml(String(u.email || '').slice(0, 320)) + '</small>' +
      '<span class="mds-auth-chip is-' + state.access + '">' + escapeHtml(STATUS_TEXT[state.access] || STATUS_TEXT.unknown) + '</span></div>' +
      '<button type="button" role="menuitem" data-action="accounts">Connected accounts</button>' +
      '<button type="button" role="menuitem" data-action="signout">Sign out</button>';
    var anchor = slot && slot.querySelector('button');
    if (anchor) {
      var rect = anchor.getBoundingClientRect();
      layer.style.top = Math.round(rect.bottom + 8) + 'px';
      layer.style.right = Math.max(12, Math.round(window.innerWidth - rect.right)) + 'px';
    }
    layer.addEventListener('click', function (event) {
      var action = event.target.closest('[data-action]');
      if (!action) return;
      var name = action.getAttribute('data-action');
      closeLayer();
      if (name === 'accounts') openConnectedAccounts();
      if (name === 'signout') client.auth.signOut().then(function (result) {
        if (result && result.error) throw result.error;
        notice('Signed out. Your local work is untouched.');
      }).catch(function (error) { notice('Could not sign out: ' + explain(error), 'error'); });
    });
    showLayer(layer, '[role="menuitem"]');
  }

  var lastRenderKey = null;
  function render() {
    if (!slot) return;
    var u = user();
    // onAuthStateChange fires on hourly TOKEN_REFRESHED too; rebuilding
    // the button then dropped keyboard focus to <body> mid-use. Skip
    // the rebuild when nothing visible changed.
    var renderKey = !state.ready ? 'loading' : !u ? 'guest'
      : 'user:' + (u.id || '') + ':' + displayName(u) + ':' + (u.email || '') + ':' + ((u.user_metadata || {}).avatar_url || '');
    if (renderKey === lastRenderKey && slot.querySelector('button')) return;
    lastRenderKey = renderKey;
    if (!state.ready) { slot.innerHTML = ''; return; }
    if (!u) {
      slot.innerHTML = '<button type="button" class="app-btn app-btn--secondary app-btn--compact mds-auth-trigger" title="Anyone can sign in with Google or GitHub (optional)"><span class="btn-icon" aria-hidden="true">👤</span><span>Sign in</span></button>';
    } else {
      var meta = u.user_metadata || {};
      // avatar_url is user-controlled metadata: https-only, no embedded
      // credentials (https://user:pass@host disguises the real host),
      // parsed — not prefix-matched. Anything else gets the initial.
      var safeAvatar = '';
      try {
        var rawAvatar = String(meta.avatar_url || '');
        var parsedAvatar = new URL(rawAvatar);
        // Metadata is user-controlled: no loopback/private avatar hosts
        // (the visitor's browser probing internal services), no
        // megabyte URLs — same guard GSpace already applies.
        var host = parsedAvatar.hostname.replace(/\.+$/, '').toLowerCase();
        var ip = /^(\d+)\.(\d+)\./.exec(host);
        var v6 = host.startsWith('[') ? host.slice(1, -1).toLowerCase() : '';
        // Parity with the InkForge image/GSpace avatar guards: this copy
        // still let single-label/.home/.corp/.intranet/.lan hosts,
        // fec0 site-local, Teredo/6to4 and port 0 through.
        // fe[c-f] is fec0::/10 site-local (fe[89a-f] alone is only
        // link-local); 2001::/23 special-use is second hextet < 0x200
        // (2001:100:: passed the old Teredo-only prefixes).
        var priv6 = v6 === '::1' || v6 === '::' || /^f[cd]/.test(v6) || /^fe[89a-f]/.test(v6) || /^fe[c-f]/.test(v6) ||
          v6.startsWith('ff') || v6.startsWith('::ffff:') || v6.startsWith('2002:') || v6.startsWith('2001::') ||
          /^2001:(?:[0-9a-f]{1,2}|1[0-9a-f]{2}):/.test(v6) || v6.startsWith('2001:db8:') ||
          v6.startsWith('64:ff9b:') || v6.startsWith('100::') || v6.startsWith('5f00:');
        var priv = priv6 || parsedAvatar.port === '0' ||
          (!v6 && (host.length > 253 || !host.includes('.') ||
            host.split('.').some((label) => label.length > 63) ||
            !/^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/.test(host))) ||
          host === 'localhost' || /\.(localhost|local|internal|home\.arpa|lan|home|corp|intranet|alt|example|invalid|test|onion)$/.test(host) ||
          (ip !== null && ([0, 10, 127].includes(Number(ip[1])) || Number(ip[1]) >= 224 ||
            (Number(ip[1]) === 100 && Number(ip[2]) >= 64 && Number(ip[2]) <= 127) ||
            (Number(ip[1]) === 169 && Number(ip[2]) === 254) ||
            (Number(ip[1]) === 172 && Number(ip[2]) >= 16 && Number(ip[2]) <= 31) ||
            (Number(ip[1]) === 192 && (Number(ip[2]) === 168 || Number(ip[2]) === 0)) ||
            (Number(ip[1]) === 198 && (Number(ip[2]) === 18 || Number(ip[2]) === 19)) ||
            host.startsWith('192.0.2.') || host.startsWith('198.51.100.') || host.startsWith('203.0.113.')));
        if (parsedAvatar.protocol === 'https:' && !parsedAvatar.username && !parsedAvatar.password &&
            !priv && rawAvatar.length <= 2048) {
          safeAvatar = parsedAvatar.href;
        }
      } catch (e) { /* not a URL: initial fallback */ }
      var initial = '<span>' + escapeHtml(initialOf(u)) + '</span>';
      var avatar = safeAvatar
        ? '<img src="' + escapeHtml(safeAvatar) + '" alt="" width="28" height="28" decoding="async" referrerpolicy="no-referrer">'
        : initial;
      slot.innerHTML = '<button type="button" class="mds-auth-avatar" aria-haspopup="menu" aria-expanded="false" title="' + escapeHtml(u.email || 'Account') + '" aria-label="Account menu">' + avatar + '</button>';
    }
    var avatarImg = slot.querySelector('img');
    if (avatarImg) {
      // A dead avatar URL left a broken-image icon; fall back to initial.
      avatarImg.addEventListener('error', function () {
        var span = document.createElement('span');
        span.textContent = initialOf(user());
        avatarImg.replaceWith(span);
      }, { once: true });
    }
    slot.querySelector('button').addEventListener('click', function () {
      if (openLayer) { closeLayer(); return; }
      if (user()) {
        openMenu();
        var btn = slot.querySelector('button');
        if (btn) btn.setAttribute('aria-expanded', 'true');
      } else openChooser();
    });
  }

  function mount() {
    if (slot && slot.isConnected) return; // observer fires per render; stay cheap
    var host = document.querySelector('.app-topbar .topbar-actions');
    if (!host) return;
    if (slot && host.contains(slot)) return;
    slot = document.createElement('div');
    slot.className = 'mds-auth-slot';
    host.appendChild(slot);
    render();
  }

  var observer = new MutationObserver(mount);
  observer.observe(document.getElementById('app') || document.body, { childList: true, subtree: true });
  mount();

  var eventSessionSeen = false;
  client.auth.onAuthStateChange(function (event, session) {
    var previousUserId = user() && user().id;
    eventSessionSeen = true;
    state.session = session;
    if (event === 'SIGNED_OUT') state.access = 'unknown';
    if (state.ready) {
      render();
      // A different account signing in without an explicit sign-out
      // kept the previous user's access label; reload on id change.
      if (session && session.user && session.user.id !== previousUserId) {
        state.access = 'unknown';
        loadAccess().then(render);
      }
    }
  });

  // Never leave the sign-in slot blank forever if the session check hangs
  // (offline / partitioned storage): fall back to guest after 6s; a late
  // session still arrives via onAuthStateChange above.
  var sessionTimeout = new Promise(function (resolve) {
    setTimeout(function () { resolve({ data: { session: null }, timedOut: true }); }, 6000);
  });
  Promise.race([client.auth.getSession(), sessionTimeout]).then(async function (result) {
    if (result.timedOut && !eventSessionSeen) notice('Sign-in check timed out — continuing as guest. Local work is unaffected.', 'error');
    var problem = cleanAuthParams();
    if (problem) notice(problem, 'error');
    // A timeout null must not overwrite a session onAuthStateChange
    // already delivered (signed-in user shown as guest until reload).
    if (!result.timedOut || !eventSessionSeen) state.session = result.data && result.data.session;
    state.ready = true;
    render();
    if (user()) { await loadAccess(); render(); }
  }).catch(function (error) {
    console.warn('[studio-auth] session restore failed', error);
    cleanAuthParams();
    state.ready = true;
    render();
  });

  window.MarkdownStudioAuth = Object.freeze({
    openSignIn: openChooser,
    openConnectedAccounts: openConnectedAccounts,
    signOut: function () { return client.auth.signOut(); },
    getUser: user
  });
})();
