/* Daily Joy — web / iPhone version.
   Tasks live in this device's localStorage, using the same JSON shape as the
   desktop app's tasks.json, so Export/Import moves tasks between the two. */
(function () {
  'use strict';

  // ---------- Data & constants ----------
  var STORE = 'dailyjoy.tasks', THEME = 'dailyjoy.theme', HINT = 'dailyjoy.hintClosed';

  // Alerts when the app is closed. Fill these in after deploying push-server (see push-server\README.md).
  // PUSH_SERVER must also be set to the same address in sw.js.
  var APP_VERSION = 'dailyjoy-v26cr';   // the same as VERSION in sw.js: tells an open page whether a new version is newer than itself
  var PUSH_SERVER = 'https://dailyjoy-push.asser1811.workers.dev';
  var VAPID_PUBLIC = 'BPUNVuOyD3rhnzWltsrevil4lK-XCImho4chO5_s5x09Hoa6nQ912ocNqgDUwv-nq02kIBVKrMMW9muxHi-Z-yI';
  var PUSHON = 'dailyjoy.push';
  var pushOn = false; try { pushOn = localStorage.getItem(PUSHON) === '1'; } catch (e) {}
  var pushTimer = null, pushLast = 0;

  var CATS = [
    { key: 'general',  name: 'General',  emoji: '✨', color: '#8b5cf6' },
    { key: 'work',     name: 'Work',     emoji: '💼', color: '#3b82f6' },
    { key: 'home',     name: 'Home',     emoji: '🏠', color: '#f97316' },
    { key: 'health',   name: 'Health',   emoji: '💪', color: '#10b981' },
    { key: 'shopping', name: 'Shopping', emoji: '🛒', color: '#ec4899' },
    { key: 'learning', name: 'Learning', emoji: '📚', color: '#0ea5e9' },
    { key: 'fun',      name: 'Fun',      emoji: '🎉', color: '#f59e0b' }
  ];
  var PRIOS = [
    { name: 'Low',    emoji: '🌿', color: '#14b8a6' },
    { name: 'Normal', emoji: '⭐', color: '#8b5cf6' },
    { name: 'High',   emoji: '🔥', color: '#ff5468' }
  ];
  var QUOTES = [
    "Small steps every day add up to big things.",
    "You don't have to do it all. Just the next thing.",
    "Done is better than perfect.",
    "Progress, not perfection.",
    "Be proud of every little win today.",
    "One task at a time. You've got this!",
    "Start where you are. Use what you have. Do what you can.",
    "Make today so awesome that yesterday gets jealous.",
    "Focus on the step in front of you, not the whole staircase.",
    "Your future self will thank you.",
    "Celebrate the small stuff, it adds up!",
    "Take a deep breath. Then begin.",
    "Rest is productive too. Be kind to yourself.",
    "A little progress each day adds up to big results."
  ];
  var CHEERS = ["Nice one! ✨", "Boom, done! 💥", "One less thing! 🙌", "You rock! 🎸", "Crushed it! 💪",
                "Look at you go! 🚀", "Woohoo! 🎈", "Checked off! ✅", "Keep it rolling! 🌟"];
  var CONFETTI = ['#ff6384', '#ffa743', '#ffd23f', '#22c55e', '#3b82f6', '#8b5cf6', '#ec4899', '#0ea5e9'];
  // Colour palettes: a = swatch gradient (light), d = swatch (dark), m = [light, dark] browser-bar colours, c = confetti.
  var PALKEY_THEME = 'dailyjoy.palette', PALSEEN = 'dailyjoy.palSeen';
  var PALETTES = [
    { id: 'christmas', e: '🎄', n: 'Christmas', a: ['#c81d25', '#15803d'], d: ['#7f1d1d', '#14532d'], m: ['#c81d25', '#7f1d1d'], c: ['#c81d25', '#15803d', '#facc15', '#f87171', '#4ade80', '#fde68a', '#fb923c'], isNew: true },
    { id: 'candy', e: '🍬', n: 'Candy', a: ['#e8356f', '#ff8f4d'], d: ['#3a2160', '#8a3a6e'], m: ['#e8356f', '#3a2160'], c: CONFETTI.slice() },
    { id: 'ocean', e: '🌊', n: 'Ocean', a: ['#0369a1', '#0d9488'], d: ['#0b3b5c', '#0f766e'], m: ['#0369a1', '#0b3b5c'], c: ['#0ea5e9', '#14b8a6', '#38bdf8', '#2dd4bf', '#6366f1', '#a5f3fc', '#22c55e', '#facc15'] },
    { id: 'forest', e: '🌿', n: 'Forest', a: ['#15803d', '#4d7c0f'], d: ['#12432a', '#3f7d2a'], m: ['#15803d', '#12432a'], c: ['#16a34a', '#84cc16', '#4ade80', '#a3e635', '#facc15', '#14b8a6', '#fb923c', '#bef264'] },
    { id: 'sunset', e: '🌅', n: 'Sunset', a: ['#ea580c', '#9333ea'], d: ['#7c2d12', '#6b21a8'], m: ['#ea580c', '#7c2d12'], c: ['#f97316', '#f43f5e', '#c026d3', '#fbbf24', '#fb7185', '#a855f7', '#facc15', '#fb923c'] },
    { id: 'lavender', e: '💜', n: 'Lavender', a: ['#7c3aed', '#a855f7'], d: ['#2e1a6e', '#7b3fb8'], m: ['#7c3aed', '#2e1a6e'], c: ['#8b5cf6', '#c084fc', '#a78bfa', '#e879f9', '#6366f1', '#f0abfc', '#ec4899', '#60a5fa'] },
    { id: 'mono', e: '🖤', n: 'Mono', a: ['#27272a', '#71717a'], d: ['#27272a', '#52525b'], m: ['#27272a', '#27272a'], c: ['#27272a', '#52525b', '#71717a', '#a1a1aa', '#d4d4d8', '#f4f4f5', '#3f3f46', '#e4e4e7'] }
  ];
  function palSaved() {
    try { var p = localStorage.getItem(PALKEY_THEME); return PALETTES.some(function (x) { return x.id === p; }) ? p : 'candy'; } catch (e) { return 'candy'; }
  }
  function paletteObj() { var id = palSaved(); return PALETTES.filter(function (x) { return x.id === id; })[0]; }
  // Shows a palette: sets the page attribute, the confetti colours and the phone's top-bar colour.
  function applyPalette(id) {
    var p = PALETTES.filter(function (x) { return x.id === id; })[0] || PALETTES.filter(function (x) { return x.id === 'candy'; })[0];
    if (p.id === 'candy') document.documentElement.removeAttribute('data-palette'); else document.documentElement.dataset.palette = p.id;
    CONFETTI = p.c;
    var m = document.querySelector('meta[name="theme-color"]');
    if (m) m.setAttribute('content', p.m[document.documentElement.dataset.theme === 'dark' ? 1 : 0]);
  }
  var WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var WDL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var TICKS_EPOCH = 621355968000000000; // .NET ticks at 1970-01-01, so "Created" matches the desktop app

  function $(id) { return document.getElementById(id); }
  function cat(key) { for (var i = 0; i < CATS.length; i++) if (CATS[i].key === key) return CATS[i]; return CATS[0]; }
  function prio(p) { return PRIOS[p] || PRIOS[1]; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  // ---------- Links in notes: one tap opens them ----------
  // Finds web addresses: https://…, www.…, or a plain name with a common ending (talabat.com/egypt). Only http(s) ever becomes a link.
  var LINK = /https?:\/\/[^\s<>"]+|(?:^|[\s(\[،])((?:www\.[a-z0-9-]+(?:\.[a-z0-9-]+)+|(?:[a-z0-9-]+\.)+(?:com|net|org|eg|io|app|dev|shop|store|ae|sa|uk|gl|gle|be|ly|link))(?![a-z0-9@-]|\.[a-z0-9])(?::\d+)?(?:[\/?#][^\s<>"]*)?)/gi;
  function splitLinks(s) {   // the text in pieces: {t: words} or {t: words, u: address}
    var out = [], at = 0, m;
    s = String(s || ''); LINK.lastIndex = 0;
    if (s.indexOf('.') < 0 && s.indexOf('://') < 0) return s ? [{ t: s }] : out;
    while ((m = LINK.exec(s))) {
      var w = m[1] || m[0], from = m.index + m[0].length - w.length, u;
      for (;;) {   // the full stop or bracket after an address is not part of it
        var z = w.slice(-1);
        if (/[.,;:!?'*…،؛؟»”’]/.test(z) || (z === ')' && w.split('(').length < w.split(')').length) || (z === ']' && w.indexOf('[') < 0)) w = w.slice(0, -1); else break;
      }
      try { u = new URL(/^https?:/i.test(w) ? w : 'https://' + w); } catch (e) { continue; }
      if (from > at) out.push({ t: s.slice(at, from) });
      out.push({ t: w, u: u.href, h: u.hostname.replace(/^www\./, '') });
      at = from + w.length;
    }
    if (at < s.length) out.push({ t: s.slice(at) });
    return out;
  }
  function linkTag(p, cls, words) { return '<a class="' + cls + '" href="' + esc(p.u) + '" target="_blank" rel="noopener noreferrer" draggable="false">' + words + '</a>'; }
  function linkText(s) { return splitLinks(s).map(function (p) { return p.u ? linkTag(p, 'note-link', esc(p.t)) : esc(p.t); }).join(''); }
  // One button per link (three at most), named after its site.
  function linkPills(s) {
    var seen = {}, all = splitLinks(s).filter(function (p) { return p.u && !seen[p.u] && (seen[p.u] = 1); });
    return all.slice(0, 3).map(function (p) {
      var twin = all.some(function (q) { return q !== p && q.h === p.h; });   // two from one site: show more of the address
      return linkTag(p, 'tag t-link', '🔗 <span>' + esc(twin ? p.t.replace(/^https?:\/\/(www\.)?/i, '') : p.h) + '</span>');
    }).join('');
  }
  // The one-tap buttons of a task or idea: call, WhatsApp and links (actions.js finds the numbers).
  function wordsOf(t) { return [t.Title, t.Notes].concat((t.Items || []).filter(function (x) { return !x.D; }).map(function (x) { return x.T; })); }
  function noLinks(s) { return splitLinks(s).map(function (p) { return p.u ? ' ' : p.t; }).join(''); }   // digits inside an address are not a phone number
  function actPills(t) {
    var html = '', A = window.DJActs, words = wordsOf(t);
    if (A) {
      var ph = A.phones(noLinks(words[0]) + '\n' + noLinks(words[1])).slice(0, 2);
      ph.forEach(function (p) {
        var many = ph.length > 1, num = '<span>' + esc(p.show) + '</span>';
        html += '<a class="tag t-link t-call" href="tel:' + esc(p.tel) + '" draggable="false" aria-label="Call ' + esc(p.show) + '">📞 ' + (many ? num : 'Call') + '</a>';
        if (p.wa) html += '<a class="tag t-link t-wa" href="https://wa.me/' + p.wa + '" target="_blank" rel="noopener noreferrer" draggable="false" aria-label="WhatsApp ' + esc(p.show) + '">💬 ' + (many && ph[1].wa ? num : 'WhatsApp') + '</a>';
      });
    }
    var links = linkPills(words.join('\n')), spot = A && !/(?:maps\.app\.goo\.gl|goo\.gl\/maps|maps\.google|google\.[a-z.]+\/maps|maps\.apple)/i.test(words.join(' ')) ? A.place(noLinks(words[0]).trim(), noLinks(words[1])) : '';   // a map link of your own is better than a search
    if (spot) html += '<a class="tag t-link t-map" href="https://www.google.com/maps/search/?api=1&amp;query=' + esc(encodeURIComponent(spot)) + '" target="_blank" rel="noopener noreferrer" draggable="false" aria-label="Map: ' + esc(spot) + '">📍 <span>' + esc(spot) + '</span></a>';
    return html + links;
  }
  // "Call Mona" without a number yet: a button to add one from the contacts.
  function numberPill(t) {
    var A = window.DJActs;
    return A && A.whom(t.Title) && !A.phones(wordsOf(t).slice(0, 2).map(noLinks).join('\n')).length ? '<button type="button" class="tag t-link t-call t-num">👤 ' + (A.part(t.Notes) ? 'Finish' : 'Add') + ' number</button>' : '';
  }
  // The first line of the notes, without the addresses that get a button of their own.
  function noteLine(s) {
    var line = String(s || '').split('\n')[0], p = splitLinks(line);
    return p.some(function (x) { return x.u; }) ? p.map(function (x) { return x.u ? ' ' : x.t; }).join('').replace(/\s+/g, ' ').replace(/^[\s:\-–(]+|[\s:\-–(]+$/g, '').replace(/^[).,]+$/, '') : line;
  }
  // A title or step for showing: without its addresses (they get a button), or the site's name when it is nothing but an address.
  function tidy(s) {
    var p = splitLinks(s).filter(function (x) { return x.u; });
    return p.length ? noteLine(s) || p[0].h : String(s || '');
  }
  function linkIcon(s) { var p = splitLinks(s).filter(function (x) { return x.u; })[0]; return p ? linkTag(p, 'st-link', '🔗').replace('<a ', '<a aria-label="Open ' + esc(p.h) + '" ') : ''; }
  // A notes box can't hold links, so notes with a link are shown as text with real links on top of it.
  // Tapping a link opens it; tapping anywhere else brings the box back for typing.
  function noteLinks(ta) {
    var v = document.createElement('div');
    v.className = 'field note-view'; v.tabIndex = 0; v.setAttribute('role', 'group'); v.setAttribute('aria-label', 'Notes. Tap to edit');
    ta.parentNode.insertBefore(v, ta);
    function show() {
      var on = document.activeElement !== ta && splitLinks(ta.value).some(function (p) { return p.u; });
      if (on) v.innerHTML = linkText(ta.value);
      v.hidden = !on; ta.hidden = on;
    }
    function type() { v.hidden = true; ta.hidden = false; ta.style.height = Math.min(320, Math.max(84, ta.scrollHeight + 4)) + 'px'; ta.focus(); }
    v.onclick = function (e) { if (!e.target.closest('a')) type(); };
    v.onkeydown = function (e) { if (e.key === 'Enter' && e.target === v) { e.preventDefault(); type(); } };
    ta.addEventListener('blur', function () { setTimeout(show, 250); });   // a moment later, so the button being tapped doesn't move away
    show();
  }
  function newId() {
    if (window.crypto && crypto.getRandomValues) {
      var b = new Uint8Array(16); crypto.getRandomValues(b);
      return Array.prototype.map.call(b, function (x) { return (x + 256).toString(16).slice(1); }).join('');
    }
    return (Date.now().toString(16) + Math.random().toString(16).slice(2)).slice(0, 32);
  }
  function nowTicks() { return Date.now() * 10000 + TICKS_EPOCH; }
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }

  // ---------- Dates ----------
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function key(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function parseKey(s) { var p = String(s).split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function today() { var d = new Date(); d.setHours(0, 0, 0, 0); return d; }
  function addDays(d, n) { var r = new Date(d); r.setDate(r.getDate() + n); return r; }
  function diffDays(a, b) { return Math.round((a - b) / 86400000); }
  function relative(d) {
    var n = diffDays(d, today());
    if (n === 0) return 'Today';
    if (n === 1) return 'Tomorrow';
    if (n === -1) return 'Yesterday';
    return n > 1 ? 'In ' + n + ' days' : (-n) + ' days ago';
  }
  function shortDate(d) { return WD[d.getDay()] + ', ' + MON[d.getMonth()] + ' ' + d.getDate(); }
  function friendly(d) { var n = diffDays(d, today()); return (n >= -1 && n <= 1) ? relative(d).toLowerCase() : shortDate(d); }
  function timeDisp(hhmm) {
    if (!hhmm) return '';
    var p = hhmm.split(':'), h = +p[0], m = p[1];
    return ((h % 12) || 12) + ':' + m + ' ' + (h < 12 ? 'AM' : 'PM');
  }
  // "Call mom at 6pm" -> { rest: "Call mom", time: "18:00" }. Needs am/pm or minutes, so "at 3" alone is left alone.
  var TIME_RX = /\s+(?:at|@)\s*(\d{1,2})(?:[:.](\d{2}))?\s*(a\.?m\.?|p\.?m\.?)?\s*$/i;
  function extractTime(text) {
    var m = TIME_RX.exec(text);
    if (!m) return null;
    var hasMin = m[2] != null, ap = m[3];
    if (!hasMin && !ap) return null;
    var h = +m[1], mi = hasMin ? +m[2] : 0;
    if (mi > 59) return null;
    if (ap) {
      if (h < 1 || h > 12) return null;
      var pm = /^p/i.test(ap);
      if (pm && h < 12) h += 12;
      if (!pm && h === 12) h = 0;
    } else if (h > 23) return null;
    var rest = text.slice(0, m.index).trim();
    if (!rest) return null;
    return { rest: rest, time: pad(h) + ':' + pad(mi) };
  }

  // ---------- Storage ----------
  // Repeating tasks: every repeat is a normal task (so it can be ticked off on its own day) that carries a
  // Series id. The recipe for the series lives in `series`, and fillRepeats() keeps the coming weeks filled in.
  var SERIES = 'dailyjoy.series';
  var REPEAT = {
    daily:    { name: 'Daily',    say: 'every day',     sub: 'Every single day', ahead: 30 },
    weekdays: { name: 'Weekdays', say: 'every weekday', sub: 'Monday to Friday', ahead: 30 },
    weekly:   { name: 'Weekly',   say: 'every week',    sub: 'Same day each week', ahead: 60 },
    biweekly: { name: 'Every 2 weeks', say: 'every two weeks', sub: 'Every other week', ahead: 90 },
    monthly:  { name: 'Monthly',  say: 'every month',   sub: 'Same date each month', ahead: 100 }
  };
  var REPEAT_KEYS = ['daily', 'weekdays', 'weekly', 'biweekly', 'monthly'];
  function validDate(s) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s || '')) return false;
    var p = s.split('-'), d = new Date(+p[0], +p[1] - 1, +p[2]);
    return d.getFullYear() === +p[0] && d.getMonth() === +p[1] - 1 && d.getDate() === +p[2];
  }
  // A task's little checklist: up to 30 items of {T: text, D: ticked}.
  function normItems(a) {
    if (!Array.isArray(a)) return [];
    return a.slice(0, 30).map(function (x) {
      var tx = String((x && x.T) || '').trim().slice(0, 400);
      return tx ? { T: tx, D: !!(x && x.D) } : null;
    }).filter(Boolean);
  }
  function photoId(p) { return typeof p === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(p) ? p : ''; }
  function normalize(t) {
    var sid = t.Series ? String(t.Series) : '';
    return {
      Series: sid,
      Repeat: sid && REPEAT[t.Repeat] ? t.Repeat : '',
      Id: (t.Id && /^[A-Za-z0-9_-]{1,64}$/.test(String(t.Id))) ? String(t.Id) : newId(),   // only safe characters: it goes into the page markup
      Title: String(t.Title || '').trim().slice(0, 500) || 'Untitled',
      Notes: String(t.Notes || '').slice(0, 5000),
      Date: validDate(t.Date) ? t.Date : key(today()),
      Time: /^([01]\d|2[0-3]):[0-5]\d$/.test(t.Time || '') ? t.Time : '',
      Priority: [0, 1, 2].indexOf(+t.Priority) >= 0 ? +t.Priority : 1,
      Done: !!t.Done,
      Created: +t.Created || nowTicks(),
      Category: cat(t.Category).key,
      Top: !!t.Top,       // pinned to the top of its day (max 3)
      TopOrder: t.Top && +t.TopOrder > 0 ? Math.min(99, Math.floor(+t.TopOrder)) : undefined,   // its place among the pinned ones, once dragged (left out otherwise)
      Order: !t.Time && +t.Order > 0 ? Math.min(9999, Math.floor(+t.Order)) : undefined,   // the same for the tasks without a time
      Nag: !!t.Nag,       // keeps reminding every 5-10 minutes until it is done
      Items: normItems(t.Items),
      Emoji: oneEmoji(t.Emoji),   // picked by hand; empty means found from the title
      Photo: photoId(t.Photo),    // its picture is in the phone's photo store
      Basket: !!t.Basket          // its shopping went to Basket Joy
    };
  }
  function load() {
    var raw = null;
    try { raw = localStorage.getItem(STORE); var a = JSON.parse(raw || '[]'); if (Array.isArray(a)) return a.map(normalize); }
    catch (e) { /* fall through */ }
    // Damaged data: keep a copy aside before the next save writes over it
    try { if (raw) localStorage.setItem(STORE + '.damaged', raw); } catch (e) { /* storage full */ }
    return [];
  }
  function loadSeries() {
    try { var o = JSON.parse(localStorage.getItem(SERIES) || '{}'); return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; }
    catch (e) { return {}; }
  }
  // Shown a moment later, so the "Added …" message of the same tap does not cover it.
  var fullTimer = null, unsaved = false;   // unsaved: something is only on the screen, so the app must not reload itself
  function saveFailed() {
    unsaved = true;
    clearTimeout(fullTimer);
    fullTimer = setTimeout(function () { say('This phone’s storage is full, so that was not saved 😢 Back up in Menu > Export, then clear Recently removed', null, 9000); }, 700);
  }
  function save() {
    try { localStorage.setItem(STORE, JSON.stringify(tasks)); localStorage.setItem(SERIES, JSON.stringify(series)); unsaved = false; queuePush(); }
    catch (e) { saveFailed(); }
  }
  function snapshot() { return JSON.parse(JSON.stringify(tasks)); }

  // ---------- State ----------
  var tasks = load();
  var series = loadSeries();
  var SOMEDAY = 'dailyjoy.someday';
  var someday = loadSomeday();
  var SDDONE = 'dailyjoy.somedayDone', SDFOLD = 'dailyjoy.somedayFold', DONEFOLD = 'dailyjoy.doneFold';
  var somedayDone = loadSdDone();
  var view = today();
  var filter = 'all', catFilter = null;
  var newCat = 'general', newPrio = 1, newTime = '', newRepeat = '', newDay = '', newWkOff = 0;

  // Weekend days: the user picks the first day of a two-day weekend in Settings (5 = Fri+Sat, 6 = Sat+Sun, 4 = Thu+Fri).
  var WEEKEND = 'dailyjoy.weekend', WEEKEND_OPTS = [[6, 'Saturday and Sunday'], [5, 'Friday and Saturday'], [4, 'Thursday and Friday']];
  function weekendStart() { var v = +lsGet(WEEKEND); return v === 4 || v === 5 || v === 6 ? v : 6; }
  function weekendName() { var s = weekendStart(); return WEEKEND_OPTS.filter(function (o) { return o[0] === s; })[0][1]; }
  function isWeekendDay(d) { var s = weekendStart(); return d.getDay() === s || d.getDay() === (s + 1) % 7; }
  // k = 0 is the first weekend day from today on (today counts); each step is the next weekend day, e.g. Thu 17, Fri 18, Thu 24, Fri 25.
  function weekendDate(k) {
    var d = today(), n = k || 0;
    for (var g = 0; g < 400; g++, d = addDays(d, 1)) { if (isWeekendDay(d)) { if (n === 0) return d; n--; } }
    return d;
  }
  // The quick day chips under the add bar: the day they stand for (null when none is picked).
  function dayChipDate() {
    var t = today();
    if (newDay === 'tonight') return t;
    if (newDay === 'tomorrow') return addDays(t, 1);
    if (newDay === 'weekend') return weekendDate(newWkOff);
    return null;
  }
  // "Tonight" is 11:00 pm (no time when that has already passed).
  function dayChipTime() { var n = new Date(); return newDay === 'tonight' && n.getHours() < 23 ? '23:00' : ''; }

  // ---------- Repeats ----------
  function nextOccurrence(rule, from, anchor) {
    var d = new Date(from);
    if (rule === 'daily') return addDays(d, 1);
    if (rule === 'weekdays') { do { d = addDays(d, 1); } while (d.getDay() === 0 || d.getDay() === 6); return d; }
    if (rule === 'weekly') return addDays(d, 7);
    if (rule === 'biweekly') return addDays(d, 14);
    var y = d.getFullYear(), m = d.getMonth() + 1, dim = new Date(y, m + 1, 0).getDate();
    return new Date(y, m, Math.min(anchor.getDate(), dim)); // monthly keeps the original date (31st -> 30th/28th when needed)
  }
  function nextWeekday(from, wd) { return addDays(from, (wd - from.getDay() + 7) % 7); }
  // Makes sure every series has its upcoming tasks created. Missed days in the past are not recreated.
  function fillRepeats() {
    var tk = key(today()), changed = false;
    Object.keys(series).forEach(function (id) {
      var s = series[id];
      if (!s || !REPEAT[s.Rule] || !/^\d{4}-\d{2}-\d{2}$/.test(s.Through || '')) return;
      var horizon = key(addDays(today(), REPEAT[s.Rule].ahead));
      var anchor = parseKey(s.Anchor || s.Through), d = parseKey(s.Through), guard = 0;
      while (guard++ < 800) {
        d = nextOccurrence(s.Rule, d, anchor);
        var k = key(d);
        if (k > horizon) break;
        s.Through = k; changed = true;
        if (k < tk) continue;
        if (!tasks.some(function (x) { return x.Series === id && x.Date === k; })) {
          tasks.push(normalize({ Title: s.Title, Notes: s.Notes, Date: k, Time: s.Time, Priority: s.Priority, Category: s.Category, Nag: s.Nag, Emoji: s.Emoji, Photo: s.Photo,
                                 Series: id, Repeat: s.Rule, Created: nowTicks() }));
        }
      }
    });
    if (changed) save();
  }
  // Starts a repeat from a task: the task is the first one, the rest get created by fillRepeats().
  function startSeries(t, rule) {
    var id = newId();
    t.Series = id; t.Repeat = rule;
    series[id] = { Rule: rule, Title: t.Title, Notes: t.Notes, Time: t.Time, Priority: t.Priority, Category: t.Category, Nag: t.Nag, Emoji: t.Emoji, Photo: t.Photo, Anchor: t.Date, Through: t.Date };
  }
  // "Gym every Monday at 6pm" -> { rest: "Gym at 6pm", rule: "weekly", weekday: 1 }
  var EVERY_RX = /(?:^|\s)(?:every|each)\s+(day|weekdays?|week|month|(?:sun|mon|tues|wednes|thurs|fri|satur)day)(?=\s|$|[.,!?])/i;
  // "vitamins daily", "vitamins daily at 8am", "rent monthly, no rush please" (but "the daily news" keeps its word)
  var REPEAT_END_RX = /\s+(daily|weekly|monthly|weekdays)(?=\s+(?:at|on|from|in the)\s|(?:[\s,.!?]|please|thanks|thank you|no rush|urgent|important|asap|(?:high|low)[- ]priority)*$)/i;
  // "every 2 weeks", "every other week", "every other Monday", "biweekly", "fortnightly"
  var BIWEEK_RX = /(?:^|\s)(?:every\s+(?:other|2|two|second)\s+(?:weeks?|((?:sun|mon|tues|wednes|thurs|fri|satur)day))|bi-?weekly|fortnightly)(?=\s|$|[.,!?])/i;
  function extractRepeat(text) {
    text = text.replace(/\s+of\s+(?:every|each)\s+month\b/i, ' every month').replace(/\beveryday(?=\s+at\s|\s*$)/i, 'every day');   // "the 1st of every month"
    var b = BIWEEK_RX.exec(text);
    if (b) {
      var brest = (text.slice(0, b.index) + ' ' + text.slice(b.index + b[0].length)).replace(/\s+/g, ' ').trim();
      if (!brest) return null;
      var bwd = b[1] ? ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'].indexOf(b[1].toLowerCase()) : -1;
      return { rest: brest, rule: 'biweekly', weekday: bwd >= 0 ? bwd : null };
    }
    var m = EVERY_RX.exec(text), word, rest;
    if (m) { word = m[1].toLowerCase(); rest = (text.slice(0, m.index) + ' ' + text.slice(m.index + m[0].length)).replace(/\s+/g, ' ').trim(); }
    else if ((m = REPEAT_END_RX.exec(text))) { word = m[1].toLowerCase(); rest = (text.slice(0, m.index) + text.slice(m.index + m[0].length)).trim(); }
    else return null;
    if (!rest) return null;
    var wd = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'].indexOf(word);
    if (wd >= 0) return { rest: rest, rule: 'weekly', weekday: wd };
    var rule = /^day|^daily/.test(word) ? 'daily' : /^weekday/.test(word) ? 'weekdays' : /^week/.test(word) ? 'weekly' : 'monthly';
    return { rest: rest, rule: rule, weekday: null };
  }

  // ---------- Rendering ----------
  var RING_C = 2 * Math.PI * 35;

  function tasksOn(k) { return tasks.filter(function (t) { return t.Date === k; }); }
  // The (up to) three pinned tasks of a day that are still to do: { id: 1 }
  var topIds = {};
  function computeTop(list) {
    var o = {};
    list.filter(function (t) { return t.Top && !t.Done; }).sort(function (a, b) { return a.Created - b.Created; })
      .slice(0, 3).forEach(function (t) { o[t.Id] = 1; });
    return o;
  }
  function sortTodo(a, b) {
    if (!!topIds[a.Id] !== !!topIds[b.Id]) return topIds[a.Id] ? -1 : 1;
    if (topIds[a.Id] && (a.TopOrder || 100) !== (b.TopOrder || 100)) return (a.TopOrder || 100) - (b.TopOrder || 100);   // dragged into an order by hand; a newly pinned one comes last
    if (!!a.Time !== !!b.Time) return a.Time ? -1 : 1;
    if (a.Time !== b.Time) return a.Time < b.Time ? -1 : 1;
    if (!a.Time && !topIds[a.Id] && (a.Order || 1e5) !== (b.Order || 1e5)) return (a.Order || 1e5) - (b.Order || 1e5);
    if (a.Priority !== b.Priority) return b.Priority - a.Priority;
    return a.Created - b.Created;
  }

  // The name the user typed in Options (shown in the greeting). Empty = no name.
  var NAME = 'dailyjoy.name';
  function myName() { try { return (localStorage.getItem(NAME) || '').trim(); } catch (e) { return ''; } }
  // Christmas theme only: swap a decorative emoji for a festive one. Other themes keep the default.
  function xe(def, xmas) { return palSaved() === 'christmas' ? xmas : def; }
  function greeting() {
    var n = diffDays(view, today()), who = myName() ? ', ' + myName() : '';
    if (n > 0) return xe('📅', '🎁') + ' Planning ahead' + who + ', nice!';
    if (n < 0) return xe('🕰', '🕯️') + ' Looking back' + (who ? who : '');
    var h = new Date().getHours();
    if (h < 5) return xe('🌙', '❄️') + ' Burning the midnight oil' + who + '?';
    if (h < 12) return xe('☀️', '🎄') + ' Good morning' + (who || ', sunshine') + '!';
    if (h < 17) return xe('🌤', '⛄') + ' Good afternoon' + who + '!';
    if (h < 21) return xe('🌆', '🌟') + ' Good evening' + who + '!';
    return xe('🌙', '🕯️') + ' Winding down for the night' + who;
  }

  function render() {
    var vk = key(view), dayTasks = tasksOn(vk);
    var total = dayTasks.length, done = dayTasks.filter(function (t) { return t.Done; }).length;
    var ratio = total ? done / total : 0;
    topIds = computeTop(dayTasks);

    // hero
    $('greet').textContent = greeting();
    var st = streakCount();
    $('streak').hidden = st < 2;
    $('streak').textContent = '🔥 ' + st + ' days in a row finishing everything';
    var rel = relative(view), n = diffDays(view, today());
    $('title').textContent = (n >= -1 && n <= 1) ? rel : WDL[view.getDay()];
    var msg;
    if (!total) msg = 'Nothing planned yet. Add something fun! 🎈';
    else if (done === total) msg = 'All ' + total + ' done. Amazing! 🎉';
    else if (!done) msg = total + ' to go. Let’s get started! 🚀';
    else msg = done + ' of ' + total + ' done. ' + (ratio < 0.5 ? 'Great start! 🌱' : 'Almost there! 💪');
    $('titleDate').textContent = (n >= -1 && n <= 1) ? shortDate(view) : MON[view.getMonth()] + ' ' + view.getDate();
    $('sub').textContent = msg;
    var bar = $('ringBar');
    bar.style.strokeDasharray = RING_C;
    bar.style.strokeDashoffset = RING_C * (1 - ratio);
    $('ringLabel').textContent = !total ? '✨' : (done === total ? '🎉' : Math.round(ratio * 100) + '%');
    $('palBtn').dataset.total = total; $('palBtn').dataset.done = done;
    renderPal(total, done);

    renderWeek();
    renderAddChips();

    // overdue banner (only when looking at today)
    var tk = key(today());
    var late = n === 0 ? tasks.filter(function (t) { return !t.Done && t.Date < tk; }) : [];
    $('banner').hidden = !late.length;
    if (late.length) $('bannerText').textContent = '⏰ ' + late.length + ' unfinished from earlier';

    // filters
    var shown = dayTasks.filter(function (t) { return !catFilter || t.Category === catFilter; });
    var sTodo = shown.filter(function (t) { return !t.Done; }).sort(sortTodo);
    var sDone = shown.filter(function (t) { return t.Done; }).sort(function (a, b) { return a.Created - b.Created; });
    $('nAll').textContent = shown.length; $('nTodo').textContent = sTodo.length; $('nDone').textContent = sDone.length;
    document.querySelectorAll('.filters button').forEach(function (b) {
      var on = b.dataset.f === filter && !(b.dataset.f === 'all' && catFilter); b.classList.toggle('on', on); b.setAttribute('aria-selected', on);
    });

    // one-tap helpers, only on today's page and only when there is something open
    var openNow = n === 0 ? late.length + total - done : 0;
    $('nowBtn').hidden = !openNow; $('planBtn').hidden = !openNow || new Date().getHours() < 17;
    $('quickRow').hidden = !openNow;

    $('filterRow').hidden = !total;
    renderCats(dayTasks);

    // list
    var html = '';
    var showTodo = filter !== 'done', showDone = filter !== 'todo';
    if (showTodo) sTodo.forEach(function (t) { html += card(t); });
    // The Done header folds the finished tasks when there are open ones too (remembered on this phone).
    var doneFolded = showTodo && sTodo.length && showDone && sDone.length && lsGet(DONEFOLD) === '1';
    if (showDone && sDone.length) {
      if (showTodo && sTodo.length) html += '<button type="button" class="section-h sec-fold" id="doneFold" aria-expanded="' + (doneFolded ? 'false' : 'true') + '">' + (doneFolded ? '▸' : '▾') + ' Done · ' + sDone.length + '</button>';
      if (!doneFolded) sDone.forEach(function (t) { html += card(t); });
    }
    paintList(html, vk + '|' + filter + '|' + (catFilter || ''));
    Array.prototype.forEach.call(document.querySelectorAll('#list .task.pinned, #list .task.loose'), holdToMove);

    var visible = (showTodo ? sTodo.length : 0) + (showDone ? sDone.length : 0);
    var e = $('empty');
    e.hidden = visible > 0;
    if (!visible) {
      var em;
      if (!total) em = [xe('<span class="pal-big">' + palDraw() + '</span>', '🎄'), 'A fresh, empty day!', 'Type a task above, or tap the mic and say it ✨'];
      else if (filter === 'todo' && !sTodo.length && !catFilter) em = [xe('🎉', '🎁'), 'Nothing left to do!', 'Everything here is done. Treat yourself 🍦'];
      else if (filter === 'done' && !sDone.length && !catFilter) em = [xe('💪', '⛄'), 'Nothing finished yet', 'You’ve got this. Pick one small task to start!'];
      else em = [xe('🔍', '🔔'), 'Nothing here', 'Try another filter'];
      e.innerHTML = '<div class="e-emoji">' + em[0] + '</div><div class="e-title">' + em[1] + '</div><div class="e-sub">' + em[2] + '</div>';
    }

    var start = new Date(view.getFullYear(), 0, 0);
    $('quote').textContent = '“' + QUOTES[diffDays(view, start) % QUOTES.length] + '”';

    var dark = document.documentElement.dataset.theme === 'dark';
    $('themeBtn').textContent = dark ? '☀️' : '🌙';
    $('themeBtn').setAttribute('aria-label', dark ? 'Switch to light theme' : 'Switch to dark theme');

    // app icon badge: how many tasks are still to do today (only shown when the phone allows it)
    var left = tasksOn(key(today())).filter(function (t) { return !t.Done; }).length;
    if (left !== badgeShown) {
      badgeShown = left;
      try {
        if (left && navigator.setAppBadge) navigator.setAppBadge(left).catch(function () {});
        else if (!left && navigator.clearAppBadge) navigator.clearAppBadge().catch(function () {});
      } catch (e) {}
    }
  }
  var badgeShown = -1;

  // ---------- Hold a task, then drag it to change the order ----------
  // Pinned tasks move among the pinned ones, tasks without a time among themselves; tasks with a time stay in time order.
  var pinDrag = null;
  function dragKind(card) { return card.classList.contains('pinned') ? 'pinned' : card.classList.contains('loose') ? 'loose' : ''; }
  function mates(card) { var k = dragKind(card); return k ? Array.prototype.slice.call(document.querySelectorAll('#list .task.' + k + '[data-id]')) : []; }
  function holdToMove(card) {
    if (card._hold) return; card._hold = true;   // the card stays the same element while the list redraws
    var timer = null, x0 = 0, y0 = 0;
    function off() { clearTimeout(timer); timer = null; }
    card.addEventListener('touchstart', function (e) {
      off();
      if (pinDrag || e.touches.length > 1 || (e.target.closest && e.target.closest('a')) || mates(card).length < 2) return;   // holding a link copies it
      x0 = e.touches[0].clientX; y0 = e.touches[0].clientY;
      timer = setTimeout(function () { timer = null; lift(y0); }, 350);
    }, { passive: true });
    // Only the cards that can be dragged listen like this (not passive), so scrolling from anywhere else stays light.
    card.addEventListener('touchmove', function (e) {
      if (timer && (Math.abs(e.touches[0].clientX - x0) > 8 || Math.abs(e.touches[0].clientY - y0) > 8)) off();   // a swipe or a scroll
      if (!pinDrag || pinDrag.card !== card || pinDrag.ending) return;
      if (e.cancelable) e.preventDefault();
      pinDrag.y = e.touches[0].clientY;
      follow(pinDrag.y - pinDrag.y0 + window.scrollY - pinDrag.s0);
    }, { passive: false });
    card.addEventListener('touchend', function (e) { off(); if (pinDrag && pinDrag.card === card) { if (e.cancelable) e.preventDefault(); drop(); } });
    card.addEventListener('touchcancel', function () { off(); if (pinDrag && pinDrag.card === card) { follow(0); drop(); } });
    card.addEventListener('contextmenu', function (e) { if (pinDrag) e.preventDefault(); });

    function lift(y) {
      var cards = mates(card), at = cards.indexOf(card);
      if (at < 0 || cards.length < 2 || !$('sheet').hidden || alarmShowing) return;
      var tops = cards.map(function (c) { return c.offsetTop; }), hs = cards.map(function (c) { return c.offsetHeight; });
      pinDrag = { card: card, cards: cards, at: at, to: at, tops: tops, hs: hs, gap: tops[1] - tops[0] - hs[0], y0: y, y: y, s0: window.scrollY };
      cards.forEach(function (c) { if (c._glide) c._glide.cancel(); c.style.transition = reduced() || c === card ? 'none' : 'transform .26s cubic-bezier(.32,.72,0,1)'; });
      card.classList.add('lifted');
      if (navigator.vibrate) navigator.vibrate(12);
      follow(0);
      requestAnimationFrame(edge);
    }
    // Held near the top or bottom of the screen, the page scrolls until the last one it can pass is in view.
    function edge() {
      var p = pinDrag; if (!p || p.card !== card || p.ending) return;
      var n = p.cards.length - 1, r = card.getBoundingClientRect(), low = window.innerHeight - 170, by = 0;
      if (p.y < 90 && p.to > 0) by = -Math.min(9, (90 - p.y) / 6 + 1);
      else if (p.y > low && p.to < n && r.bottom > low) by = Math.min(9, (p.y - low) / 6 + 1);
      if (by) { window.scrollBy(0, by); follow(p.y - p.y0 + window.scrollY - p.s0); }
      requestAnimationFrame(edge);
    }
    function follow(dy) {
      var p = pinDrag, n = p.cards.length - 1, low = p.tops[0] - p.tops[p.at], high = p.tops[n] + p.hs[n] - p.tops[p.at] - p.hs[p.at];
      if (dy < low) dy = low - Math.min(24, (low - dy) * .25); else if (dy > high) dy = high + Math.min(24, (dy - high) * .25);   // it gives a little at the ends
      var top = p.tops[p.at] + dy, bottom = top + p.hs[p.at], step = p.hs[p.at] + p.gap;
      p.to = p.at;
      p.cards.forEach(function (c, i) {
        if (i === p.at) return;
        var mid = p.tops[i] + p.hs[i] / 2, move = i > p.at && bottom > mid ? -1 : i < p.at && top < mid ? 1 : 0;
        p.to -= move;
        c.style.transform = move ? 'translateY(' + move * step + 'px)' : '';
      });
      card.style.transform = 'translateY(' + dy + 'px) scale(1.03)';
    }
    function drop() {
      var p = pinDrag, d = 0, i;
      p.ending = true; lastSwipe = Date.now();   // letting go is not a tap
      for (i = p.at + 1; i <= p.to; i++) d += p.hs[i] + p.gap;
      for (i = p.to; i < p.at; i++) d -= p.hs[i] + p.gap;
      card.classList.remove('lifted');
      card.style.transition = reduced() ? 'none' : 'transform .24s cubic-bezier(.32,.72,0,1)';
      card.style.transform = 'translateY(' + d + 'px)';
      setTimeout(function () {
        if (p.to !== p.at) {
          var ids = p.cards.map(function (c) { return c.dataset.id; }); ids.splice(p.to, 0, ids.splice(p.at, 1)[0]);
          // Tasks hidden by a category filter keep their places between these.
          var t = find(card.dataset.id), top = !!t && !!topIds[t.Id], field = top ? 'TopOrder' : 'Order';
          var all = t ? tasksOn(t.Date).filter(function (x) { return !x.Done && !!topIds[x.Id] === top && (top || !x.Time); }).sort(sortTodo) : [];
          var moved = ids.slice();
          all.map(function (x) { return ids.indexOf(x.Id) < 0 ? x : find(moved.shift()); }).forEach(function (x, n) { if (x) x[field] = n + 1; });
          save(); render();
        }
        pinDrag = null;
        p.cards.forEach(function (c) { c.style.transition = 'none'; c.style.transform = ''; void c.offsetWidth; c.style.transition = ''; });
      }, reduced() ? 0 : 250);
    }
  }

  // Put the cards on screen without rebuilding the ones that did not change. A card that moved glides to its new
  // place, a new one pops in, a removed one fades out. Another day or filter (a different `where`) just switches.
  var paintedWhere = null;
  function paintList(html, where) {
    var list = $('list'), old = {}, still = where !== paintedWhere || reduced() || !list.animate;
    paintedWhere = where;
    var box = list.getBoundingClientRect();
    Array.prototype.slice.call(list.children).forEach(function (el) {
      if (!el._key) return;   // a colour strip behind a swipe, or a card on its way out
      var r = still ? null : el.getBoundingClientRect();
      old[el._key] = { el: el, x: r && r.left - box.left, y: r && r.top - box.top, w: r && r.width };
    });
    var tpl = document.createElement('template'); tpl.innerHTML = html;
    var next = Array.prototype.map.call(tpl.content.children, function (n) {
      var k = n.dataset.id || n.id, was = old[k], src = n.outerHTML, el = n;
      if (was) {
        el = was.el;
        if (el._src !== src) {
          el.className = n.className; el.innerHTML = n.innerHTML;
          el.style.setProperty('--cc', n.style.getPropertyValue('--cc'));
          if (n.id) el.setAttribute('aria-expanded', n.getAttribute('aria-expanded'));
        }
        was.kept = true;
      } else if (!still) {
        el.classList.add('enter');
        el.addEventListener('animationend', function () { el.classList.remove('enter'); }, { once: true });
      }
      el._key = k; el._src = src;
      return el;
    });
    Object.keys(old).forEach(function (k) {
      var o = old[k]; if (o.kept) return;
      if (still) { o.el.remove(); return; }
      o.el._key = ''; o.el.removeAttribute('data-id'); o.el.removeAttribute('id');
      o.el.style.cssText += ';position:absolute;left:' + o.x + 'px;top:' + o.y + 'px;width:' + o.w + 'px;margin:0;transform:none';
      o.el.classList.add('leaving');
      setTimeout(function () { o.el.remove(); }, 200);
    });
    var at = list.firstChild;
    next.forEach(function (el) {
      while (at && !at._key) at = at.nextSibling;
      if (el === at) at = at.nextSibling; else list.insertBefore(el, at);
    });
    if (still) return;
    next.forEach(function (el) {
      var o = old[el._key]; if (!o) return;
      var dx = o.x - el.offsetLeft, dy = o.y - el.offsetTop;   // offsets ignore a glide or swipe still under way
      if (Math.abs(dy) < 1) return;
      if (el._glide) el._glide.cancel();
      el._glide = el.animate([{ transform: 'translate(' + dx + 'px,' + dy + 'px)' }, { transform: 'none' }], { duration: 340, easing: 'cubic-bezier(.25,1,.4,1)' });
    });
  }

  var stepsOpen = {}, stepsFresh = '';   // tasks whose checklist is unfolded in the list; the one that was just tapped (it moves once)
  function stepsBox(t) {
    return '<div class="st-box' + (stepsFresh === t.Id ? ' fresh' : '') + '">' + t.Items.map(function (x, i) {
      return '<div class="st-row' + (x.D ? ' on' : '') + (stepsFresh === t.Id + '/' + i ? ' fresh' : '') + '"><button type="button" class="st-tick" data-i="' + i + '" aria-pressed="' + x.D + '"><span class="st-c">' + (x.D ? '✓' : '') + '</span><span class="st-t">' + esc(tidy(x.T)) + '</span></button>' + linkIcon(x.T) + '</div>';
    }).join('') + '</div>';
  }
  function stepTap(id, i) {
    var t = find(id), x = t && t.Items[i]; if (!x) return;
    x.D = !x.D; save(); stepsFresh = id + '/' + i; render(); stepsFresh = '';
    if (x.D && navigator.vibrate) navigator.vibrate(12);
    if (x.D && t.Items.every(function (y) { return y.D; })) say('All steps done! Tick the task when you’re ready ✨');
  }
  function card(t) {
    var c = cat(t.Category), p = prio(t.Priority), meta = '', info = [];   // meta: coloured pills for what needs attention, info: one quiet line
    var isLate = !t.Done && t.Time && t.Date === key(today()) && t.Time < pad(new Date().getHours()) + ':' + pad(new Date().getMinutes());
    if (topIds[t.Id]) meta += '<span class="tag" style="--tc:var(--accent)">📌 Top</span>';
    if (t.Priority === 2) meta += '<span class="tag" style="--tc:' + p.color + '">' + p.emoji + ' ' + p.name + '</span>';
    if (t.Time && isLate) meta += '<span class="tag late">⏰ ' + timeDisp(t.Time) + '</span>';
    else if (t.Time) info.push('<b>' + timeDisp(t.Time) + '</b>');
    info.push(c.name);
    if (t.Repeat) info.push(REPEAT[t.Repeat].name);
    if (t.Priority === 0) info.push(p.name + ' priority');
    if (t.Items && t.Items.length) {
      var itDone = t.Items.filter(function (x) { return x.D; }).length;
      if (!t.Done) meta += '<button type="button" class="tag t-steps" aria-expanded="' + !!stepsOpen[t.Id] + '">☑️ ' + itDone + '/' + t.Items.length + ' steps <span aria-hidden="true">' + (stepsOpen[t.Id] ? '▴' : '▾') + '</span></button>';
    }
    if (t.Basket && !t.Done) info.push('In Basket Joy');
    if (!t.Done && !t.Basket && basketItems(t).length) {
      var job = basketJobs[t.Id], js = job ? job.state : '';
      meta += '<button type="button" class="tag t-basket' + (js === 'failed' ? ' failed' : '') + '">' + (js === 'busy' ? '🧺 Sending…' : js === 'failed' ? '⚠️ Not sent. Try again' : '🧺 Send to Basket Joy') + '</button>';
    }
    if (t.Nag && !t.Done && t.Time) info.push('<span aria-label="Keeps reminding">🔔</span>');
    var note = noteLine(t.Notes);
    if (!t.Done) meta += numberPill(t) + actPills(t);
    return '<article class="task' + (t.Done ? ' done' : topIds[t.Id] ? ' pinned' : t.Time ? '' : ' loose') + '" data-id="' + t.Id + '" style="--cc:' + c.color + '">' +
      '<button type="button" class="check" aria-label="' + (t.Done ? 'Mark not done' : 'Mark done') + '"></button>' +
      '<div class="t-body"><div class="t-title">' + esc(tidy(t.Title)) + '</div>' +
      (note ? '<div class="t-notes">' + esc(note) + '</div>' : '') +
      '<div class="t-info">' + info.map(function (x) { return '<span>' + x + '</span>'; }).join('') + '</div>' +
      (meta ? '<div class="t-meta">' + meta + '</div>' : '') + (stepsOpen[t.Id] && !t.Done && t.Items.length ? stepsBox(t) : '') + '</div>' +
      '<div class="badge' + (t.Photo && picUrl[t.Photo] ? ' photo' : '') + '" aria-hidden="true">' + picOf(t) + '</div></article>';
  }

  function weekStart(d) { return addDays(d, -((d.getDay() + 1) % 7)); }   // Saturday first
  function weekHtml(first, picked) {
    var tk = key(today()), vk = key(picked), html = '';
    for (var i = 0; i < 7; i++) {
      var d = addDays(first, i), k = key(d), list = tasksOn(k);
      var allDone = list.length && list.every(function (t) { return t.Done; });
      html += '<button type="button" class="day' + (k === tk ? ' today' : '') + (k === vk ? ' sel' : '') + '" data-k="' + k + '" aria-label="' + shortDate(d) + '">' + (k === vk ? '<i class="day-pill"></i>' : '') +
        '<span class="dw">' + WD[d.getDay()].slice(0, 2) + '</span><span class="dn">' + d.getDate() + '</span>' +
        (list.length ? '<span class="dot' + (allDone ? ' done' : '') + '"></span>' : '') + '</button>';
    }
    return html;
  }
  // The week strip: while it moves, the week before and the week after sit next to this one, so they slide in under the finger.
  var weekAnim = null;
  function weekStep() { return $('days').clientWidth + 10; }
  function weekX() {   // how far the strip is from its place right now, also halfway through a slide
    var m = /matrix\(([^)]+)\)/.exec(getComputedStyle($('days').firstChild).transform);
    return m ? +m[1].split(',')[4] || 0 : 0;
  }
  function weekMove(x) {   // puts the strip at x, with its neighbours beside it
    var track = $('days').firstChild;
    if (track.children.length < 5) [-14, -7, 7, 14].forEach(function (n) {
      var w = document.createElement('div');
      w.className = 'wk side'; w.style.left = 'calc(' + n / 7 + ' * (100% + 10px))'; w.setAttribute('aria-hidden', 'true');
      w.innerHTML = weekHtml(addDays(weekStart(view), n), addDays(view, n));
      track.appendChild(w);
    });
    track.style.transform = 'translate3d(' + x + 'px,0,0)';
  }
  function weekStop() { if (weekAnim) { weekAnim.onfinish = null; weekAnim.cancel(); weekAnim = null; } }
  function weekGlide(x, quick) {   // from x softly into place
    var track = $('days').firstChild, max = weekStep();
    function done() { weekAnim = null; track.style.transform = ''; Array.prototype.slice.call(track.children, 1).forEach(function (w) { w.remove(); }); }
    weekStop();
    if (reduced() || !track.animate || Math.abs(x) < 1) { done(); return; }
    x = Math.max(-2 * max, Math.min(2 * max, x));   // two weeks fit on each side, for quick swipes one after another
    weekMove(x); track.style.transform = '';
    weekAnim = track.animate([{ transform: 'translate3d(' + x + 'px,0,0)' }, { transform: 'translate3d(0,0,0)' }], { duration: quick ? 320 : 420, easing: 'cubic-bezier(.32,.72,0,1)' });
    weekAnim.onfinish = done;
  }

  function renderWeek() {
    var first = weekStart(view), html = '<div class="wk-track"><div class="wk">' + weekHtml(first, view) + '</div></div>', box = $('days');
    if (box._src !== html) { box._src = html; box.innerHTML = html; }   // unchanged: a week that is still sliding keeps sliding
    var a = addDays(first, 0), z = addDays(first, 6);
    $('jumpDate').value = key(view);
    $('weekMonth').textContent = a.getMonth() === z.getMonth() ? MON[a.getMonth()] + ' ' + a.getFullYear() : MON[a.getMonth()] + ' / ' + MON[z.getMonth()] + ' ' + z.getFullYear();
  }

  function renderCats(dayTasks) {
    var counts = {};
    dayTasks.forEach(function (t) { counts[t.Category] = (counts[t.Category] || 0) + 1; });
    var used = CATS.filter(function (c) { return counts[c.key] || c.key === catFilter; });
    var box = $('cats');
    if (used.length < 2 && !catFilter) { box.hidden = true; box.innerHTML = ''; return; }
    box.hidden = false;
    var html = '';
    used.forEach(function (c) {
      var on = catFilter === c.key, n = counts[c.key] || 0;   // only the picked one spells out its name
      html += '<button type="button" class="pill' + (on ? ' on' : '') + '" data-c="' + c.key + '" style="--pc:' + c.color + '" aria-pressed="' + on + '" aria-label="' + c.name + ', ' + plural(n, 'task') + '">' +
        c.emoji + (on ? ' ' + c.name : '') + ' <span class="c">' + n + '</span></button>';
    });
    box.innerHTML = html;
  }

  function renderAddChips() {
    var c = cat(newCat), p = prio(newPrio);
    $('catChip').innerHTML = c.emoji + ' ' + c.name;
    $('prioChip').innerHTML = p.emoji + ' ' + p.name;
    $('repChip').textContent = '🔁 ' + (newRepeat ? REPEAT[newRepeat].name : 'Repeat');
    $('repChip').classList.toggle('on', !!newRepeat);
    $('timeLabel').textContent = newTime ? '🕒 ' + timeDisp(newTime) : '🕒 Time';
    $('newTime').value = newTime;
    $('timeClear').hidden = !newTime;
    if (!newDay) newWkOff = 0;
    document.querySelectorAll('#dayChips .chip').forEach(function (b) { b.classList.toggle('on', b.dataset.day === newDay); });
    var wd = weekendDate(newWkOff);
    $('dayChips').querySelector('[data-day="weekend"]').textContent = newDay === 'weekend' ? '🎉 ' + WD[wd.getDay()] + ' ' + MON[wd.getMonth()] + ' ' + wd.getDate() : '🎉 Weekend';
  }

  // ---------- Actions ----------
  function addTask(e) {
    e.preventDefault();
    var input = $('newTitle'), text = input.value.trim();
    if (!text) { input.focus(); return; }
    input.value = '';
    if (addByVoice(text, true) === false) input.value = text;          // nothing added: keep what was typed. Typed text always uses the built-in parser (dates, priority, several tasks); only the mic uses Smart add (AI), to save the daily limit
    newTime = '';
    if (newDay && input.value === text) return;   // nothing was added: keep the day chip
    newDay = ''; renderAddChips();
  }
  // Adds a task (and, when a repeat is chosen, starts its series and creates the coming ones).
  function createTask(title, date, time, rule, prio, cat) {
    title = String(title).replace(/^Http(?=s?:\/\/)/, 'http');   // the first letter was made a capital
    var t = normalize({ Title: title, Date: key(date), Time: time, Priority: prio === undefined ? newPrio : prio, Category: cat === undefined ? newCat : cat, Created: nowTicks() });
    if (rule && REPEAT[rule]) startSeries(t, rule);
    tasks.push(t);
    if (t.Series) fillRepeats();
    save();
    return t;
  }
  function friendlyAdd(text, time, date, rule) {
    var when = diffDays(date, today()) === 0 ? '' : ' for ' + friendly(date);
    return 'Added' + when + (time ? ' at ' + timeDisp(time) : '') + (rule ? ' 🔁 ' + REPEAT[rule].say : '') + ' 👍';
  }

  // ---------- Voice ----------
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  var rec = null, listening = false;
  var WDN = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
  var LANGS = [['', 'Same as my phone'], ['en-US', 'English (US)'], ['en-GB', 'English (UK)'], ['ar-SA', 'العربية (Arabic)'], ['es-ES', 'Español'], ['fr-FR', 'Français'], ['de-DE', 'Deutsch'], ['it-IT', 'Italiano'], ['pt-BR', 'Português'], ['tr-TR', 'Türkçe']];
  var LANG = 'dailyjoy.lang';
  function voiceLang() {
    var v = ''; try { v = localStorage.getItem(LANG) || ''; } catch (e) {}
    return v || navigator.language || 'en-US';
  }
  function speak(text) {
    try {
      if (!('speechSynthesis' in window)) return;
      speechSynthesis.cancel();
      var u = new SpeechSynthesisUtterance(text);
      u.lang = /^en/i.test(voiceLang()) ? (navigator.language || 'en-US') : 'en-US';
      speechSynthesis.speak(u);
    } catch (e) {}
  }
  // ---- Smarter voice: understands dates, times, durations, priority, category and several tasks in one go ----
  var NUMW = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, fifteen: 15, twenty: 20, thirty: 30 };
  var MONRX = '(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';
  var MONS3 = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  var PRIO_HIGH = /\s(?:(?:this is |it'?s |that'?s )?(?:very |really |super )?(?:urgent|important|high[- ]priority|top[- ]priority)|asap|as soon as possible|a priority|high priority)(?=\s)/i;
  var PRIO_LOW = /\s(?:(?:low|lowest)[- ]priority|not urgent|no rush|whenever(?: i can| you can)?|when i can|when i get a chance)(?=\s)/i;
  var CAT_WORDS = [
    ['health',   /\b(gym|workout|work out|exercise|run|running|jog|yoga|swim|swimming|doctor|dentist|clinic|medicine|medication|pills?|vitamins?|meditat\w*|stretch\w*|walk|physio|therapy|appointment|checkup)\b/i],
    ['shopping', /\b(buy|groceries|grocery|shopping|supermarket|store|market|order|purchase|pick up (?:the )?(?:milk|bread|eggs))\b/i],
    ['learning', /\b(study|homework|assignment|read|reading|course|class|lesson|exam|quiz|test|learn\w*|practice|lecture|revise|revision|tutorial)\b/i],
    ['work',     /\b(meeting|email|e-mail|report|boss|client|office|presentation|deadline|invoice|project|proposal|manager|conference|standup|interview|submit|work)\b/i],
    ['home',     /\b(clean\w*|laundry|dishes|trash|garbage|cook\w*|vacuum|repair|plumber|garden\w*|rent|bills?|wash\w*|tidy|iron\w*|fix|mop|landlord|electrician)\b/i],
    ['fun',      /\b(watch|movie|film|series|episode|netflix|match|party|birthday|dinner|lunch|game|concert|trip|friends?|picnic|cinema|hang out|date night|holiday|vacation|celebrate|barbecue|bbq|coffee with)\b/i]
  ];
  function guessCat(title) {
    for (var i = 0; i < CAT_WORDS.length; i++) if (CAT_WORDS[i][1].test(title)) return CAT_WORDS[i][0];
    return '';
  }
  function dayTime(part) { return { morning: '09:00', afternoon: '14:00', evening: '18:00', tonight: '20:00', night: '21:00' }[part]; }
  // "the 31st" -> the next month that has a 31st (skips short months instead of giving up)
  function nextDayOfMonth(day) {
    var t = today();
    for (var i = 0; i < 13; i++) {
      var d = new Date(t.getFullYear(), t.getMonth() + i, day);
      if (d.getDate() === day && d >= t) return d;
    }
    return null;
  }
  // "Gym at 6 pm tomorrow, high priority" ->
  //   { title: "Gym", date: <Date or null>, time: "18:00" or "", priority: 2 or null, category: "health" or "" }
  function parseSpoken(text) {
    // Commas, ? and ! inside the sentence stay part of the title. While dates and times are taken out they stand in as
    // special spaces (which every \s below matches), and come back at the end where they still sit between words.
    var MARK = { ',': '\u2003', ';': '\u2004', '?': '\u2005', '!': '\u2006' }, UNMARK = { '\u2003': ',', '\u2004': ';', '\u2005': '?', '\u2006': '!' };
    var curly = text.indexOf('’') >= 0;   // the iPhone keyboard types ’ in "I’ll" and "don’t"
    var s = ' ' + text.replace(/’/g, "'").replace(/\s+/g, ' ').replace(/\s+(?=[,;?!])/g, '').replace(/[.…]+(?=\s|$)/g, '').trim()
      .replace(/([,;?!])[,;?!.]*(?=\s|$)/g, function (a, c) { return MARK[c]; }) + ' ';
    s = s.replace(/\b(black|good) friday\b/gi, '$1\u0001Friday');   // names, not days
    var d = null, time = '', priority = null, tonight = false, m, badDate = '', badTime = '', wdLead = '';
    // Day numbers said in words, before a month: "twenty december", "at twenty first of december", "the twentieth of december"
    var TENS = { twenty: 20, thirty: 30 }, ORDN = { first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7, eighth: 8, ninth: 9, tenth: 10, eleventh: 11, twelfth: 12, thirteenth: 13, fourteenth: 14, fifteenth: 15, sixteenth: 16, seventeenth: 17, eighteenth: 18, nineteenth: 19, twentieth: 20, thirtieth: 30 };
    var DAYW = '\\b(?:(twenty|thirty)(?:[\\s-]+(first|second|third|fourth|fifth|sixth|seventh|eighth|ninth))?|(first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|eleventh|twelfth|thirteenth|fourteenth|fifteenth|sixteenth|seventeenth|eighteenth|nineteenth|twentieth|thirtieth))\\b';
    s = s.replace(new RegExp('(?:\\b(?:at|on|the)\\s+)?' + DAYW + '(?=\\s+(?:of\\s+)?' + MONRX + '(?=\\s))', 'gi'), function (all, t, o, ord) {
      var n = ord ? ORDN[ord.toLowerCase()] : TENS[t.toLowerCase()] + (o ? ORDN[o.toLowerCase()] : 0);
      return ' ' + n + ' ';
    });
    var HOURW = '(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)';
    s = s.replace(new RegExp('\\bat\\s+' + HOURW + '(?:\\s+(fifteen|thirty|forty[\\s-]five))?\\b', 'gi'), function (a, w, q) {
      return 'at ' + NUMW[w.toLowerCase()] + (q ? ':' + (/^fi/i.test(q) ? '15' : /^t/i.test(q) ? '30' : '45') : '');
    });
    s = s.replace(new RegExp('\\b((?:half|quarter)\\s+(?:past|to)\\s+)' + HOURW + '\\b', 'gi'), function (a, x, w) { return x + NUMW[w.toLowerCase()]; });
    s = s.replace(new RegExp('\\b' + HOURW + '(?=\\s*(?:a\\.?m|p\\.?m|o\'clock)\\b)', 'gi'), function (w) { return NUMW[w.toLowerCase()]; });
    // "tomorrow morning" means in the morning; "morning walk", "night cream" and "movie night" keep their words
    s = s.replace(/\b(today|tomorrow|(?:sun|mon|tues|wednes|thurs|fri|satur)day)\s+(morning|afternoon|evening|night)(?=\s)/gi, '$1 in the $2');

    // priority words
    if ((m = /^\s+(urgent|important|asap)\s*[:\-–]\s*(?=\S)/i.exec(s))) { priority = 2; s = ' ' + s.slice(m[0].length); }
    else if ((m = PRIO_HIGH.exec(s))) { priority = 2; s = s.replace(m[0], ' '); }
    else if ((m = PRIO_LOW.exec(s))) { priority = 0; s = s.replace(m[0], ' '); }

    // "in 20 minutes", "in two hours", "in an hour", "in half an hour", "in 3 days", "in a week"
    var amt = '(\\d+(?:\\.\\d+)?|an?|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty)';
    if ((m = /\sin\s+(?:a\s+)?couple\s+(?:of\s+)?days(?=\s)/i.exec(s))) { d = addDays(today(), 2); s = s.replace(m[0], ' '); }
    else if ((m = /\sin\s+(?:a\s+)?couple\s+(?:of\s+)?(?:weeks)(?=\s)/i.exec(s))) { d = addDays(today(), 14); s = s.replace(m[0], ' '); }
    else if ((m = /\s(?:in\s+(?:a|one)\s+month|next\s+month)(?=\s)/i.exec(s))) {   // Jan 31 + 1 month = Feb 28/29, not March 3
      var nm = today(); d = new Date(nm.getFullYear(), nm.getMonth() + 1, Math.min(nm.getDate(), new Date(nm.getFullYear(), nm.getMonth() + 2, 0).getDate())); s = s.replace(m[0], ' ');
    }
    else if ((m = /\sin\s+(?:about\s+)?half\s+an?\s+hour(?=\s)/i.exec(s))) { time = '+30'; s = s.replace(m[0], ' '); }
    else if ((m = /\sin\s+(?:about\s+)?an?\s+hour\s+and\s+a\s+half(?=\s)/i.exec(s))) { time = '+90'; s = s.replace(m[0], ' '); }
    else if ((m = new RegExp('\\sin\\s+(?:about\\s+)?' + amt + '\\s*(minutes?|mins?|hours?|hrs?|days?|weeks?)(?=\\s)', 'i').exec(s))) {
      var raw = m[1].toLowerCase(), n = /^an?$/.test(raw) ? 1 : (NUMW[raw] || parseFloat(raw)), unit = m[2].toLowerCase()[0];
      if (unit === 'm') time = '+' + Math.round(n);
      else if (unit === 'h') time = '+' + Math.round(n * 60);
      else d = addDays(today(), Math.round(n) * (unit === 'w' ? 7 : 1));
      s = s.replace(m[0], ' ');
    }
    if (/^\+\d+$/.test(time)) {                          // a time counted from now
      var at = new Date(Date.now() + (+time.slice(1)) * 60000);
      d = new Date(at.getFullYear(), at.getMonth(), at.getDate());
      time = pad(at.getHours()) + ':' + pad(at.getMinutes());
    }

    // dates
    if (!d) {
      if ((m = /\s(?:the\s+)?day after tomorrow(?=\s)/i.exec(s))) { d = addDays(today(), 2); s = s.replace(m[0], ' '); }
      else if ((m = /\s(today|tonight|tomorrow)(?=\s)/i.exec(s))) {
        d = addDays(today(), /tomorrow/i.test(m[1]) ? 1 : 0); tonight = /tonight/i.test(m[1]); s = s.replace(m[0], ' ');
      }
      else if ((m = /\s(?:on\s+)?(?:the\s+)?(\d{1,2})(?:st|nd|rd|th)?\s+(?:of\s+)?(?:the\s+)?month\s+of\s+/i.exec(s))) { /* unlikely phrase: ignore */ }
      if (!d && (m = new RegExp('\\s(?:on\\s+|at\\s+|by\\s+)?(?:the\\s+)?(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?' + MONRX + '(?:\\s+(20\\d\\d))?(?=\\s)', 'i').exec(s))) {
        d = dateOf(MONS3.indexOf(m[2].toLowerCase().slice(0, 3)), +m[1], m[3]); if (d) s = s.replace(m[0], ' '); else badDate = m[1] + ' ' + m[2];
      }
      if (!d && (m = new RegExp('\\s(?:on\\s+|at\\s+|by\\s+)?' + MONRX + '\\s+(?:the\\s+)?(\\d{1,2})(?:st|nd|rd|th)?(?![:.]?\\d)(?!\\s*(?:a\\.?m|p\\.?m|o\'?clock))(?:\\s+(20\\d\\d))?(?=\\s)', 'i').exec(s))) {
        d = dateOf(MONS3.indexOf(m[1].toLowerCase().slice(0, 3)), +m[2], m[3]); if (d) s = s.replace(m[0], ' '); else badDate = badDate || m[1] + ' ' + m[2];
      }
      if (!d && (m = /\s(?:on\s+)?the\s+(\d{1,2})(?:st|nd|rd|th)(?=\s)/i.exec(s))) {
        d = +m[1] >= 1 && +m[1] <= 31 ? nextDayOfMonth(+m[1]) : null; if (d) s = s.replace(m[0], ' '); else badDate = badDate || 'the ' + m[1];
      }
      if (!d && (m = /\s(?:this\s+|on\s+the\s+|on\s+)?weekend(?=\s)/i.exec(s))) {
        d = weekendDate(); s = s.replace(m[0], ' ');
      }
      if (!d && (m = /\snext\s+week(?=\s)/i.exec(s))) { d = addDays(today(), 7); s = s.replace(m[0], ' '); }
      if (!d && (m = /\s(?:on\s+)?(?:this\s+|next\s+)?(sunday|monday|tuesday|wednesday|thursday|friday|saturday)(?=\s)/i.exec(s))) {
        d = addDays(today(), (WDN.indexOf(m[1].toLowerCase()) - today().getDay() + 7) % 7 || 7);
        if (m.index === 0 && m[0].trim().toLowerCase() === m[1].toLowerCase()) wdLead = WDL[WDN.indexOf(m[1].toLowerCase())];   // "Friday drinks"
        s = s.replace(m[0], ' ');
      }
    }

    // times
    var EARLY_RX = /\s(?:wake|breakfast|sunrise|fajr|suhoor|morning)(?=\s)/i;
    if (!time) {
      var h, mi;
      // "from 3 to 4pm", "from 11 to 1pm": the start counts (11 to 1pm starts in the morning)
      if ((m = /\s(?:from\s+)?(\d{1,2})(?:[:.](\d{2}))?\s*(a\.?m\.?|p\.?m\.?)?\s*(?:to|-|–|until|till)\s*(\d{1,2})(?:[:.](\d{2}))?\s*(a\.?m|p\.?m)\.?(?=\s)/i.exec(s)) &&
          +m[1] >= 1 && +m[1] <= 12 && +m[4] >= 1 && +m[4] <= 12 && +(m[2] || 0) <= 59) {
        var endPm = /^p/i.test(m[6]), h1 = +m[1] % 12, h2 = +m[4] % 12;
        var startPm = m[3] ? /^p/i.test(m[3]) : (h1 * 60 + +(m[2] || 0) < h2 * 60 + +(m[5] || 0) ? endPm : !endPm);
        time = pad(h1 + (startPm ? 12 : 0)) + ':' + pad(+(m[2] || 0)); s = s.replace(m[0], ' ');
      }
      else if ((m = /\s(?:at\s+)?noon(?=\s)/i.exec(s))) { time = '12:00'; s = s.replace(m[0], ' '); }
      else if ((m = /\s(?:at\s+)?midnight(?=\s)/i.exec(s))) { time = '00:00'; s = s.replace(m[0], ' '); }
      else if ((m = /\s(?:at\s+)?(half|quarter)\s+(past|to)\s+(\d{1,2})(?:\s*(a\.?m|p\.?m)\.?)?(?=\s)/i.exec(s)) && +m[3] >= 1 && +m[3] <= 12) {
        h = +m[3];
        if (m[4]) h = h % 12 + (/^p/i.test(m[4]) ? 12 : 0);
        else if (h >= 1 && h <= 6 && !EARLY_RX.test(s)) h += 12;
        mi = /^h/i.test(m[1]) ? 30 : (/^p/i.test(m[2]) ? 15 : 45);
        if (/^t/i.test(m[2])) h -= 1;
        time = pad((h + 24) % 24) + ':' + pad(mi); s = s.replace(m[0], ' ');
      }
      else if ((m = /\s(?:at\s+)?(\d{1,2})(?:[:.](\d{2}))?\s*(?:o'?clock\s*)?(?:in the|at|this)\s+(morning|afternoon|evening|night)(?=\s)/i.exec(s)) && +m[1] >= 1 && +m[1] <= 12) {
        h = +m[1]; mi = m[2] ? +m[2] : 0; var part = m[3].toLowerCase();
        if (part === 'morning') { if (h === 12) h = 0; }
        else if (part === 'night') { if (h === 12) h = 0; else if (h >= 6) h += 12; }
        else if (h < 12) h += 12;
        time = pad(h) + ':' + pad(mi); s = s.replace(m[0], ' ');
      }
      else if ((m = /\s(?:at\s+)?(\d{1,2})(?:[:.](\d{2}))?\s*(a\.?m\.?|p\.?m\.?)(?![a-z]|\s+i\b)/i.exec(s)) && +m[1] >= 1 && +m[1] <= 12 && (m[2] ? +m[2] : 0) <= 59) {
        h = +m[1]; mi = m[2] ? +m[2] : 0;
        var pm = /^p/i.test(m[3]);
        if (pm && h < 12) h += 12;
        if (!pm && h === 12) h = 0;
        time = pad(h) + ':' + pad(mi); s = s.replace(m[0], ' ');
      }
      else if ((m = /\sat\s+(\d{1,2})(?:[:.](\d{2}))?(?:\s*o'?clock)?(?=\s)(?!\s+(?:of\s+)?(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s)/i.exec(s)) && +m[1] <= 23 && (m[2] ? +m[2] : 0) <= 59) {
        h = +m[1]; mi = m[2] ? +m[2] : 0;
        if (h >= 1 && h <= 6 && !EARLY_RX.test(s)) h += 12;   // "at 6" usually means the evening, but not "wake up at 6"
        else if (h < 12 && (tonight || /\s(?:dinner|supper|drinks|party|evening|night)(?=\s)/i.test(s))) h += 12;   // "dinner at 7" = 19:00
        time = pad(h) + ':' + pad(mi); s = s.replace(m[0], ' ');
      }
      // "Gym 18:30": a clock time on its own at the end (round minutes only, so "John 3:16" stays)
      if (!time && (m = /\s(\d{1,2}):([0-5][05])\s*$/.exec(s)) && +m[1] <= 23 && s.slice(0, m.index).trim()) {
        h = +m[1]; if (h >= 1 && h <= 6 && m[1].length === 1) h += 12;
        time = pad(h) + ':' + m[2]; s = s.slice(0, m.index) + ' ';
      }
      if (!time && ((m = /\s(?:in the\s+|this\s+|at\s+)(morning|afternoon|evening|night)(?=\s)/i.exec(s)) ||
          (m = /\s(morning|afternoon|evening)\s*$/i.exec(s)))) {
        time = dayTime(m[1].toLowerCase()); s = s.replace(m[0], ' ');
        if (/^(tonight|night)$/i.test(m[1]) && !d) d = today();
      }
      if (!time && tonight) time = dayTime('tonight');
    }
    // A time that looks like one but is not real ("13pm", "6:75pm", "at 24:00") stays in the title, and the user is told.
    if (!time && (m = /\s((?:at\s+)?\d{1,2}(?:[:.]\d{2})?\s*(?:a\.?m|p\.?m)\.?|at\s+\d{1,2}[:.]\d{2})(?=\s)/i.exec(s))) badTime = m[1].trim();

    // Bring the punctuation back, but not where the word before it was taken out
    s = s.replace(/^[\s\u2003-\u2006]+/, '').replace(/ [\s\u2003-\u2006]*[\u2003-\u2006]/g, ' ').replace(/[\u2003\u2004]\s*$/, '')
      .replace(/[\u2003-\u2006]/g, function (c) { return UNMARK[c] + ' '; }).replace(/\u0001/g, ' ');
    var title = s.replace(/\s+/g, ' ').trim(), before;
    if (title.length > 7) title = title.replace(/^(?:please|um+|uh+)[\s,]+(?!please)/i, '').replace(/[\s,]+(?:please|thanks|thank you)[?!]?$/i, '');
    if (/^(?:please\s+)?(?:add|put)\s/i.test(title)) title = title.replace(/\s+(?:to|on)\s+(?:my|the)\s+(?:to-?do\s+|task\s+)?(?:list|tasks?)$/i, '');
    // "I'm gonna need …", "we need to …", "I'd like to …", "can you remind me to …"
    title = title.replace(/^(?:can|could|would|will)\s+you\s+(?:please\s+)?(?=(?:add|create|remind|remember|set|write)\b)/i, '')
      .replace(/^(?:i'm|i am|we're|we are)\s+(?:gonna|going\s+to)\s+(?:need|have|want)\s+(?:to\s+)?/i, '')
      .replace(/^(?:i'm|i am|we're|we are)\s+(?:gonna\s+|going\s+to\s+(?=(?:add|create|call|text|message|email|e-mail|buy|get|pick|pay|send|book|check|clean|do|finish|write|read|study|walk|go|meet|take|make|cook|wash|feed|water|renew|cancel|order|submit|remind|remember|visit|fix|print|drop|return|practi[cs]e|review|prepare|plan|schedule|watch|wake|sign|update|upload|brush|shower|stretch|sleep|tidy|vacuum|mop|bring|collect|register|apply|reply|answer|pack)\b))/i, '')
      .replace(/^(?:i|we)(?:\s+(?:also|really|just|still))?\s+(?:need|have|want)\s+to\s+/i, '')
      .replace(/^(?:i'd|we'd|(?:i|we)\s+would)\s+(?:like|love)\s+(?:to\s+)?/i, '')
      .replace(/^(?:i've|we've)\s+got\s+to\s+/i, '')
      .replace(/^(?:we need|we should|we must|we'll|we will|we have to|we gotta)\s+/i, '')
      // command words the user says to the app, never part of the task: "add", "create", "add a task to my list"
      .replace(/^(?:please\s+|can you\s+|could you\s+|would you\s+)?(?:add|create|write down|put on my list)\s+(?:a\s+|an\s+|new\s+|another\s+|this\s+)?(?:(?:task|reminder|to-?do|item|note)\s+)?(?:to\s+(?:my|the)\s+(?:list|tasks?)\s+)?(?:(?:to|that|about)\s+)?/i, '')
      .replace(/^(?:please\s+)?(?:(?:remind me|reminder|remember|don'?t forget|i should|i must|i want|i wanna|i gotta|i got to|i'?ll|i will|set (?:a |an )?reminder)(?:\s+(?:to|for|about|that))?|(?:i need|i have|i got)(?:\s+(?:a|an))?(?:\s+(?:to|for|about|that))?)\s+/i, '')
      .replace(/^(?:to(?!\s+do\s+list)|and|then)\s+/i, '')
      .replace(/\s+(at|on|by|for|to|in|and|then|the|this|next)$/i, '').trim();
    if (curly) title = title.replace(/'/g, '’');
    if (wdLead && /^(?:drinks|prayers?|brunch|party|night|market|mass|service|movies?|football|game)$/i.test(title)) title = wdLead + ' ' + title.toLowerCase();   // "Friday drinks" keeps its name
    var empty = !title || /^(?:at|on|by|for|to|in|and|then|the|this|next|every|some ?day|one day)$/i.test(title);
    if (!title) title = text.trim();
    title = title.replace(/[,;]$/, '');
    title = title.charAt(0).toUpperCase() + title.slice(1);
    return { title: title, date: d, time: time, priority: priority, category: guessCat(title), empty: empty, badDate: badDate, badTime: badTime };
  }
  // month index + day -> the next such date (this year, or next year if it already passed)
  function dateOf(month, day, year) {
    if (month < 0 || day < 1 || day > 31) return null;
    var t = today(), d = new Date(year ? +year : t.getFullYear(), month, day);
    if (d.getMonth() !== month) return null;
    if (year) return d;
    if (d < t) d = new Date(t.getFullYear() + 1, month, day);
    return d.getMonth() === month ? d : null;
  }
  function spokenDay(d) {
    var n = diffDays(d, today());
    if (n === 0) return 'today';
    if (n === 1) return 'tomorrow';
    return WDL[d.getDay()] + ', ' + MON[d.getMonth()] + ' ' + d.getDate();
  }
  // One sentence can hold several tasks: "gym at 6pm then call mom tomorrow at noon".
  // A bare "and" only splits when a task verb follows ("gym at 6pm and call mom"), so "salt and pepper" stays one task.
  var SPLIT_RX = /\s+(?:and then|and also|and remind me to|and remember to|and don'?t forget to|then|also|next task|another task|another reminder|new task|new reminder)\s+|\s+and(?=\s+i\s+(?:want|wanna|need|have|should|must|will|gotta|got to|am going|'m going)\b)\s+|\s+and(?=\s+(?:add|create|call|text|message|email|e-mail|buy|get|pick|pay|send|book|check|clean|do|finish|write|read|study|walk|go|meet|take|make|cook|wash|feed|water|renew|cancel|order|submit|remind|remember|visit|fix|print|drop|return|practi[cs]e|review|prepare|plan|schedule|watch|wake|sign|update|upload|brush|shower|stretch|sleep|tidy|vacuum|mop|bring|collect|register|apply|reply|answer|pack)\b)\s+/i;
  // "meeting tomorrow at 9am and lunch friday at 1pm": "and" before an event word splits only when both sides have their own day or time,
  // so "bread and dinner rolls" stays one task.
  var EVENT_AND_RX = /\s+and\s+(?=(?:lunch|dinner|breakfast|brunch|supper|meeting|appointment|dentist|doctor|gym|class|lesson|party|drinks|coffee|interview|haircut|flight|training|practice|yoga|football|run)\b)/i;
  var WHEN_RX = /(?:^|\s)(?:\d{1,2}(?:[:.]\d{2})?\s*(?:a\.?m|p\.?m)|at\s+\d|noon|midnight|today|tonight|tomorrow|(?:sun|mon|tues|wednes|thurs|fri|satur)day|morning|afternoon|evening|next\s+week|in\s+\d+\s+\w+)(?=\s|$|[.,!?])/i;
  function splitEvents(part) {
    var m = EVENT_AND_RX.exec(part);
    if (!m) return [part];
    var a = part.slice(0, m.index), b = part.slice(m.index + m[0].length);
    if (!WHEN_RX.test(a) || !WHEN_RX.test(b)) return [part];
    return [a].concat(splitEvents(b));
  }
  function addByVoice(text, typed) {
    var sdi = somedayIntent(text);
    if (sdi) { addSomedayFromText(sdi); return; }
    text = text.replace(/^\s*[“"«]([^“”"«»]*)[”"»]\s*$/, '$1').replace(/\s+/g, ' ')
      .replace(/\s*[,;]+\s*(?=(?:and|then|also)\b)/gi, ' ').replace(/\b(and|then|also)\s*[,;]+\s*/gi, '$1 ').trim();   // dictation adds commas: "6pm, then, call mom"
    var parts = [];
    text.split(SPLIT_RX).forEach(function (x) { parts = parts.concat(splitEvents(x || '')); });
    parts = parts.map(function (x) { return x.trim(); })
      // a part that is only a command word ("add", "add a task", "create") is not a task
      .filter(function (x) { return x && !/^(?:please\s+)?(?:add|create|new|remind me|reminder)(?:\s+(?:a|an|new|another))?(?:\s+(?:task|reminder|to-?do|item))?$/i.test(x); });
    if (!parts.length) { say('What should I add? Try “Gym at 6pm tomorrow” ✨'); return; }
    var added = [], notes = [];
    parts.forEach(function (part) {
      // "every other day" / "every 3 days" is not a repeat the app has: take it out of the title and say so
      var odd = /(?:^|\s)every\s+(?:other|2|two|3|three|4|four|5|five|6|six)\s+days?(?=\s|$|[.,!?])/i.exec(part);
      if (odd) { part = (part.slice(0, odd.index) + ' ' + part.slice(odd.index + odd[0].length)).replace(/\s+/g, ' ').trim(); notes.push('“' + odd[0].trim() + '” is not a repeat option, so pick one in the task'); }
      // A part with only a repeat word ("every day", "daily") has nothing to add
      if (/^(?:every\s+\S+|daily|weekly|monthly|weekdays|bi-?weekly|fortnightly)$/i.test(part) || !part) return;
      var rp = extractRepeat(part), rule = newRepeat, wd = null;
      if (rp) { part = rp.rest; rule = rp.rule; wd = rp.weekday; }
      var p = parseSpoken(part);
      if (p.empty) return;                 // only a day or a time ("tomorrow", "at 6pm"): no task name
      if (p.badDate) notes.push('there is no ' + p.badDate + ', so check the day');
      if (p.badTime) notes.push('“' + p.badTime + '” is not a real time, so set it in the task');
      var when = p.date || dayChipDate() || view, time = p.time || newTime || (p.date ? '' : dayChipTime());
      if (wd !== null) when = nextWeekday(today(), wd);
      var prio = p.priority !== null ? p.priority : newPrio;
      var cat = newCat === 'general' && p.category ? p.category : newCat;
      createTask(p.title, when, time, rule, prio, cat);
      added.push({ p: p, when: when, time: time, rule: rule, prio: prio, cat: cat });
    });
    if (!added.length) { say(notes.length ? cap(notes[0]) + ' 🤔' : 'What should I add? Try “Gym at 6pm tomorrow” ✨', null, 5000); return false; }
    newRepeat = ''; newTime = ''; newDay = '';
    if (filter === 'done') filter = 'all';
    if (catFilter) catFilter = null;
    render();
    sparkle(typed ? document.querySelector('.add-btn') : micEl(), 14);
    var msg;
    if (added.length === 1) {
      var a = added[0];
      msg = 'Added ' + tidy(a.p.title) + (a.time ? ' at ' + timeDisp(a.time) : '') + (a.rule ? ', ' + REPEAT[a.rule].say : ', ' + spokenDay(a.when)) + (a.prio === 2 ? ', high priority' : a.prio === 0 && a.p.priority === 0 ? ', low priority' : '') + '.';
    } else {
      msg = 'Added ' + added.length + ' tasks: ' + added.map(function (a) { return tidy(a.p.title); }).join(', ') + '.';
    }
    if (notes.length) say(msg + ' But ' + notes.join(', and ') + ' 🤔', null, 6000);
    else say(msg + ' ✅');
  }
  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  // ---- Smart add: Claude (through the Worker) turns one sentence into tasks; you confirm them before they are saved ----
  // Falls back to the built-in parser above when it's off, offline, not set up, or anything goes wrong.
  var SMART = 'dailyjoy.smart', smartDown = false, smartBusy = false;
  function smartOn() { return lsGet(SMART) !== '0'; }
  var SMARTNOTE = 'dailyjoy.smartNote';
  // Shown once, before the first microphone use. "Keep it on" and "Turn it off" both start the microphone afterwards.
  function smartNoteSheet() {
    var html = '<h2>✨ Smart add</h2>' +
      '<p class="muted">When you use the microphone, the recording of your sentence is sent to an AI that turns it into words and splits it into tasks. ' +
      'To tell when you are changing a task, it also gets the titles and times of up to 30 of your open tasks. Nothing is stored. ' +
      'Typed tasks never leave your phone.</p>' +
      '<p class="muted">You can turn Smart add off any time in the menu. Then the microphone only uses the built-in parser on your phone.</p>' +
      '<div class="sheet-actions"><button type="button" class="btn primary" id="snOn">Got it</button>' +
      '<button type="button" class="btn" id="snOff">Turn Smart add off</button></div>';
    openSheet(html, function () {
      $('snOn').onclick = function () { lsSet(SMARTNOTE, '2'); closeSheet(); voiceAdd(); };
      $('snOff').onclick = function () { lsSet(SMARTNOTE, '2'); lsSet(SMART, '0'); closeSheet(); say('Smart add is off. The built-in parser is used 👍'); voiceAdd(); };
    });
  }
  // Open (not done, not repeating) tasks, nearest first: the AI may say "I will pick up mom at 6" and change one of them.
  function openForSmart() {
    return tasks.filter(function (t) { return !t.Done && !t.Series; })
      .sort(function (a, b) { var ka = a.Date + ' ' + (a.Time || '99:99'), kb = b.Date + ' ' + (b.Time || '99:99'); return ka < kb ? -1 : ka > kb ? 1 : 0; })
      .slice(0, 30).map(function (t) { return { id: t.Id, title: t.Title, date: t.Date, time: t.Time, priority: ['low', 'normal', 'high'][t.Priority] || 'normal' }; });
  }
  function smartAdd(text, typed) {
    text = String(text || '').replace(/\s+/g, ' ').trim();
    if (!text) return;
    if (somedayIntent(text)) { addByVoice(text, typed); return; }   // "someday …" never needs the AI
    if (!smartOn() || smartDown || !PUSH_SERVER || navigator.onLine === false || text.length < 4 || smartBusy) { addByVoice(text, typed); return; }
    var snap = { cat: newCat, prio: newPrio, time: newTime || dayChipTime(), rep: newRepeat, day: dayChipDate() || view, chip: newDay };
    var toast = $('toast');
    function fallback(msg) {
      toast.classList.remove('show'); smartBusy = false;
      newCat = snap.cat; newPrio = snap.prio; newTime = snap.time; newRepeat = snap.rep;
      addByVoice(text, typed);
      newTime = '';
      if (msg) setTimeout(function () { say(msg); }, 1800);
    }
    smartBusy = true;
    toast.innerHTML = '<span>✨ Understanding that…</span>'; toast.classList.add('show'); clearTimeout(toastTimer);
    var ctrl = window.AbortController ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, 20000);
    var n = new Date();
    fetch(PUSH_SERVER + '/parse', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: ctrl ? ctrl.signal : undefined,
      body: JSON.stringify({
        // "next Thursday" means the coming Thursday here (like the basic parser); the AI tends to read it as the week after
        text: text.replace(/\b(?:next|this)\s+(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/gi, '$1'), code: phoneCode(), open: openForSmart(), now: key(n) + ' ' + pad(n.getHours()) + ':' + pad(n.getMinutes()), weekday: WDL[n.getDay()],
        tz: (function () { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) { return ''; } })()
      })
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (d) { return { status: r.status, d: d }; });
    }).then(function (x) {
      clearTimeout(timer);
      if (x.status === 503) { smartDown = true; fallback(); return; }
      if (x.status === 429) { fallback('Smart add limit reached for today, used the basic parser'); return; }
      var list = x.d && x.d.tasks;
      if (x.status !== 200 || !list || !list.length) { fallback(); return; }
      smartBusy = false; toast.classList.remove('show');
      smartSheet(list, text, typed, snap);
    }).catch(function () { clearTimeout(timer); fallback(); });
  }
  function smartSheet(list, text, typed, snap) {
    var saved = false;
    // The server's date and time are checked here too: a bad one is dropped, never saved as a broken task.
    list.forEach(function (t) {
      if (!t || typeof t !== 'object') return;
      if (t.date && !validDate(t.date)) t.date = '';
      if (t.time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(t.time)) t.time = '';
    });
    list = list.filter(function (t) { return t && typeof t === 'object'; });
    function isEdit(t) { var o = t.editOf ? find(t.editOf) : null; return !!(o && !o.Series); }
    function isRemove(t) { return isEdit(t) && t.remove === true; }
    function isDone(t) { return isEdit(t) && t.done === true && t.remove !== true; }
    // A delete or "I finished it" that cannot find its task (for example a repeating one) is dropped, never turned into a new task.
    var items = list.filter(function (t) { return !((t.remove === true || t.done === true) && !isEdit(t)); });
    function meta(t) {
      var bits = [];
      var o = isEdit(t) ? find(t.editOf) : null;
      var d = t.date ? parseKey(t.date) : o ? parseKey(o.Date) : snap.day;
      var w = friendly(d); bits.push('📅 ' + w.charAt(0).toUpperCase() + w.slice(1));
      var tm = t.time || snap.time; if (tm) bits.push('🕒 ' + timeDisp(tm));
      var c = t.category !== 'general' ? t.category : snap.cat;
      if (c !== 'general') bits.push(cat(c).emoji + ' ' + cat(c).name);
      var rp = t.repeat || snap.rep; if (rp && REPEAT[rp]) bits.push('🔁 ' + REPEAT[rp].name);
      if (t.priority === 'high') bits.push('🔥 High'); else if (t.priority === 'low') bits.push('🌿 Low');
      else if (o && t.priority === 'normal' && o.Priority !== 1) bits.push('⭐ Normal');   // an edit that moves a task back to normal
      return bits.join('  ·  ');
    }
    function paint() {
      var html = '<h2>✨ Smart add</h2><p class="muted">Here’s what I understood. Tap ✕ to drop one.</p><div class="opts" id="saList">';
      items.forEach(function (t, i) {
        html += '<div class="opt sa-row"><span class="sa-sw" style="background:' + cat(t.category !== 'general' ? t.category : snap.cat).color + '"></span>' +
          '<span class="sa-txt"><b>' + (isRemove(t) ? '🗑️ Delete: ' : isDone(t) ? '✅ Done: ' : isEdit(t) ? '✏️ Update: ' : '') + esc(t.title) + '</b><small>' + esc(isRemove(t) || isDone(t) ? '' : meta(t)) + '</small></span>' +
          '<button type="button" class="sa-x" data-i="' + i + '" aria-label="Remove">✕</button></div>';
      });
      html += '</div><div class="sheet-actions"><button type="button" class="btn soft" id="saCancel">Cancel</button>' +
        '<button type="button" class="btn primary" id="saOk">' + (!items.length ? 'Nothing to add' : items.some(isEdit) ? 'Save' : 'Add ' + (items.length === 1 ? 'task' : items.length + ' tasks')) + '</button></div>';
      return html;
    }
    function wire() {
      var s = $('sheet');
      s.querySelectorAll('.sa-x').forEach(function (b) {
        b.onclick = function () { items.splice(+b.dataset.i, 1); s.innerHTML = '<div class="grab"></div>' + paint(); wire(); };
      });
      $('saCancel').onclick = closeSheet;
      $('saOk').onclick = function () {
        if (!items.length) { closeSheet(); return; }
        saved = true;
        var snapshotBefore = snapshot(), seriesBefore = JSON.parse(JSON.stringify(series));
        var added = [], updated = [], removed = [], finished = [];
        items.forEach(function (t) {
          var d = t.date ? parseKey(t.date) : snap.day;
          var rule = t.repeat || snap.rep || '';
          var p = t.priority === 'high' ? 2 : t.priority === 'low' ? 0 : snap.prio;
          var c = t.category !== 'general' ? t.category : snap.cat;
          var old = t.editOf ? find(t.editOf) : null;
          if (old && !old.Series) {
            if (t.remove === true) {
              // A delete: remove the existing task (the sentence said cancel/delete). It goes to Recently removed, with Undo.
              var gone = old.Id;
              tasks = tasks.filter(function (x) { return x.Id !== gone; });
              removed.push(old.Title);
              return;
            }
            if (t.done === true) {
              // "I did it": mark the existing task done, like swiping it right.
              old.Done = true; gameDone(old);
              finished.push(old.Title);
              return;
            }
            // An edit: change the existing task, keeping whatever the sentence did not mention.
            old.Title = t.title;
            if (t.date && t.date !== old.Date) { old.Date = t.date; old.Order = undefined; }
            if (t.time) old.Time = t.time;
            // The server decides the new priority in code (and repeats the old one when the sentence says nothing), so apply all three levels.
            if (t.priority === 'high') old.Priority = 2; else if (t.priority === 'low') old.Priority = 0; else if (t.priority === 'normal') old.Priority = 1;
            if (t.category !== 'general') old.Category = t.category;
            updated.push(t.title);
            return;
          }
          createTask(t.title, d, t.time || snap.time, rule, p, c);
          added.push(t.title);
        });
        newRepeat = ''; newTime = ''; newDay = '';
        if (filter === 'done') filter = 'all';
        if (catFilter) catFilter = null;
        closeSheet(); render();
        sparkle(typed ? document.querySelector('.add-btn') : micEl(), 14);
        var msg = added.length === 0 ? '' : added.length === 1 ? 'Added ' + added[0] + '.' : 'Added ' + added.length + ' tasks: ' + added.join(', ') + '.';
        if (updated.length) msg += (msg ? ' ' : '') + 'Updated ' + updated.join(', ') + '.';
        if (removed.length) msg += (msg ? ' ' : '') + 'Deleted ' + removed.join(', ') + '.';
        if (finished.length) msg += (msg ? ' ' : '') + 'Marked done: ' + finished.join(', ') + '.';
        if (removed.length && !added.length && !updated.length && !finished.length) {
          // Only deletes: use the same Undo as the rest of the app (the task is in Recently removed too).
          var before = snapshotBefore, goneIds = trashAdd(before, seriesBefore);
          save();
          say(msg + ' ✅', function () { tasks = before.map(normalize); series = seriesBefore; save(); render(); trashDrop(goneIds); say('Undone ↩️'); });
          return;
        }
        save();
        say(msg + ' ✅');
      };
    }
    sheetClose = function () { if (!saved && typed) { var inp = $('newTitle'); if (!inp.value) inp.value = text; } };   // cancelled: put the typed sentence back
    openSheet(paint(), wire);
  }
  function micEl() { return $($('stickyAdd').classList.contains('show') ? 'stickyMic' : 'topMic'); }   // the one you can see
  function setMic(on) {
    // Both mic buttons (in the add box and in the bottom add bar) show the same state.
    [$('topMic'), $('stickyMic')].forEach(function (b) {
      b.classList.toggle('listening', on);
      b.setAttribute('aria-label', on ? 'Cancel listening' : 'Add by voice');
      if (!b.dataset.icon) b.dataset.icon = b.innerHTML;   // the mic drawing from index.html
      b.innerHTML = on ? '✕' : b.dataset.icon;
    });
  }
  // The iPhone's voice typing can go deaf after its first use (iOS 27, WebKit bug 321436): it listens, hears nothing, and
  // sometimes never says that it ended. So with Smart add on, the app records the sentence itself (hear.js) and the server turns
  // it into words. The phone's voice typing is only for when that is off or out of reach; there, only a full restart helps.
  var voiceWorked = false, hearFails = 0;
  function canHear() {
    return !!(window.DJHear && DJHear.ready && PUSH_SERVER && smartOn() && hearFails < 2 && navigator.onLine !== false && /^(?:$|ar|en)/i.test(lsGet(LANG) || ''));   // the server knows Arabic and English
  }
  function voiceAdd() {
    if (!SR && !listening && !canHear()) { say('Voice isn’t supported in this browser. Use the 🎤 on your keyboard instead.'); return; }
    // Tapping the mic again while it listens cancels: what you said is thrown away and nothing is added.
    if (listening) { rec.cancelled = true; try { rec.abort(); } catch (e) { try { rec.stop(); } catch (e2) {} } rec.finish(); return; }
    // First time Smart add would be used: say plainly what is sent, once.
    if (smartOn() && PUSH_SERVER && lsGet(SMARTNOTE) !== '2') { smartNoteSheet(); return; }
    // Show the words in the add bar you can see: the bottom one when it has slid up, else the top one.
    var input = $('stickyAdd').classList.contains('show') ? $('stickyTitle') : $('newTitle'), prev = input.value, heard = '', full = '';
    var own = !canHear();   // the phone's own voice typing
    try { rec = own ? new SR() : new DJHear({ url: PUSH_SERVER + '/hear', code: phoneCode, language: (lsGet(LANG) || '').slice(0, 2).toLowerCase() }); } catch (e) { say('Voice isn’t available here 🎙️'); return; }
    var me = rec, over = false, told = false;
    // Reminder sounds leave the sound system on; let go of it so it can't be in the way of the microphone.
    try { if (audio && (!own || audio.state === 'running') && !alarmShowing) { clearTimeout(webChime.t); audio.suspend(); } } catch (e) {}
    rec.lang = voiceLang();
    rec.interimResults = true;
    rec.continuous = false;
    rec.maxAlternatives = 1;
    // Stop on our own once you go quiet (iPhone keeps listening otherwise):
    // 1.5 s of silence after you've said something, or 7 s if nothing was heard at all.
    var quiet = null;
    function stopSoon(ms) {
      clearTimeout(quiet);
      if (!own) return;   // the recorder hears by itself when you go quiet
      quiet = setTimeout(function () { try { me.stop(); } catch (e) {} quiet = setTimeout(me.finish, 1500); }, ms);
    }
    rec.onstart = function () { say('Listening… say it like “Gym at 6pm tomorrow”. Tap ✕ to cancel 🎙️'); stopSoon(7000); };
    rec.onsend = function () { if (!over) say('✨ Got it, one moment…', null, 20000); };
    rec.onresult = function (e) {
      if (over) return;
      var interim = '';
      for (var i = e.resultIndex; i < e.results.length; i++) {
        if (e.results[i].isFinal) heard += e.results[i][0].transcript + ' ';
        else interim += e.results[i][0].transcript;
      }
      full = (heard + interim).trim();
      input.value = full;
      if (full) stopSoon(1500);
    };
    rec.onerror = function (e) {
      if (over || e.error === 'aborted' || e.error === 'no-speech') return;   // finish() tells about hearing nothing
      told = true;
      if (!own && e.error !== 'not-allowed') {
        hearFails = e.error === 'closed' ? 2 : hearFails + 1;
        say(navigator.onLine === false ? 'Voice needs the internet. Try again when you’re online.' : 'I couldn’t hear that just now. Tap 🎤 and say it once more.', null, 4000);
        return;
      }
      say(e.error === 'not-allowed' || e.error === 'service-not-allowed' ? 'Microphone is blocked. Allow it for Daily Joy in Settings.'
        : 'Voice didn’t work this time. Try again 🎙️');
    };
    rec.onend = rec.finish = function () {
      if (over) return;
      over = true; clearTimeout(quiet);
      listening = false; setMic(false);
      if (me.cancelled) { input.value = prev; say('Cancelled. Nothing was added.'); return; }
      if (full) { if (own) voiceWorked = true; else hearFails = 0; input.value = ''; smartAdd(full, false); return; }
      input.value = prev;
      if (told) return;
      if (own && voiceWorked && /iphone|ipad|ipod/i.test(navigator.userAgent)) say('The iPhone’s voice typing got stuck. Close Daily Joy fully and open it again, or use the 🎤 on your keyboard.', null, 8000);
      else say('Didn’t hear anything. Tap 🎤 and try again.', null, 3500);
    };
    listening = true; setMic(true);
    stopSoon(7000);   // also when it never gets as far as starting
    try { rec.start(); }
    catch (e) { over = true; clearTimeout(quiet); listening = false; setMic(false); input.value = prev; say('Voice didn’t start. Try again 🎙️'); }
  }

  // Leaving the app turns the microphone off and throws the recording away.
  document.addEventListener('visibilitychange', function () {
    if (document.hidden && listening && window.DJHear && rec instanceof DJHear && !rec.wait) { rec.cancelled = true; rec.abort(); rec.finish(); }
  });

  function toggle(id, el) {
    var t = find(id); if (!t) return;
    t.Done = !t.Done; save();
    if (t.Done) {
      var chk = el && el.querySelector('.check');
      if (chk) { chk.classList.add('bump'); sparkle(chk, 16); }
      if (navigator.vibrate) navigator.vibrate(12);
      var list = tasksOn(t.Date), g = gameDone(t), special = gameText(g);
      celebrate(g);
      if (list.every(function (x) { return x.Done; })) {
        confetti();
        say('🎉 All done for ' + friendly(parseKey(t.Date)) + '! You’re amazing!' + (special ? ' ' + special : '') + xpTag(g), null, 3800);
      } else say(special ? special + xpTag(g) : pick(CHEERS) + xpTag(g), null, special ? 3800 : 0);
    }
    setTimeout(render, t.Done ? 220 : 0);
    return special;   // news (a level or badge) that another message should not cover
  }

  function find(id) { for (var i = 0; i < tasks.length; i++) if (tasks[i].Id === id) return tasks[i]; return null; }

  // ---------- Recently removed: deleted tasks are kept for 30 days so they can be brought back ----------
  var TRASH = 'dailyjoy.trash', TRASH_DAYS = 30, TRASH_MAX = 200;
  function loadTrash() {
    try { var a = JSON.parse(localStorage.getItem(TRASH) || '[]'); return Array.isArray(a) ? a.filter(function (r) { return r && r.t && r.t.Id; }) : []; }
    catch (e) { return []; }
  }
  function saveTrash(a) { lsSet(TRASH, a.length ? JSON.stringify(a) : ''); }
  // Saves the tasks that disappeared since `before`; returns their ids.
  // When a whole repeat was stopped, its recipe goes along (s) so a restore can start the repeat again.
  function trashAdd(before, seriesBefore) {
    var have = {}, ids = [];
    tasks.forEach(function (t) { have[t.Id] = 1; });
    var gone = before.filter(function (t) { return !have[t.Id]; });
    if (!gone.length) return ids;
    var now = Date.now(), tr = loadTrash().filter(function (r) { return now - r.at < TRASH_DAYS * 864e5; });
    gone.forEach(function (t) {
      ids.push(t.Id);
      var r = { t: t, at: now }, sid = t.Series;
      if (sid && seriesBefore && seriesBefore[sid] && !series[sid]) r.s = seriesBefore[sid];
      tr.unshift(r);
    });
    saveTrash(tr.slice(0, TRASH_MAX));
    return ids;
  }
  function trashDrop(ids) {
    if (!ids || !ids.length) return;
    saveTrash(loadTrash().filter(function (r) { return ids.indexOf(r.t.Id) < 0; }));
  }
  function trashCount() {
    var now = Date.now();
    return loadTrash().filter(function (r) { return now - r.at < TRASH_DAYS * 864e5; }).length;
  }
  // A repeating task comes back as part of its repeat. If the whole repeat was stopped, restoring one of its tasks starts it again
  // (from that day on); the rest of the repeat is then made by fillRepeats(), so it never comes back as many single tasks.
  function trashRestore(rec) {
    if (find(rec.t.Id)) return null;
    var c = {}; for (var k in rec.t) c[k] = rec.t[k];
    var sid = c.Series ? String(c.Series) : '';
    // Trash from older versions has no recipe: several tasks of one repeat removed at the same moment means the repeat was stopped.
    var stopped = rec.s && REPEAT[rec.s.Rule] ||
      (sid && REPEAT[c.Repeat] && loadTrash().filter(function (r) { return r.t.Series === sid && r.at === rec.at; }).length > 1);
    if (sid && !series[sid] && stopped) {
      var s = rec.s && REPEAT[rec.s.Rule] ? JSON.parse(JSON.stringify(rec.s))
        : { Rule: c.Repeat, Title: c.Title, Notes: c.Notes, Time: c.Time, Priority: c.Priority, Category: c.Category, Nag: c.Nag, Emoji: c.Emoji, Photo: c.Photo, Anchor: c.Date };   // older trash: rebuild the recipe from the task
      s.Through = validDate(c.Date) ? c.Date : key(today());
      series[sid] = s;
    }
    if (sid && series[sid]) {
      if (tasks.some(function (x) { return x.Series === sid && x.Date === c.Date; })) return null;   // that day of the repeat is already there
    } else { c.Series = ''; c.Repeat = ''; }   // its repeat is gone: it comes back as a single task
    var t = normalize(c);
    tasks.push(t);
    return t;
  }
  function trashSheet() {
    var now = Date.now();
    var list = loadTrash().filter(function (r) { return now - r.at < TRASH_DAYS * 864e5; });
    var html = '<h2>♻️ Recently removed</h2>';
    if (!list.length) html += '<p class="muted sd-empty">Nothing here yet. Tasks you delete or clear are kept here for ' + TRASH_DAYS + ' days.</p>';
    else {
      html += '<p class="muted">Tap a task to bring it back. They are kept for ' + TRASH_DAYS + ' days.</p><div id="trOut">';
      list.slice(0, 60).forEach(function (r, i) {
        var c = cat(r.t.Category), n = Math.floor((now - r.at) / 864e5);
        html += '<button type="button" class="sr-row" data-i="' + i + '" style="--cc:' + c.color + '"><span class="sr-t">' + (r.t.Done ? '✅' : c.emoji) + ' ' + esc(tidy(r.t.Title)) + '</span><span class="sr-s">' + esc(friendly(parseKey(r.t.Date)) + (r.t.Time ? ' · ' + timeDisp(r.t.Time) : '') + ' · removed ' + (n < 1 ? 'today' : n === 1 ? 'yesterday' : n + ' days ago')) + '</span></button>';
      });
      html += '</div>' + (list.length > 60 ? '<p class="muted">…and ' + (list.length - 60) + ' more.</p>' : '');
    }
    html += '<div class="sheet-actions">' + (list.length ? '<button type="button" class="btn primary" id="trAll">Restore all</button>' : '') + '<button type="button" class="btn soft" id="trBack">‹ Settings</button></div>' +
      (list.length ? '<button type="button" class="btn danger tr-wipe" id="trWipe">🗑️ Delete all forever</button>' : '');
    openSheet(html, function (s) {
      $('trBack').onclick = menuSheet;
      // Permanent delete: the first tap asks, the second tap (within 5 seconds) does it. There is no way back from this.
      if ($('trWipe')) {
        var armed = 0, timer = null, wipe = $('trWipe');
        wipe.onclick = function () {
          if (!armed) {
            armed = 1; wipe.textContent = 'Tap again to delete ' + list.length + ' forever';
            wipe.classList.add('armed');
            timer = setTimeout(function () { armed = 0; wipe.textContent = '🗑️ Delete all forever'; wipe.classList.remove('armed'); }, 5000);
            return;
          }
          clearTimeout(timer);
          saveTrash([]);
          say('Deleted ' + list.length + ' task' + (list.length === 1 ? '' : 's') + ' forever 🗑️');
          trashSheet();
        };
      }
      s.querySelectorAll('.sr-row').forEach(function (b) {
        b.onclick = function () {
          var rec = list[+b.dataset.i], t = rec && trashRestore(rec);
          if (rec) saveTrash(loadTrash().filter(function (r) { return !(r.t.Id === rec.t.Id && r.at === rec.at); }));
          if (t) { fillRepeats(); save(); render(); say('Restored “' + truncate(tidy(t.Title), 22) + '” to ' + friendly(parseKey(t.Date)) + ' ♻️'); }
          trashSheet();
        };
      });
      if ($('trAll')) $('trAll').onclick = function () {
        var n = 0;
        list.forEach(function (rec) { if (trashRestore(rec)) n++; });
        saveTrash([]);
        if (n) { fillRepeats(); save(); render(); }
        say('Restored ' + n + ' task' + (n === 1 ? '' : 's') + ' ♻️');
        closeSheet();
      };
    });
  }

  // Applies a change and returns a function that reverts it. Shows an Undo toast when given a message.
  function withUndo(message, change) {
    var before = snapshot(), seriesBefore = JSON.parse(JSON.stringify(series));
    change();
    save(); render();
    var goneIds = trashAdd(before, seriesBefore);
    var undo = function () { tasks = before.map(normalize); series = seriesBefore; save(); render(); trashDrop(goneIds); say('Undone ↩️'); };
    if (message) say(message, undo);
    return undo;
  }

  function deleteTask(id, wholeSeries) {
    var t = find(id); if (!t) return;
    if (wholeSeries && t.Series) {
      var sid = t.Series, from = t.Date;
      withUndo('Stopped repeating “' + truncate(tidy(t.Title), 22) + '”', function () {
        tasks = tasks.filter(function (x) { return x.Series !== sid || x.Date < from; });
        delete series[sid];
      });
      return;
    }
    withUndo('Deleted “' + truncate(tidy(t.Title), 22) + '”', function () { tasks = tasks.filter(function (x) { return x.Id !== id; }); });
  }
  function deleteRepeatSheet(id) {
    var html = '<h2>Delete a repeating task</h2><div class="opts">' +
      '<button type="button" class="opt" data-v="one"><span class="oe">🗑️</span>Just this one<span class="os">Keeps the repeat going</span></button>' +
      '<button type="button" class="opt" data-v="all"><span class="oe">🛑</span>This and all future<span class="os">Stops the repeat</span></button></div>';
    openSheet(html, function (s) {
      s.querySelectorAll('.opt').forEach(function (b) { b.onclick = function () { closeSheet(); deleteTask(id, b.dataset.v === 'all'); }; });
    });
  }
  function truncate(s, n) { return s.length > n ? s.slice(0, n - 1) + '…' : s; }

  // Moves tasks to day k. A repeating task whose repeat already has a task on that day is merged into it (dropped),
  // so one day never shows the same repeat twice.
  function moveTasks(list, k) {
    var drop = {};
    list.forEach(function (t) {
      if (t.Series && tasks.some(function (x) { return x !== t && !drop[x.Id] && x.Series === t.Series && x.Date === k; })) drop[t.Id] = 1;
      else { if (t.Date !== k) t.Order = undefined; t.Date = k; }
    });
    if (Object.keys(drop).length) tasks = tasks.filter(function (x) { return !drop[x.Id]; });
    return list.length;
  }
  function bringOverdue() {
    var tk = key(today()), moved = 0;
    var undo = withUndo('', function () {
      moved = moveTasks(tasks.filter(function (t) { return !t.Done && t.Date < tk; }), tk);
    });
    say('Moved ' + moved + ' to today ☀️', undo);
  }
  // The banner button: first shows the unfinished tasks from earlier days, then you choose what comes to today.
  function lateSheet() {
    var tk = key(today());
    var late = tasks.filter(function (t) { return !t.Done && t.Date < tk; })
      .sort(function (a, b) { var ka = a.Date + ' ' + (a.Time || '99:99'), kb = b.Date + ' ' + (b.Time || '99:99'); return ka < kb ? -1 : ka > kb ? 1 : 0; });
    if (!late.length) { closeSheet(); return; }
    var html = '<h2>⏰ Unfinished from earlier</h2><p class="muted">Tap a task to bring just that one to today. Tap a day to open it.</p><div id="lateOut">', last = '';
    late.forEach(function (t) {
      if (t.Date !== last) { last = t.Date; html += '<button type="button" class="section-h late-day" data-d="' + t.Date + '">' + esc(friendly(parseKey(t.Date))) + ' ›</button>'; }
      var c = cat(t.Category);
      html += '<button type="button" class="sr-row" data-id="' + t.Id + '" style="--cc:' + c.color + '"><span class="sr-t">' + picMini(t) + ' ' + esc(tidy(t.Title)) + '</span><span class="sr-s">' + esc((t.Time ? timeDisp(t.Time) + ' · ' : '') + 'Bring to today ☀️') + '</span></button>';
    });
    html += '</div><div class="sheet-actions"><button type="button" class="btn primary" id="lateAll">Bring all ' + late.length + ' to today</button><button type="button" class="btn soft" id="lateClose">Close</button></div>';
    openSheet(html, function (s) {
      $('lateClose').onclick = closeSheet;
      $('lateAll').onclick = function () { closeSheet(); bringOverdue(); };
      s.querySelectorAll('.late-day').forEach(function (b) {
        b.onclick = function () { closeSheet(); setView(parseKey(b.dataset.d)); };
      });
      s.querySelectorAll('.sr-row').forEach(function (b) {
        b.onclick = function () {
          var t = find(b.dataset.id); if (!t) return;
          var title = t.Title;
          withUndo('Moved “' + truncate(title, 22) + '” to today ☀️', function () { moveTasks([t], tk); });
          lateSheet();
        };
      });
    });
  }

  function moveUnfinished() {
    var vk = key(view), nk = key(addDays(view, 1));
    var count = tasksOn(vk).filter(function (t) { return !t.Done; }).length;
    if (!count) { say('Nothing unfinished to move 🙌'); return; }
    withUndo('Moved ' + count + ' to ' + friendly(addDays(view, 1)) + ' ➡️', function () {
      moveTasks(tasks.filter(function (t) { return t.Date === vk && !t.Done; }), nk);
    });
  }

  // Changing day slides the list in from the side you moved towards.
  function setView(d, quick) {
    var moved = key(d) !== key(view), dir = d > view ? 1 : -1, box = $('days');
    var same = key(weekStart(d)) === key(weekStart(view)), from = moved && box.querySelector('.wk .sel'), x = from ? from.offsetLeft : 0, at = moved && !same ? weekX() : 0;
    if (!same) weekStop();
    view = d; catFilter = null; render();
    if (!moved) return;
    var pill = box.querySelector('.day-pill');
    if (!same) weekGlide(dir * weekStep() + at, quick);
    else if (pill && pill.animate && !reduced())   // the white marker glides to the new day
      pill.animate([{ transform: 'translateX(' + (x - pill.parentNode.offsetLeft) + 'px)' }, { transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.32,.72,0,1)' });
    var l = $('list');
    l.classList.remove('slide-r', 'slide-l'); void l.offsetWidth;
    l.classList.add(dir > 0 ? 'slide-r' : 'slide-l');
  }

  // Theme: applyTheme only shows it; setTheme also remembers the user's choice.
  function applyTheme(t) {
    document.documentElement.dataset.theme = t;
    var m = document.querySelector('meta[name="theme-color"]');
    if (m) m.setAttribute('content', paletteObj().m[t === 'dark' ? 1 : 0]);
    render();
  }
  function savedTheme() {
    try { var t = localStorage.getItem(THEME); return t === 'light' || t === 'dark' ? t : null; } catch (e) { return null; }
  }
  function setTheme(t) {
    try { localStorage.setItem(THEME, t); } catch (e) {}
    applyTheme(t);
  }
  // With no saved choice the app follows the phone's light/dark setting, live.
  var sysDark = matchMedia('(prefers-color-scheme: dark)');
  function followSystem() { if (!savedTheme()) applyTheme(sysDark.matches ? 'dark' : 'light'); }
  if (sysDark.addEventListener) sysDark.addEventListener('change', followSystem);
  else if (sysDark.addListener) sysDark.addListener(followSystem);

  // ---------- Export / Import ----------
  // Your level, badges, theme and companion travel in the backup as one extra, task-shaped record (so the file stays a plain list).
  function profileExport() {
    return { Id: 'dj-profile', Title: 'Daily Joy profile (level, badges, theme)', Notes: '', Date: key(today()), Time: '', Priority: 1, Done: true,
      Created: nowTicks(), Category: 'general',
      Profile: { v: 1, game: game, palette: palSaved(), theme: savedTheme() || '', pal: palChoice(), wear: wear(), chime: chimeNow().id } };
  }
  // The repeat recipes, so repeats keep going after an import on a new phone (task-shaped, like the profile).
  function seriesExport() {
    return { Id: 'dj-repeats', Title: 'Daily Joy repeats', Notes: '', Date: key(today()), Time: '', Priority: 1, Done: true,
      Created: nowTicks(), Category: 'general', Repeats: series };
  }
  // A repeat recipe from a file, cleaned; null when it is not usable.
  function normSeries(s) {
    if (!s || typeof s !== 'object' || !REPEAT[s.Rule] || !validDate(s.Through)) return null;
    var t = normalize({ Title: s.Title, Notes: s.Notes, Date: s.Through, Time: s.Time, Priority: s.Priority, Category: s.Category, Nag: s.Nag, Emoji: s.Emoji, Photo: s.Photo });
    return { Rule: s.Rule, Title: t.Title, Notes: t.Notes, Time: t.Time, Priority: t.Priority, Category: t.Category, Nag: t.Nag, Emoji: t.Emoji, Photo: t.Photo,
      Anchor: validDate(s.Anchor) ? s.Anchor : s.Through, Through: s.Through };
  }
  // Restores a profile from a backup. Progress is merged (never lowered); theme and companion are taken from the backup.
  // Returns a function that puts everything back as it was.
  function applyProfile(p) {
    var before = { game: JSON.stringify(game), palette: lsGet(PALKEY_THEME), theme: lsGet(THEME), pal: lsGet(PALKEY), wear: lsGet(WEAR), chime: lsGet(CHIME) };
    if (p.game && typeof p.game === 'object') {
      var g = normGame(p.game);
      ['xp', 'total', 'high', 'perfect'].forEach(function (f) { game[f] = Math.max(game[f], g[f]); });
      Object.keys(g.paid).forEach(function (k) { game.paid[k] = 1; });
      Object.keys(g.badges).forEach(function (k) { if (!game.badges[k]) game.badges[k] = g.badges[k]; });
      saveGame();
    }
    if (PALETTES.some(function (x) { return x.id === p.palette; })) { lsSet(PALKEY_THEME, p.palette === 'candy' ? '' : p.palette); applyPalette(p.palette); }
    if (PALS.indexOf(p.pal) >= 0) lsSet(PALKEY, p.pal);
    if (CHIMES.some(function (c) { return c.id === p.chime; })) { lsSet(CHIME, p.chime); chimeFresh(); }
    if (p.wear && typeof p.wear === 'object') lsSet(WEAR, JSON.stringify({ hat: String(p.wear.hat === undefined ? 'auto' : p.wear.hat).slice(0, 20), room: String(p.wear.room || 'auto').slice(0, 20) }));
    if (p.theme === 'light' || p.theme === 'dark') setTheme(p.theme);
    else { lsSet(THEME, ''); applyTheme(sysDark.matches ? 'dark' : 'light'); }
    render();
    return function () {
      game = normGame(JSON.parse(before.game)); saveGame();
      lsSet(PALKEY_THEME, before.palette); lsSet(THEME, before.theme); lsSet(PALKEY, before.pal); lsSet(WEAR, before.wear || ''); lsSet(CHIME, before.chime); chimeFresh();
      applyPalette(palSaved()); applyTheme(savedTheme() || (sysDark.matches ? 'dark' : 'light'));
    };
  }
  function backupList() { return tasks.concat(someday.map(sdExport), somedayDone.map(dnExport), [profileExport(), seriesExport()]); }

  // ----- Backup as text: a code (DJ2.… gzip, or DJ1.… plain) that can be pasted into WhatsApp / Notes, or put in a link -----
  function bytesToB64u(u8) {
    var s = '', i;
    for (i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function b64uToBytes(t) {
    t = t.replace(/-/g, '+').replace(/_/g, '/');
    while (t.length % 4) t += '=';
    var s = atob(t), u = new Uint8Array(s.length), i;
    for (i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
    return u;
  }
  function pipeBytes(u8, stream) {
    return new Response(new Blob([u8]).stream().pipeThrough(stream)).arrayBuffer().then(function (b) { return new Uint8Array(b); });
  }
  function makeBackupCode() {
    return Promise.resolve().then(function () {
      var u8 = new TextEncoder().encode(JSON.stringify(backupList()));
      if (window.CompressionStream && window.Response && Blob.prototype.stream) {
        return pipeBytes(u8, new CompressionStream('gzip')).then(function (z) { return 'DJ2.' + bytesToB64u(z); })
          .catch(function () { return 'DJ1.' + bytesToB64u(u8); });
      }
      return 'DJ1.' + bytesToB64u(u8);
    });
  }
  // The link carries just the token: base64url of the UTF-8 JSON, or of its gzip. The receiver tells them apart by the gzip header.
  function backupLink(code) { return location.origin + location.pathname + '#import=' + code.replace(/^DJ[12]\./, ''); }
  // Text (a .json file's content, a backup code or a link containing one) → the list of items. Rejects with a friendly message.
  function decodeBackup(text) {
    return Promise.resolve().then(function () {
      text = String(text || '').replace(/^\uFEFF/, '').trim();
      var bad = 'That doesn’t look like a Daily Joy backup 🤔', cut = 'That backup code looks cut off. Copy it again 🤔';
      if (text.charAt(0) === '[' || text.charAt(0) === '{') {
        try { return JSON.parse(text); } catch (e) { throw new Error(bad); }
      }
      // The code is: plain base64url of the UTF-8 JSON (what an outside tool can build), or the same gzipped.
      // It may carry the app's own "DJ1." / "DJ2." tag, sit after "#import=" in a pasted link, or stand alone.
      var m = /DJ[12]\.([A-Za-z0-9_-]+)/.exec(text) || /#import=([^\s"'<>]+)/.exec(text) || /^([A-Za-z0-9_+\/=%-]{8,})$/.exec(text);
      if (!m) throw new Error(bad);
      var tok = m[1], bytes;
      try { tok = decodeURIComponent(tok); } catch (e) { /* keep it as it is */ }
      tok = tok.replace(/^DJ[12]\./, '').replace(/=+$/, '');   // standard base64 (+ and /) is fine too
      try { bytes = b64uToBytes(tok.replace(/\+/g, '-').replace(/\//g, '_')); } catch (e) { throw new Error(cut); }
      if (bytes.length > 1 && bytes[0] === 0x1f && bytes[1] === 0x8b) {   // gzip magic bytes: the compressed variant
        if (!window.DecompressionStream || !window.Response || !Blob.prototype.stream) throw new Error('This phone can’t read that code. Use the file instead 🤔');
        return pipeBytes(bytes, new DecompressionStream('gzip')).then(function (u8) { return JSON.parse(new TextDecoder().decode(u8)); })
          .catch(function () { throw new Error(cut); });
      }
      try { return JSON.parse(new TextDecoder().decode(bytes)); } catch (e) { throw new Error(/^(DJ|#import)/.test(text) || /#import=/.test(text) ? cut : bad); }
    }).then(function (data) {
      if (data && typeof data === 'object' && !Array.isArray(data)) data = [data];   // a single task
      if (!Array.isArray(data) || data.length > 20000) throw new Error('That doesn’t look like a Daily Joy backup 🤔');
      return data;
    });
  }
  function copyText(text) {
    function fallback() {
      var ta = document.createElement('textarea'), ok = false;
      ta.value = text; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
      document.body.appendChild(ta); ta.focus(); ta.select();
      try { ta.setSelectionRange(0, text.length); ok = document.execCommand('copy'); } catch (e) {}
      ta.remove();
      return ok;
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(function () { return true; }, function () { return fallback(); });
    }
    return Promise.resolve(fallback());
  }
  // Hold a link (or a call, WhatsApp or map button) to copy it. The copying happens when the finger lifts: iPhones only allow it then.
  (function () {
    var a = null, timer = null, x0 = 0, y0 = 0, held = false, heldAt = 0;
    function drop() { clearTimeout(timer); if (a) a.classList.remove('held'); a = null; held = false; }
    document.addEventListener('touchstart', function (e) {
      drop();
      a = e.touches.length === 1 && e.target.closest ? e.target.closest('a.t-link, a.note-link, a.st-link') : null; if (!a) return;
      x0 = e.touches[0].clientX; y0 = e.touches[0].clientY;
      timer = setTimeout(function () {
        held = true; a.classList.add('held');
        if (navigator.vibrate) navigator.vibrate(12);
        say('Let go to copy 📋', null, 6000);
      }, 450);
    }, { passive: true });
    document.addEventListener('touchmove', function (e) {
      if (!a || (Math.abs(e.touches[0].clientX - x0) < 10 && Math.abs(e.touches[0].clientY - y0) < 10)) return;
      if (held) { heldAt = Date.now(); $('toast').classList.remove('show'); }   // moved away: changed their mind
      drop();
    }, { passive: true });
    document.addEventListener('touchcancel', function () { if (held) $('toast').classList.remove('show'); drop(); }, { passive: true });
    document.addEventListener('touchend', function (e) {
      if (!held) { drop(); return; }
      var el = a, href = el.getAttribute('href'), num = el.matches('.t-call') ? href.slice(4) : el.matches('.t-wa') ? '+' + href.split('wa.me/')[1] : '';
      if (e.cancelable) e.preventDefault();
      heldAt = Date.now(); drop();
      copyText(num || el.href).then(function (ok) { say(ok ? (num ? 'Number copied 📋' : 'Link copied 📋') : 'Couldn’t copy it. Please try again'); });
    }, { passive: false });
    document.addEventListener('click', function (e) {   // letting go is not a tap
      if (Date.now() - heldAt < 700 && e.target.closest && e.target.closest('a')) { e.preventDefault(); e.stopPropagation(); }
    }, true);
    document.addEventListener('contextmenu', function (e) { if (e.target.closest && e.target.closest('a.t-link, a.note-link, a.st-link') && (a || Date.now() - heldAt < 700)) e.preventDefault(); });
  })();
  function isInstalled() { return !!(navigator.standalone || (window.matchMedia && matchMedia('(display-mode: standalone)').matches)); }

  function exportSheet() {
    var html = '<h2>📤 Export</h2><p class="muted">Send it to yourself on WhatsApp or Notes, then open <b>Import</b> on the other phone. The file is for the Daily Joy PC app (<b>%APPDATA%\\DailyTasks\\tasks.json</b>).</p>' +
      '<div class="opts">' +
      '<button type="button" class="opt" data-v="code" disabled><span class="oe">📋</span><span class="ol">Copy backup code</span><span class="os" id="exInfo">Preparing…</span></button>' +
      '<button type="button" class="opt" data-v="link" disabled><span class="oe">🔗</span><span class="ol">Share a link</span><span class="os">Opens and imports</span></button>' +
      '<button type="button" class="opt" data-v="file"><span class="oe">💾</span><span class="ol">Save a file</span><span class="os">.json backup</span></button></div>' +
      '<div class="sheet-actions"><button type="button" class="btn soft" id="exBack">‹ Settings</button></div>';
    openSheet(html, function (s) {
      var code = '';
      $('exBack').onclick = menuSheet;
      makeBackupCode().then(function (c) {
        code = c;
        if (!$('exInfo')) return;   // the sheet was closed meanwhile
        $('exInfo').textContent = (c.length < 1000 ? c.length + ' characters' : (c.length / 1024).toFixed(1) + ' KB');
        s.querySelectorAll('.opt[disabled]').forEach(function (b) { b.disabled = false; });
      });
      s.querySelectorAll('.opt').forEach(function (b) {
        b.onclick = function () {
          var v = b.dataset.v;
          if (v === 'file') { closeSheet(); exportTasks(); return; }
          if (!code) return;
          if (v === 'code') {
            copyText(code).then(function (ok) { closeSheet(); say(ok ? 'Backup code copied. Paste it in Import on the other phone 📋' : 'Could not copy. Use the file instead', null, 3500); });
            return;
          }
          var link = backupLink(code);
          if (navigator.share) {
            navigator.share({ title: 'Daily Joy backup', text: 'Open this link on your phone to import my Daily Joy tasks:', url: link }).catch(function () {});
            return;
          }
          copyText(link).then(function (ok) { closeSheet(); say(ok ? 'Link copied. Send it, and tap it on the other phone 🔗' : 'Could not copy the link. Copy the code instead', null, 3500); });
        };
      });
    });
  }

  // What is inside a backup, and the choice to import it.
  function importPreview(data, fromLink) {
    var nT = 0, nNew = 0, nSd = 0, nDone = 0, nRep = 0, prof = false, list = [];
    data.forEach(function (raw) {
      if (!raw || typeof raw !== 'object') return;
      if (raw.Profile && typeof raw.Profile === 'object') { prof = true; return; }
      if (raw.Id === 'dj-repeats') { nRep = raw.Repeats && typeof raw.Repeats === 'object' ? Object.keys(raw.Repeats).length : 0; return; }
      if (raw.Someday === true && raw.Done === true) { nDone++; return; }
      if (raw.Someday === true) { nSd++; return; }
      nT++;
      var isNew = !(raw.Id && find(raw.Id));
      if (isNew) nNew++;
      if (list.length < 12) {
        var when = validDate(raw.Date) ? friendly(parseKey(raw.Date)) : 'today';
        list.push('<li><span class="ip-t">' + esc(String(raw.Title || 'Untitled').trim().slice(0, 80)) + '</span><span class="ip-d">' +
          esc(when + (/^([01]\d|2[0-3]):[0-5]\d$/.test(raw.Time || '') ? ' · ' + raw.Time : '')) + (isNew ? '' : ' · already here') + '</span></li>');
      }
    });
    if (!nT && !nSd && !nDone && !prof && !nRep) { say('That backup is empty 🤔'); return; }
    var rows = [];
    if (nT) rows.push('<span>📅 ' + plural(nT, 'task') + ' · ' + nNew + ' new, ' + (nT - nNew) + ' already here</span>');
    if (nSd) rows.push('<span>💭 ' + plural(nSd, 'Someday idea') + '</span>');
    if (nDone) rows.push('<span>🏆 ' + plural(nDone, 'dream') + ' done</span>');
    if (nRep) rows.push('<span>🔁 ' + plural(nRep, 'repeat') + '</span>');
    if (prof) rows.push('<span>🌟 Level, badges and theme</span>');
    var browser = fromLink && !isInstalled();
    var html = '<h2>📥 ' + (nT ? 'Import ' + plural(nT, 'task') + '?' : 'Import this backup?') + '</h2><div class="recap"><div class="recap-row">' + rows.join('') + '</div></div>' +
      (list.length ? '<ul class="ip-list">' + list.join('') + (nT > list.length ? '<li class="ip-more">+ ' + (nT - list.length) + ' more</li>' : '') + '</ul>' : '') +
      '<p class="muted">Nothing is deleted. Tasks that are already here are updated, and you can undo it right after.</p>' +
      (browser ? '<p class="muted">You opened this link in the browser, not in the Daily Joy app on your Home Screen. They keep separate tasks. To import into the app, copy the code and paste it in the app’s Import.</p>' +
        '<div class="opts"><button type="button" class="opt" data-v="copy"><span class="oe">📋</span><span class="ol">Copy code for the app</span></button></div>' : '') +
      '<div class="sheet-actions"><button type="button" class="btn soft" id="ipNo">Cancel</button><button type="button" class="btn primary" id="ipGo">Import' + (browser ? ' here' : '') + '</button></div>';
    openSheet(html, function (s) {
      $('ipNo').onclick = closeSheet;
      $('ipGo').onclick = function () { closeSheet(); setTimeout(function () { importData(data); }, 300); };
      var cp = s.querySelector('.opt[data-v="copy"]');
      if (cp) cp.onclick = function () {
        makeBackupCode().then(copyText).then(function (ok) { say(ok ? 'Code copied. Paste it in the app’s Import 📋' : 'Could not copy', null, 3500); });
      };
    });
  }
  function importText(text, fromLink) {
    decodeBackup(text).then(function (data) { importPreview(data, fromLink); }, function (e) { say(e && e.message ? e.message : 'That doesn’t look like a Daily Joy backup 🤔', null, 3500); });
  }
  function importSheet() {
    var html = '<h2>📥 Import</h2><p class="muted">Paste a backup code or link, or choose a backup file. The PC app’s <b>tasks.json</b> works too.</p>' +
      '<textarea class="field" id="impText" rows="3" placeholder="Paste a backup code or link here" aria-label="Backup code or link" autocomplete="off" autocapitalize="off" spellcheck="false"></textarea>' +
      '<div class="opts"><button type="button" class="opt" data-v="clip"><span class="oe">📋</span><span class="ol">Paste from clipboard</span></button>' +
      '<button type="button" class="opt" data-v="file"><span class="oe">📁</span><span class="ol">Choose a file</span></button></div>' +
      '<div class="sheet-actions"><button type="button" class="btn soft" id="imBack">‹ Settings</button><button type="button" class="btn primary" id="imGo">Import</button></div>';
    openSheet(html, function (s) {
      var box = $('impText');
      $('imBack').onclick = menuSheet;
      $('imGo').onclick = function () {
        if (!box.value.trim()) { say('Paste a backup code or link first 📋'); return; }
        importText(box.value);
      };
      s.querySelector('.opt[data-v="file"]').onclick = function () { $('importFile').click(); closeSheet(); };   // the click must happen inside the tap
      s.querySelector('.opt[data-v="clip"]').onclick = function () {
        if (!navigator.clipboard || !navigator.clipboard.readText) { say('Long-press the box and choose Paste 📋'); try { box.focus(); } catch (e) {} return; }
        navigator.clipboard.readText().then(function (t) {
          if (!String(t).trim()) { say('The clipboard is empty 🤔'); return; }
          box.value = t; importText(t);
        }, function () { say('Long-press the box and choose Paste 📋'); try { box.focus(); } catch (e) {} });
      };
    });
  }
  // The 📥 button under the list: read what was copied and go straight to the preview. If the clipboard can't be read
  // (or is empty), open the Import sheet so the code can be pasted by hand.
  // The read happens only on the tap (iOS allows it only from a user gesture). Whatever goes wrong, it is one short message and nothing else.
  var clipBusy = false;
  function pasteImport() {
    if (clipBusy) return;
    if (!navigator.clipboard || !navigator.clipboard.readText) { say('This phone can’t read the clipboard here. Use Menu > Import 📋', null, 3500); return; }
    clipBusy = true;
    var label = $('clipLabel'), orig = 'Import from clipboard';
    function done() { clipBusy = false; label.textContent = orig; }
    navigator.clipboard.readText().then(function (t) {
      t = String(t || '').trim();
      if (!t) { done(); say('Nothing copied yet. Copy a backup code or link first 📋', null, 3500); return; }
      return decodeBackup(t).then(function (data) {
        var n = 0;
        data.forEach(function (r) { if (r && typeof r === 'object' && !r.Profile && r.Id !== 'dj-repeats' && r.Someday !== true) n++; });
        label.textContent = n ? 'Import ' + plural(n, 'task') + ' from clipboard' : 'Import backup from clipboard';
        setTimeout(function () { done(); importPreview(data, false); }, 650);   // a moment to read the count, then the same preview as the paste box
      }, function (e) { done(); say(e && e.message ? e.message : 'That doesn’t look like a Daily Joy backup 🤔', null, 3500); });
    }, function () { done(); say('Couldn’t read the clipboard. Tap Allow Paste when iPhone asks 📋', null, 3500); });
  }
  // A backup link opened on this phone: #import=DJ2.…  It waits for the splash, then shows the preview.
  var pendingImport = '';
  function takeImportHash() {
    var m = /^#import=([A-Za-z0-9_+\/=%.-]+)$/.exec(location.hash);
    if (!m) return;
    pendingImport = m[1];
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
  }

  function exportTasks() {
    var used = picUsed(), mine = {}, all = backupList();
    Object.keys(used).forEach(function (id) { if (picData[id]) mine[id] = picData[id]; });
    if (Object.keys(mine).length) all.push({ Id: 'dj-photos', Title: 'Daily Joy photos', Notes: '', Date: key(today()), Time: '', Priority: 1, Done: true, Created: nowTicks(), Category: 'general', Photos: mine });   // only in the file: a code or link would get far too long
    var json = JSON.stringify(all, null, 2);
    var name = 'daily-joy-tasks-' + key(today()) + '.json';
    var file;
    try { file = new File([json], name, { type: 'application/json' }); } catch (e) { file = null; }
    if (file && navigator.canShare && navigator.canShare({ files: [file] }) && /iphone|ipad|ipod|android/i.test(navigator.userAgent)) {
      navigator.share({ files: [file], title: 'Daily Joy tasks' }).catch(function () {});
      return;
    }
    var url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
    var a = document.createElement('a');
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
    say('Exported ' + (tasks.length + someday.length) + ' item' + (tasks.length + someday.length === 1 ? '' : 's') + ' 📦');
  }
  function importTasks(file) {
    if (file && file.size > 5 * 1024 * 1024) { say('That file is too big for a Daily Joy backup 🤔'); return; }
    var r = new FileReader();
    r.onload = function () { importText(String(r.result)); };
    r.readAsText(file);
  }
  function importData(data) {
    {
      var added = 0, updated = 0, skipped = 0, badDay = 0, sdAdded = 0, sdChanged = false, sdDoneAdded = false, profile = null;
      var sdBefore = JSON.stringify(someday), sdDoneBefore = JSON.stringify(somedayDone), got = {};
      var undo = withUndo('', function () {
        data.forEach(function (raw) {
          if (!raw || typeof raw !== 'object') return;
          if (raw.Profile && typeof raw.Profile === 'object') { profile = raw.Profile; return; }
          if (raw.Id === 'dj-photos') {
            if (raw.Photos && typeof raw.Photos === 'object') Object.keys(raw.Photos).slice(0, 2000).forEach(function (id) {
              var p = raw.Photos[id];
              if (photoId(id) && !picUrl[id] && typeof p === 'string' && /^data:image\/jpeg;base64,[A-Za-z\d+\/=]+$/.test(p)) picSave(id, p).then(render, function () {});
            });
            return;
          }
          if (raw.Id === 'dj-repeats') {
            if (raw.Repeats && typeof raw.Repeats === 'object' && !Array.isArray(raw.Repeats)) Object.keys(raw.Repeats).forEach(function (sid) {
              var s = /^[A-Za-z0-9_-]{1,64}$/.test(sid) && normSeries(raw.Repeats[sid]);
              if (s && !series[sid]) series[sid] = s;   // a repeat already on this phone is kept as it is
            });
            return;
          }
          if (raw.Someday === true && raw.Done === true) {
            var dn = normDone({ Id: raw.Id, Title: raw.Title, Category: raw.Category, Done: raw.Date });
            if (!somedayDone.some(function (x) { return x.Id === dn.Id; })) { somedayDone.push(dn); sdDoneAdded = true; }
            return;
          }
          if (raw.Someday === true) {
            var sdn = normSomeday(raw), sdHadId = !!(raw.Id && /^[A-Za-z0-9_-]{1,64}$/.test(String(raw.Id)));
            var sdCur = sdFind(sdn.Id);
            if (sdCur) { Object.assign(sdCur, sdn); sdChanged = true; }
            else if (!sdHadId && someday.some(function (x) { return x.Title === sdn.Title && x.Category === sdn.Category; })) skipped++;
            else { someday.push(sdn); sdAdded++; sdChanged = true; }
            return;
          }
          var hadId = !!(raw.Id && /^[A-Za-z0-9_-]{1,64}$/.test(String(raw.Id)));
          var t = normalize(raw), cur = find(t.Id);
          // No usable Id (older or hand-made backup): a task with the same title, day and time counts as the same one.
          if (!cur && !hadId) {
            var same = tasks.filter(function (x) { return x.Title === t.Title && x.Date === t.Date && x.Time === t.Time; })[0];
            if (same) { skipped++; return; }
          }
          got[t.Id] = 1;
          if (!validDate(raw.Date)) badDay++;    // no real day in the file: it lands on today
          if (cur) { Object.assign(cur, t); updated++; } else { tasks.push(t); added++; }
        });
        // A task whose repeat is not in the file (older backup) stays as a single task.
        tasks.forEach(function (t) { if (got[t.Id] && t.Series && !series[t.Series]) { t.Series = ''; t.Repeat = ''; } });
        fillRepeats();
      });
      if (sdChanged) saveSomeday();
      if (sdDoneAdded) saveSdDone();
      var undoSd = function () {
        if (sdChanged) { someday = JSON.parse(sdBefore).map(normSomeday); saveSomeday(); }
        if (sdDoneAdded) { somedayDone = JSON.parse(sdDoneBefore).map(normDone); saveSdDone(); }
      };
      var undoAll = function () { undo(); undoSd(); };
      if (profile) { var undoProfile = applyProfile(profile); undoAll = function () { undo(); undoSd(); undoProfile(); }; }
      say('Imported: ' + added + ' new, ' + updated + ' updated' + (sdAdded ? ', ' + sdAdded + ' someday' : '') + (skipped ? ', ' + skipped + ' already there' : '') + (profile ? ' · level & theme' : '') + (badDay ? ' · ' + badDay + ' had no valid day, put on today' : '') + ' 📥', undoAll);
    }
  }

  // ---------- Toast ----------
  var toastTimer = null;
  function say(text, undo, ms) {
    var el = $('toast');
    if (!text) return;
    el.innerHTML = '<span>' + esc(text) + '</span>' + (undo ? '<button type="button">Undo</button>' : '');
    if (undo) el.querySelector('button').onclick = function () { el.classList.remove('show'); undo(); };
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, ms || (undo ? 8000 : 2200));
  }

  // ---------- Bottom sheets ----------
  var sheetClose = null;
  var sheetFlush = null;   // Edit task saves by itself: called when its sheet closes, is replaced, or the app goes to the background
  function flushSheet() { if (sheetFlush) { var f = sheetFlush; sheetFlush = null; f(); } }
  document.addEventListener('visibilitychange', function () { if (document.hidden && sheetFlush) sheetFlush(true); });
  window.addEventListener('pagehide', function () { if (sheetFlush) sheetFlush(true); });
  var sheetHideTimer = null;
  // `tab` (upcoming, someday, joy): the sheet sits above the bottom bar, which stays usable
  function markTab(tab) {
    $('tabs').querySelectorAll('button').forEach(function (b) {
      var on = b.dataset.tab === (tab || 'today');
      b.classList.toggle('on', on);
      if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
  }
  function openSheet(html, mount, tab) {
    flushSheet();
    if (tab) document.body.dataset.tab = tab; else delete document.body.dataset.tab;
    markTab(tab);
    var s = $('sheet'), b = $('backdrop'), head = function () { var h = s.querySelector('h2'); return h ? h.textContent : ''; };
    var was = !s.hidden && s.classList.contains('show') && !reduced(), oldHead = was ? head() : '', oldH = was ? s.offsetHeight : 0;
    s.classList.remove('swap');
    clearTimeout(sheetHideTimer);   // a sheet closed just before must not hide this one when its timer fires
    s.innerHTML = '<div class="grab"></div>' + html;
    s.style.transform = ''; s.style.transition = ''; b.style.opacity = ''; b.style.transition = '';   // clear any drag leftovers
    s.hidden = false; b.hidden = false;
    s.scrollTop = 0;   // a new sheet starts at its top, not where the last one was scrolled to (only works once it is visible)
    requestAnimationFrame(function () { requestAnimationFrame(function () { s.classList.add('show'); b.classList.add('show'); }); });
    if (mount) mount(s);
    if (was && head() !== oldHead) {   // one window after another: the new one grows out of the old one and its words fade in
      var more = s.offsetHeight - oldH;
      s.classList.add('swap');
      if (more > 0 && s.animate) s._grow = s.animate([{ transform: 'translateY(' + more + 'px)' }, { transform: 'none' }], { duration: 360, easing: 'cubic-bezier(.32,.72,0,1)' });
    }
  }
  function closeSheet() {
    var s = $('sheet'), b = $('backdrop');
    if (s.hidden) return;
    flushSheet();
    s.classList.remove('show'); b.classList.remove('show'); markTab('');
    if (document.activeElement && s.contains(document.activeElement)) document.activeElement.blur();
    clearTimeout(sheetHideTimer);
    sheetHideTimer = setTimeout(function () { s.hidden = true; b.hidden = true; s.innerHTML = ''; delete document.body.dataset.tab; document.documentElement.classList.remove('kb'); }, 300);
    if (sheetClose) { var f = sheetClose; sheetClose = null; f(); }
  }

  // While a pop-up is open, the page behind it must not move. iPhones pass a swipe on to the page when the pop-up has
  // nothing (more) to scroll, so such a swipe is stopped here; swipes that scroll the pop-up itself go through.
  (function () {
    var x0 = 0, y0 = 0;
    // Only on the pop-ups themselves (and the bar under them): the page's own scrolling never waits for this check.
    function start(e) { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }
    function move(e) {
      if (($('sheet').hidden && $('alarm').hidden) || e.touches.length > 1 || !e.cancelable) return;
      var dx = e.touches[0].clientX - x0, dy = e.touches[0].clientY - y0;
      if (Math.abs(dx) > Math.abs(dy)) return;   // sideways: swiping an idea, sliding a row
      for (var n = e.target; n && n.nodeType === 1 && n !== document.body; n = n.parentNode) {
        if (n.scrollHeight > n.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(n).overflowY) &&
            (dy < 0 ? n.scrollTop + n.clientHeight < n.scrollHeight - 1 : n.scrollTop > 0)) return;
      }
      e.preventDefault();
    }
    ['sheet', 'backdrop', 'alarm', 'tabs'].forEach(function (id) {
      $(id).addEventListener('touchstart', start, { passive: true });
      $(id).addEventListener('touchmove', move, { passive: false });
    });
  })();
  // Keep the pop-up above the keyboard, so its fields and buttons stay in reach while typing.
  (function () {
    var vv = window.visualViewport, root = document.documentElement; if (!vv) return;
    function fit() {
      var gap = Math.round(window.innerHeight - vv.height - vv.offsetTop), on = gap > 80 && vv.scale < 1.05 && !$('sheet').hidden;
      if (on) { root.style.setProperty('--kb', gap + 'px'); root.style.setProperty('--vvh', Math.round(vv.height) + 'px'); }
      if (on === root.classList.contains('kb')) return;
      root.classList.toggle('kb', on);
      var a = document.activeElement;
      if (on && a && $('sheet').contains(a)) a.scrollIntoView({ block: 'nearest' });
    }
    vv.addEventListener('resize', fit); vv.addEventListener('scroll', fit);
  })();

  // iPhone fault (WebKit bug 297779): after the keyboard closes, everything pinned to the bottom can stay where the keyboard
  // was. Once nobody is typing, the bottom bar is compared with the full height of the screen. When it is too high, the page
  // is nudged so that the iPhone measures again; if that does not help, the bars are moved down by what is missing.
  (function () {
    var vv = window.visualViewport, root = document.documentElement, full = {}, timer = null, stuck = 0;
    if (!vv || !/iPhone/.test(navigator.userAgent) || !isInstalled()) return;
    function typing() { var a = document.activeElement; return !!a && (/^(?:INPUT|TEXTAREA|SELECT)$/.test(a.tagName) || a.isContentEditable); }
    function set(px) { if (px === stuck) return; stuck = px; if (px) root.style.setProperty('--stuck', px + 'px'); else root.style.removeProperty('--stuck'); }
    function tall() { var w = window.innerWidth; return full[w] = Math.max(full[w] || 0, window.innerHeight); }
    function gap() { return Math.round(tall() - ($('tabs').getBoundingClientRect().bottom - vv.offsetTop)) + stuck; }   // how far too high, without our own shift
    function nudge() {
      var y = window.scrollY, app = $('app');
      app.style.display = 'none'; void app.offsetHeight; app.style.display = '';
      window.scrollTo(0, y + 1); window.scrollTo(0, y);
    }
    function check(again) {
      if (typing() || vv.scale > 1.05 || pinDrag) { if (typing()) set(0); return; }
      var g = gap();
      if (g < 40 || g > tall() * .7) { set(0); return; }
      if (!again) { nudge(); clearTimeout(timer); timer = setTimeout(function () { check(true); }, 250); return; }
      set(g);
    }
    function soon(ms) { clearTimeout(timer); timer = setTimeout(check, ms); }
    tall();
    document.addEventListener('focusin', function () { if (typing()) { clearTimeout(timer); set(0); } });
    document.addEventListener('focusout', function () { soon(500); });
    vv.addEventListener('resize', function () { soon(350); });
    window.addEventListener('resize', function () { soon(350); });
    vv.addEventListener('scroll', function () { if (stuck || vv.offsetTop > 0) soon(150); });
    document.addEventListener('visibilitychange', function () { if (!document.hidden) soon(500); });
  })();

  // Drag the sheet down by its top edge to close it. Only starts when the sheet's content is scrolled to the top,
  // so normal scrolling inside a long sheet still works.
  (function () {
    var s = $('sheet'), b = $('backdrop');
    var y0 = 0, x0 = 0, dy = 0, armed = false, drag = false, trail = [];
    s.addEventListener('touchstart', function (e) {
      armed = e.touches.length === 1 && s.scrollTop <= 0;
      if (armed && e.target.closest && e.target.closest('.sd-grip')) armed = false;   // reordering, not closing
      drag = false; dy = 0; y0 = e.touches[0].clientY; x0 = e.touches[0].clientX;
    }, { passive: true });
    s.addEventListener('touchmove', function (e) {
      if (!armed) return;
      var d = e.touches[0].clientY - y0;
      if (!drag && e.target.closest && e.target.closest('.sd-item') && Math.abs(e.touches[0].clientX - x0) > Math.abs(d)) { armed = false; return; }   // swiping an idea sideways
      if (!drag) {
        if (Math.abs(d) < 8) return;
        if (d < 0 || s.scrollTop > 0) { armed = false; return; }   // it's a scroll, leave it alone
        drag = true; trail = []; s.style.transition = 'none'; b.style.transition = 'none';
        if (s._grow) { s._grow.cancel(); s._grow = null; }
      }
      e.preventDefault();
      dy = Math.max(0, d);
      trail.push({ x: dy, t: Date.now() }); if (trail.length > 12) trail.shift();
      s.style.transform = 'translateY(' + dy + 'px)';
      b.style.opacity = String(Math.max(0, 1 - dy / 320));
    }, { passive: false });
    function release() {
      var was = drag;
      armed = false; drag = false;
      if (!was) return;
      s.style.transition = ''; b.style.transition = '';
      var v = flickSpeed(trail);   // a quick flick down closes it, a flick back up keeps it
      if ((dy > 110 && v > -.3) || (dy > 24 && v > .35)) {
        // it leaves at the speed of the finger
        s.style.transition = 'transform ' + Math.round(Math.max(140, Math.min(280, (s.offsetHeight - dy) / Math.max(v, .1)))) + 'ms cubic-bezier(.25,.6,.35,1)';
        s.style.transform = 'translateY(105%)'; b.style.opacity = '';
        closeSheet();
      } else {
        s.style.transform = ''; b.style.opacity = '';   // springs back
      }
    }
    s.addEventListener('touchend', release);
    s.addEventListener('touchcancel', release);
  })();

  function catSheet(current, onPick) {
    var html = '<h2>Pick a category</h2><div class="opts">';
    CATS.forEach(function (c) {
      html += '<button type="button" class="opt' + (c.key === current ? ' on' : '') + '" data-v="' + c.key + '">' +
        '<span class="oe">' + c.emoji + '</span>' + c.name + '<span class="os"><span class="sw" style="display:inline-block;width:12px;height:12px;border-radius:50%;background:' + c.color + '"></span></span></button>';
    });
    openSheet(html + '</div>', function (s) {
      s.querySelectorAll('.opt').forEach(function (b) { b.onclick = function () { onPick(b.dataset.v); closeSheet(); }; });
    });
  }
  function prioSheet(current, onPick) {
    var subs = ['Whenever you get to it', 'The usual', 'Do this first!'];
    var html = '<h2>How important?</h2><div class="opts">';
    PRIOS.forEach(function (p, i) {
      html += '<button type="button" class="opt' + (i === current ? ' on' : '') + '" data-v="' + i + '"><span class="oe">' + p.emoji + '</span>' + p.name + '<span class="os">' + subs[i] + '</span></button>';
    });
    openSheet(html + '</div>', function (s) {
      s.querySelectorAll('.opt').forEach(function (b) { b.onclick = function () { onPick(+b.dataset.v); closeSheet(); }; });
    });
  }

  function repeatSheet(current, onPick) {
    var html = '<h2>Repeat</h2><div class="opts"><button type="button" class="opt' + (!current ? ' on' : '') + '" data-v=""><span class="oe">1️⃣</span>Never<span class="os">Just once</span></button>';
    var emo = { daily: '📆', weekdays: '💼', weekly: '🗓️', biweekly: '📅', monthly: '🌙' };
    REPEAT_KEYS.forEach(function (k) {
      html += '<button type="button" class="opt' + (k === current ? ' on' : '') + '" data-v="' + k + '"><span class="oe">' + emo[k] + '</span>' + REPEAT[k].name + '<span class="os">' + REPEAT[k].sub + '</span></button>';
    });
    openSheet(html + '</div><p class="muted">Tip: you can also just type or say “Gym every Monday at 6pm”.</p>', function (s) {
      s.querySelectorAll('.opt').forEach(function (b) { b.onclick = function () { onPick(b.dataset.v); closeSheet(); }; });
    });
  }

  // A name is plain text: no tags, no control characters, at most 30 letters.
  function cleanName(v) { return String(v || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 30); }

  // First-run welcome: asks for a name, then a short tour. Shown once; "Welcome tour" in Options shows it again.
  var WELCOMED = 'dailyjoy.welcomed';
  var TOUR = [
    ['✨', 'Add tasks in seconds', 'Tap the box and type, or tap 🎤 and say it. Try <i>“Gym at 6pm tomorrow”</i>. Dates and times are understood, and one sentence can hold several tasks: <i>“gym and call mom”</i>.'],
    ['👆', 'Swipe and tap', 'Swipe a task <b>left</b> to finish it ✅ and <b>right</b> to pin it to the top 📌 (swipe right again to unpin). Tap a task to change its time, notes, repeat or category.'],
    ['⏰', 'Reminders', 'Give a task a time and Daily Joy rings when it’s due. Turn on <b>Alerts when closed</b> in ••• Options so reminders still arrive with the app closed. <b>🔔 Keep reminding</b> (needs a time) repeats the alert until you finish.'],
    ['🧭', 'Explore the rest', 'The bar at the bottom opens <b>Coming up</b>, <b>Someday</b> and <b>Your Joy</b>. Tap <b>•••</b> for themes, text size, reminders, weekly recap and backups.']
  ];
  // Can the tour turn on "Alerts when closed" right now? (installed app, server set up, not already on, not refused)
  function canAskPush() {
    try {
      if (pushOn || !pushReady() || !('PushManager' in window) || !('Notification' in window)) return false;
      var ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
      var standalone = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
      if (ios && !standalone) return false;
      return Notification.permission !== 'denied';
    } catch (e) { return false; }
  }
  var REMIND_STEP = 3;   // the "Reminders" page of the tour (page 0 is the name)
  function welcomeSheet() {
    var step = 0, cur = myName();
    try { localStorage.setItem(WELCOMED, '1'); } catch (e) {}
    function paint(s) {
      var dots = '<div class="wdots" aria-hidden="true">' + Array.apply(null, Array(TOUR.length + 1)).map(function (x, i) {
        return '<i' + (i === step ? ' class="on"' : '') + '></i>';
      }).join('') + '</div>';
      var last = step === TOUR.length, body, buttons;
      if (step === 0) {
        body = '<h2>👋 Welcome to Daily Joy!</h2><p class="muted">Let’s make your days a little brighter. What should I call you?</p>' +
          '<input class="field" type="text" id="wName" maxlength="30" autocomplete="given-name" placeholder="Your name" value="' + esc(cur) + '" aria-label="Your name">';
        buttons = '<button type="button" class="btn ghost" id="wSkip">Skip</button><button type="button" class="btn primary" id="wNext">Next</button>';
      } else {
        var t = TOUR[step - 1], txt = t[2];
        if (step === REMIND_STEP) {
          if (pushOn) txt = 'Give a task a time and Daily Joy rings when it’s due. <b>Alerts when closed</b> is already on ✅, so reminders arrive even with the app closed. <b>🔔 Keep reminding</b> (needs a time) repeats the alert until you finish.';
          else if (canAskPush()) txt = 'Give a task a time and Daily Joy rings when it’s due. When you tap <b>Next</b>, your iPhone asks to send notifications: tap <b>Allow</b> so reminders still arrive with the app closed. <b>🔔 Keep reminding</b> (needs a time) repeats the alert until you finish.';
        }
        body = '<div class="wcard"><div class="wemoji" aria-hidden="true">' + t[0] + '</div><h2>' + t[1] + '</h2><p>' + txt + '</p></div>';
        buttons = '<button type="button" class="btn soft" id="wBack">Back</button><button type="button" class="btn primary" id="wNext">' + (last ? 'Let’s go 🎉' : 'Next') + '</button>';
      }
      s.innerHTML = '<div class="grab"></div>' + dots + body + '<div class="sheet-actions">' + buttons + '</div>';
      $('wNext').onclick = function () {
        if (step === 0) {
          var v = cleanName($('wName').value);
          if (v) { try { localStorage.setItem(NAME, v); } catch (e) {} render(); }
          step = 1; paint(s); return;
        }
        if (last) { closeSheet(); say((myName() ? 'You’re all set, ' + myName() : 'You’re all set') + '! 🎉'); render(); return; }
        // Reminders page: turn on "Alerts when closed" right here. It must happen inside this tap,
        // because iPhone only shows the "Allow notifications" question from a tap.
        if (step === REMIND_STEP && canAskPush()) enablePush();
        step++; paint(s);
      };
      if (step === 0) {
        $('wSkip').onclick = function () { closeSheet(); };
        $('wName').onkeydown = function (e) { if (e.key === 'Enter') { e.preventDefault(); $('wNext').onclick(); } };
      } else {
        $('wBack').onclick = function () { step--; paint(s); };
      }
    }
    openSheet('', paint);
  }

  // Options > Your name: shown in the greeting ("Good morning, Asser"). Saved only on this phone.
  function nameSheet() {
    var html = '<h2>👋 Your name</h2>' +
      '<p class="muted">Shown on the home screen, like “Good morning, Asser”. Leave it empty to hide it.</p>' +
      '<input class="field" type="text" id="nameIn" maxlength="30" autocomplete="given-name" placeholder="Your name" value="' + esc(myName()) + '" aria-label="Your name">' +
      '<div class="sheet-actions"><button type="button" class="btn soft" id="nameCancel">Cancel</button>' +
      '<button type="button" class="btn primary" id="nameSave">Save</button></div>';
    openSheet(html, function (s) {
      var inp = $('nameIn');
      function save() {
        var v = inp.value.replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 30);
        try { if (v) localStorage.setItem(NAME, v); else localStorage.removeItem(NAME); } catch (e) {}
        closeSheet();
        say(v ? 'Hi, ' + v + '! 👋' : 'Name removed');
        render();
      }
      $('nameSave').onclick = save;
      $('nameCancel').onclick = closeSheet;
      inp.onkeydown = function (e) { if (e.key === 'Enter') { e.preventDefault(); save(); } };
      setTimeout(function () { inp.focus(); }, 350);
    });
  }

  function langSheet() {
    var cur = ''; try { cur = localStorage.getItem(LANG) || ''; } catch (e) {}
    var html = '<h2>Voice language</h2><div class="opts">';
    LANGS.forEach(function (l) {
      html += '<button type="button" class="opt' + (l[0] === cur ? ' on' : '') + '" data-v="' + l[0] + '"><span class="oe">🎙️</span>' + l[1] + '</button>';
    });
    openSheet(html + '</div><p class="muted">The words you say are typed in this language. Dates, times and “urgent” are understood in English only.</p>', function (s) {
      s.querySelectorAll('.opt').forEach(function (b) {
        b.onclick = function () {
          try { localStorage.setItem(LANG, b.dataset.v); } catch (e) {}
          closeSheet(); say('Voice language set 🎙️');
        };
      });
    });
  }
  function weekendSheet() {
    var cur = weekendStart();
    var html = '<h2>🎉 Weekend days</h2><div class="opts">';
    WEEKEND_OPTS.forEach(function (o) {
      html += '<button type="button" class="opt' + (o[0] === cur ? ' on' : '') + '" data-v="' + o[0] + '"><span class="oe">🎉</span>' + o[1] + '</button>';
    });
    openSheet(html + '</div><p class="muted">“Weekend” above the add bar, and “weekend” in a sentence, use these days.</p>', function (s) {
      s.querySelectorAll('.opt').forEach(function (b) {
        b.onclick = function () {
          lsSet(WEEKEND, b.dataset.v);
          closeSheet(); say('Weekend set to ' + weekendName() + ' 🎉');
        };
      });
    });
  }
  // ---------- Alerts when the app is closed ----------
  function b64uBytes(s) {
    s = s.replace(/-/g, '+').replace(/_/g, '/');
    while (s.length % 4) s += '=';
    var bin = atob(s), out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  function pushReady() { return !!PUSH_SERVER && !!VAPID_PUBLIC; }
  // Undone timed tasks for the next 7 days, sent to the server so it can ping this phone when one is due.
  function upcomingReminders() {
    var now = Date.now(), limit = now + 7 * 864e5, out = [];
    tasks.forEach(function (t) {
      if (t.Done || !t.Time || !t.Date || !t.Title) return;
      var d = t.Date.split('-'), hm = t.Time.split(':');
      var at = new Date(+d[0], +d[1] - 1, +d[2], +hm[0], +hm[1]).getTime();
      if (isNaN(at) || at < now - 120000 || at > limit) return;   // skip times that have already passed
      out.push({ k: t.Id + '|' + t.Date + '|' + t.Time, title: t.Title, time: t.Time, at: new Date(at).toISOString() });
    });
    return out.concat(extraReminders(now)).slice(0, 100);
  }
  function syncPush() {
    if (!pushOn || !pushReady() || !('serviceWorker' in navigator)) return Promise.resolve();
    pushLast = Date.now();
    return navigator.serviceWorker.ready.then(function (reg) { return reg.pushManager.getSubscription(); })
      .then(function (sub) {
        if (!sub) { pushOn = false; try { localStorage.setItem(PUSHON, '0'); } catch (e) {} return; }
        return fetch(PUSH_SERVER + '/sync', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ subscription: { endpoint: sub.endpoint }, reminders: upcomingReminders() })
        });
      }).catch(function () {});
  }
  function queuePush() {
    if (!pushOn) return;
    clearTimeout(pushTimer);
    pushTimer = setTimeout(syncPush, 1500);
  }
  // Must be called straight from a tap: iPhone only asks for notification permission inside a tap.
  function enablePush() {
    if (!pushReady()) { say('Alerts are not set up yet'); return; }
    var ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
    var standalone = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
    if (!('PushManager' in window) || !('Notification' in window) || (ios && !standalone)) {
      say('On iPhone, add Daily Joy to the Home Screen first 📲'); return;
    }
    var asked = Notification.requestPermission();
    Promise.resolve(asked).then(function (p) {
      if (p !== 'granted') { say('Alerts not allowed. Allow them in Settings > Notifications 🔕'); return; }
      return navigator.serviceWorker.ready.then(function (reg) {
        return reg.pushManager.getSubscription().then(function (s) {
          return s || reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64uBytes(VAPID_PUBLIC) });
        });
      }).then(function () {
        pushOn = true; try { localStorage.setItem(PUSHON, '1'); } catch (e) {}
        return syncPush();
      }).then(function () { say('Alerts on 🔔 You will get reminders even when the app is closed'); });
    }).catch(function () { say('Could not turn alerts on 😢'); });
  }
  function disablePush() {
    pushOn = false; try { localStorage.setItem(PUSHON, '0'); } catch (e) {}
    say('Alerts off 🔕');
    if (!('serviceWorker' in navigator)) return;
    navigator.serviceWorker.ready.then(function (reg) { return reg.pushManager.getSubscription(); }).then(function (sub) {
      if (!sub) return;
      var ep = sub.endpoint;
      return sub.unsubscribe().then(function () {
        if (pushReady()) return fetch(PUSH_SERVER + '/unsubscribe', {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ endpoint: ep })
        });
      });
    }).catch(function () {});
  }

  // ---------- Someday: ideas for "one day", kept out of the daily plan ----------
  // They are not tasks: no date, no ring, no overdue, no reminders. Pick a day and one becomes a normal task.
  var sdChip = '', sdSwipeAt = 0;
  function normSomeday(o) {
    o = o || {};
    return {
      Id: (o.Id && /^[A-Za-z0-9_-]{1,64}$/.test(String(o.Id))) ? String(o.Id) : newId(),
      Title: String(o.Title || '').trim().slice(0, 500) || 'Untitled',
      Category: cat(o.Category).key,
      Priority: [0, 1, 2].indexOf(+o.Priority) >= 0 ? +o.Priority : 1,
      Emoji: oneEmoji(o.Emoji), Photo: photoId(o.Photo),
      MaybeBy: /^\d{4}-(0[1-9]|1[0-2])$/.test(String(o.MaybeBy || '')) ? String(o.MaybeBy) : '',
      Notes: String(o.Notes || '').slice(0, 5000),
      Order: +o.Order || 0,          // position inside its category (only for ideas without a "maybe by" month)
      Created: +o.Created || nowTicks()
    };
  }
  function loadSomeday() {
    try { var a = JSON.parse(localStorage.getItem(SOMEDAY) || '[]'); return Array.isArray(a) ? a.map(normSomeday) : []; }
    catch (e) { return []; }
  }
  function saveSomeday() {
    try { localStorage.setItem(SOMEDAY, JSON.stringify(someday)); }
    catch (e) { saveFailed(); }
  }
  function sdFind(id) { for (var i = 0; i < someday.length; i++) if (someday[i].Id === id) return someday[i]; return null; }
  function nextOrder() { var m = 0; someday.forEach(function (x) { if (x.Order > m) m = x.Order; }); return m + 1; }
  // Finished ideas ("Dreams done"): kept with the day they were finished.
  function normDone(o) {
    o = o || {};
    return {
      Id: (o.Id && /^[A-Za-z0-9_-]{1,64}$/.test(String(o.Id))) ? String(o.Id) : newId(),
      Title: String(o.Title || '').trim().slice(0, 500) || 'Untitled',
      Category: cat(o.Category).key,
      Done: /^\d{4}-\d{2}-\d{2}$/.test(String(o.Done || '')) ? String(o.Done) : key(today())
    };
  }
  function loadSdDone() {
    try { var a = JSON.parse(localStorage.getItem(SDDONE) || '[]'); return Array.isArray(a) ? a.map(normDone) : []; }
    catch (e) { return []; }
  }
  function saveSdDone() {
    if (somedayDone.length > 300) somedayDone = somedayDone.slice(-300);
    try { localStorage.setItem(SDDONE, JSON.stringify(somedayDone)); }
    catch (e) { saveFailed(); }
  }
  function sdExport(s) {
    // Task-shaped, so older versions and the PC app still read the file (they show it as a task for today).
    return { Id: s.Id, Title: s.Title, Notes: s.Notes, Date: key(today()), Time: '', Priority: s.Priority, Done: false,
             Created: s.Created, Category: s.Category, Someday: true, MaybeBy: s.MaybeBy, Order: s.Order, Emoji: s.Emoji, Photo: s.Photo };
  }
  function dnExport(d) {
    return { Id: d.Id, Title: d.Title, Notes: '', Date: d.Done, Time: '', Priority: 1, Done: true, Created: 0,
             Category: d.Category, Someday: true, MaybeBy: '' };
  }
  // A plain dropdown (this month and the next four years). Phone month pickers are unreliable, a select always works.
  function monthSelect(id, cur) {
    var t = today(), y = t.getFullYear(), m = t.getMonth(), opts = [];
    for (var i = 0; i < 48; i++) {
      var yy = y + Math.floor((m + i) / 12), mm = (m + i) % 12;
      opts.push(yy + '-' + pad(mm + 1));
    }
    if (cur && opts.indexOf(cur) < 0) opts.unshift(cur);   // an older month that is already saved
    return '<select class="field" id="' + id + '" aria-label="Maybe by month"><option value="">Any time</option>' +
      opts.map(function (v) { return '<option value="' + v + '">' + MON[+v.slice(5, 7) - 1] + ' ' + v.slice(0, 4) + '</option>'; }).join('') + '</select>';
  }
  function monthLabel(m) { return MON[+m.slice(5, 7) - 1] + ' ' + m.slice(0, 4); }
  // "Maybe by" ideas first (soonest first), then the rest in their own order (drag to change it), then the order they were added.
  function sdSort(a, b) {
    if (a.MaybeBy && b.MaybeBy && a.MaybeBy !== b.MaybeBy) return a.MaybeBy < b.MaybeBy ? -1 : 1;
    if (a.MaybeBy && !b.MaybeBy) return -1;
    if (!a.MaybeBy && b.MaybeBy) return 1;
    return (a.Order - b.Order) || (a.Created - b.Created);
  }
  var sdDraft = { Category: 'general' };
  function sdFoldList() { try { var a = JSON.parse(lsGet(SDFOLD) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
  function sdFoldToggle(k) {
    var a = sdFoldList(), i = a.indexOf(k);
    if (i >= 0) a.splice(i, 1); else a.push(k);
    lsSet(SDFOLD, JSON.stringify(a));
  }

  // Finishing an idea straight from the list: pay XP once, but never a perfect-day bonus.
  function somedayPay(it) {
    var out = { xp: 0, levelUp: 0, badges: [] };
    var k = 'someday|' + it.Id;
    if (!game || game.paid[k]) return out;
    game.paid[k] = 1;
    var keys = Object.keys(game.paid);
    if (keys.length > 1500) keys.slice(0, keys.length - 1500).forEach(function (x) { delete game.paid[x]; });
    var before = levelOf(game.xp), gain = 5 + 5 * Math.max(0, Math.min(2, +it.Priority || 0));
    game.total++;
    if (it.Priority === 2) game.high++;
    game.xp += gain; out.xp = gain;
    var after = levelOf(game.xp);
    if (after > before) out.levelUp = after;
    var day = tasksOn(key(today())).filter(function (x) { return x.Done; }).length, now = new Date();
    out.badges = checkBadges(gameStats(day, now.getHours(), now.getDay()), false);
    saveGame();
    return out;
  }
  function sdDoneAdd(it) {
    somedayDone.push(normDone({ Id: it.Id, Title: it.Title, Category: it.Category, Done: key(today()) }));
    saveSdDone();
  }

  // Planning an idea onto a day: used by "Do it on…", the plan sheet and swipe right.
  function sdPlanTo(it, dk) {
    var t = normalize({ Title: it.Title, Category: it.Category, Priority: it.Priority, Date: dk, Notes: it.Notes, Emoji: it.Emoji, Photo: it.Photo });
    tasks.push(t);
    someday = someday.filter(function (x) { return x.Id !== it.Id; });
    saveSomeday(); save();
    setView(parseKey(dk));
    say('Planned for ' + friendly(parseKey(dk)) + ' 📅', function () {
      tasks = tasks.filter(function (x) { return x.Id !== t.Id; });
      someday.push(it); saveSomeday(); save(); render();
      say('Back in Someday ↩️');
    });
  }
  // Swipe left: delete with Undo.
  function sdRemove(id) {
    var it = sdFind(id); if (!it) return;
    someday = someday.filter(function (x) { return x.Id !== id; }); saveSomeday();
    if ($('sdTitle')) somedaySheet('', true);
    say('Deleted “' + truncate(tidy(it.Title), 22) + '”', function () {
      someday.push(it); saveSomeday();
      if ($('sdTitle')) somedaySheet('Restored ↩️', true); else say('Restored ↩️');
    });
  }

  function somedaySheet(msg, keepScroll) {
    var sh = $('sheet');
    var prevTop = keepScroll ? sh.scrollTop : 0;
    var keep = keepScroll && $('sdTitle') ? { t: $('sdTitle').value, m: $('sdMonth').value, c: $('sdCat').value } : null;
    var doneOpen = keepScroll && $('sdDoneDet') ? $('sdDoneDet').open : false;
    var folded = sdFoldList();
    var present = CATS.filter(function (c) { return someday.some(function (x) { return x.Category === c.key; }); });
    if (sdChip && !present.some(function (c) { return c.key === sdChip; })) sdChip = '';
    var chips = present.length > 1 ? '<div class="seg sd-chips"><button type="button" data-c=""' + (sdChip ? '' : ' class="on"') + '>All · ' + someday.length + '</button>' +
      present.map(function (c) {
        var n = someday.filter(function (x) { return x.Category === c.key; }).length;
        return '<button type="button" data-c="' + c.key + '" style="--sc:' + c.color + '"' + (sdChip === c.key ? ' class="on"' : '') + '>' + c.emoji + ' ' + c.name + ' · ' + n + '</button>';
      }).join('') + '</div>' : '';
    var groups = CATS.filter(function (c) { return !sdChip || c.key === sdChip; }).map(function (c) {
      var items = someday.filter(function (x) { return x.Category === c.key; }).sort(sdSort);
      if (!items.length) return '';
      var shut = folded.indexOf(c.key) >= 0;
      return '<div class="sd-group">' +
        '<button type="button" class="section-h sd-head" data-fold="' + c.key + '" aria-expanded="' + (shut ? 'false' : 'true') + '">' +
          (shut ? '▸ ' : '▾ ') + c.emoji + ' ' + c.name + ' · ' + items.length + '</button>' +
        (shut ? '' : items.map(function (x) {
          var meta = [], free = !x.MaybeBy;
          if (x.Priority !== 1) meta.push(PRIOS[x.Priority].emoji + ' ' + PRIOS[x.Priority].name);
          if (x.MaybeBy) meta.push('🗓️ maybe by ' + monthLabel(x.MaybeBy));
          var links = actPills(x);
          if (x.Notes && !links) meta.push('📝 note');
          return '<div class="sd-item' + (free ? ' sd-free' : '') + '" data-id="' + x.Id + '" style="--cc:' + c.color + '">' +
            '<button type="button" class="check" data-id="' + x.Id + '" data-a="done" aria-label="Mark done"></button>' +
            '<div class="sd-body" data-id="' + x.Id + '" data-a="edit"><div class="t-title">' + picMini(x) + ' ' + esc(tidy(x.Title)) + '</div>' +
              (meta.length ? '<div class="muted sd-sub">' + esc(meta.join(' · ')) + '</div>' : '') + (links ? '<div class="t-meta">' + links + '</div>' : '') + '</div>' +
            (free ? '<span class="sd-grip" title="Drag to reorder" aria-label="Drag to reorder">⋮⋮</span>' : '') +
            '<button type="button" class="btn soft small sd-go" data-id="' + x.Id + '" data-a="plan">Do it on…</button></div>';
        }).join(''));
    }).join('');
    var doneHtml = somedayDone.length ? '<details class="sd-done" id="sdDoneDet"' + (doneOpen ? ' open' : '') + '><summary>✅ Dreams done · ' + somedayDone.length + '</summary>' +
      somedayDone.slice().reverse().slice(0, 30).map(function (d) {
        return '<div class="sd-donerow">' + cat(d.Category).emoji + ' ' + esc(tidy(d.Title)) + ' <span class="muted">· ' + esc(friendly(parseKey(d.Done))) + '</span></div>';
      }).join('') + '</details>' : '';
    var html = '<h2>💭 Someday</h2>' +
      '<p class="muted">Things you’ll do one day. They stay out of your daily plan until you pick a day.</p>' +
      '<div class="sd-msg" id="sdMsg"' + (msg ? '' : ' hidden') + '>' + esc(msg || '') + '</div>' +
      '<input class="field" id="sdTitle" maxlength="500" placeholder="Add something for one day…" aria-label="New idea">' +
      '<div class="row sd-add"><label class="sd-lab">Category<select class="field" id="sdCat">' +
        CATS.map(function (c) { return '<option value="' + c.key + '">' + c.emoji + ' ' + c.name + '</option>'; }).join('') + '</select></label>' +
        '<label class="sd-lab">Maybe by (optional)' + monthSelect('sdMonth', keep ? keep.m : '') + '</label></div>' +
      '<button type="button" class="btn primary cal-btn" id="sdAdd">Add to Someday</button>' +
      chips +
      (groups || '<p class="muted sd-empty">Nothing here yet. Add something you’d love to do one day.</p>') +
      doneHtml;
    openSheet(html, function (s) {
      if (keep) { $('sdTitle').value = keep.t; $('sdMonth').value = keep.m; }
      $('sdCat').value = keep ? keep.c : sdDraft.Category;
      $('sdCat').onchange = function () { sdDraft.Category = this.value; };
      function add() {
        var title = $('sdTitle').value.trim();
        if (!title) { $('sdTitle').focus(); return; }
        someday.push(normSomeday({ Title: title, Category: $('sdCat').value, MaybeBy: $('sdMonth').value, Order: nextOrder() }));
        saveSomeday();
        somedaySheet('Added to Someday ✨', false);
      }
      $('sdAdd').onclick = add;
      $('sdTitle').onkeydown = function (e) { if (e.key === 'Enter') { e.preventDefault(); add(); } };
      s.querySelectorAll('.sd-chips button').forEach(function (b) {
        b.onclick = function () { sdChip = b.dataset.c; somedaySheet('', true); };
      });
      s.querySelectorAll('[data-fold]').forEach(function (b) {
        b.onclick = function () { sdFoldToggle(b.dataset.fold); somedaySheet('', true); };
      });
      s.querySelectorAll('.sd-item [data-a]').forEach(function (b) {
        b.onclick = function (e) {
          if (Date.now() - sdSwipeAt < 400) { e.preventDefault(); return; }   // a swipe is not a tap
          if (e.target.closest('a')) return;   // a link in the notes
          var id = b.dataset.id, a = b.dataset.a;
          if (a === 'edit') somedayEditSheet(id);
          else if (a === 'plan') somedayPlanSheet(id);
          else if (a === 'done') somedayTick(id, b);
        };
      });
      s.querySelectorAll('.sd-grip').forEach(function (g) {
        g.addEventListener('pointerdown', function (e) { sdDrag(g, e); });
      });
      if (prevTop) s.scrollTop = prevTop;
    }, 'someday');
  }

  // Drag the grip up or down to move an idea within its category (only ideas without a "maybe by" month).
  function sdDrag(g, e) {
    var item = g.closest('.sd-item'), list = item.parentNode;
    var free = Array.prototype.slice.call(list.querySelectorAll('.sd-free'));
    var others = free.filter(function (x) { return x !== item; });
    var from = free.indexOf(item), to = from, y0 = e.clientY, moved = false;
    var r0 = item.getBoundingClientRect(), c0 = r0.top + r0.height / 2;
    try { g.setPointerCapture(e.pointerId); } catch (err) {}
    item.classList.add('sd-lift');
    function move(ev) {
      var dy = ev.clientY - y0;
      if (Math.abs(dy) > 3) moved = true;
      item.style.transform = 'translateY(' + dy + 'px)';
      var c = c0 + dy, j = 0;
      others.forEach(function (x) { var r = x.getBoundingClientRect(); if (r.top + r.height / 2 < c) j++; });
      to = j;
    }
    function up(ev) {
      g.removeEventListener('pointermove', move);
      g.removeEventListener('pointerup', up);
      g.removeEventListener('pointercancel', up);
      item.classList.remove('sd-lift');
      item.style.transform = '';
      if (ev.type === 'pointercancel' || !moved || to === from) return;
      var order = others.slice();
      order.splice(to, 0, item);
      order.forEach(function (el, k) { var it = sdFind(el.dataset.id); if (it) it.Order = k + 1; });
      saveSomeday();
      somedaySheet('', true);
    }
    g.addEventListener('pointermove', move);
    g.addEventListener('pointerup', up);
    g.addEventListener('pointercancel', up);
  }

  // Swiping rows sideways, shared by the task list and the Someday list. The row follows the finger and uncovers a
  // coloured strip that names the action. A long enough drag or a quick flick does it; anything less springs back.
  //   rowOf(event) -> the row or null, actionOf(row, dx) -> { cls, e, t } or null, run(id, cls, row), swiped() after any sideways drag
  function flickSpeed(trail) {   // px per ms over the last moments, so a finger that stopped before lifting is not a flick
    var now = Date.now(), last = trail[trail.length - 1], p = trail.filter(function (q) { return now - q.t < 120; })[0];
    return p && last !== p ? (last.x - p.x) / Math.max(8, now - p.t) : 0;
  }
  function swipeRows(root, rowOf, actionOf, run, swiped) {
    var row = null, bg = null, act = null, sx = 0, sy = 0, dx = 0, dir = null, trail = [], LIMIT = 80;
    function letGo() {
      var c = row, b = bg; row = null; bg = null;
      if (!c) return;
      c.style.transition = 'transform .32s cubic-bezier(.32,.72,0,1)'; c.style.transform = '';
      if (b) b.classList.add('off');
      setTimeout(function () { if (c !== row) c.style.transition = ''; if (b) b.remove(); }, 340);
    }
    root.addEventListener('touchstart', function (e) {
      letGo();
      row = e.touches.length === 1 ? rowOf(e) : null;
      sx = e.touches[0].clientX; sy = e.touches[0].clientY; dx = 0; dir = null; act = null; trail = [{ x: sx, t: Date.now() }];
    }, { passive: true });
    root.addEventListener('touchmove', function (e) {
      if (!row) return;
      if (pinDrag) { row = null; return; }   // a pinned task is being moved, not swiped
      var x = e.touches[0].clientX, ddx = x - sx, ddy = e.touches[0].clientY - sy;
      if (dir === null) {
        if (Math.abs(ddx) < 10 && Math.abs(ddy) < 10) return;
        dir = Math.abs(ddx) > Math.abs(ddy) * 1.4 ? 'h' : 'v';
      }
      if (dir !== 'h') { row = null; return; }   // a scroll: leave it alone
      trail.push({ x: x, t: Date.now() }); if (trail.length > 12) trail.shift();
      act = actionOf(row, ddx);
      var far = Math.abs(ddx) - 100;   // past the point where it counts it gets heavier instead of hitting a wall
      dx = act ? (far > 0 ? (ddx < 0 ? -1 : 1) * (100 + 70 * far / (far + 110)) : ddx) : Math.max(-24, Math.min(24, ddx * .25));   // nothing to do that way: it barely gives
      if (!bg) {
        bg = document.createElement('div'); bg.setAttribute('aria-hidden', 'true');
        bg.style.cssText = 'left:' + row.offsetLeft + 'px;top:' + row.offsetTop + 'px;width:' + row.offsetWidth + 'px;height:' + row.offsetHeight + 'px';
        row.parentNode.insertBefore(bg, row);
      }
      var cls = 'swipe-bg' + (act ? ' ' + act.cls + (dx > 0 ? ' right' : '') + (Math.abs(dx) >= LIMIT ? ' ready' : '') : '');
      if (bg.className !== cls) { bg.className = cls; bg.innerHTML = act ? '<span><i>' + act.e + '</i>' + act.t + '</span>' : ''; }
      row.style.transition = 'none';
      row.style.transform = 'translateX(' + dx + 'px)';
    }, { passive: true });
    root.addEventListener('touchend', function () {
      var c = row; if (!c) return;
      if (dir !== 'h') { row = null; return; }
      swiped();
      var v = flickSpeed(trail), flick = Math.abs(dx) > 28 && Math.abs(v) > .35 && (v > 0) === (dx > 0);
      var go = act && (flick || (Math.abs(dx) >= LIMIT && !(Math.abs(v) > .35 && (v > 0) !== (dx > 0))));   // flicking back cancels
      letGo();
      if (go) run(c.dataset.id, act.cls, c);
    }, { passive: true });
    root.addEventListener('touchcancel', letGo, { passive: true });
  }

  // Swipe an idea: right = plan it for today, left = delete (with Undo). The sheet's drag-to-close ignores these rows.
  swipeRows($('sheet'), function (e) { return $('sdTitle') && !e.target.closest('.sd-grip') ? e.target.closest('.sd-item') : null; }, function (c, dx) {
    return dx > 0 ? { cls: 'pin', e: '☀️', t: 'Today' } : { cls: 'del', e: '🗑️', t: 'Delete' };
  }, function (id, act) {
    if (act === 'del') { sdRemove(id); return; }
    var it = sdFind(id); if (it) { closeSheet(); sdPlanTo(it, key(today())); }
  }, function () { sdSwipeAt = Date.now(); });

  function somedayTick(id, el) {
    var it = sdFind(id); if (!it) return;
    someday = someday.filter(function (x) { return x.Id !== id; });
    saveSomeday(); sdDoneAdd(it);
    var g = somedayPay(it), special = gameText(g);
    el.classList.add('bump'); sparkle(el, 16);
    if (navigator.vibrate) navigator.vibrate(12);
    celebrate(g);
    render();
    setTimeout(function () { somedaySheet('✅ ' + (special ? special : pick(CHEERS)) + xpTag(g), true); }, 320);
  }

  function somedayPlanSheet(id) {
    var it = sdFind(id); if (!it) { somedaySheet(); return; }
    var tk = key(today()), tmk = key(addDays(today(), 1));
    var html = '<h2>📅 Do it on…</h2><p class="muted"><b>' + esc(tidy(it.Title)) + '</b></p>' +
      '<div class="seg"><button type="button" data-v="' + tk + '">☀️ Today</button>' +
        '<button type="button" data-v="' + tmk + '">🌅 Tomorrow</button></div>' +
      '<h3>Or pick a day</h3><input class="field" type="date" id="sdDate" min="' + tk + '" value="' + tmk + '" aria-label="Day">' +
      '<div class="sheet-actions"><button type="button" class="btn soft" id="sdpBack">‹ Back</button>' +
        '<button type="button" class="btn primary" id="sdpGo">Add to that day</button></div>';
    openSheet(html, function (s) {
      function plan(dk) {
        if (!validDate(dk)) { $('sdDate').focus(); return; }
        closeSheet();
        sdPlanTo(it, dk);
      }
      s.querySelectorAll('.seg button').forEach(function (b) { b.onclick = function () { plan(b.dataset.v); }; });
      $('sdpGo').onclick = function () { plan($('sdDate').value); };
      $('sdpBack').onclick = function () { somedaySheet(); };
    });
  }

  function somedayEditSheet(id) {
    var it = sdFind(id); if (!it) { somedaySheet(); return; }
    var d = { Category: it.Category, Priority: it.Priority };
    var html = '<h2>Edit idea</h2>' +
      '<input class="field" id="sdeTitle" maxlength="500" value="' + esc(it.Title) + '" aria-label="Title">' +
      '<h3>Category</h3><div class="seg" id="sdeCat">' +
        CATS.map(function (c) { return '<button type="button" data-v="' + c.key + '" style="--sc:' + c.color + '">' + c.emoji + ' ' + c.name + '</button>'; }).join('') + '</div>' +
      '<h3>Priority</h3><div class="seg" id="sdePrio">' +
        PRIOS.map(function (p, i) { return '<button type="button" data-v="' + i + '" style="--sc:' + p.color + '">' + p.emoji + ' ' + p.name + '</button>'; }).join('') + '</div>' +
      '<h3>Maybe by (optional)</h3>' + monthSelect('sdeMonth', it.MaybeBy) +
      '<h3>Notes</h3><textarea class="field" id="sdeNotes" placeholder="Anything to remember?">' + esc(it.Notes) + '</textarea>' +
      '<div class="sheet-actions"><button type="button" class="btn danger" id="sdeDel" aria-label="Delete">🗑️</button>' +
        '<button type="button" class="btn soft" id="sdeCancel">Cancel</button>' +
        '<button type="button" class="btn primary" id="sdeSave">Save</button></div>';
    openSheet(html, function (s) {
      function sync() {
        s.querySelectorAll('#sdeCat button').forEach(function (b) { b.classList.toggle('on', b.dataset.v === d.Category); });
        s.querySelectorAll('#sdePrio button').forEach(function (b) { b.classList.toggle('on', +b.dataset.v === d.Priority); });
      }
      $('sdeMonth').value = it.MaybeBy; noteLinks($('sdeNotes'));
      s.querySelectorAll('#sdeCat button').forEach(function (b) { b.onclick = function () { d.Category = b.dataset.v; sync(); }; });
      s.querySelectorAll('#sdePrio button').forEach(function (b) { b.onclick = function () { d.Priority = +b.dataset.v; sync(); }; });
      $('sdeCancel').onclick = function () { somedaySheet(); };
      var armed = false, armTimer = null;
      $('sdeDel').onclick = function () {
        var b = this;
        if (!armed) {
          armed = true; b.textContent = '🗑️ Tap again to delete';
          armTimer = setTimeout(function () { armed = false; b.textContent = '🗑️'; }, 3000);
          return;
        }
        clearTimeout(armTimer);
        someday = someday.filter(function (x) { return x.Id !== it.Id; });
        saveSomeday(); somedaySheet('Removed 🗑️');
      };
      $('sdeSave').onclick = function () {
        var title = $('sdeTitle').value.trim();
        if (!title) { $('sdeTitle').focus(); return; }
        var month = $('sdeMonth').value;
        // Taken off "maybe by": it joins the bottom of its category's own order.
        var order = (it.MaybeBy && !month) ? nextOrder() : it.Order;
        var n = normSomeday({ Id: it.Id, Title: title, Category: d.Category, Priority: d.Priority, MaybeBy: month,
          Notes: $('sdeNotes').value.replace(/\s+$/, ''), Order: order, Created: it.Created, Emoji: it.Emoji, Photo: it.Photo });
        Object.assign(it, n); saveSomeday();
        somedaySheet('Saved ✨');
      };
      sync();
    });
  }

  // Typed or spoken "someday learn guitar" / "one day learn guitar in march": goes straight to Someday.
  var SD_MON = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  var SD_MONTHS = 'january february march april may june july august september october november december'.split(' ');
  function somedayIntent(text) {
    var m = /^(?:someday|some day|one day)\b[\s,:;.\-–]*(.+)$/i.exec(String(text || '').trim());
    if (!m) return null;
    var rest = m[1].replace(/^to\s+/i, '').trim(), maybe = '';
    var mm = /\s+(?:by|in)\s+([a-z]{3,9})(?:\s+(\d{4}))?$/i.exec(rest);
    if (mm) {
      var mi = SD_MON.indexOf(mm[1].slice(0, 3).toLowerCase());
      if (mi >= 0 && SD_MONTHS.some(function (f) { return f.indexOf(mm[1].toLowerCase()) === 0; })) {
        var t = today(), y = mm[2] ? +mm[2] : (mi < t.getMonth() ? t.getFullYear() + 1 : t.getFullYear());
        maybe = y + '-' + pad(mi + 1);
        rest = rest.slice(0, mm.index).trim();
      }
    }
    return rest ? { title: rest, maybe: maybe } : null;
  }
  function addSomedayFromText(si) {
    var it = normSomeday({ Title: si.title, Category: guessCat(si.title) || 'general', MaybeBy: si.maybe, Order: nextOrder() });
    someday.push(it); saveSomeday();
    say('Saved for someday ✨ ' + truncate(tidy(it.Title), 30) + (it.MaybeBy ? ' · maybe by ' + monthLabel(it.MaybeBy) : ''), function () {
      someday = someday.filter(function (x) { return x.Id !== it.Id; }); saveSomeday(); say('Undone ↩️');
    });
  }

  // ---------- Settings menu: a short list with categories; the less-used settings live in small grouped sheets ----------
  function langName() {
    var cur = lsGet(LANG) || '';
    return (LANGS.filter(function (l) { return l[0] === cur; })[0] || LANGS[0])[1];
  }
  // One menu row: [id, emoji, label, small text on the right]
  function mi(a) {
    switch (a) {
      case 'palette': return [a, '🎨', 'Themes and text size', paletteObj().n + ' · ' + (savedTheme() === 'dark' ? 'Dark' : savedTheme() === 'light' ? 'Light' : 'Auto')];
      case 'search': return [a, '🔍', 'Search', 'Tasks, notes, ideas'];
      case 'plan': return [a, '🌅', 'Plan tomorrow', 'One by one'];
      case 'basket': return [a, '🧺', 'Basket Joy', basketCode() ? 'Connected' : 'Not connected'];
      case 'move': return [a, '➡️', 'Move unfinished to tomorrow', ''];
      case 'trash': return [a, '♻️', 'Recently removed', trashCount() ? trashCount() + (trashCount() === 1 ? ' task' : ' tasks') : 'Get tasks back'];
      case 'recap': return [a, '📊', 'Weekly recap', 'See your week'];
      case 'monthly': return [a, '🗓️', 'Monthly recap', 'As a picture'];
      case 'smart': return [a, '✨', 'Smart add (AI)', smartOn() ? 'On' : 'Off'];
      case 'reminders': return [a, '🔔', 'Reminders', 'Alarm ' + (alarmOn ? 'on' : 'off') + ' · Alerts ' + (pushOn ? 'on' : 'off')];
      case 'backup': return [a, '📦', 'Backup', 'Export · Import'];
      case 'more': return [a, '⚙️', 'More settings', 'Name, voice, tour'];
      case 'alarm': return [a, alarmOn ? '🔔' : '🔕', 'In-app alarm', alarmOn ? 'On' : 'Off'];
      case 'push': return [a, pushOn ? '🔔' : '🔕', 'Alerts when closed', pushOn ? 'On' : 'Off'];
      case 'brief': return [a, '☀️', 'Morning briefing', lsGet(BRIEF) ? timeDisp(lsGet(BRIEF)) : briefOnOpen() ? 'On opening' : 'Off'];
      case 'wrap': return [a, '🌙', 'Evening wrap-up', lsGet(WRAP) ? timeDisp(lsGet(WRAP)) : 'Off'];
      case 'sound': return [a, '🎵', 'Alarm sound', chimeNow().n];
      case 'export': return [a, '📤', 'Export', 'Code, link or file'];
      case 'import': return [a, '📥', 'Import', 'Paste a code or pick a file'];
      case 'name': return [a, '👋', 'Your name', myName() || 'Not set'];
      case 'lang': return [a, '🎙️', 'Voice language', langName()];
      case 'weekend': return [a, '🎉', 'Weekend days', weekendName()];
      case 'tour': return [a, '🧭', 'Welcome tour', 'See the basics'];
      case 'update': return [a, '🔄', 'Check for updates', 'Get the latest'];
    }
    return [a, '', a, ''];
  }
  function optRow(a) {
    var it = mi(a);
    return '<button type="button" class="opt" data-a="' + it[0] + '"><span class="oe">' + it[1] + '</span><span class="ol">' + it[2] + (a === 'palette' && newThemePending() ? ' <span class="pal-new inline">New</span>' : '') + '</span><span class="os">' + it[3] + '</span></button>';
  }
  function optSection(title, acts) {
    return '<div class="section-h">' + title + '</div><div class="opt-group">' + acts.map(optRow).join('') + '</div>';
  }
  function bindOpts(s) {
    s.querySelectorAll('.opt').forEach(function (b) { b.onclick = function () { runAct(b.dataset.a); }; });
  }
  // A small grouped sheet with a way back to Settings.
  function groupSheet(title, intro, acts) {
    var html = '<h2>' + title + '</h2>' + (intro ? '<p class="muted">' + intro + '</p>' : '') +
      '<div class="opts"><div class="opt-group">' + acts.map(optRow).join('') + '</div></div>' +
      '<div class="sheet-actions"><button type="button" class="btn soft" id="subBack">‹ Settings</button></div>';
    openSheet(html, function (s) { bindOpts(s); $('subBack').onclick = menuSheet; });
  }

  // ---------- Search: tasks (every day), Someday ideas and Dreams done ----------
  function searchSheet() {
    var html = '<h2>🔍 Search</h2>' +
      '<input class="field" id="srQ" type="search" maxlength="100" placeholder="Search tasks, notes and ideas" aria-label="Search" autocomplete="off" autocapitalize="off">' +
      '<div id="srOut"></div>' +
      '<div class="sheet-actions"><button type="button" class="btn soft" id="srBack">‹ Settings</button></div>';
    openSheet(html, function (s) {
      var q = $('srQ'), out = $('srOut'), hits = [];
      function has(it, w) { return ((it.Title || '') + ' ' + (it.Notes || '')).toLowerCase().indexOf(w) >= 0; }
      function row(h, i) {
        return '<button type="button" class="sr-row" data-i="' + i + '" style="--cc:' + h.color + '"><span class="sr-t">' + h.emoji + ' ' + esc(h.title) + '</span><span class="sr-s">' + esc(h.sub) + '</span></button>';
      }
      function run() {
        var w = q.value.trim().toLowerCase();
        hits = [];
        if (!w) { out.innerHTML = '<p class="muted sd-empty">Type to search every day, your Someday ideas and Dreams done.</p>'; return; }
        var open = tasks.filter(function (t) { return !t.Done && has(t, w); }).sort(function (a, b) { return a.Date < b.Date ? -1 : a.Date > b.Date ? 1 : 0; });
        var done = tasks.filter(function (t) { return t.Done && has(t, w); }).sort(function (a, b) { return a.Date < b.Date ? 1 : a.Date > b.Date ? -1 : 0; });
        var parts = [];
        function addGroup(title, list, build) {
          if (!list.length) return;
          var shown = list.slice(0, 25), html2 = '<div class="section-h">' + title + ' · ' + list.length + '</div>';
          shown.forEach(function (it) { var h = build(it); hits.push(h); html2 += row(h, hits.length - 1); });
          if (list.length > shown.length) html2 += '<p class="muted">…and ' + (list.length - shown.length) + ' more. Type more letters to narrow it down.</p>';
          parts.push(html2);
        }
        function taskHit(t) {
          var c = cat(t.Category);
          return { emoji: t.Done ? '✅' : c.emoji, color: c.color, title: t.Title, sub: friendly(parseKey(t.Date)) + (t.Time ? ' · ' + timeDisp(t.Time) : ''), open: function () { editSheet(t.Id); } };
        }
        addGroup('Tasks', open, taskHit);
        addGroup('Done tasks', done, taskHit);
        addGroup('Someday', someday.filter(function (it) { return has(it, w); }), function (it) {
          var c = cat(it.Category);
          return { emoji: c.emoji, color: c.color, title: it.Title, sub: it.MaybeBy ? 'Maybe by ' + monthLabel(it.MaybeBy) : 'Someday', open: function () { somedayEditSheet(it.Id); } };
        });
        addGroup('Dreams done', somedayDone.filter(function (it) { return has(it, w); }), function (it) {
          var c = cat(it.Category);
          return { emoji: '🏆', color: c.color, title: it.Title, sub: 'Done ' + friendly(parseKey(it.Done)), open: null };
        });
        out.innerHTML = parts.length ? parts.join('') : '<p class="muted sd-empty">Nothing found for “' + esc(q.value.trim()) + '”.</p>';
        out.querySelectorAll('.sr-row').forEach(function (b) {
          b.onclick = function () { var h = hits[+b.dataset.i]; if (h && h.open) h.open(); };
        });
      }
      q.oninput = run;
      $('srBack').onclick = menuSheet;
      run();
      setTimeout(function () { try { q.focus(); } catch (e) {} }, 350);
    });
  }

  // ---------- Coming up: every unfinished task from today onward ----------
  // A repeating task is shown once (its next day), with a note, so it doesn't flood the list.
  function upcomingList() {
    var tk = key(today()), seen = {};
    return tasks.filter(function (t) { return !t.Done && t.Date >= tk; })
      .sort(function (a, b) {
        if (a.Date !== b.Date) return a.Date < b.Date ? -1 : 1;
        var at = a.Time || '99:99', bt = b.Time || '99:99';
        return at < bt ? -1 : at > bt ? 1 : 0;
      })
      .filter(function (t) {
        if (!t.Series) return true;
        if (seen[t.Series]) return false;
        seen[t.Series] = true; return true;
      });
  }
  function upcomingSheet() {
    var list = upcomingList(), tk = key(today());
    var html = '<h2>🗓️ Coming up</h2>';
    if (!list.length) {
      html += '<p class="muted sd-empty">Nothing planned yet. Add a task for another day and it will show up here.</p>';
    } else {
      var shown = list.slice(0, 150), last = '';
      html += '<p class="muted">' + list.length + (list.length === 1 ? ' task' : ' tasks') + ' planned from today. Tap a day to open it, or a task to edit it.</p>';
      shown.forEach(function (t, i) {
        if (t.Date !== last) {
          last = t.Date;
          html += '<button type="button" class="section-h late-day" data-d="' + t.Date + '">' + esc(friendly(parseKey(t.Date))) + ' ›</button>';
        }
        var c = cat(t.Category), bits = [];
        if (t.Time) bits.push(timeDisp(t.Time));
        if (t.Repeat && REPEAT[t.Repeat]) bits.push('🔁 ' + REPEAT[t.Repeat].name);
        html += '<button type="button" class="sr-row" data-id="' + esc(String(t.Id)) + '" style="--cc:' + c.color + '"><span class="sr-t">' + picMini(t) + ' ' + esc(tidy(t.Title)) + '</span>' +
          (bits.length ? '<span class="sr-s">' + esc(bits.join(' · ')) + '</span>' : '') + '</button>';
      });
      if (list.length > shown.length) html += '<p class="muted">…and ' + (list.length - shown.length) + ' more further ahead.</p>';
    }
    openSheet(html, function (s) {
      s.querySelectorAll('.late-day').forEach(function (b) {
        b.onclick = function () { var d = b.dataset.d; closeSheet(); setView(parseKey(d)); };
      });
      s.querySelectorAll('.sr-row').forEach(function (b) {
        b.onclick = function () { editSheet(b.dataset.id); };
      });
    }, 'upcoming');
  }

  function menuSheet() {
    var html = '<h2>⚙️ Settings</h2><div class="opts">' +
      optSection('Appearance', ['palette']) +
      optSection('Tasks', ['search', 'plan', 'move', 'trash']) +
      optSection('Your progress', ['recap', 'monthly']) +
      optSection('Preferences', ['smart', 'reminders', 'basket', 'update', 'more']) +
      optSection('Backup &amp; move to another phone', ['export', 'import']) +
      '</div><p class="muted">Smart add sends only the sentence you typed or said to the Daily Joy server, which turns it into tasks. Turn it off to use the built-in parser only.</p>';
    openSheet(html, bindOpts);
  }

  function runAct(a) {
    // rows that open another sheet swap it in place
    if (a === 'palette') { paletteSheet(); return; }
    if (a === 'trash') { trashSheet(); return; }
    if (a === 'search') { searchSheet(); return; }
    if (a === 'plan') { planSheet(); return; }
    if (a === 'basket') { basketConnect(); return; }
    if (a === 'reminders') { groupSheet('🔔 Reminders', '', ['alarm', 'sound', 'push', 'brief', 'wrap']); return; }
    if (a === 'backup') { groupSheet('📦 Backup', 'Your tasks are saved on this device only. Use Export and Import to move them to another phone or to the Daily Joy PC app (its file is <b>%APPDATA%\\DailyTasks\\tasks.json</b>).', ['export', 'import']); return; }
    if (a === 'more') { groupSheet('⚙️ More settings', '', ['name', 'lang', 'weekend', 'tour']); return; }
    if (a === 'update') {
      closeSheet();
      if (!swReg || navigator.onLine === false) { say(navigator.onLine === false ? 'No internet connection 📶' : 'Updates are checked when the app is installed from the web'); return; }
      say('Checking for updates… 🔄');
      swReg.update().then(function () {
        setTimeout(function () {
          if (!$('updateBar').hidden) return;   // the "new version is ready" bar already popped up
          say(updateWait || swReg.installing || swReg.waiting ? 'New version found, getting it… ✨' : 'You have the latest version ✅');
        }, 1500);
      }).catch(function () { say('Could not check right now, try again later'); });
      return;
    }
    if (a === 'import') { importSheet(); return; }
    if (a === 'push') { if (pushOn) disablePush(); else enablePush(); closeSheet(); return; } // permission prompt must be inside the tap
    if (a === 'sound') { chimeSheet(); return; }
    closeSheet();
    setTimeout(function () {
      if (a === 'move') moveUnfinished();
      else if (a === 'alarm') {
        alarmOn = !alarmOn;
        try { localStorage.setItem(ALARM, alarmOn ? '1' : '0'); } catch (e) {}
        unlockAudio();
        say(alarmOn ? 'In-app alarm on 🔔' : 'In-app alarm off 🔕');
        if (alarmOn) checkAlarms();
      }
      else if (a === 'export') exportSheet();
      else if (a === 'lang') langSheet();
      else if (a === 'weekend') weekendSheet();
      else if (a === 'name') nameSheet();
      else if (a === 'tour') welcomeSheet();
      else if (a === 'brief' || a === 'wrap') timeSheet(a);
      else if (a === 'recap') recapSheet();
      else if (a === 'monthly') monthSheet();
      else if (a === 'smart') {
        lsSet(SMART, smartOn() ? '0' : '1'); smartDown = false;
        say(smartOn() ? 'Smart add on ✨ (AI understands whole sentences)' : 'Smart add off · using the built-in parser');
      }
    }, 350);
  }

  // After an edit: keep the series recipe and the not-yet-done future ones in step with this task.
  // `from` is the day the task was on before the edit: when it moved later, the ones in between still count as coming ones.
  function applyRepeatEdit(t, rule, from) {
    var sid = t.Series, s = sid && series[sid];
    from = from && from < t.Date ? from : t.Date;
    function dropFuture() { tasks = tasks.filter(function (x) { return x === t || x.Series !== sid || x.Done || x.Date <= from; }); }
    if (sid && !rule) {                       // repeat turned off: this stays as a one-off
      dropFuture(); delete series[sid]; t.Series = ''; t.Repeat = ''; return;
    }
    if (!sid && rule) { startSeries(t, rule); fillRepeats(); return; }   // new repeat
    if (!sid) return;
    if (!s) {   // the repeat was stopped and this one was kept: it only starts again when a different repeat is picked
      if (rule !== t.Repeat) { startSeries(t, rule); fillRepeats(); }
      return;
    }
    var ruleChanged = rule !== s.Rule;
    s.Title = t.Title; s.Notes = t.Notes; s.Time = t.Time; s.Priority = t.Priority; s.Category = t.Category; s.Nag = t.Nag; s.Emoji = t.Emoji; s.Photo = t.Photo;
    if (ruleChanged) {                        // new pattern: rebuild everything after this one
      dropFuture(); s.Rule = rule; s.Anchor = t.Date; s.Through = t.Date; t.Repeat = rule;
      // The earlier ones of this repeat show the new pattern too, so editing one of them later doesn't switch the repeat back.
      tasks.forEach(function (x) { if (x.Series === sid) x.Repeat = rule; });
    } else {                                  // same pattern: refresh the future ones
      tasks.forEach(function (x) {
        if (x !== t && x.Series === sid && !x.Done && x.Date > from) {
          x.Title = t.Title; x.Notes = t.Notes; x.Time = t.Time; x.Priority = t.Priority; x.Category = t.Category; x.Nag = t.Nag; x.Emoji = t.Emoji; x.Photo = t.Photo;
        }
      });
    }
    fillRepeats();
  }

  // Do it again: a fresh copy of a task (notes, picture and checklist included) on another day. The first one stays as it is.
  function againSheet(id) {
    var t = find(id); if (!t) return;
    var tk = key(today()), tmk = key(addDays(today(), 1));
    openSheet('<h2>' + (t.Done ? '↻ Do it again' : '📋 Copy to another day') + '</h2><p class="muted"><b>' + esc(tidy(t.Title)) + '</b></p>' +
      '<div class="seg"><button type="button" data-v="' + tk + '">☀️ Today</button><button type="button" data-v="' + tmk + '">🌅 Tomorrow</button></div>' +
      '<h3>Or pick a day</h3><input class="field" type="date" id="agDate" min="' + tk + '" value="' + key(addDays(today(), 7)) + '" aria-label="Day">' +
      '<div class="sheet-actions"><button type="button" class="btn soft" id="agBack">‹ Back</button><button type="button" class="btn primary" id="agGo">Add to that day</button></div>', function (s) {
      function go(dk) {
        if (!validDate(dk) || dk < tk) { $('agDate').focus(); return; }
        var now = new Date(), past = dk === tk && t.Time && t.Time <= pad(now.getHours()) + ':' + pad(now.getMinutes());   // that time is over today: no alarm for it
        var n = normalize({ Title: t.Title, Notes: t.Notes, Date: dk, Time: past ? '' : t.Time, Priority: t.Priority, Category: t.Category, Nag: !past && t.Nag, Emoji: t.Emoji, Photo: t.Photo,
          Items: t.Items.map(function (x) { return { T: x.T, D: false }; }), Created: nowTicks() });
        closeSheet();
        withUndo('Added for ' + friendly(parseKey(dk)) + (past ? ', without a time' : '') + ' 📅', function () { tasks.push(n); });
      }
      s.querySelectorAll('.seg button').forEach(function (b) { b.onclick = function () { go(b.dataset.v); }; });
      $('agGo').onclick = function () { go($('agDate').value); };
      $('agBack').onclick = function () { editSheet(id); };
    });
  }

  // Adds a phone number to a "Call …" task. A web app can't open the contacts by itself on an iPhone, but the phone offers
  // them above the keyboard for a name and number form (AutoFill Contact). Where the browser does have a picker, it gets a button.
  function contactSheet(id, back) {
    var t = find(id), who = t && window.DJActs && DJActs.whom(t.Title); if (!who) return;
    var can = !!(navigator.contacts && navigator.contacts.select && window.ContactsManager);
    openSheet('<h2>📞 ' + (who.name ? 'Call ' + esc(who.name) : 'Who do you want to call?') + '</h2>' +
      '<form id="ctForm" autocomplete="on" novalidate>' +
      (can ? '<button type="button" class="btn soft cal-btn ct-pick" id="ctPick">👤 Choose from contacts</button>' :
        '<p class="ct-how">In your <b>Contacts</b>, hold the number and tap <b>Copy</b>. Then come back here and tap <b>Paste</b>.</p>') +
      '<label class="ct-l" for="ctTel">Phone number</label><input class="field" type="tel" inputmode="tel" id="ctTel" name="phone" autocomplete="tel">' +
      (navigator.clipboard && navigator.clipboard.readText ? '<button type="button" class="btn soft cal-btn ct-paste" id="ctPaste">📋 Paste the number</button>' : '') +
      '<p class="ct-err" id="ctErr" role="alert" hidden></p>' +
      '<div class="seg wrap ct-nums" id="ctNums" hidden></div>' +
      '<label class="ct-l" for="ctName">Name</label><input class="field" type="text" id="ctName" name="name" autocomplete="name" maxlength="60" placeholder="' + esc(who.name || 'Name') + '">' +
      '<p class="muted ct-note" id="ctNote" role="status">' + (can ? '' : 'Or tap the number box and use AutoFill Contact above the keyboard. Check the last digits: the iPhone can cut them off.') + '</p></form>' +
      '<div class="sheet-actions"><button type="button" class="btn soft" id="ctBack">' + (back ? '‹ Back' : 'Cancel') + '</button><button type="button" class="btn primary" id="ctSave">Save number</button></div>', function () {
      var tel = $('ctTel'), nm = $('ctName'), note = $('ctNote'), err = $('ctErr');
      function wrong(s) { err.textContent = s; err.hidden = !s; if (s) err.scrollIntoView({ block: 'nearest' }); }
      var was = '';
      function zero() { if ($('ctTel') !== tel) return; var z = DJActs.local(tel.value); if (z && z.replace(/ /g, '') !== tel.value.replace(/[^\d+]/g, '')) tel.value = was = z; }   // the first 0 comes back
      // A number the iPhone cut short: says what is missing. True while it is still incomplete.
      function short() {
        var n = DJActs.missing(tel.value); if (!n) return false;
        wrong('The iPhone cut this number short: ' + (n === 1 ? '1 digit is' : n + ' digits are') + ' missing at the end. Type ' + (n === 1 ? 'it' : 'them') + ', or copy the number in Contacts and tap Paste.');
        return true;
      }
      var fillTimer = null;
      function settle() {
        if ($('ctTel') !== tel) return;
        zero();
        if (short() && /^1/.test(tel.value)) tel.value = '0' + tel.value;
        was = tel.value;
      }
      // AutoFill can arrive at once, one digit after another, or without telling the page at all, so all three are watched.
      // The box is only touched when it has been quiet for a moment.
      var first = 0;
      tel.oninput = function () {
        var jump = Math.abs(tel.value.length - was.length) > 1, now = Date.now();
        if (!was || !tel.value) first = now;
        if (tel.value.length > 7 && now - first < 400) jump = true;   // nobody types that fast
        wrong(''); was = tel.value; clearTimeout(fillTimer);
        fillTimer = setTimeout(jump ? settle : zero, jump ? 300 : 700);
      };
      var watch = setInterval(function () {
        if ($('ctTel') !== tel) { clearInterval(watch); return; }
        if (tel.value !== was) { was = tel.value; wrong(''); clearTimeout(fillTimer); fillTimer = setTimeout(settle, 300); }
      }, 250);
      tel.onchange = function () { clearTimeout(fillTimer); fillTimer = setTimeout(settle, 300); };
      // With the keyboard open, a tap first closes it and the window moves from under the finger, so the tap can get lost.
      // These buttons act as soon as the finger lifts.
      function press(b, run) {
        var x = 0, y = 0;
        b.addEventListener('touchstart', function (e) { x = e.touches[0].clientX; y = e.touches[0].clientY; }, { passive: true });
        b.addEventListener('touchend', function (e) {
          var c = e.changedTouches[0]; if (Math.abs(c.clientX - x) > 12 || Math.abs(c.clientY - y) > 12) return;
          e.preventDefault(); run();
        });
        b.onclick = run;
      }
      // The keyboard goes away first, then the window: closing both at once can leave the bottom bar stuck on an iPhone.
      function leave() {
        var typing = document.documentElement.classList.contains('kb');
        if (document.activeElement && $('sheet').contains(document.activeElement)) document.activeElement.blur();
        setTimeout(function () { if ($('ctTel') !== tel) return; if (back) editSheet(id); else closeSheet(); }, typing ? 350 : 0);
      }
      press($('ctBack'), leave);
      if (can) $('ctPick').onclick = function () {
        navigator.contacts.select(['name', 'tel'], { multiple: false }).then(function (r) {
          var c = r && r[0]; if (!c || !$('ctTel')) return;
          var nums = (c.tel || []).filter(function (n, i, all) { return n && all.indexOf(n) === i; }).slice(0, 6), box = $('ctNums');
          if (c.name && c.name[0]) nm.value = c.name[0];
          tel.value = nums[0] || ''; note.textContent = nums.length ? '' : 'This contact has no number.';
          box.hidden = nums.length < 2;
          box.innerHTML = nums.map(function (n, i) { return '<button type="button" class="' + (i ? '' : 'on') + '">' + esc(n) + '</button>'; }).join('');
          box.querySelectorAll('button').forEach(function (b, i) { b.onclick = function () { tel.value = nums[i]; box.querySelectorAll('button').forEach(function (x) { x.classList.toggle('on', x === b); }); }; });
        }).catch(function () { if ($('ctNote')) note.textContent = 'The contacts did not open. You can type the number.'; });
      };
      function keep() {
        clearTimeout(fillTimer); zero();
        if (short()) return;
        var x = find(id), v = tel.value.replace(/[^\d+]/g, ''), p = DJActs.phones('call ' + tel.value.replace(/[()]/g, ' ').trim().replace(/^(?:\+|00)20[\s-]*0?\s*(?=\d)/, '+20 '))[0]; if (!x) { closeSheet(); return; }
        if (!p && /^1[0125]\d{8}$/.test(v)) p = { show: '0' + v };   // an Egyptian mobile saved without its first 0
        if (!p && /^(?=.{3,16}$)\+?\d+$/.test(v)) p = { show: v };
        if (!p) { wrong(v ? 'This number does not look right. Please check it.' : 'Add a number first.'); return; }
        var name = nm.value.replace(/\s+/g, ' ').trim() || who.name, line = 'Phone: ' + p.show + (name ? ' · ' + name : ''), old = DJActs.part(x.Notes);
        var notes = old ? x.Notes.replace(old.line, function () { return line; }) : (x.Notes ? x.Notes.replace(/\s+$/, '') + '\n' : '') + line;
        if (notes.length > 5000) { wrong('The notes of this task are full.'); return; }
        tel.blur(); nm.blur();
        withUndo('Number added 📞', function () {
          x.Notes = notes;
          if (who.word && name) x.Title = (x.Title.slice(0, who.at) + name + x.Title.slice(who.at + who.word.length)).slice(0, 500);   // "Call someone" becomes "Call Mona"
          applyRepeatEdit(x, x.Repeat, x.Date);
        });
        leave();
      }
      press($('ctSave'), keep);
      $('ctForm').onsubmit = function (e) { e.preventDefault(); };
      $('ctForm').onkeydown = function (e) { if (e.key === 'Enter' && e.target.tagName === 'INPUT') { e.preventDefault(); keep(); } };   // the keyboard's Go
      if ($('ctPaste')) $('ctPaste').onclick = function () {
        navigator.clipboard.readText().then(function (s) {
          if ($('ctTel') !== tel) return;
          var p = DJActs.phones('call ' + s)[0], n = p ? p.show : (/\+?\d[\d ().-]{4,24}\d/.exec(s) || [''])[0];
          if (!n) { wrong('There is no number to paste. In Contacts, hold the number and tap Copy.'); return; }
          wrong(''); tel.value = was = n; settle();
        }).catch(function () { if ($('ctTel') === tel) wrong('Nothing was pasted. Hold the number box and tap Paste.'); });
      };
      var half = DJActs.part(t.Notes);   // saved earlier with digits missing: ready to be completed
      if (half) { nm.value = half.name; tel.value = half.num; settle(); }
      // The box is not focused here: opening the keyboard while the window still slides in can leave the page shifted on an iPhone.
    });
  }

  function editSheet(id) {
    var t = find(id); if (!t) return;
    var d = { Date: t.Date, Time: t.Time, Priority: t.Priority, Category: t.Category, Repeat: t.Repeat, Top: t.Top, Nag: t.Nag, Emoji: t.Emoji, Photo: t.Photo,
      Items: (t.Items || []).map(function (x) { return { T: x.T, D: x.D }; }) };
    var tk = key(today()), tmk = key(addDays(today(), 1));
    var html = '<h2>Edit task</h2>' +
      '<div class="e-top">' + picButton() + '<input class="field" id="eTitle" maxlength="500" value="' + esc(t.Title) + '" aria-label="Title"></div>' + picPanel() + '<div class="t-meta e-acts" id="eActs"></div>' +
      '<h3>When</h3><div class="day-step"><button type="button" id="ePrev" aria-label="Previous day">‹</button>' +
        '<div class="seg" id="eWhen"><button type="button" data-v="' + tk + '">☀️ Today</button>' +
        '<button type="button" data-v="' + tmk + '">🌅 Tomorrow</button></div>' +
        '<button type="button" id="eNext" aria-label="Next day">›</button></div>' +
      '<div class="row" style="margin-top:8px"><input class="field" type="date" id="eDate" aria-label="Date">' +
        '<input class="field" type="time" id="eTime" aria-label="Time"></div>' +
      '<div class="row" style="margin-top:6px"><span class="muted" id="eTimeTxt"></span>' +
        '<button type="button" class="btn ghost small" id="eNoTime" style="flex:0 0 auto">No time</button></div>' +
      '<h3>Category</h3><div class="seg cat-grid" id="eCat">' +
        CATS.map(function (c) { return '<button type="button" data-v="' + c.key + '" style="--sc:' + c.color + '"><span>' + c.emoji + '</span>' + c.name + '</button>'; }).join('') + '</div>' +
      '<details class="more" id="eMore"><summary><span><b>More options</b><small id="eMoreTxt"></small></span></summary>' +
      '<h3>Priority</h3><div class="seg" id="ePrio">' +
        PRIOS.map(function (p, i) { return '<button type="button" data-v="' + i + '" style="--sc:' + p.color + '">' + p.emoji + ' ' + p.name + '</button>'; }).join('') + '</div>' +
      '<h3>🔁 Repeat</h3><div class="seg wrap" id="eRep">' +
        '<button type="button" data-v="">Never</button>' +
        REPEAT_KEYS.map(function (k) { return '<button type="button" data-v="' + k + '">' + REPEAT[k].name + '</button>'; }).join('') + '</div>' +
      (t.Series ? '<p class="muted" id="eRepNote">Changes to the title, time, priority or category also apply to the next ones. Moving the date only moves this one.</p>' : '') +
      '<h3>☑️ Checklist</h3><div class="cl" id="eItems"></div>' +
      '<div class="row cl-add"><input class="field" id="eItemNew" maxlength="400" placeholder="Add a step or paste a list" enterkeyhint="done" aria-label="New checklist step">' +
        '<button type="button" class="btn soft small" id="eItemAdd" style="flex:0 0 auto">Add</button></div>' +
      '<h3>Notes</h3><textarea class="field" id="eNotes" placeholder="Anything to remember?">' + esc(t.Notes) + '</textarea>' +
      '<h3>Extras</h3><div class="seg" id="eFlags">' +
        '<button type="button" data-v="Top">📌 Top 3 today</button>' +
        '<button type="button" data-v="Nag">🔔 Keep reminding</button></div>' +
      '<p class="muted" id="eFlagNote"></p>' +
      '<button type="button" class="btn soft cal-btn" id="eCal">📅 Add alert to iPhone Calendar</button>' +
      '<div class="seg wrap" style="margin-top:12px">' +
        (t.Done ? '' : '<button type="button" id="eFocus">🍅 Focus timer</button>') +
        (t.Series ? '<button type="button" id="eHabit">📅 Habit view</button>' : '') + '</div>' +
      (t.Done ? '' : '<button type="button" class="btn soft cal-btn" id="eBasket" data-id="' + t.Id + '">' + (t.Basket ? '🧺 Send to Basket Joy again' : '🧺 Send to Basket Joy') + '</button>') +
      (t.Done ? '' : '<button type="button" class="btn soft cal-btn" id="eSomeday">💭 Move to Someday</button>') +
      (t.Done ? '' : '<button type="button" class="btn soft cal-btn" id="eAgain">📋 Copy to another day</button>') +
      '</details>' +
      (t.Done ? '<button type="button" class="btn soft cal-btn" id="eAgain">↻ Do it again</button>' : '') +
      '<div class="sheet-actions"><button type="button" class="btn danger" id="eDel" aria-label="Delete">🗑️</button>' +
        '<button type="button" class="btn primary" id="eSave">Done</button></div>' +
      '<p class="muted auto-note">Changes save by themselves.</p>';
    openSheet(html, function (s) {
      // The closed "More options" row says what is already set inside it
      function moreText() {
        var a = [];
        if (d.Priority !== 1) a.push(PRIOS[d.Priority].emoji + ' ' + PRIOS[d.Priority].name);
        if (d.Repeat) a.push('🔁 ' + REPEAT[d.Repeat].name);
        if (d.Items.length) a.push('☑️ ' + d.Items.filter(function (x) { return x.D; }).length + '/' + d.Items.length);
        if ($('eNotes').value.trim()) a.push('📝 Notes');
        if (d.Top) a.push('📌 Top 3');
        if (d.Nag && d.Time) a.push('🔔 Reminding');
        $('eMoreTxt').textContent = a.length ? a.join(' · ') : 'Priority, repeat, checklist, notes';
      }
      function showActs() { var w = { Title: $('eTitle').value, Notes: $('eNotes').value, Items: d.Items }; $('eActs').innerHTML = (t.Done ? '' : numberPill(w)) + actPills(w); }
      $('eActs').onclick = function (e) { if (e.target.closest('.t-num')) { commit(true); sheetFlush = null; contactSheet(id, true); } };
      $('eNotes').oninput = function () { moreText(); showActs(); };
      $('eTitle').addEventListener('input', showActs);
      noteLinks($('eNotes')); showActs();
      var showPic = bindPic(d, $('eTitle'), function () { return d.Category; });
      function sync() {
        s.querySelectorAll('#eWhen button').forEach(function (b) { b.classList.toggle('on', b.dataset.v === d.Date); });
        s.querySelectorAll('#ePrio button').forEach(function (b) { b.classList.toggle('on', +b.dataset.v === d.Priority); });
        s.querySelectorAll('#eCat button').forEach(function (b) { b.classList.toggle('on', b.dataset.v === d.Category); });
        s.querySelectorAll('#eRep button').forEach(function (b) { b.classList.toggle('on', b.dataset.v === d.Repeat); });
        s.querySelectorAll('#eFlags button').forEach(function (b) { b.classList.toggle('on', !!d[b.dataset.v]); });
        moreText();
        $('eDate').value = d.Date; $('eTime').value = d.Time;
        $('eTimeTxt').textContent = d.Time ? '🕒 ' + timeDisp(d.Time) + ' · ' + friendly(parseKey(d.Date)) : 'No time set · ' + friendly(parseKey(d.Date));
        $('eNoTime').hidden = !d.Time;
        $('eCal').hidden = !d.Time;
        // "Keep reminding" only makes sense for a task that has a time.
        s.querySelector('#eFlags [data-v="Nag"]').hidden = !d.Time;
        $('eFlagNote').textContent = 'Top 3 pins it above everything else.' + (d.Time ? ' Keep reminding repeats the alert every few minutes until it is done (High priority always does).' : '');
      }
      s.querySelectorAll('#eWhen button').forEach(function (b) { b.onclick = function () { d.Date = b.dataset.v; sync(); }; });
      s.querySelectorAll('#ePrio button').forEach(function (b) { b.onclick = function () { d.Priority = +b.dataset.v; sync(); }; });
      s.querySelectorAll('#eCat button').forEach(function (b) { b.onclick = function () { d.Category = b.dataset.v; sync(); showPic(); }; });
      s.querySelectorAll('#eRep button').forEach(function (b) { b.onclick = function () { d.Repeat = b.dataset.v; sync(); }; });
      s.querySelectorAll('#eFlags button').forEach(function (b) { b.onclick = function () { d[b.dataset.v] = !d[b.dataset.v]; sync(); }; });
      $('ePrev').onclick = function () { d.Date = key(addDays(parseKey(d.Date), -1)); sync(); };
      $('eNext').onclick = function () { d.Date = key(addDays(parseKey(d.Date), 1)); sync(); };
      $('eDate').onchange = function () { if (validDate(this.value)) d.Date = this.value; sync(); };
      $('eTime').onchange = function () { d.Time = this.value || ''; sync(); };
      $('eNoTime').onclick = function () { d.Time = ''; sync(); };
      $('eCal').onclick = function () {
        if (!d.Time) return;
        addToCalendar({ Id: t.Id, Title: $('eTitle').value.trim() || t.Title, Notes: $('eNotes').value.trim(), Date: d.Date, Time: d.Time });
      };
      function drawItems() {
        var box = $('eItems');
        box.innerHTML = d.Items.map(function (x, i) {
          return '<div class="cl-row' + (x.D ? ' on' : '') + '" data-i="' + i + '"><button type="button" class="cl-box" aria-label="Tick">' + (x.D ? '✓' : '') + '</button>' +
            '<span class="cl-t" data-v="' + esc(x.T) + '"><textarea class="cl-in" rows="1" maxlength="400" enterkeyhint="done" autocomplete="off" aria-label="Step ' + (i + 1) + '">' + esc(x.T) + '</textarea></span><span class="cl-l">' + linkIcon(x.T) + '</span><button type="button" class="cl-x" aria-label="Remove">✕</button></div>';
        }).join('');
        box.querySelectorAll('.cl-row').forEach(function (r) {
          var i = +r.dataset.i;
          r.querySelector('.cl-box').onclick = function () { d.Items[i].D = !d.Items[i].D; drawItems(); };
          r.querySelector('.cl-x').onclick = function () { d.Items.splice(i, 1); drawItems(); };
          // Tap a step's words to change them. Left empty, the step keeps its old words (✕ removes a step).
          var inp = r.querySelector('.cl-in'), old = d.Items[i].T, it = d.Items[i];
          inp.onfocus = function () { old = it.T; };
          inp.oninput = function () {
            if (/[\r\n]/.test(inp.value)) inp.value = inp.value.replace(/[\r\n]+/g, ' ');
            inp.parentNode.dataset.v = inp.value;   // the box grows with its words (see .cl-t in styles.css)
            it.T = inp.value.trim() || old;
          };
          inp.onkeydown = function (e) { if (e.key === 'Enter') { e.preventDefault(); inp.blur(); } };
          inp.onblur = function () { inp.value = inp.parentNode.dataset.v = it.T; r.querySelector('.cl-l').innerHTML = linkIcon(it.T); showActs(); };
        });
        $('eItemNew').disabled = $('eItemAdd').disabled = d.Items.length >= 30;
        moreText(); showActs();
      }
      function addItem() {
        var v = $('eItemNew').value.trim();
        if (!v || d.Items.length >= 30) return;
        d.Items.push({ T: v.slice(0, 400), D: false }); $('eItemNew').value = ''; drawItems(); $('eItemNew').focus();
      }
      $('eItemAdd').onclick = addItem;
      // Several lines pasted at once: each line becomes its own step.
      $('eItemNew').onpaste = function (e) {
        var text = e.clipboardData ? e.clipboardData.getData('text/plain') : '', got = window.DJActs ? DJActs.lines(text) : [];
        if (got.length < 2) return;   // one line: an ordinary paste
        e.preventDefault();
        var room = 30 - d.Items.length, put = got.slice(0, room);
        put.forEach(function (x) { d.Items.push({ T: x.T.slice(0, 400), D: x.D }); });
        drawItems();
        say(put.length < got.length ? 'Added ' + plural(put.length, 'step') + '. A checklist holds 30' : 'Added ' + plural(put.length, 'step') + ' ☑️', null, 4000);
      };
      $('eItemNew').onkeydown = function (e) { if (e.key === 'Enter') { e.preventDefault(); addItem(); } };
      drawItems();
      if ($('eFocus')) $('eFocus').onclick = function () { closeSheet(); setTimeout(function () { focusSheet(id); }, 350); };
      if ($('eHabit')) $('eHabit').onclick = function () { closeSheet(); setTimeout(function () { habitSheet(id); }, 350); };
      if ($('eBasket')) $('eBasket').onclick = function () { commit(true); basketTap(id); };
      $('eAgain').onclick = function () { commit(true); sheetFlush = null; againSheet(id); };
      if ($('eSomeday')) $('eSomeday').onclick = function () {
        // Only this one (a repeating task keeps repeating). Title, category, priority and notes come along.
        var title = $('eTitle').value.trim() || t.Title;
        var it = normSomeday({ Title: title, Category: d.Category, Priority: d.Priority, Notes: $('eNotes').value.replace(/\s+$/, ''), Emoji: d.Emoji, Photo: d.Photo, Order: nextOrder() });
        commit(true); sheetFlush = null; closeSheet();
        var undo = withUndo('', function () { tasks = tasks.filter(function (x) { return x.Id !== id; }); });
        someday.push(it); saveSomeday();
        say('Moved to Someday 💭', function () {
          someday = someday.filter(function (x) { return x.Id !== it.Id; }); saveSomeday();
          undo();
        });
      };
      $('eDel').onclick = function () {
        commit(true); sheetFlush = null; closeSheet();
        var x = find(id), rep = x && x.Series;
        setTimeout(function () { if (rep) deleteRepeatSheet(id); else deleteTask(id); }, rep ? 350 : 150);
      };
      // What the form says now. Only what differs from `saved` is written, so a reminder snoozed meanwhile keeps its new time.
      function draft() {
        var items = d.Items.slice(), pend = $('eItemNew').value.trim();   // a step typed but not yet added still counts
        if (pend && items.length < 30) items.push({ T: pend.slice(0, 400), D: false });
        return { Title: $('eTitle').value.trim() || (saved ? saved.Title : t.Title), Notes: $('eNotes').value.replace(/\s+$/, ''),
          Date: d.Date, Time: d.Time, Priority: d.Priority, Category: d.Category, Repeat: d.Repeat,
          Top: !!d.Top, Nag: !!d.Nag && !!d.Time, Items: JSON.stringify(normItems(items)), Emoji: d.Emoji, Photo: d.Photo };
      }
      var saved = draft(), firstDate = t.Date, undoAll = null, topMsg = '';
      function commit(quiet) {
        var now = draft(), x = find(id);
        if (!x) return;
        var diff = Object.keys(now).filter(function (k) { return now[k] !== saved[k]; });
        if (diff.length) {
          if (!undoAll) {
            var before = snapshot(), seriesBefore = JSON.parse(JSON.stringify(series));
            undoAll = function () { tasks = before.map(normalize); series = seriesBefore; save(); render(); say('Undone ↩️'); };
          }
          var dayBefore = x.Date;
          diff.forEach(function (k) { if (k === 'Items') x.Items = JSON.parse(now.Items); else if (k !== 'Repeat') x[k] = now[k]; });
          if (!x.Time) x.Nag = false;
          if (diff.indexOf('Top') >= 0 || diff.indexOf('Date') >= 0) x.TopOrder = undefined;
          if (diff.indexOf('Time') >= 0 || diff.indexOf('Date') >= 0) x.Order = undefined;
          topMsg = '';
          if (x.Top && (diff.indexOf('Top') >= 0 || diff.indexOf('Date') >= 0)) {   // only three can be pinned per day
            var pinned = tasksOn(x.Date).filter(function (y) { return y !== x && y.Top && !y.Done; });
            if (pinned.length >= 3) { x.Top = false; topMsg = ' (Top 3 is full for that day)'; }
          }
          applyRepeatEdit(x, diff.indexOf('Repeat') >= 0 ? now.Repeat : x.Repeat, dayBefore);
          saved = now;
          save(); render();
        }
        if (!quiet && undoAll) say((x.Date !== firstDate ? 'Moved to ' + friendly(parseKey(x.Date)) + ' 📅' : 'Saved ✅') + topMsg, undoAll);
      }
      sheetFlush = commit;
      $('eSave').onclick = closeSheet;
      sync();
    });
  }

  // ---------- A picture on every task: an emoji found from its words, one you pick, or a photo ----------
  // Photos are kept in the phone's database (IndexedDB), not with the tasks, so the task list stays small and quick.
  var picUrl = {}, picData = {}, picDb = null;
  function isEmoji(s) { return /^(?:\p{Extended_Pictographic}|[\u{1F1E6}-\u{1F1FF}]{2}|[0-9#*]\uFE0F?\u20E3)/u.test(s) && !/[<>&"'\w\s]/.test(s.replace(/^[0-9#*]/, '')); }
  function oneEmoji(s) {   // the first whole emoji of what was typed (flags and families are several characters long)
    s = typeof s === 'string' ? s.trim() : '';
    if (!s) return '';
    var g = '';
    try { g = new Intl.Segmenter().segment(s)[Symbol.iterator]().next().value.segment; } catch (e) { g = s.slice(0, 16); }
    return g && g.length <= 24 && isEmoji(g) ? g : '';
  }
  function emojiOf(t) { return t.Emoji || (window.DJEmoji ? DJEmoji.find(t.Title) : '') || cat(t.Category).emoji; }
  function picOf(t) { var u = t.Photo && picUrl[t.Photo]; return u ? '<img src="' + u + '" alt="">' : emojiOf(t); }
  function picMini(t) { var u = t.Photo && picUrl[t.Photo]; return u ? '<img class="mini-pic" src="' + u + '" alt="">' : emojiOf(t); }
  function pics(mode, run) {   // one step on the photo store; run gets the store and may return a request
    if (!picDb) picDb = new Promise(function (ok, no) {
      var q = indexedDB.open('dailyjoy', 1);
      q.onupgradeneeded = function () { q.result.createObjectStore('photos'); };
      q.onsuccess = function () { ok(q.result); }; q.onerror = q.onblocked = function () { no(q.error); };
    });
    return picDb.then(function (db) {
      return new Promise(function (ok, no) {
        var tx = db.transaction('photos', mode), r = run(tx.objectStore('photos'));
        tx.oncomplete = function () { ok(r && r.result); }; tx.onerror = tx.onabort = function () { no(tx.error); };
      });
    });
  }
  function picShow(id, data) {
    if (picUrl[id]) return;
    var bin = atob(data.split(',')[1]), u8 = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    picData[id] = data; picUrl[id] = URL.createObjectURL(new Blob([u8], { type: 'image/jpeg' }));
  }
  function picSave(id, data) { return pics('readwrite', function (s) { s.put(data, id); }).then(function () { picShow(id, data); }); }
  function picUsed() {
    var used = {};
    tasks.concat(someday, loadTrash().map(function (r) { return r.t; }), Object.keys(series).map(function (k) { return series[k]; }))
      .forEach(function (x) { if (x && x.Photo) used[x.Photo] = 1; });
    return used;
  }
  function loadPics() {
    try { if (!window.indexedDB) return; } catch (e) { return; }
    var ids = [], tidy = !lsGet(STORE + '.damaged') && tasks.length;   // after damaged data nothing is thrown away
    pics('readonly', function (s) {
      s.openCursor().onsuccess = function () {
        var c = this.result; if (!c) return;
        ids.push(c.key);
        if (typeof c.value === 'string' && c.value.indexOf('data:image/jpeg;base64,') === 0) { try { picShow(c.key, c.value); } catch (e) {} }
        c.continue();
      };
    }).then(function () {
      var used = picUsed(), old = tidy ? ids.filter(function (id) { return !used[id]; }) : [];
      if (ids.length) render();
      if (old.length) return pics('readwrite', function (s) { old.forEach(function (id) { s.delete(id); }); });
    }).catch(function () {});
  }
  // Makes a picture small enough to keep: at most 480 points on its long side.
  function shrink(src) {
    return new Promise(function (ok, no) {
      var img = new Image();
      img.onload = function () {
        try {
          var k = Math.min(1, 480 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
          c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k));
          var g = c.getContext('2d');
          g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
          var out = c.toDataURL('image/jpeg', .8);
          if (out.indexOf('data:image/jpeg;base64,') === 0) ok(out); else no(new Error('no jpeg'));
        } catch (e) { no(e); }
      };
      img.onerror = function () { no(new Error('not a picture')); };
      img.src = src;
    });
  }
  // Web photo search through the shared server. Only the words in the search box are sent, and only when Search is tapped.
  function askPhotos(words) {
    if (navigator.onLine === false) return Promise.resolve({ error: 'You’re offline. Photo search needs the internet.' });
    var stop = window.AbortController ? new AbortController() : null, timer = setTimeout(function () { if (stop) stop.abort(); }, 25000);
    return fetch(PUSH_SERVER + '/photo', { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: stop ? stop.signal : undefined,
      body: JSON.stringify({ q: words, code: phoneCode() }) }).then(function (r) {
      if (!r.ok) return { error: { 429: 'That’s enough photo searches for today.', 402: 'This month’s photo searches are used up. You can still use your own photo.' }[r.status] || 'The search didn’t work. Try again in a moment.' };
      return r.json().then(function (d) {
        return { list: (d && Array.isArray(d.photos) ? d.photos : []).filter(function (p) {
          return p && typeof p.src === 'string' && /^data:image\/(?:jpeg|png|webp);base64,[a-z\d+\/=]+$/i.test(p.src);
        }).slice(0, 6) };
      });
    }).catch(function () { return { error: 'The search didn’t work. Try again in a moment.' }; })
      .then(function (x) { clearTimeout(timer); return x; });
  }
  var PICKS = ['⭐', '❤️', '🔥', '🎯', '📞', '💬', '📧', '👥', '💼', '💻', '📝', '📚', '🏋️', '🏃', '🧘', '🩺', '🦷', '💊', '🛒', '🥛', '🍳', '🍽️', '☕', '🎂', '🎁', '🎬', '✈️', '🏖️', '🚗', '🏠', '🧽', '🧺', '🪴', '🐾', '👶', '💇', '💅', '🛁', '💵', '🕌'];
  // The picture button of an edit window, and the choices that open under it. d is the window's draft (Emoji, Photo).
  function picButton() { return '<button type="button" class="pic-btn" id="picBtn" aria-label="Change the picture" aria-expanded="false"></button>'; }
  function picPanel() {
    return '<div class="pic-panel" id="picPanel" hidden><div class="pic-ways">' +
      '<label class="btn soft small">📷 My photo<input type="file" id="picFile" accept="image/*" class="native-overlay" aria-label="Choose your own photo"></label>' +
      '<button type="button" class="btn soft small" id="picFind">🔍 Find photo</button>' +
      '<button type="button" class="btn soft small" id="picAuto">✨ Auto</button></div>' +
      '<div id="picFinder" hidden><div class="row"><input class="field" id="picQ" maxlength="80" enterkeyhint="search" autocomplete="off" aria-label="Search for a photo of">' +
        '<button type="button" class="btn primary small" id="picGo" style="flex:0 0 auto">Search</button></div><div class="pic-found" id="picFound"></div></div>' +
      '<p class="muted" id="picNote" role="status"></p>' +
      '<div class="pic-grid">' + PICKS.map(function (e) { return '<button type="button" data-e="' + e + '" aria-label="Picture ' + e + '">' + e + '</button>'; }).join('') + '</div>' +
      '<input class="field" id="picType" maxlength="24" placeholder="Or type any emoji here" autocomplete="off" aria-label="Type any emoji"></div>';
  }
  function bindPic(d, titleEl, catOf) {
    var btn = $('picBtn'), box = $('picPanel'), note = $('picNote'), turn = 0;
    function show() {
      btn.innerHTML = picOf({ Title: titleEl.value, Emoji: d.Emoji, Photo: d.Photo, Category: catOf() });
      box.querySelectorAll('.pic-grid button').forEach(function (b) { b.classList.toggle('on', !d.Photo && b.dataset.e === d.Emoji); });
      $('picAuto').classList.toggle('on', !d.Photo && !d.Emoji);
    }
    function set(emoji, photo) { turn++; d.Emoji = emoji; d.Photo = photo; note.textContent = ''; show(); }
    function keep(src) {
      var mine = ++turn; note.textContent = 'Adding the photo…';
      return shrink(src).then(function (data) {
        var id = newId();
        return picSave(id, data).then(function () { if (mine === turn && btn.isConnected) { set('', id); $('picFinder').hidden = true; } });
      }).catch(function () { if (mine === turn) note.textContent = 'That photo could not be added. Try another one.'; });
    }
    btn.onclick = function () { box.hidden = !box.hidden; btn.setAttribute('aria-expanded', String(!box.hidden)); };
    titleEl.addEventListener('input', show);
    $('picAuto').onclick = function () { set('', ''); };
    box.querySelectorAll('.pic-grid button').forEach(function (b) { b.onclick = function () { set(b.dataset.e, ''); }; });
    $('picType').oninput = function () { var e = oneEmoji(this.value); if (e) { set(e, ''); this.value = ''; this.blur(); } };
    $('picFile').onchange = function () {
      var f = this.files && this.files[0]; this.value = ''; if (!f) return;
      var u = URL.createObjectURL(f); keep(u).then(function () { URL.revokeObjectURL(u); });
    };
    $('picFind').onclick = function () {
      $('picFinder').hidden = !$('picFinder').hidden;
      if (!$('picFinder').hidden && !$('picQ').value) $('picQ').value = titleEl.value.trim().slice(0, 80);
    };
    function search() {
      var q = $('picQ').value.trim(), mine = ++turn, out = $('picFound');
      if (!q) { $('picQ').focus(); return; }
      $('picQ').blur(); out.innerHTML = ''; note.textContent = 'Looking for photos…';
      askPhotos(q).then(function (r) {
        if (mine !== turn || !btn.isConnected) return;
        note.textContent = r.error || (r.list.length ? 'Tap the one you like.' : 'Nothing found. Try other words.');
        (r.list || []).forEach(function (p, i) {
          var b = document.createElement('button'), im = document.createElement('img');
          b.type = 'button'; b.setAttribute('aria-label', String(p.title || '').slice(0, 80) || 'Photo ' + (i + 1)); im.alt = ''; im.src = p.src;
          b.appendChild(im); b.onclick = function () { keep(p.src).then(function () { out.innerHTML = ''; }); }; out.appendChild(b);
        });
      });
    }
    $('picGo').onclick = search;
    $('picQ').onkeydown = function (e) { if (e.key === 'Enter') { e.preventDefault(); search(); } };
    show();
    return show;
  }

  // ---------- "What now?": one task at a time, the one that makes most sense right now ----------
  function nowScore(t) {
    var tk = key(today()), n = new Date(), s = 20, why = '';
    if (t.Date < tk) { s += 12 + Math.min(6, diffDays(today(), parseKey(t.Date))); why = 'Waiting since ' + friendly(parseKey(t.Date)); }
    if (t.Priority === 2) { s += 35; why = '🔥 High priority'; }
    if (t.Priority === 0) { s -= 12; if (!why) why = 'A small one'; }
    if (topIds[t.Id] || (t.Top && t.Date === tk)) { s += 45; why = '📌 One of your top 3'; }
    if (t.Items.length && t.Items.some(function (x) { return x.D; })) { s += 8; if (!why) why = 'You already started it'; }
    if (t.Time && t.Date === tk) {
      var p = t.Time.split(':'), left = +p[0] * 60 + +p[1] - n.getHours() * 60 - n.getMinutes();
      if (left < -5) { s += 90; why = '⏰ It was planned for ' + timeDisp(t.Time); }
      else if (left <= 30) { s += 100; why = left > 5 ? '⏰ Coming up at ' + timeDisp(t.Time) : '⏰ It’s time for this one'; }
      else if (left <= 120) { s -= 5; why = 'At ' + timeDisp(t.Time); }
      else { s -= 70; why = 'Planned for ' + timeDisp(t.Time); }   // later today: only when nothing else is left
    }
    // Small nudges for the time of day
    var h = n.getHours(), c = t.Category;
    if (c === 'work' || c === 'learning') s += h >= 8 && h < 18 ? 5 : -4;
    if (c === 'fun') s += h >= 18 ? 5 : -3;
    if (c === 'shopping' && (h >= 22 || h < 8)) s -= 8;
    return { t: t, s: s, why: why || 'A good one to do next' };
  }
  function nowList() {
    var tk = key(today());
    return tasks.filter(function (t) { return !t.Done && t.Date <= tk; }).map(nowScore).sort(function (a, b) { return b.s - a.s || a.t.Created - b.t.Created; });
  }
  function nowSheet(skipped) {
    skipped = skipped || {};
    var all = nowList(), left = all.filter(function (x) { return !skipped[x.t.Id]; }), round = '';
    if (!all.length) {
      openSheet('<h2>🎯 What now?</h2><div class="now-free"><div class="pal-big">' + palDraw('happy') + '</div><h3>Nothing left to do!</h3><p class="muted">Enjoy it. You earned a rest.</p></div>' +
        '<div class="sheet-actions"><button type="button" class="btn primary" id="nowEnd">Lovely</button></div>', function () { $('nowEnd').onclick = closeSheet; });
      return;
    }
    if (!left.length) { skipped = {}; left = all; round = 'That was all of them, so here is the first one again.'; }
    var x = left[0], t = x.t, step = t.Items.filter(function (i) { return !i.D; })[0];
    var html = '<h2>🎯 What now?</h2><div class="big-card" style="--cc:' + cat(t.Category).color + '"><div class="big-pic">' + picOf(t) + '</div>' +
      '<div class="big-title">' + esc(tidy(t.Title)) + '</div><div class="big-why">' + esc(x.why) + '</div>' +
      (step ? '<div class="big-step">Start with: <b>' + esc(step.T) + '</b></div>' : noteLine(t.Notes) ? '<div class="big-step">' + esc(truncate(noteLine(t.Notes), 90)) + '</div>' : '') +
      (actPills(t) ? '<div class="t-meta big-links">' + actPills(t) + '</div>' : '') + '</div>' +
      '<p class="muted now-note">' + (round || (all.length > 1 ? plural(all.length, 'task') + ' open' : 'This is the last one!')) + '</p>' +
      '<div class="big-acts"><button type="button" class="btn primary" id="nowDone">✓ Done</button>' +
      '<div class="row"><button type="button" class="btn soft" id="nowFocus">🍅 Focus on it</button>' + (all.length > 1 ? '<button type="button" class="btn soft" id="nowSkip">↻ Another one</button>' : '') + '</div></div>';
    openSheet(html, function () {
      $('nowDone').onclick = function () { this.disabled = true; sparkle(this, 16); toggle(t.Id); setTimeout(function () { if ($('nowDone')) nowSheet(skipped); }, 420); };
      $('nowFocus').onclick = function () { focusSheet(t.Id); };
      if ($('nowSkip')) $('nowSkip').onclick = function () { skipped[t.Id] = 1; nowSheet(skipped); };
      $('sheet').querySelector('.big-card').onclick = function () { editSheet(t.Id); };
    });
  }

  // ---------- Plan tomorrow in 30 seconds: what is left goes to tomorrow, to Someday or away, one swipe each ----------
  function leftovers() {
    var tk = key(today());
    return tasks.filter(function (t) { return !t.Done && t.Date <= tk; }).sort(function (a, b) { return a.Date !== b.Date ? (a.Date < b.Date ? 1 : -1) : sortTodo(a, b); });
  }
  var PLANWAYS = { del: ['left', '🗑️', 'Gone'], someday: ['up', '💭', 'Someday'], tomorrow: ['right', '🌅', 'Tomorrow'] };
  function planSheet() {
    var queue = leftovers().map(function (t) { return t.Id; }), total = queue.length, back = [], n = { tomorrow: 0, someday: 0, del: 0, done: 0, skip: 0 };
    if (!total) { planEnd(n); return; }
    function act(way) {
      var t = find(queue[0]), nk = key(addDays(today(), 1)); if (!t) { queue.shift(); next(); return; }
      var was = { tasks: snapshot(), series: JSON.parse(JSON.stringify(series)), someday: JSON.stringify(someday), id: t.Id, way: way, gone: [] };
      if (way === 'tomorrow') { t.Top = false; moveTasks([t], nk); }
      else if (way === 'someday') {
        someday.push(normSomeday({ Title: t.Title, Category: t.Category, Priority: t.Priority, Notes: t.Notes, Emoji: t.Emoji, Photo: t.Photo, Order: nextOrder() }));
        tasks = tasks.filter(function (x) { return x !== t; }); saveSomeday();
      } else if (way === 'del') { tasks = tasks.filter(function (x) { return x !== t; }); was.gone = trashAdd(was.tasks, was.series); }
      else if (way === 'done') toggle(t.Id);
      save(); if (way !== 'done') render();
      n[way]++; back.push(was); queue.shift(); next();
    }
    function undo() {
      var w = back.pop(); if (!w) return;
      tasks = w.tasks.map(normalize); series = w.series; save();
      if (w.way === 'someday') { someday = JSON.parse(w.someday).map(normSomeday); saveSomeday(); }
      trashDrop(w.gone); n[w.way]--; queue.unshift(w.id); render(); next();
    }
    function next() {
      while (queue.length && !find(queue[0])) queue.shift();
      if (!queue.length) { planEnd(n, undo); return; }
      var t = find(queue[0]), at = total - queue.length;
      var html = '<h2>🌙 Plan tomorrow</h2><div class="plan-bar" role="progressbar" aria-valuemin="0" aria-valuemax="' + total + '" aria-valuenow="' + at + '"><i style="width:' + Math.round(at / total * 100) + '%"></i></div>' +
        '<div class="plan-stage">' + (queue.length > 1 ? '<div class="big-card under" aria-hidden="true"></div>' : '') +
        '<div class="big-card" id="planCard" style="--cc:' + cat(t.Category).color + '"><div class="big-pic">' + picOf(t) + '</div><div class="big-title">' + esc(tidy(t.Title)) + '</div>' +
        '<div class="big-why">' + esc(t.Date < key(today()) ? 'From ' + friendly(parseKey(t.Date)) : t.Time ? timeDisp(t.Time) + ' today' : cat(t.Category).name) + '</div><span class="plan-stamp" id="planStamp" aria-hidden="true"></span></div></div>' +
        '<div class="plan-acts">' + Object.keys(PLANWAYS).map(function (w) { var a = PLANWAYS[w]; return '<button type="button" class="plan-' + w + '" data-w="' + w + '"><i aria-hidden="true">' + a[1] + '</i>' + a[2] + '<small>swipe ' + a[0] + '</small></button>'; }).join('') + '</div>' +
        '<div class="row plan-more"><button type="button" class="btn ghost small" id="planBack"' + (back.length ? '' : ' disabled') + '>↩️ Undo</button>' +
        '<button type="button" class="btn ghost small" data-w="done">✓ I did it</button><button type="button" class="btn ghost small" data-w="skip">Keep as is</button></div>';
      openSheet(html, function (s) {
        var card = $('planCard'), busy = false;
        function go(way) {
          if (busy) return; busy = true;
          var a = PLANWAYS[way];
          if (!a || reduced()) { act(way); return; }
          stamp(way);
          card.style.transition = 'transform .22s ease-in, opacity .22s'; card.style.opacity = '0';
          card.style.transform = a[0] === 'up' ? 'translateY(-260px)' : 'translateX(' + (a[0] === 'right' ? 320 : -320) + 'px) rotate(' + (a[0] === 'right' ? 14 : -14) + 'deg)';
          setTimeout(function () { if (card.isConnected) act(way); }, 200);
        }
        function stamp(way) { var e = $('planStamp'), a = PLANWAYS[way]; e.className = 'plan-stamp' + (a ? ' on ' + way : ''); if (a) e.textContent = a[1] + ' ' + a[2]; }
        s.querySelectorAll('[data-w]').forEach(function (b) { b.onclick = function () { go(b.dataset.w); }; });
        $('planBack').onclick = function () { if (!busy) undo(); };
        var pid = null, x0 = 0, y0 = 0, t0 = 0;
        function wayOf(dx, dy, far) { return -dy > far && -dy > Math.abs(dx) ? 'someday' : dx > far ? 'tomorrow' : dx < -far ? 'del' : ''; }
        ['touchstart', 'touchmove'].forEach(function (ev) { card.addEventListener(ev, function (e) { e.stopPropagation(); }, { passive: true }); });   // moving the card must not drag the window
        card.addEventListener('pointerdown', function (e) { if (busy || pid !== null) return; pid = e.pointerId; x0 = e.clientX; y0 = e.clientY; t0 = Date.now(); card.style.transition = 'none'; try { card.setPointerCapture(pid); } catch (x) {} });
        card.addEventListener('pointermove', function (e) {
          if (e.pointerId !== pid || busy) return;
          var dx = e.clientX - x0, dy = Math.min(e.clientY - y0, 24);
          card.style.transform = 'translate(' + dx + 'px,' + dy + 'px) rotate(' + dx / 18 + 'deg)'; stamp(wayOf(dx, dy, 34));
        });
        function up(e) {
          if (e.pointerId !== pid) return; pid = null; if (busy) return;
          var dx = e.clientX - x0, dy = e.clientY - y0, quick = Date.now() - t0 < 260;
          var way = e.type === 'pointerup' ? wayOf(dx, dy, quick ? 34 : 84) : '';
          if (way) { go(way); return; }
          card.style.transition = 'transform .2s ease'; card.style.transform = ''; stamp('');
        }
        card.addEventListener('pointerup', up); card.addEventListener('pointercancel', up);
      });
    }
    next();
  }
  // The last step: what tomorrow looks like, and which ones matter most.
  function planEnd(n, undo) {
    var nk = key(addDays(today(), 1)), list = tasksOn(nk).filter(function (t) { return !t.Done; });
    list.sort(function (a, b) { return (a.Time || '99') < (b.Time || '99') ? -1 : (a.Time || '99') > (b.Time || '99') ? 1 : b.Priority - a.Priority || a.Created - b.Created; });
    var said = [n.tomorrow ? n.tomorrow + ' to tomorrow' : '', n.someday ? n.someday + ' to Someday' : '', n.del ? n.del + ' gone' : '', n.done ? n.done + ' done' : ''].filter(Boolean).join(' · ');
    var html = '<h2>🌅 Tomorrow</h2><p class="muted">' + (said ? esc(said) + '. ' : '') + (list.length ? 'Tap up to 3 that matter most.' : 'Nothing planned yet. Sleep well!') + '</p>' +
      (list.length ? '<div class="plan-list">' + list.map(function (t) {
        return '<button type="button" class="plan-row" data-id="' + t.Id + '" aria-pressed="' + t.Top + '" style="--cc:' + cat(t.Category).color + '"><span class="badge">' + picOf(t) + '</span><span class="plan-t">' + esc(tidy(t.Title)) + (t.Time ? '<small>' + timeDisp(t.Time) + '</small>' : '') + '</span><span class="plan-pin" aria-hidden="true">📌</span></button>';
      }).join('') + '</div>' : '<div class="now-free"><div class="pal-big">' + palDraw('sleepy') + '</div></div>') +
      '<div class="sheet-actions">' + (undo && said ? '<button type="button" class="btn soft" id="planUndo" style="flex:0 0 auto">↩️ Undo</button>' : '') + '<button type="button" class="btn primary" id="planOk">Good night 🌙</button></div>';
    openSheet(html, function (s) {
      $('planOk').onclick = closeSheet;
      if ($('planUndo')) $('planUndo').onclick = undo;
      s.querySelectorAll('.plan-row').forEach(function (b) {
        b.onclick = function () {
          var t = find(b.dataset.id); if (!t) return;
          if (!t.Top && tasksOn(nk).filter(function (x) { return x.Top && !x.Done; }).length >= 3) { say('Three is enough for one day 📌'); return; }
          t.Top = !t.Top; t.TopOrder = undefined; b.setAttribute('aria-pressed', String(t.Top)); save(); render();
        };
      });
    });
  }

  // ---------- Send shopping tasks to Basket Joy ----------
  // The two apps can't see each other on an iPhone, so the list goes through the shared server to the code Basket Joy shows.
  // Without a code the list is copied, and Basket Joy's add box takes it as separate items.
  var BASKET = 'dailyjoy.basket';
  function basketCode() { var c = lsGet(BASKET) || ''; return /^[a-z0-9]{20}$/.test(c) ? c : ''; }
  function readBasketCode(s) { var m = /BJ1\.([a-z0-9]{20})(?![a-z0-9])/i.exec(String(s || '')); return m ? m[1].toLowerCase() : ''; }
  var BUY = /^(?:please |don[’']?t forget (?:to )?|remember (?:to )?|(?:i )?(?:need|have) to |go (?:and )?)?(buy|get|grab|pick up|order|purchase|shop for)\s+(.+)$/i;
  var BUYAR = /^(?:لازم |عايزه? |عايزة )?(?:اشتري|أشتري|اشترى|نشتري|شراء|هات|هاتي|جيب|جيبي|اجيب|أجيب|نجيب)\s+(.+)$/;
  function basketItems(t) {
    var steps = t.Items.filter(function (x) { return !x.D; }).map(function (x) { return x.T; });
    var title = t.Title.trim(), m = BUY.exec(title), ar = BUYAR.exec(title), text = m ? m[2] : ar ? ar[1] : title;
    var shop = t.Category === 'shopping', sold = function (s) { return !!(window.DJEmoji && DJEmoji.sold(s)); };
    if (/^(?:return|exchange|refund|cancel|track|رجع|ارجع)\s/i.test(title)) return [];
    if (!shop && !ar && !(m && (/buy|purchase|shop/i.test(m[1]) || sold(text)))) return [];
    if (steps.length) return steps.slice(0, 50);
    if (/^(?:go |do |the |some )*(?:grocery |groceries|food |weekly |shopping|supermarket|market|store|mall|تسوق|سوبر ?ماركت|السوبر ?ماركت)\s*(?:shopping|run|trip|list)?$/i.test(text)) return [];
    text = text.replace(/\s+(?:from|at|in)\s+(?:the\s+)?[^,]*$/i, '').replace(/\s+من\s+[^،]*$/, '');
    var out = [];
    text.split(/\s*(?:[,،;+&\n]|\s(?:and|plus)(?=\s))\s*/i).forEach(function (part) {
      // Arabic joins with a و stuck to the next word: "لبن وبيض"
      var words = part.trim().split(/\s+/), cur = [];
      words.forEach(function (w, i) {
        if (i && /^و[\u0600-\u06ff]{2,}$/.test(w) && !sold(w) && sold(w.slice(1))) { out.push(cur.join(' ')); cur = [w.slice(1)]; } else cur.push(w);
      });
      out.push(cur.join(' '));
    });
    return out.map(function (x) { return x.replace(/^(?:some|a|an|the|more|and|also)\s+/i, '').trim().slice(0, 120); }).filter(Boolean).slice(0, 50);
  }
  function basketSend(items, id) {
    var stop = window.AbortController ? new AbortController() : null, timer = setTimeout(function () { if (stop) stop.abort(); }, 12000);
    return fetch(PUSH_SERVER + '/basket/send', { method: 'POST', headers: { 'Content-Type': 'application/json' }, keepalive: true, signal: stop ? stop.signal : undefined,   // keepalive: it still goes out when the app is closed right after the tap
      body: JSON.stringify({ to: basketCode(), id: id, items: items }) }).then(function (r) { return r.ok ? r.json().then(function (d) { return !!(d && d.ok); }) : false; })
      .catch(function () { return false; }).then(function (ok) { clearTimeout(timer); return ok; });
  }
  // One tap sends. basketJobs holds what is on its way or did not arrive, by task; it is not saved.
  var basketJobs = {};
  function basketMsgId() { var s = newId().replace(/[^A-Za-z0-9_-]/g, '').slice(0, 30); while (s.length < 8) s += '0'; return s; }
  function basketLabel(id) {   // the same button inside the open Edit window
    var b = $('eBasket'), j = basketJobs[id], t = find(id); if (!b || b.dataset.id !== id || !t) return;
    b.disabled = !!j && j.state === 'busy';
    b.textContent = j ? (j.state === 'busy' ? '🧺 Sending…' : '⚠️ Not sent. Try again') : t.Basket ? '✓ Sent to Basket Joy' : '🧺 Send to Basket Joy';
  }
  function basketTap(id) {
    var t = find(id), old = basketJobs[id]; if (!t || (old && old.state === 'busy')) return;
    if (!basketCode()) { basketConnect(id); return; }   // the first time: connect, then it sends by itself
    var items = basketItems(t);
    if (!items.length) {   // asked for from inside a task that doesn't read like shopping: its open steps, or its title
      items = t.Items.filter(function (x) { return !x.D; }).map(function (x) { return x.T; });
      if (!items.length) items = [t.Title.slice(0, 120)];
    }
    var text = items.join('\n'), again = old && old.text === text;
    var job = basketJobs[id] = { state: 'busy', text: text, msg: again ? old.msg : basketMsgId(), tries: again ? old.tries + 1 : 1 };
    render(); basketLabel(id);
    basketSend(items, job.msg).then(function (ok) { return ok || basketSend(items, job.msg); }).then(function (ok) {   // the same id twice counts once, so trying again is safe
      if (basketJobs[id] !== job) return;
      var x = find(id);
      if (ok) {
        delete basketJobs[id];
        if (x) { x.Basket = true; save(); }
        render(); basketLabel(id);
        say('On its way to Basket Joy 🧺 ' + truncate(items.join(', '), 60), null, 4000);
        return;
      }
      job.state = 'failed'; render(); basketLabel(id);
      if (job.tries > 1 && x && $('sheet').hidden) { basketSheet(id); $('bkNote').textContent = 'It still doesn’t go through. Copy the list and paste it in Basket Joy, or try again later.'; }
      else say(navigator.onLine === false ? 'You’re offline, so it was not sent. Tap it again later 📶' : 'That didn’t reach Basket Joy. Tap it to try again', null, 5000);
    });
  }
  function basketSheet(id) {
    var t = find(id); if (!t) return;
    var on = basketCode(), items = basketItems(t);
    var html = '<h2>🧺 Send to Basket Joy</h2><p class="muted">One thing on each line. Change anything you like.</p>' +
      '<textarea class="field" id="bkText" rows="' + Math.min(8, Math.max(3, items.length + 1)) + '" dir="auto" aria-label="Things to buy">' + esc(items.join('\n')) + '</textarea>' +
      '<p class="muted" id="bkNote" role="status">' + (on ? '' : 'Copy the list, then paste it into the add box in Basket Joy.') + '</p>' +
      '<div class="sheet-actions">' + (on ? '<button type="button" class="btn soft" id="bkCopy">Copy instead</button><button type="button" class="btn primary" id="bkGo">Send</button>' : '<button type="button" class="btn primary" id="bkCopy">Copy the list</button>') + '</div>' +
      (on ? '' : '<button type="button" class="btn ghost small bk-link" id="bkLink">Connect Basket Joy once, then it’s one tap</button>');
    openSheet(html, function () {
      var job = basketJobs[id], msgId = job ? job.msg : basketMsgId(), sentText = job ? job.text : '';
      function lines() { return $('bkText').value.split('\n').map(function (x) { return x.trim().slice(0, 120); }).filter(Boolean).slice(0, 50); }
      function finish(text) { var x = find(id); delete basketJobs[id]; if (x) { x.Basket = true; save(); render(); } closeSheet(); say(text, null, 4000); }
      $('bkCopy').onclick = function () {
        var l = lines(); if (!l.length) { $('bkText').focus(); return; }
        copyText(l.join('\n')).then(function (ok) { if (ok) finish('Copied. Now paste it in Basket Joy 🧺'); else $('bkNote').textContent = 'Could not copy. Press and hold the list above to copy it.'; });
      };
      if ($('bkLink')) $('bkLink').onclick = function () { basketConnect(id); };
      if ($('bkGo')) $('bkGo').onclick = function () {
        var l = lines(), b = this, text = l.join('\n'); if (!l.length) { $('bkText').focus(); return; }
        if (sentText && sentText !== text) msgId = msgId.slice(0, 26) + Math.random().toString(36).slice(2, 6);   // a changed list is a new message
        sentText = text; b.disabled = true; b.textContent = 'Sending…';
        basketSend(l, msgId).then(function (ok) { return ok || basketSend(l, msgId); }).then(function (ok) {   // the same id twice counts once, so trying again is safe
          if (ok) { if (b.isConnected) finish('On its way to Basket Joy 🧺'); else { var x = find(id); if (x) { x.Basket = true; save(); render(); } } return; }
          if (!b.isConnected) { say('That didn’t reach Basket Joy. Open the task to try again'); return; }
          b.disabled = false; b.textContent = 'Try again';
          $('bkNote').textContent = 'That didn’t go through. Try again, or copy the list and paste it in Basket Joy.';
        });
      };
    });
  }
  function basketConnect(backTo) {
    var on = basketCode();
    var html = '<h2>🧺 Connect Basket Joy</h2><p class="muted">' + (on ? 'Connected. Shopping tasks can be sent with one tap.' : 'In Basket Joy, open <b>Menu</b>, then <b>Daily Joy</b>, then <b>Connect</b>, and copy the code. Then paste it here. You only do this once.') + '</p>' +
      '<input class="field" id="bkCode" placeholder="BJ1.…" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Code from Basket Joy"' + (on ? ' value="BJ1.' + on + '"' : '') + '>' +
      (!on && navigator.clipboard && navigator.clipboard.readText ? '<button type="button" class="btn soft cal-btn" id="bkPaste">📋 Paste the code</button>' : '') + '<p class="muted" id="bkCodeNote" role="status"></p>' +
      '<div class="sheet-actions">' + (on ? '<button type="button" class="btn soft" id="bkOff">Disconnect</button>' : '<button type="button" class="btn soft" id="bkCancel">‹ Back</button>') + '<button type="button" class="btn primary" id="bkSave">' + (on ? 'Save' : backTo ? 'Connect and send' : 'Connect') + '</button></div>' +
      (!on && backTo ? '<button type="button" class="btn ghost small bk-link" id="bkCopyWay">Copy the list instead</button>' : '');
    openSheet(html, function () {
      function leave() { closeSheet(); }
      if ($('bkCopyWay')) $('bkCopyWay').onclick = function () { basketSheet(backTo); };
      if ($('bkPaste')) $('bkPaste').onclick = function () {
        navigator.clipboard.readText().then(function (s) {
          if (!$('bkCode')) return;
          var c = readBasketCode(s);
          if (c) { $('bkCode').value = 'BJ1.' + c; $('bkSave').click(); } else $('bkCodeNote').textContent = 'No code copied yet. Copy it in Basket Joy first.';
        }, function () { if ($('bkCode')) $('bkCode').focus(); });
      };
      if ($('bkOff')) $('bkOff').onclick = function () { lsSet(BASKET, ''); say('Basket Joy disconnected'); leave(); };
      if ($('bkCancel')) $('bkCancel').onclick = function () { if (backTo) leave(); else menuSheet(); };
      $('bkSave').onclick = function () {
        var c = readBasketCode($('bkCode').value);
        if (!c) { $('bkCodeNote').textContent = 'That doesn’t look like the code. It starts with BJ1.'; return; }
        lsSet(BASKET, c); say('Basket Joy connected 🧺'); leave();
        if (!on && backTo && find(backTo)) basketTap(backTo);
      };
    });
  }

  // ---------- The companion that grows (drawn in companion.js) ----------
  var WEAR = 'dailyjoy.palWear';
  function wear() { var w = {}; try { w = JSON.parse(lsGet(WEAR) || '{}'); } catch (e) {} w = w && typeof w === 'object' ? w : {}; return { hat: typeof w.hat === 'string' ? w.hat : 'auto', room: typeof w.room === 'string' ? w.room : 'auto' }; }
  function earned(list, id, L) {   // the picked one if it is earned, else the newest one earned
    var mine = list.filter(function (x) { return x.from <= L; }), hit = mine.filter(function (x) { return x.id === id; })[0];
    return hit || mine[mine.length - 1] || null;
  }
  function palLook(mood) {
    var L = levelOf(game ? game.xp : 0), w = wear(), h = w.hat ? earned(DJPal.hats, w.hat, L) : null, r = earned(DJPal.rooms, w.room, L);
    return { kind: palChoice(), level: L, hat: h ? h.id : '', room: r.id, mood: mood || palMood.m };
  }
  function palHead() { return window.DJPal ? DJPal.head(palLook()) : palChoice(); }
  function palDraw(mood) { return window.DJPal ? DJPal.draw(palLook(mood)) : palChoice(); }
  function giftsAt(L) { return window.DJPal ? DJPal.hats.concat(DJPal.rooms).filter(function (x) { return x.from === L; }) : []; }
  function growsAt(L) { return window.DJPal ? DJPal.stages.filter(function (x) { return x.from === L && L > 1; })[0] : null; }
  function nextGift(L) {
    if (!window.DJPal) return '';
    var all = DJPal.hats.concat(DJPal.rooms).filter(function (x) { return x.from > L; }).sort(function (a, b) { return a.from - b.from; })[0], g = DJPal.stages.filter(function (x) { return x.from > L; })[0];
    if (g && (!all || g.from <= all.from)) return 'At level ' + g.from + ' it grows up: ' + g.name + (all && all.from === g.from ? ', with a new ' + all.n.toLowerCase() : '') + '.';
    return all ? 'Next at level ' + all.from + ': ' + all.n + '.' : 'You have every hat and every room!';
  }

  // ---------- Calendar reminder (.ics with alerts) ----------
  // iOS shows these as real notifications even when this app is closed.
  function icsText(s) { return String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n'); }
  function icsStamp(d) {
    return d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + 'T' + pad(d.getHours()) + pad(d.getMinutes()) + '00';
  }
  function buildIcs(t) {
    var p = t.Time.split(':'), start = parseKey(t.Date);
    start.setHours(+p[0], +p[1], 0, 0);
    var end = new Date(start.getTime() + 30 * 60000), now = new Date();
    var z = now.getUTCFullYear() + pad(now.getUTCMonth() + 1) + pad(now.getUTCDate()) + 'T' + pad(now.getUTCHours()) + pad(now.getUTCMinutes()) + pad(now.getUTCSeconds()) + 'Z';
    var title = icsText(t.Title);
    function alarm(trigger, text) { // text is already escaped
      return ['BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + text, 'TRIGGER:' + trigger, 'END:VALARM'];
    }
    var lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Daily Joy//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
      'BEGIN:VEVENT', 'UID:' + t.Id + '-' + icsStamp(start) + '@dailyjoy', 'DTSTAMP:' + z,
      'DTSTART:' + icsStamp(start), 'DTEND:' + icsStamp(end), 'SUMMARY:⏰ ' + title];
    if (t.Notes) lines.push('DESCRIPTION:' + icsText(t.Notes));
    lines = lines.concat(alarm('-PT10M', title + ' (in 10 minutes)'), alarm('PT0S', title + ' (now!)'), ['END:VEVENT', 'END:VCALENDAR']);
    return lines.join('\r\n') + '\r\n';
  }
  function addToCalendar(t) {
    var ics = buildIcs(t);
    var name = (t.Title.replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-').slice(0, 30) || 'reminder') + '.ics';
    var file = null;
    try { file = new File([ics], name, { type: 'text/calendar' }); } catch (e) {}
    var ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
    var standalone = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
    // Home Screen app on iPhone: the file would only open in a basic viewer, so hand off to real Safari
    // with cal.html (a new window leaves the app, and Safari shows the "Add to Calendar" screen).
    if (ios && standalone) {
      var a = document.createElement('a');
      a.href = 'cal.html#d=' + encodeURIComponent(ics);
      a.target = '_blank'; a.rel = 'noopener';
      document.body.appendChild(a); a.click(); a.remove();
      say('Opening Safari to add it 📅');
      return;
    }
    // iPhone Safari: open a real web address that serves the calendar file (the service worker answers it).
    if (ios && 'serviceWorker' in navigator && navigator.serviceWorker.controller) {
      var w = null;
      try { w = window.open('reminder.ics?d=' + encodeURIComponent(ics), '_blank'); } catch (e) {}
      if (w) return;
    }
    if (file && navigator.canShare && navigator.canShare({ files: [file] }) && /iphone|ipad|ipod|android/i.test(navigator.userAgent)) {
      navigator.share({ files: [file], title: t.Title }).catch(function () {});
      return;
    }
    var url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
    var a = document.createElement('a');
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
    say('Calendar file ready 📅');
  }

  // ---------- In-app alarm (works while Daily Joy is open) ----------
  var ALARM = 'dailyjoy.alarm', FIRED = 'dailyjoy.fired';
  var alarmOn = (function () { try { return localStorage.getItem(ALARM) !== '0'; } catch (e) { return true; } })();
  var fired = (function () {
    try { var f = JSON.parse(localStorage.getItem(FIRED) || '{}'); return f && typeof f === 'object' && !Array.isArray(f) ? f : {}; } catch (e) { return {}; }
  })();
  var snoozed = {}, alarmShowing = null, chimeTimer = null, audio = null, needSound = false;

  function saveFired() {
    var cutoff = Date.now() - 3 * 86400000;
    Object.keys(fired).forEach(function (k) { if (fired[k] < cutoff) delete fired[k]; });
    try { localStorage.setItem(FIRED, JSON.stringify(fired)); } catch (e) {}
  }
  // The chime is a small generated WAV played through a normal <audio> element. On iPhone that plays
  // through the media channel (works with the silent switch on), unlike Web Audio, which gets muted.
  var chimeEl = null, chimeReady = false;
  // The sounds to choose from. Each is a few notes: [start in s, pitch in Hz, loudness, pitch at the end (a slide)].
  // tone is the instrument: [times the pitch, loudness, how fast it fades] for every part of the note.
  var CHIME = 'dailyjoy.chime';
  var CHIMES = [
    { id: 'sparkle', n: 'Sparkle', e: '✨', secs: 1.5, gain: .45, tone: [[1, 1, 5]], notes: [[0, 880], [.16, 1108.7], [.32, 1318.5], [.48, 1760]] },
    { id: 'musicbox', n: 'Music box', e: '🎠', secs: 1.9, tone: [[1, 1, 4.5], [3, .25, 9], [5.4, .12, 16]], notes: [[0, 1046.5], [.2, 1318.5], [.4, 1568], [.6, 1318.5], [.8, 2093], [1, 1568, .8]] },
    { id: 'marimba', n: 'Marimba', e: '🪵', secs: 1.5, tone: [[1, 1, 9], [3.9, .3, 26], [9.2, .08, 50]], notes: [[0, 523.3], [.13, 659.3], [.26, 784], [.39, 1046.5], [.65, 784, .8], [.78, 1046.5]] },
    { id: 'birds', n: 'Little birds', e: '🐤', secs: 1.7, tone: [[1, 1, 14], [2, .12, 20]], notes: [[0, 2300, .9, 3300], [.13, 2500, 1, 3500], [.26, 2300, .9, 3300], [.62, 3000, .8, 2200], [.78, 2900, .8, 2100], [1.1, 2400, 1, 3600], [1.23, 2600, 1, 3700]] },
    { id: 'bubbles', n: 'Bubbles', e: '🫧', secs: 1.4, tone: [[1, 1, 17]], notes: [[0, 400, 1, 900], [.14, 560, .9, 1250], [.25, 480, 1, 1050], [.44, 700, .9, 1600], [.56, 520, 1, 1150], [.76, 640, .9, 1500], [.88, 860, 1, 1900]] },
    { id: 'doorbell', n: 'Ding dong', e: '🔔', secs: 1.9, tone: [[1, 1, 2.8], [2, .4, 5], [3, .22, 8], [4.2, .1, 14]], notes: [[0, 659.3], [.55, 523.3]] },
    { id: 'harp', n: 'Fairy harp', e: '🧚', secs: 1.9, tone: [[1, 1, 3.6], [2, .35, 6], [3, .12, 10]], notes: [[0, 523.3], [.08, 587.3], [.16, 659.3], [.24, 784], [.32, 880], [.4, 1046.5], [.48, 1174.7], [.56, 1318.5], [.64, 1568], [.76, 2093, 1.1]] },
    { id: 'wakeup', n: 'Wake up!', e: '📣', secs: 1.7, tone: [[1, 1, 6], [2, .5, 6], [3, .4, 7], [4, .2, 9]], notes: [[0, 784], [.12, 784], [.24, 784], [.36, 1046.5, 1.1], [.8, 784], [.92, 784], [1.04, 1318.5, 1.1]] }
  ];
  function chimeNow() { var id = lsGet(CHIME); return CHIMES.filter(function (c) { return c.id === id; })[0] || CHIMES[0]; }
  var CHIME_RATE = 22050, chimeMade = {};
  function chimeSamples(c) {   // drawn once per sound, as numbers from -1 to 1
    if (chimeMade[c.id]) return chimeMade[c.id];
    var n = Math.floor(CHIME_RATE * c.secs), out = new Float32Array(n), peak = 0, i;
    c.notes.forEach(function (q) {
      var from = Math.floor(q[0] * CHIME_RATE), slide = q[3] ? (q[3] - q[1]) / .11 : 0, turn = 0;
      for (var j = from; j < n; j++) {
        var t = (j - from) / CHIME_RATE, s = 0;
        c.tone.forEach(function (p) { if (q[1] * p[0] < 10000) s += p[1] * Math.sin(turn * p[0]) * Math.exp(-t * p[2]); });
        out[j] += s * (q[2] || 1) * Math.min(1, t / (c.id === 'sparkle' ? .015 : .005));
        turn += 2 * Math.PI * (q[1] + slide * Math.min(t, .11)) / CHIME_RATE;
      }
    });
    for (i = 0; i < n; i++) peak = Math.max(peak, Math.abs(out[i]));
    var gain = c.gain || .85 / peak, tail = CHIME_RATE * .06;
    for (i = 0; i < n; i++) out[i] = Math.max(-1, Math.min(1, out[i] * gain)) * Math.min(1, (n - i) / tail);   // the end fades, so it never clicks
    return (chimeMade[c.id] = out);
  }
  function makeChimeUrl() {
    var data = chimeSamples(chimeNow()), rate = CHIME_RATE, n = data.length;
    var buf = new ArrayBuffer(44 + n * 2), v = new DataView(buf);
    function str(o, s) { for (var i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); }
    str(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); str(8, 'WAVE'); str(12, 'fmt ');
    v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
    str(36, 'data'); v.setUint32(40, n * 2, true);
    for (var i = 0; i < n; i++) v.setInt16(44 + i * 2, data[i] * 32767, true);
    return URL.createObjectURL(new Blob([buf], { type: 'audio/wav' }));
  }
  function chimeFresh() {   // another sound was picked: the player gets the new one the next time it rings
    if (!chimeUrl) return;
    var old = chimeUrl; chimeUrl = makeChimeUrl(); setTimeout(function () { URL.revokeObjectURL(old); }, 4000);
  }
  function playChimeNow() {   // must be called inside a tap: iOS only lets a tap start sound
    unlockAudio.skipDance = true; unlockAudio(); unlockAudio.skipDance = false;
    if (webMode) { chime(); return; }
    if (!chimeEl) { webChime(); return; }
    clearTimeout(releaseTimer); useChime(); chimeEl.muted = false; chimeReady = true; rewind();
    var p = chimeEl.play(); if (p && p.catch) p.catch(webChime);
  }
  function chimeSheet() {
    var html = '<h2>🎵 Alarm sound</h2><p class="muted">Tap one to hear it. It rings for reminders and the focus timer while Daily Joy is open. When the app is closed, the iPhone uses its own sound.</p><div class="opts" id="chimeList">' +
      CHIMES.map(function (c) { return '<button type="button" class="opt" data-v="' + c.id + '"><span class="oe">' + c.e + '</span><span class="ol">' + c.n + '</span><span class="os"></span></button>'; }).join('') +
      '</div><p class="muted">Can’t hear anything? Turn the volume up with the side buttons.</p><div class="sheet-actions"><button type="button" class="btn primary" id="chimeOk">Done</button></div>';
    openSheet(html, function (s) {
      function mark() {
        var cur = chimeNow().id;
        s.querySelectorAll('.opt').forEach(function (b) { var on = b.dataset.v === cur; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); b.querySelector('.os').textContent = on ? '✓ Chosen' : '▶ Listen'; });
      }
      s.querySelectorAll('.opt').forEach(function (b) {
        b.onclick = function () {
          lsSet(CHIME, b.dataset.v); mark();
          chimeFresh();
          playChimeNow();
        };
      });
      $('chimeOk').onclick = closeSheet;
      mark();
    });
  }
  // iOS only lets a page make sound after a tap, so unlock audio on the first touch.
  var chimeUrl = null, silentUrl = null, unlocking = false;
  function makeSilentUrl() {
    var rate = 8000, n = 800, buf = new ArrayBuffer(44 + n * 2), v = new DataView(buf);   // 0.1 s of silence
    function str(o, s) { for (var i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); }
    str(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); str(8, 'WAVE'); str(12, 'fmt ');
    v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
    str(36, 'data'); v.setUint32(40, n * 2, true);
    return URL.createObjectURL(new Blob([buf], { type: 'audio/wav' }));
  }
  // Make sure the element holds the real chime (the unlock step swaps in silence for a moment).
  function useChime() { if (chimeEl && chimeUrl && chimeEl.src !== chimeUrl) { chimeEl.src = chimeUrl; } }
  // After the sound is over, empty the element so iOS removes the "Now Playing" card from the lock screen.
  // (The element stays "unlocked", so the next alarm can still play it.)
  var releaseTimer = null;
  // iOS 17+ lets a page choose how its audio behaves; with 'playback' Web Audio plays even with the silent switch on.
  var webMode = (function () { try { return !!(navigator.audioSession && (window.AudioContext || window.webkitAudioContext)); } catch (e) { return false; } })();
  function releaseChime() {
    clearTimeout(releaseTimer);
    releaseTimer = setTimeout(function () {
      if (!chimeEl || !chimeEl.paused) return;
      try { chimeEl.removeAttribute('src'); chimeEl.load(); } catch (e) {}
      try { if (navigator.mediaSession) { navigator.mediaSession.metadata = null; navigator.mediaSession.playbackState = 'none'; } } catch (e) {}
    }, 400);
  }
  function rewind() { try { chimeEl.currentTime = 0; } catch (e) {} }
  function newChimeEl() {
    chimeUrl = makeChimeUrl(); chimeEl = new Audio(chimeUrl); chimeEl.preload = 'auto';
    chimeEl.addEventListener('ended', releaseChime);
    chimeEl.addEventListener('pause', releaseChime);
  }
  function unlockAudio() {
    if (listening && !alarmShowing) return;   // the microphone has the sound system now
    if (!webMode) { try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {} }
    if (webMode) {
      // Web Audio only: no <audio> element, so iOS shows no "Now Playing" card on the lock screen.
      try {
        var AC0 = window.AudioContext || window.webkitAudioContext;
        if (AC0) {
          if (!audio) audio = new AC0();
          if (audio.state !== 'running') {
            audio.resume().then(function () {
              if (needSound && alarmShowing && audio.state === 'running') {
                needSound = false; var h0 = document.getElementById('alarmHint'); if (h0) h0.hidden = true; webChime();
              }
            }, function () {});
          } else if (needSound && alarmShowing) {
            needSound = false; var h1 = document.getElementById('alarmHint'); if (h1) h1.hidden = true; webChime();
          }
        }
      } catch (e) {}
      return;
    }
    try {
      if (!chimeEl) newChimeEl();
      if (needSound && alarmShowing && !unlockAudio.skipDance) {
        // The app was opened by tapping a notification, so no touch happened yet and the alarm was silent.
        // Play the REAL chime right here, inside the touch itself (iOS only allows sound from a touch).
        useChime(); chimeEl.muted = false;
        rewind();
        // Mark as ready at once so the touch's other events (touchend, click) don't swap in the silent clip mid-chime.
        needSound = false; chimeReady = true; unlocking = false;
        var h = document.getElementById('alarmHint'); if (h) h.hidden = true;
        var rp = chimeEl.play();
        if (rp && rp.catch) rp.catch(function () { chimeReady = false; if (alarmShowing) needSound = true; });
      } else if (!chimeReady && !unlocking && !unlockAudio.skipDance) {
        // Unlock the element by playing SILENCE (not the chime), so nothing audible can leak out.
        unlocking = true;
        if (!silentUrl) silentUrl = makeSilentUrl();
        chimeEl.src = silentUrl;
        var finish = function (ok) {
          unlocking = false;
          if (ok) chimeReady = true;
          if (chimeEl.src === silentUrl) { chimeEl.pause(); chimeEl.src = chimeUrl; releaseChime(); }
          // The app was opened from a notification: no tap happened yet, so the alarm was silent. Ring now.
          if (ok && needSound) { needSound = false; var h = document.getElementById('alarmHint'); if (h) h.hidden = true; if (alarmShowing) chime(); }
        };
        var pr = chimeEl.play();
        if (pr && pr.then) pr.then(function () { finish(true); }, function () { finish(false); }); else finish(true);
      }
    } catch (e) { unlocking = false; }
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (AC) {
        if (!audio) audio = new AC();
        if (audio.state !== 'running') audio.resume();
      }
    } catch (e) {}
  }
  ['pointerdown', 'touchend', 'click', 'keydown'].forEach(function (ev) { document.addEventListener(ev, unlockAudio, { passive: true }); });

  function chime() {
    if (webMode) {
      try {
        if (!audio) audio = new (window.AudioContext || window.webkitAudioContext)();
        if (audio.state === 'running') webChime();
        else audio.resume().then(function () { if (audio.state === 'running') webChime(); }, function () {});
      } catch (e) {}
      return;
    }
    if (!chimeEl) { try { newChimeEl(); } catch (e) {} }
    clearTimeout(releaseTimer);
    if (chimeEl && chimeReady) {
      try { useChime(); chimeEl.muted = false; rewind(); var p = chimeEl.play(); if (p && p.catch) p.catch(webChime); return; } catch (e) {}
    }
    // Not unlocked yet (e.g. opened from a notification): still try the real chime, then the backup beep.
    try { if (chimeEl) { useChime(); chimeEl.muted = false; rewind(); var p2 = chimeEl.play(); if (p2 && p2.catch) p2.catch(webChime); return; } } catch (e) {}
    webChime();
  }
  function webChime() {
    if (!audio || audio.state !== 'running') return;
    if (webMode) {
      // "playback" only while the chime sounds (so it rings with the silent switch on), then back to normal
      // so iOS drops the lock-screen media card.
      try { navigator.audioSession.type = 'playback'; } catch (e) {}
      clearTimeout(webChime.t);
      webChime.t = setTimeout(function () { try { navigator.audioSession.type = 'auto'; } catch (e) {} }, chimeNow().secs * 1000 + 200);
      // Pause the audio engine once the chime is done, so iOS can drop the lock-screen card.
      // The next chime (or a tap) resumes it.
      clearTimeout(webChime.s);
      webChime.s = setTimeout(function () { try { if (audio && audio.state === 'running') audio.suspend(); } catch (e) {} }, chimeNow().secs * 1000 + 300);
    }
    try { if (webChime.now) webChime.now.stop(); } catch (e) {}   // a new one never plays over the last one
    var data = chimeSamples(chimeNow()), clip = audio.createBuffer(1, data.length, CHIME_RATE), src = audio.createBufferSource();
    clip.getChannelData(0).set(data); src.buffer = clip; src.connect(audio.destination); src.start(); webChime.now = src;
  }
  function ringAlarm() {
    chime();
    var act = navigator.userActivation;
    if (navigator.vibrate && (!act || act.hasBeenActive)) navigator.vibrate([200, 100, 200]);
  }
  function stopRinging() { clearInterval(chimeTimer); chimeTimer = null; }

  // A task that keeps reminding until it is done: marked "Keep reminding", or high priority.
  function nagging(t) { return !t.Done && (t.Nag || t.Priority === 2); }
  // Moves a task to another day/time (used by "This evening" and "Tomorrow morning").
  function rescheduleTask(id, when, message) {
    var y = find(id); if (!y) return;
    y.Date = key(when); y.Time = pad(when.getHours()) + ':' + pad(when.getMinutes());
    save(); say(message); render();
  }

  function showAlarm(t) {
    alarmShowing = t.Id;
    var c = cat(t.Category), box = $('alarm');
    box.innerHTML = '<div class="alarm-card"><div class="alarm-bell" aria-hidden="true">⏰</div>' +
      '<div class="alarm-time">' + timeDisp(t.Time) + '</div>' +
      '<div class="alarm-title">' + esc(tidy(t.Title)) + '</div>' +
      (noteLine(t.Notes) ? '<div class="alarm-notes">' + esc(noteLine(t.Notes)) + '</div>' : '') +
      (actPills(t) ? '<div class="t-meta big-links">' + actPills(t) + '</div>' : '') +
      '<div class="alarm-cat" style="--tc:' + c.color + '">' + c.emoji + ' ' + c.name + '</div>' +
      '<div class="alarm-actions"><button type="button" class="btn primary" data-a="done">✅ Done</button>' +
      '<div class="alarm-snooze"><button type="button" class="btn soft" data-a="s10">💤 +10 min</button>' +
      '<button type="button" class="btn soft" data-a="s60">⏳ +1 hour</button>' +
      '</div>' +
      (nagging(t) ? '<div class="alarm-nag">🔔 Keeps reminding you until it’s done</div>' : '') +
      '<button type="button" class="btn ghost" data-a="dismiss">Dismiss</button></div></div>';
    box.hidden = false;
    requestAnimationFrame(function () { box.classList.add('show'); });
    var rings = 0;
    needSound = !chimeReady;
    if (nagging(t)) snoozed[t.Id] = Date.now() + 7 * 60000;   // unless answered, ask again in 7 minutes
    ringAlarm(); stopRinging();
    // Rings every 4 seconds until you pick an option (no time limit).
    chimeTimer = setInterval(ringAlarm, 4000);
    box.querySelectorAll('button').forEach(function (b) {
      b.onclick = function () {
        var a = b.dataset.a;
        delete snoozed[t.Id];
        if (a === 'done') { var x = find(t.Id); var gd = null; if (x) { x.Done = true; save(); gd = gameDone(x); celebrate(gd); } say(gd && (gd.levelUp || gd.badges.length) ? gameText(gd) + xpTag(gd) : 'Nice, done! ✅' + (gd ? xpTag(gd) : '')); }
        else if (a === 's10' || a === 's60') {
          // Snoozing moves the task itself: 4:00 PM + 10 min = 4:10 PM (from now if that time already passed).
          var mins = a === 's10' ? 10 : 60, sx = find(t.Id);
          if (sx && sx.Time) {
            var sp = sx.Time.split(':'), sd = parseKey(sx.Date); sd.setHours(+sp[0], +sp[1], 0, 0);
            var nw = new Date(sd.getTime() + mins * 60000);
            if (nw.getTime() <= Date.now()) nw = new Date(Date.now() + mins * 60000);
            rescheduleTask(t.Id, nw, 'Moved to ' + timeDisp(pad(nw.getHours()) + ':' + pad(nw.getMinutes())) + ' 💤');
          } else snoozed[t.Id] = Date.now() + mins * 60000;
        }
        else if (a === 'dismiss' && nagging(t)) {
          snoozed[t.Id] = Date.now() + 7 * 60000;
          say('I’ll ask again in 7 minutes 🔔');
        }
        hideAlarm();
        render();
      };
    });
  }
  function hideAlarm() {
    var box = $('alarm');
    stopRinging(); alarmShowing = null;
    box.classList.remove('show');
    setTimeout(function () { if (!alarmShowing) { box.hidden = true; box.innerHTML = ''; } checkAlarms(); }, 250);
  }

  function checkAlarms() {
    if (!alarmOn || alarmShowing) return;
    var now = Date.now(), tk = key(today()), yk = key(addDays(today(), -1)), next = null;
    tasks.some(function (t) {
      if (t.Done || !t.Time || (t.Date !== tk && t.Date !== yk)) return false;   // yesterday: due just before midnight
      var p = t.Time.split(':'), due = parseKey(t.Date); due.setHours(+p[0], +p[1], 0, 0);
      var id = t.Id + '|' + t.Date + '|' + t.Time;
      if (snoozed[t.Id]) { if (snoozed[t.Id] > now) return false; delete snoozed[t.Id]; next = t; return true; }
      if (fired[id] || now < due.getTime() || now - due.getTime() > 2 * 3600000) return false;
      fired[id] = now; saveFired(); next = t; return true;
    });
    if (next) showAlarm(next);
  }

  // ---------- Streaks, briefing, wrap-up, weekly recap ----------
  var BRIEF = 'dailyjoy.brief', WRAP = 'dailyjoy.wrap', WRAPSHOWN = 'dailyjoy.wrapShown', RECAPSHOWN = 'dailyjoy.recapShown', PHONE = 'dailyjoy.inbox';
  function lsGet(k) { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } }
  function lsSet(k, v) { try { if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); } catch (e) {} }
  function atTime(d, hhmm) { var p = hhmm.split(':'); return new Date(d.getFullYear(), d.getMonth(), d.getDate(), +p[0], +p[1]).getTime(); }
  function plural(n, w) { return n + ' ' + w + (n === 1 ? '' : 's'); }

  // Days in a row where everything planned was finished (today counts once it is all done).
  function allDone(list) { return list.length > 0 && list.every(function (t) { return t.Done; }); }
  function streakCount() {
    var n = 0, d = today();
    if (!allDone(tasksOn(key(d)))) d = addDays(d, -1);
    for (var i = 0; i < 400; i++) {
      if (!allDone(tasksOn(key(d)))) break;
      n++; d = addDays(d, -1);
    }
    return n;
  }

  // ---------- Joy: XP, levels, badges and a little companion ----------
  var GAME = 'dailyjoy.game', PALKEY = 'dailyjoy.pal';
  var PALS = ['🐱', '🐶', '🐰', '🦊', '🐼', '🐥', '🦄', '🐢'];
  var TITLES = ['Sprout', 'Joy Seeker', 'Spark', 'Go-Getter', 'Star', 'Trailblazer', 'Hero', 'Legend', 'Superstar', 'Joy Master',
    'Rising Star', 'Dynamo', 'Glow Getter', 'Mastermind', 'Joy Wizard', 'Joy Knight', 'Joy Royalty', 'Joy Champion', 'Mythic', 'Living Legend'];
  var BADGES = [
    { id: 'first',   e: '🌱', n: 'First step',       d: 'Finish your first task',            ok: function (s) { return s.total >= 1; } },
    { id: 't10',     e: '✅', n: 'Getting going',    d: 'Finish 10 tasks',                   ok: function (s) { return s.total >= 10; } },
    { id: 't50',     e: '💪', n: 'On a roll',        d: 'Finish 50 tasks',                   ok: function (s) { return s.total >= 50; } },
    { id: 't100',    e: '🏆', n: 'Centurion',        d: 'Finish 100 tasks',                  ok: function (s) { return s.total >= 100; } },
    { id: 'day5',    e: '⚡', n: 'Power day',        d: 'Finish 5 tasks in one day',         ok: function (s) { return s.day >= 5; } },
    { id: 'day10',   e: '🚀', n: 'Unstoppable',      d: 'Finish 10 tasks in one day',        ok: function (s) { return s.day >= 10; } },
    { id: 'perfect', e: '🎉', n: 'Perfect day',      d: 'Finish everything planned for a day', ok: function (s) { return s.perfect >= 1; } },
    { id: 'p5',      e: '🎊', n: 'Five perfect days', d: 'Have 5 perfect days',              ok: function (s) { return s.perfect >= 5; } },
    { id: 'streak3', e: '🔥', n: '3 days in a row',  d: 'Perfect days 3 in a row',           ok: function (s) { return s.streak >= 3; } },
    { id: 'streak7', e: '☄️', n: 'A full week',      d: 'Perfect days 7 in a row',           ok: function (s) { return s.streak >= 7; } },
    { id: 'streak30', e: '🌟', n: 'Monthly star',    d: 'Perfect days 30 in a row',          ok: function (s) { return s.streak >= 30; } },
    { id: 'high5',   e: '🎯', n: 'Big hitter',       d: 'Finish 5 high-priority tasks',      ok: function (s) { return s.high >= 5; } },
    { id: 'early',   e: '🌅', n: 'Early bird',       d: 'Finish a task before 2 pm',         ok: function (s) { return s.hour >= 0 && s.hour < 14; } },
    { id: 'owl',     e: '🦉', n: 'Night owl',        d: 'Finish a task after 10 pm',         ok: function (s) { return s.hour >= 22; } },
    { id: 'lv5',     e: '👑', n: 'Level 5',          d: 'Reach level 5',                     ok: function (s) { return s.level >= 5; } },
    { id: 'p10',     e: '💯', n: 'Ten perfect days', d: 'Have 10 perfect days',              ok: function (s) { return s.perfect >= 10; } },
    { id: 'streak14', e: '📅', n: 'Two-week streak', d: 'Perfect days 14 in a row',          ok: function (s) { return s.streak >= 14; } },
    { id: 't250',    e: '🏃', n: 'Marathon',         d: 'Finish 250 tasks',                  ok: function (s) { return s.total >= 250; } },
    { id: 'weekend', e: '🏖️', n: 'Weekend warrior',  d: 'Finish a task on a Saturday or Sunday', ok: function (s) { return s.dow === 0 || s.dow === 6; } },
    { id: 'lv10',    e: '💎', n: 'Joy Master',       d: 'Reach level 10', ok: function (s) { return s.level >= 10; } }
  ];
  var palMood = { e: '✨', line: '', sleepy: false };
  function lvlStart(L) { return 25 * (L - 1) * L; }   // level 2 at 50 XP, 3 at 150, 4 at 300, 5 at 500 ...
  // Closed form (no loop), so even a hand-edited backup with a giant XP number cannot freeze the app.
  function levelOf(xp) {
    xp = +xp; if (!isFinite(xp) || xp <= 0) return 1;
    var L = Math.max(1, Math.floor((1 + Math.sqrt(1 + 4 * xp / 25)) / 2));
    while (L > 1 && lvlStart(L) > xp) L--;
    while (lvlStart(L + 1) <= xp) L++;
    return L;
  }
  var GAME_MAX = 10000000;
  function gameNum(v) { v = Math.floor(+v); return isFinite(v) && v > 0 ? Math.min(v, GAME_MAX) : 0; }
  function levelTitle(L) { return TITLES[Math.min(L - 1, TITLES.length - 1)]; }
  function palChoice() { var p = lsGet(PALKEY); return PALS.indexOf(p) >= 0 ? p : PALS[0]; }
  function saveGame() { try { localStorage.setItem(GAME, JSON.stringify(game)); } catch (e) {} }
  function gameStats(day, hour, dow) {
    return { total: game.total, high: game.high, perfect: game.perfect, day: day, streak: streakCount(), level: levelOf(game.xp), hour: hour, dow: dow };
  }
  function checkBadges(s, silent) {
    var got = [];
    BADGES.forEach(function (b) {
      if (!game.badges[b.id] && b.ok(s)) { game.badges[b.id] = key(today()); if (!silent) got.push(b); }
    });
    return got;
  }
  function normGame(g) {
    if (!g || typeof g !== 'object' || Array.isArray(g)) g = {};
    var o = { xp: gameNum(g.xp), total: gameNum(g.total), high: gameNum(g.high), perfect: gameNum(g.perfect), paid: {}, badges: {} };
    if (g.paid && typeof g.paid === 'object' && !Array.isArray(g.paid)) Object.keys(g.paid).slice(0, 2000).forEach(function (k) { o.paid[String(k).slice(0, 100)] = 1; });
    if (g.badges && typeof g.badges === 'object' && !Array.isArray(g.badges)) {
      BADGES.forEach(function (b) { if (g.badges[b.id]) o.badges[b.id] = String(g.badges[b.id]).slice(0, 10); });
    }
    return o;
  }
  function loadGame() {
    var g = {}, fresh = false;
    try { g = JSON.parse(localStorage.getItem(GAME) || ''); } catch (e) { g = null; }
    if (!g || typeof g !== 'object' || Array.isArray(g)) { g = {}; fresh = true; }
    g = normGame(g);
    game = g;
    if (fresh) {
      // First time: give credit for everything already finished, quietly.
      var perDay = {}, bestDay = 0;
      tasks.forEach(function (t) {
        if (!t.Done) return;
        game.paid[t.Id + '|' + t.Date] = 1;
        game.xp += 5 + 5 * Math.max(0, Math.min(2, +t.Priority || 0)); game.total++;
        if (t.Priority === 2) game.high++;
        perDay[t.Date] = (perDay[t.Date] || 0) + 1;
      });
      Object.keys(perDay).forEach(function (k) {
        if (perDay[k] > bestDay) bestDay = perDay[k];
        if (allDone(tasksOn(k))) { game.paid['day|' + k] = 1; game.xp += 25; game.perfect++; }
      });
      checkBadges(gameStats(bestDay, -1, -1), true);
      saveGame();
    }
    return g;
  }
  // A task was just finished: pay out XP once per task, check for a level-up and new badges.
  function gameDone(t) {
    var out = { xp: 0, levelUp: 0, badges: [], perfect: false };
    // Pay once per task, whatever day it is on now (moving a done task to another day must not pay again).
    var k = t.Id + '|' + t.Date, pre = t.Id + '|';
    if (game.paid[k] || Object.keys(game.paid).some(function (x) { return x.indexOf(pre) === 0; })) return out;
    game.paid[k] = 1;
    var keys = Object.keys(game.paid);
    if (keys.length > 1500) keys.slice(0, keys.length - 1500).forEach(function (x) { delete game.paid[x]; });
    var before = levelOf(game.xp), gain = 5 + 5 * Math.max(0, Math.min(2, +t.Priority || 0));
    game.total++;
    if (t.Priority === 2) game.high++;
    var list = tasksOn(t.Date);
    if (allDone(list) && !game.paid['day|' + t.Date]) { game.paid['day|' + t.Date] = 1; game.perfect++; gain += 25; out.perfect = true; }
    game.xp += gain; out.xp = gain;
    var after = levelOf(game.xp);
    if (after > before) out.levelUp = after;
    var day = list.filter(function (x) { return x.Done; }).length;
    var now = new Date();
    out.badges = checkBadges(gameStats(day, now.getHours(), now.getDay()), false);
    saveGame();
    return out;
  }
  // The special part of the toast (level-up / new badge), or '' when there is nothing special.
  function gameText(g) {
    var parts = [];
    if (g.levelUp) parts.push('⬆️ Level ' + g.levelUp + ': ' + levelTitle(g.levelUp) + '!');
    g.badges.forEach(function (b) { parts.push('🏅 ' + b.n); });
    return parts.join(' · ');
  }
  function xpTag(g) { return g.xp ? ' +' + g.xp + ' XP' : ''; }
  function palHop() {
    var f = $('palFace'); if (!f) return;
    f.classList.remove('hop'); void f.offsetWidth; f.classList.add('hop');
  }
  // Celebration: a pal hop, and for a new level also confetti and a big pop-up card. Badges are named in the toast (gameText).
  // g is the result of gameDone / somedayPay ({levelUp, badges}); cards are shown one after another.
  var celQueue = [], celBusy = false, celTimer = 0;
  function celebrate(g) {
    if (!g || !(g.levelUp || (g.badges && g.badges.length))) return;
    palHop();
    if (!g.levelUp) return;   // a badge is told in the small message at the bottom; the big card is for a new level
    confetti();
    var got = giftsAt(g.levelUp).map(function (x) { return x.n; }), grew = growsAt(g.levelUp);
    celQueue.push({ cls: 'lvl', e: '⬆️', pal: palDraw('happy'), kick: 'LEVEL UP', title: 'Level ' + g.levelUp,
      sub: grew ? 'Your companion grew: ' + grew.name + '!' + (got.length ? ' New: ' + got.join(' and ') : '') : got.length ? 'New for your companion: ' + got.join(' and ') : levelTitle(g.levelUp) });
    if (!celBusy) setTimeout(celNext, 280);
    celBusy = true;
  }
  function celNext() {
    var old = $('celebrate'); if (old) old.remove();
    clearTimeout(celTimer);
    var c = celQueue.shift();
    if (!c) { celBusy = false; return; }
    var el = document.createElement('div');
    el.id = 'celebrate'; el.className = 'celebrate ' + c.cls; el.setAttribute('role', 'status');
    var rays = c.cls === 'lvl' ? '<i class="cel-rays"></i>' : '<i class="cel-rays"></i>';
    el.innerHTML = '<div class="cel-card">' + rays +
      '<div class="cel-emoji' + (c.pal ? ' pal' : '') + '">' + (c.pal || esc(c.e)) + '</div>' +
      '<div class="cel-kick">' + esc(c.kick) + '</div>' +
      '<div class="cel-title">' + esc(c.title) + '</div>' +
      '<div class="cel-sub">' + esc(c.sub || '') + '</div>' +
      (celQueue.length ? '<div class="cel-more">tap for next ›</div>' : '<div class="cel-more">tap to close</div>') + '</div>';
    el.onclick = function () { celNext(); };
    document.body.appendChild(el);
    if (!reduced()) { confetti(); }
    celTimer = setTimeout(celNext, celQueue.length ? 2200 : 3200);
  }
  function renderPal(total, done) {
    if (!game) return;
    var L = levelOf(game.xp), a = lvlStart(L), b = lvlStart(L + 1);
    var mood, line, m = '';
    if (!total) { mood = '💤'; m = 'sleepy'; line = 'Zzz… add a task to wake me up!'; }
    else if (done === total) { mood = xe('🎉', '🎁'); m = 'happy'; line = 'We did it! What a day!'; }
    else if (!done) { mood = '👀'; line = 'Ready when you are. Let’s go!'; }
    else { mood = xe('✨', '⭐'); line = done + ' down, ' + (total - done) + ' to go. Keep going!'; }
    palMood = { e: mood, line: line, sleepy: !total, m: m };
    var f = $('palFace');
    var src = palHead() + '<sup>' + mood + '</sup>';
    if (f._src !== src) { f._src = src; f.innerHTML = src; }
    f.classList.toggle('sleepy', !total);
    $('palLvl').textContent = 'Lv ' + L + ' · ' + levelTitle(L);
    $('palFill').style.width = Math.round((game.xp - a) / (b - a) * 100) + '%';
  }
  function joySheet() {
    var L = levelOf(game.xp), a = lvlStart(L), b = lvlStart(L + 1);
    var got = BADGES.filter(function (x) { return game.badges[x.id]; }).length, st = DJPal.stages[DJPal.stage(L)];
    function shelf(list, kind, draw) {
      return '<div class="pal-shelf ' + kind + '">' + (kind === 'hats' ? '<button type="button" data-k="hat" data-v="" aria-label="No hat"><span class="ps-pic">🚫</span><small>None</small></button>' : '') +
        list.map(function (x) {
          var open = x.from <= L;
          return '<button type="button" data-k="' + (kind === 'hats' ? 'hat' : 'room') + '" data-v="' + x.id + '"' + (open ? '' : ' disabled') + ' aria-label="' + x.n + (open ? '' : ', at level ' + x.from) + '"><span class="ps-pic">' + draw(x) + '</span><small>' + (open ? x.n : '🔒 Level ' + x.from) + '</small></button>';
        }).join('') + '</div>';
    }
    var html = '<h2>🌟 Your Joy</h2><button type="button" class="pal-scene" id="joyPal" aria-label="Your companion, ' + st.name + '"></button>' +
      '<div class="joy-lv"><b>Level ' + L + ' · ' + levelTitle(L) + '</b><div class="joy-bar"><i style="width:' + Math.round((game.xp - a) / (b - a) * 100) + '%"></i></div>' +
      '<small class="muted">' + (b - game.xp) + ' XP to level ' + (L + 1) + ' · ' + game.xp + ' XP in total</small></div>' +
      '<p class="muted"><b>' + st.name + '.</b> ' + esc(palMood.line) + ' ' + esc(nextGift(L)) + '</p>' +
      '<h3>Companion</h3><div class="pal-shelf pals" id="joyPick">' +
      PALS.map(function (p) { return '<button type="button" data-v="' + p + '" aria-label="Companion ' + p + '"><span class="ps-pic">' + DJPal.head({ kind: p }) + '</span></button>'; }).join('') + '</div>' +
      '<h3>Hats</h3>' + shelf(DJPal.hats, 'hats', DJPal.hat) + '<h3>Rooms</h3>' + shelf(DJPal.rooms, 'rooms', DJPal.room) +
      '<h3>Badges · ' + got + ' of ' + BADGES.length + '</h3><div class="badges">' +
      BADGES.map(function (x) {
        var on = !!game.badges[x.id];
        return '<div class="bdg' + (on ? '' : ' lock') + '"><span class="be">' + x.e + '</span><span><b>' + esc(x.n) + '</b><small>' + esc(x.d) + '</small></span></div>';
      }).join('') + '</div>' +
      '<h3>How it works</h3><p class="muted">Every finished task earns XP: 5 for low, 10 for normal and 15 for high priority. A perfect day (everything done) adds a 25 XP bonus. Your level, badges and theme travel with your Backup export.</p>';
    openSheet(html, function (s) {
      function mark() {
        var look = palLook();
        $('joyPal').innerHTML = DJPal.scene(look);
        s.querySelectorAll('#joyPick button').forEach(function (x) { x.classList.toggle('on', x.dataset.v === look.kind); });
        s.querySelectorAll('[data-k]').forEach(function (x) { x.classList.toggle('on', x.dataset.v === (x.dataset.k === 'hat' ? look.hat : look.room)); });
        renderPal(+$('palBtn').dataset.total || 0, +$('palBtn').dataset.done || 0);
      }
      function hop() { var g = $('joyPal').querySelector('.pal-live'); if (g) { g.classList.remove('hop'); void $('joyPal').offsetWidth; g.classList.add('hop'); } }
      s.querySelectorAll('#joyPick button').forEach(function (x) { x.onclick = function () { lsSet(PALKEY, x.dataset.v); mark(); hop(); }; });
      s.querySelectorAll('[data-k]').forEach(function (x) {
        x.onclick = function () {
          var w = wear(); w[x.dataset.k] = x.dataset.v; lsSet(WEAR, JSON.stringify(w)); mark();
          if (x.dataset.k === 'hat') hop(); else $('joyPal').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        };
      });
      $('joyPal').onclick = function () { hop(); sparkle(this, 14); };
      mark();
    }, 'joy');
  }
  // Text size: '' normal, 'l' large, 'xl' extra large. The styles multiply every text size by --fs.
  var TEXTSIZE = 'dailyjoy.textSize';
  function applyTextSize() {
    var v = lsGet(TEXTSIZE);
    if (v === 'l' || v === 'xl') document.documentElement.dataset.text = v; else document.documentElement.removeAttribute('data-text');
  }
  // Themes sheet: tap a swatch to try it on the spot.
  function newThemePending() { return PALETTES.some(function (p) { return p.isNew; }) && !lsGet(PALSEEN); }
  // Dot on the ••• button while a New theme is waiting to be tried
  function markNewTheme() { var b = $('menuBtn'); if (b) b.classList.toggle('has-new', newThemePending()); }
  function paletteSheet() {
    var html = '<h2>🎨 Themes</h2><p class="muted">Each colour has a light and a dark look.</p><div class="pal-grid" id="palGrid">' +
      PALETTES.map(function (p) {
        var g = p.a;
        return '<button type="button" class="pal-sw" data-v="' + p.id + '" aria-label="' + p.n + ' theme"><span class="pal-dot" style="background:linear-gradient(140deg,' + g[0] + ',' + g[1] + ')">' + p.e + '</span><b>' + p.n + '</b>' + (p.isNew && !lsGet(PALSEEN) ? '<span class="pal-new">New</span>' : '') + '</button>';
      }).join('') + '</div>' +
      '<div class="mode-row" id="modeRow"><button type="button" class="chip" data-m="light">☀️ Light</button><button type="button" class="chip" data-m="dark">🌙 Dark</button><button type="button" class="chip" data-m="auto">🌗 Match phone</button></div>' +
      '<h3>Text size</h3><div class="seg" id="textRow"><button type="button" data-v="">Normal</button><button type="button" data-v="l" style="font-size:17px">Large</button><button type="button" data-v="xl" style="font-size:19px">Extra large</button></div>' +
      '<div class="sheet-actions"><button type="button" class="btn primary" id="palOk">Done</button></div>';
    openSheet(html, function (s) {
      function mark() {
        var cur = palSaved(); s.querySelectorAll('.pal-sw').forEach(function (x) { x.classList.toggle('on', x.dataset.v === cur); });
        var mode = savedTheme() || 'auto'; s.querySelectorAll('#modeRow .chip').forEach(function (x) { x.classList.toggle('on', x.dataset.m === mode); });
        s.querySelectorAll('#textRow button').forEach(function (x) { x.classList.toggle('on', x.dataset.v === lsGet(TEXTSIZE)); });
      }
      s.querySelectorAll('#textRow button').forEach(function (x) {
        x.onclick = function () { lsSet(TEXTSIZE, x.dataset.v); applyTextSize(); mark(); };
      });
      s.querySelectorAll('#modeRow .chip').forEach(function (x) {
        x.onclick = function () {
          if (x.dataset.m === 'auto') { try { localStorage.removeItem(THEME); } catch (e) {} applyTheme(sysDark.matches ? 'dark' : 'light'); }
          else setTheme(x.dataset.m);
          mark();
        };
      });
      s.querySelectorAll('.pal-sw').forEach(function (x) {
        x.onclick = function () {
          lsSet(PALKEY_THEME, x.dataset.v === 'candy' ? '' : x.dataset.v);
          // once a "New" theme has been chosen, its badge goes away for good
          if (PALETTES.some(function (q) { return q.isNew && q.id === x.dataset.v; })) {
            lsSet(PALSEEN, '1'); markNewTheme();
            var nb = x.querySelector('.pal-new'); if (nb) nb.remove();
          }
          applyPalette(x.dataset.v); mark(); render();
          say(paletteObj().n + ' ' + paletteObj().e);
        };
      });
      $('palOk').onclick = closeSheet;
      mark();
    });
  }
  var game = null;
  game = loadGame();

  // Extra notifications for the push server: morning briefing, evening wrap-up, repeat nags.
  function extraReminders(now) {
    var out = [], b = lsGet(BRIEF), w = lsGet(WRAP);
    for (var i = 0; i < 3; i++) {
      var d = addDays(today(), i), k = key(d);
      var open = tasksOn(k).filter(function (t) { return !t.Done; });
      // Ideas in Someday that are marked for this month ride along with the morning briefing.
      var mk = k.slice(0, 7), sdN = someday.filter(function (x) { return x.MaybeBy === mk; }).length;
      var sdTxt = sdN ? '💭 ' + plural(sdN, 'Someday idea') + (sdN === 1 ? ' is' : ' are') + ' marked for this month' : '';
      if (b && (open.length || sdN)) {
        var ab = atTime(d, b);
        if (ab > now - 120000) {
          var timed = open.filter(function (t) { return t.Time; }).sort(function (x, y) { return x.Time < y.Time ? -1 : 1; })[0];
          out.push({ k: 'brief|' + k, time: '', at: new Date(ab).toISOString(),
            title: open.length ? '☀️ ' + plural(open.length, 'task') + ' today' + (timed ? ', first one at ' + timeDisp(timed.Time) : '') + (sdN ? ' · ' + sdTxt : '') : sdTxt });
        }
      }
      if (!open.length) continue;
      if (w) {
        var aw = atTime(d, w);
        if (aw > now - 120000) out.push({ k: 'wrap|' + k, time: '', at: new Date(aw).toISOString(),
          title: '🌙 ' + plural(open.length, 'task') + ' left. Open Daily Joy to move them to tomorrow' });
      }
      if (i < 2) open.forEach(function (t) {
        if (!t.Time || !nagging(t)) return;
        var due = atTime(d, t.Time);
        for (var n = 1; n <= 4; n++) {
          var an = due + n * 7 * 60000;
          if (an > now - 120000) out.push({ k: 'nag|' + t.Id + '|' + n + '|' + t.Date + '|' + t.Time, time: '', at: new Date(an).toISOString(),
            title: '🔔 Still to do: ' + t.Title });
        }
      });
    }
    return out;
  }

  // Pick a time (or Off) for the briefing / wrap-up.
  function timeSheet(kind) {
    var isB = kind === 'brief', lsKey = isB ? BRIEF : WRAP, cur = lsGet(lsKey);
    var opts = isB ? ['06:30', '07:00', '08:00', '09:00'] : ['18:00', '20:00', '21:00', '22:00'];
    var html = '<h2>' + (isB ? '☀️ Morning briefing' : '🌙 Evening wrap-up') + '</h2>' +
      '<p class="muted">' + (isB ? 'A morning card like “5 tasks today, first one at 9:00”.' : 'An evening card showing how your day went, with “Move them to tomorrow?”.') +
      ' It opens in the app when the time comes, or when you tap the notification. Turn on <b>Alerts when closed</b> in Options to get the notification.</p>' +
      (isB ? '<p class="muted ts-h" id="tsOpenH">When I first open the app in the morning</p><div class="seg" id="tsOpen" role="group" aria-labelledby="tsOpenH">' +
        '<button type="button" data-v="1">Show it</button><button type="button" data-v="0">Don’t</button></div><p class="muted ts-h">And at this time</p>' : '') +
      '<div class="seg" id="tsOpts">' + opts.map(function (o) { return '<button type="button" data-v="' + o + '">' + timeDisp(o) + '</button>'; }).join('') +
      '<button type="button" data-v="">Off</button></div>' +
      '<div class="row" style="margin-top:10px"><span class="muted">Or pick a time</span><input class="field" type="time" id="tsTime" aria-label="Time"></div>' +
      '<div class="sheet-actions"><button type="button" class="btn primary" id="tsDone">Done</button></div>';
    openSheet(html, function (s) {
      function show() {
        s.querySelectorAll('#tsOpts button').forEach(function (b) { b.classList.toggle('on', b.dataset.v === cur); });
        $('tsTime').value = cur;
      }
      function set(v) {
        cur = v; lsSet(lsKey, v); show(); queuePush();
        say(v ? (isB ? 'Morning briefing at ' : 'Evening wrap-up at ') + timeDisp(v) + (isB ? ' ☀️' : ' 🌙') : (isB ? 'Morning briefing off' : 'Evening wrap-up off'));
      }
      s.querySelectorAll('#tsOpts button').forEach(function (b) { b.onclick = function () { set(b.dataset.v); }; });
      $('tsTime').onchange = function () { set(this.value || ''); };
      function showOpen() {
        s.querySelectorAll('#tsOpen button').forEach(function (b) {
          var on = (b.dataset.v === '1') === briefOnOpen();
          b.classList.toggle('on', on); b.setAttribute('aria-pressed', on);
        });
      }
      s.querySelectorAll('#tsOpen button').forEach(function (b) { b.onclick = function () { lsSet(BRIEFOPEN, b.dataset.v); showOpen(); }; });
      showOpen();
      $('tsDone').onclick = closeSheet;
      show();
    });
  }

  // Morning briefing card. It opens when you tap the briefing notification, by itself the first time the app is opened
  // in the morning (4:00 to 12:00), and again when the briefing time comes (or within a few hours after it).
  // BRIEFSHOWN = the day and time it was last shown, "2027-01-02 07:40" (older versions saved only the day).
  var BRIEFSHOWN = 'dailyjoy.briefShown', BRIEFOPEN = 'dailyjoy.briefOpen';
  function briefOnOpen() { return lsGet(BRIEFOPEN) !== '0'; }
  function briefInfo() {
    var tk = key(today()), mk = tk.slice(0, 7);
    var open = tasksOn(tk).filter(function (t) { return !t.Done; }).sort(function (a, b) {
      var x = a.Time || '99:99', y = b.Time || '99:99'; return x < y ? -1 : x > y ? 1 : 0;
    });
    return {
      tk: tk, open: open,
      late: tasks.filter(function (t) { return !t.Done && t.Date < tk; }).length,
      sd: someday.filter(function (x) { return x.MaybeBy === mk; }).length
    };
  }
  function briefDue() {
    if (!tasks.length && !someday.length) return false;
    var b = lsGet(BRIEF), s = (lsGet(BRIEFSHOWN) || '').split(' '), shown = s[0] === key(today()), n = Date.now(), h = new Date().getHours();
    if (!shown && briefOnOpen() && h >= 4 && h < 12) return true;
    if (!b) return false;
    var at = atTime(today(), b);
    if (n < at || n > at + 6 * 3600000) return false;
    // Seen less than half an hour before its time: that was it, don't show the same card twice in a row.
    return !shown || !!s[1] && atTime(today(), s[1]) < at - 30 * 60000;
  }
  // One task line in the morning and evening cards
  function dayRow(t) {
    return '<li style="--cc:' + cat(t.Category).color + '"><span>' + picMini(t) + ' ' + esc(tidy(t.Title)) + (t.Priority === 2 ? ' 🔥' : '') + '</span>' + (t.Time ? '<b>' + esc(timeDisp(t.Time)) + '</b>' : '') + '</li>';
  }
  function briefSheet() {
    lsSet(BRIEFSHOWN, key(today()) + ' ' + pad(new Date().getHours()) + ':' + pad(new Date().getMinutes()));
    var i = briefInfo(), n = i.open.length, st = streakCount();
    var html = '<h2>☀️ ' + (new Date().getHours() < 12 ? 'Good morning' : 'Hello') + (myName() ? ', ' + esc(myName()) : '') + '</h2>';
    if (n) {
      html += '<div class="recap"><div class="recap-big">' + n + '</div><div class="recap-title">' + (n === 1 ? 'task' : 'tasks') + ' for today</div></div>' +
        '<ul class="day-list">' + i.open.slice(0, 6).map(function (t) {
          return dayRow(t);
        }).join('') + (n > 6 ? '<li>…and ' + (n - 6) + ' more</li>' : '') + '</ul>';
    } else {
      html += '<div class="recap"><div class="recap-big">🌿</div><div class="recap-title">A free day. Nothing planned yet</div></div>';
    }
    var extra = (i.late ? '<span>⏰ ' + plural(i.late, 'unfinished task') + ' from earlier days</span>' : '') +
      (i.sd ? '<span>💭 ' + plural(i.sd, 'Someday idea') + (i.sd === 1 ? ' is' : ' are') + ' marked for this month</span>' : '') +
      (st >= 2 ? '<span>🔥 ' + st + ' days in a row finishing everything</span>' : '') +
      '<span>✨ ' + esc(pick(QUOTES)) + '</span>';
    html += '<div class="recap"><div class="recap-row">' + extra + '</div></div>';
    html += '<div class="opts">' +
      (i.late ? '<button type="button" class="opt" data-v="late"><span class="oe">☀️</span><span class="ol">Bring them to today</span></button>' : '') +
      (i.sd ? '<button type="button" class="opt" data-v="sd"><span class="oe">💭</span><span class="ol">Open Someday</span></button>' : '') + '</div>' +
      '<div class="sheet-actions"><button type="button" class="btn primary" id="brOk">Let’s go! ☀️</button></div>';
    openSheet(html, function (s) {
      $('brOk').onclick = closeSheet;
      s.querySelectorAll('.opt').forEach(function (b) {
        b.onclick = function () {
          if (b.dataset.v === 'sd') { somedaySheet(); return; }
          closeSheet();
          setTimeout(bringOverdue, 350);
        };
      });
    });
  }

  function wrapDue() {
    var w = lsGet(WRAP);
    if (!w || lsGet(WRAPSHOWN) === key(today()) || Date.now() < atTime(today(), w)) return false;
    return tasksOn(key(today())).some(function (t) { return !t.Done; });
  }
  // Evening wrap-up card: shows how the day went. `force` (tapping the notification) shows it even when nothing is left.
  function wrapSheet(force) {
    lsSet(WRAPSHOWN, key(today()));
    var tk = key(today()), all = tasksOn(tk), open = all.filter(function (t) { return !t.Done; }), done = all.length - open.length;
    if (!open.length && !force) return;
    var html = '<h2>🌙 Evening wrap-up</h2><div class="recap"><div class="recap-big">' + done + '</div><div class="recap-title">' +
      (all.length ? 'of ' + plural(all.length, 'task') + ' finished today' + (!open.length ? '. All done! 🎉' : '') : 'No tasks today') + '</div></div>';
    if (open.length) {
      html += '<p class="muted">' + plural(open.length, 'task') + ' still open:</p>' +
      '<ul class="day-list">' + open.slice(0, 6).map(dayRow).join('') + (open.length > 6 ? '<li>…and ' + (open.length - 6) + ' more</li>' : '') + '</ul>' +
      '<div class="opts"><button type="button" class="opt" data-v="plan"><span class="oe">🌅</span><span class="ol">Plan tomorrow, one by one</span></button>' +
      '<button type="button" class="opt" data-v="move"><span class="oe">➡️</span><span class="ol">Move them all to tomorrow</span></button>' +
      '<button type="button" class="opt" data-v="keep"><span class="oe">👍</span><span class="ol">Leave them for now</span></button></div>';
    } else {
      html += '<div class="sheet-actions"><button type="button" class="btn primary" id="wrOk">Good night 🌙</button></div>';
    }
    openSheet(html, function (s) {
      if ($('wrOk')) $('wrOk').onclick = closeSheet;
      s.querySelectorAll('.opt').forEach(function (b) {
        b.onclick = function () {
          if (b.dataset.v === 'plan') { planSheet(); return; }
          closeSheet();
          if (b.dataset.v !== 'move') return;
          setTimeout(function () {
            var nk = key(addDays(today(), 1));
            withUndo('Moved ' + open.length + ' to tomorrow ➡️', function () {
              moveTasks(tasks.filter(function (t) { return t.Date === tk && !t.Done; }), nk);
            });
          }, 350);
        };
      });
    });
  }

  // Someday nudge: in-app only, part of the morning briefing. Once the briefing time has passed, on a day that has
  // open tasks, the app rolls a die (once per day) and may offer a few random Someday ideas to do today.
  var SDNUDGE = 'dailyjoy.sdNudge';
  function sdNudgeDue() {
    var b = lsGet(BRIEF);
    if (!b || !someday.length || Date.now() < atTime(today(), b)) return false;
    if ((lsGet(SDNUDGE) || '').split('|')[0] === key(today())) return false;
    return tasksOn(key(today())).some(function (t) { return !t.Done; });
  }
  function sdNudgeSheet() {
    var roll = Math.random() < 0.5;
    lsSet(SDNUDGE, key(today()) + '|' + (roll ? 'shown' : 'skip'));
    if (!roll) return false;
    var pool = someday.slice(), ideas = [];
    while (pool.length && ideas.length < 3) ideas.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
    var html = '<h2>💭 From your Someday list</h2><p class="muted">Feel like doing one of these today?</p><div class="opts">' +
      ideas.map(function (it, i) {
        return '<button type="button" class="opt" data-i="' + i + '"><span class="oe">' + cat(it.Category).emoji + '</span><span class="ol">' + esc(truncate(tidy(it.Title), 60)) + '</span></button>';
      }).join('') +
      '<button type="button" class="opt" data-v="all"><span class="oe">📂</span><span class="ol">Open Someday</span></button>' +
      '<button type="button" class="opt" data-v="no"><span class="oe">👍</span><span class="ol">Not today</span></button></div>';
    openSheet(html, function (s) {
      s.querySelectorAll('.opt').forEach(function (b) {
        b.onclick = function () {
          if (b.dataset.v === 'all') { somedaySheet(); return; }
          closeSheet();
          if (b.dataset.v === 'no') return;
          var it = sdFind(ideas[+b.dataset.i].Id);
          if (it) setTimeout(function () { sdPlanTo(it, key(today())); }, 350);
        };
      });
    });
    return true;
  }

  // Weekly recap: done tasks of the week starting on `mon`.
  function weekStats(mon) {
    var total = 0, days = [], cats = {};
    for (var i = 0; i < 7; i++) {
      var d = addDays(mon, i), done = tasksOn(key(d)).filter(function (t) { return t.Done; });
      total += done.length; days.push({ d: d, n: done.length });
      done.forEach(function (t) { cats[t.Category] = (cats[t.Category] || 0) + 1; });
    }
    var best = days.slice().sort(function (a, b) { return b.n - a.n; })[0];
    var fav = Object.keys(cats).sort(function (a, b) { return cats[b] - cats[a]; })[0];
    return { total: total, best: best && best.n ? best : null, fav: fav ? cat(fav) : null };
  }
  function mondayOf(d) { return addDays(d, -((d.getDay() + 1) % 7)); }   // the week now starts on Saturday (the name is kept for the callers)
  function recapSheet(mon) {
    mon = mon || mondayOf(today());
    var st = weekStats(mon), thisWeek = key(mon) === key(mondayOf(today()));
    var head = st.total >= 20 ? 'You crushed it 🎉' : st.total >= 8 ? 'Great week! 🌟' : st.total ? 'Every step counts 🌱' : 'A quiet week 🌙';
    var html = '<h2>📊 ' + (thisWeek ? 'Your week' : 'Last week') + '</h2><div class="recap">' +
      '<div class="recap-big">' + st.total + '</div>' +
      '<div class="recap-title">' + (st.total ? 'task' + (st.total === 1 ? '' : 's') + ' finished. ' + head : head + ' Nothing finished yet') + '</div>' +
      '<div class="recap-row">' +
      (st.best ? '<span>🏆 Best day: <b>' + WDL[st.best.d.getDay()] + '</b> (' + st.best.n + ' done)</span>' : '') +
      (st.fav ? '<span>' + st.fav.emoji + ' Favourite category: <b>' + st.fav.name + '</b></span>' : '') +
      (streakCount() >= 2 ? '<span>🔥 ' + streakCount() + ' days in a row finishing everything</span>' : '') +
      '</div></div><div class="sheet-actions"><button type="button" class="btn primary" id="rcOk">Nice! 🎈</button></div>';
    openSheet(html, function () { $('rcOk').onclick = closeSheet; if (st.total) setTimeout(confetti, 300); });
  }
  function recapDue() {
    var now = new Date(), dow = now.getDay(), mon;
    // The week runs Saturday to Friday: this week's recap on Friday evening, last week's on Saturday.
    if (dow === 5 && now.getHours() >= 18) mon = mondayOf(today());
    else if (dow === 6) mon = addDays(mondayOf(today()), -7);
    else return null;
    return lsGet(RECAPSHOWN) === key(mon) ? null : mon;
  }

  // ---------- Focus timer: a countdown for one task, with a chime and bonus XP at the end ----------
  var FOCUSKEY = 'dailyjoy.focus', focusMins = 25, focusOpen = false, focusIv = 0;
  var focusRun = (function () {
    try { var o = JSON.parse(lsGet(FOCUSKEY) || 'null'); if (o && +o.end && +o.mins) { o.title = String(o.title || 'your task'); return o; } } catch (e) {}
    return null;
  })();
  function mmss(ms) { var s = Math.max(0, Math.ceil(ms / 1000)); return pad(Math.floor(s / 60)) + ':' + pad(s % 60); }
  function checkFocus() {
    if (!focusRun || !game || Date.now() < focusRun.end) return;
    var run = focusRun, bonus = Math.max(5, Math.round(run.mins / 25 * 10));
    focusRun = null; lsSet(FOCUSKEY, '');
    var before = levelOf(game.xp);
    game.xp += bonus; saveGame();
    var after = levelOf(game.xp);
    chime();
    if ($('fcTime')) closeSheet();
    var extra = after > before ? ' · ⬆️ Level ' + after + '!' : '';
    say('🍅 Focus done: ' + run.mins + ' min on “' + truncate(run.title, 30) + '” · +' + bonus + ' XP' + extra, null, 6000);
    if (after > before) celebrate({ levelUp: after, badges: [] });
    render();
  }
  function focusSheet(id) {
    var t = find(id); if (!t) return;
    function draw() {
      if (focusRun) {
        var left = focusRun.end - Date.now(), total = focusRun.mins * 60000;
        var html = '<h2>🍅 Focus</h2><p class="muted">' + esc(truncate(focusRun.title, 60)) + '</p>' +
          '<div class="focus-time" id="fcTime">' + mmss(left) + '</div>' +
          '<div class="focus-bar"><i id="fcBar"></i></div>' +
          '<p class="muted" style="text-align:center">You can close this. The timer keeps going and chimes at the end.</p>' +
          '<div class="sheet-actions"><button type="button" class="btn danger" id="fcStop" style="flex:1">Stop</button>' +
          '<button type="button" class="btn primary" id="fcClose">Keep going</button></div>';
        openSheet(html, function () {
          $('fcClose').onclick = closeSheet;
          $('fcStop').onclick = function () { focusRun = null; lsSet(FOCUSKEY, ''); closeSheet(); say('Focus stopped'); };
          function upd() {
            var l = focusRun ? focusRun.end - Date.now() : 0;
            if ($('fcTime')) $('fcTime').textContent = mmss(l);
            if ($('fcBar')) $('fcBar').style.width = Math.min(100, Math.max(0, (1 - l / total) * 100)) + '%';
          }
          upd(); focusIv = setInterval(upd, 500);
        });
      } else {
        var h = '<h2>🍅 Focus timer</h2><p class="muted">' + esc(truncate(tidy(t.Title), 60)) + '</p>' +
          '<h3>How long?</h3><div class="seg" id="fcMins">' +
          [15, 25, 45].map(function (m) { return '<button type="button" data-v="' + m + '">' + m + ' min</button>'; }).join('') + '</div>' +
          '<p class="muted">A chime rings when time is up, and you earn bonus XP.</p>' +
          '<div class="sheet-actions"><button type="button" class="btn soft" id="fcNo">Cancel</button>' +
          '<button type="button" class="btn primary" id="fcGo">Start 🍅</button></div>';
        openSheet(h, function (s) {
          function sync() { s.querySelectorAll('#fcMins button').forEach(function (b) { b.classList.toggle('on', +b.dataset.v === focusMins); }); }
          s.querySelectorAll('#fcMins button').forEach(function (b) { b.onclick = function () { focusMins = +b.dataset.v; sync(); }; });
          sync();
          $('fcNo').onclick = closeSheet;
          $('fcGo').onclick = function () {
            unlockAudio();   // we are inside a tap, so the chime may play later
            focusRun = { id: t.Id, title: t.Title, mins: focusMins, end: Date.now() + focusMins * 60000 };
            lsSet(FOCUSKEY, JSON.stringify(focusRun));
            closeSheet();
            setTimeout(function () { draw(); }, 350);
          };
        });
      }
      focusOpen = true;
      sheetClose = function () { focusOpen = false; clearInterval(focusIv); };
    }
    draw();
  }
  setInterval(checkFocus, 1000);
  window.addEventListener('focus', checkFocus);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) checkFocus(); });

  // ---------- Habit view: a calendar of the days a repeating task was done ----------
  function habitSheet(id) {
    var t = find(id); if (!t || !t.Series) return;
    var list = tasks.filter(function (x) { return x.Series === t.Series; }), byDay = {};
    list.forEach(function (x) { byDay[x.Date] = x; });
    var tk = key(today()), start = addDays(mondayOf(today()), -49);   // 8 weeks, the week starting Saturday
    var cells = '', hdr = '';
    for (var w = 0; w < 7; w++) hdr += '<span>' + WD[(6 + w) % 7].slice(0, 2) + '</span>';
    for (var i = 0; i < 56; i++) {
      var d = addDays(start, i), k = key(d), x = byDay[k], st = k > tk ? 'future' : x ? (x.Done ? 'done' : 'miss') : 'none';
      if (x && !x.Done && k === tk) st = 'now';
      cells += '<i class="hb ' + st + (k === tk ? ' today' : '') + '" title="' + esc(shortDate(d)) + '"></i>';
    }
    var past = list.filter(function (x) { return x.Date <= tk; }).sort(function (a, b) { return a.Date < b.Date ? -1 : 1; });
    var doneN = past.filter(function (x) { return x.Done; }).length, best = 0, run = 0, cur = 0;
    past.forEach(function (x) { if (x.Done) { run++; if (run > best) best = run; } else run = 0; });
    var tail = past.slice();
    if (tail.length && !tail[tail.length - 1].Done && tail[tail.length - 1].Date === tk) tail.pop();   // today is still open
    for (var j = tail.length - 1; j >= 0 && tail[j].Done; j--) cur++;
    var html = '<h2>📅 Habit view</h2><p class="muted">' + esc(truncate(tidy(t.Title), 60)) + (t.Repeat ? ' · 🔁 ' + REPEAT[t.Repeat].name : '') + '</p>' +
      '<div class="habit"><div class="hb-head">' + hdr + '</div><div class="hb-grid">' + cells + '</div></div>' +
      '<p class="muted hb-key"><i class="hb done"></i> done &nbsp; <i class="hb miss"></i> missed &nbsp; <i class="hb none"></i> not planned</p>' +
      '<div class="recap-row"><span>🔥 Current streak: <b>' + plural(cur, 'time') + ' in a row</b></span>' +
      '<span>🏆 Best streak: <b>' + plural(best, 'time') + '</b></span>' +
      '<span>✅ Done in total: <b>' + doneN + ' of ' + past.length + '</b></span></div>' +
      '<div class="sheet-actions"><button type="button" class="btn primary" id="hbOk">Close</button></div>';
    openSheet(html, function () { $('hbOk').onclick = closeSheet; });
  }

  // ---------- Monthly recap: a colourful card for the month, saveable as a picture ----------
  var MONSHOWN = 'dailyjoy.monthShown', MONL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  function monthStats(y, m) {
    var n = new Date(y, m + 1, 0).getDate(), total = 0, best = null, cats = {}, streak = 0, run = 0;
    for (var i = 1; i <= n; i++) {
      var d = new Date(y, m, i), list = tasksOn(key(d)), done = list.filter(function (t) { return t.Done; });
      total += done.length;
      if (done.length && (!best || done.length > best.n)) best = { d: d, n: done.length };
      done.forEach(function (t) { cats[t.Category] = (cats[t.Category] || 0) + 1; });
      if (allDone(list)) { run++; if (run > streak) streak = run; } else run = 0;
    }
    var fav = Object.keys(cats).sort(function (a, b) { return cats[b] - cats[a]; })[0];
    return { total: total, best: best, fav: fav ? cat(fav) : null, streak: streak };
  }
  function monthLines(y, m, st) {
    var out = [];
    if (st.best) out.push(['🏆', 'Best day: ' + WD[st.best.d.getDay()] + ' ' + st.best.d.getDate() + ' (' + st.best.n + ' done)']);
    if (st.streak >= 2) out.push(['🔥', 'Longest streak: ' + st.streak + ' perfect days']);
    if (st.fav) out.push([st.fav.emoji, 'Top category: ' + st.fav.name]);
    return out;
  }
  function monthImage(y, m, st) {
    var c = document.createElement('canvas'); c.width = 1080; c.height = 1350;
    var g = c.getContext('2d'), cs = getComputedStyle(document.documentElement);
    var a1 = cs.getPropertyValue('--accent').trim() || '#ff6f7d', a2 = cs.getPropertyValue('--accent2').trim() || '#ffa743';
    var grad = g.createLinearGradient(0, 0, 1080, 1350); grad.addColorStop(0, a1); grad.addColorStop(1, a2);
    g.fillStyle = grad; g.fillRect(0, 0, 1080, 1350);
    g.fillStyle = 'rgba(255,255,255,.14)';
    [[160, 200, 220], [930, 330, 160], [880, 1150, 260], [120, 1180, 120]].forEach(function (b) { g.beginPath(); g.arc(b[0], b[1], b[2], 0, Math.PI * 2); g.fill(); });
    g.textAlign = 'center'; g.fillStyle = '#fff';
    var f = '-apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';
    g.font = '700 54px ' + f; g.fillText('Daily Joy ✨', 540, 150);
    g.font = '800 92px ' + f; g.fillText(MONL[m] + ' ' + y, 540, 300);
    g.font = '900 360px ' + f; g.fillText(String(st.total), 540, 680);
    g.font = '700 64px ' + f; g.fillText(st.total === 1 ? 'task finished' : 'tasks finished', 540, 780);
    g.font = '600 52px ' + f;
    monthLines(y, m, st).forEach(function (l, i) {
      var yy = 930 + i * 120;
      g.fillStyle = 'rgba(255,255,255,.22)';
      g.beginPath(); if (g.roundRect) g.roundRect(120, yy - 66, 840, 96, 48); else g.rect(120, yy - 66, 840, 96); g.fill();
      g.fillStyle = '#fff'; g.fillText(l[0] + '  ' + l[1], 540, yy);
    });
    g.font = '600 38px ' + f; g.fillStyle = 'rgba(255,255,255,.85)'; g.fillText('Made with Daily Joy 💖', 540, 1290);
    return c;
  }
  function saveMonthImage(y, m, st) {
    var c = monthImage(y, m, st), name = 'daily-joy-' + y + '-' + pad(m + 1) + '.png';
    c.toBlob(function (blob) {
      if (!blob) { say('Could not make the picture'); return; }
      var file = null; try { file = new File([blob], name, { type: 'image/png' }); } catch (e) {}
      if (file && navigator.canShare && navigator.canShare({ files: [file] }) && navigator.share) {
        navigator.share({ files: [file], title: 'My ' + MONL[m] + ' on Daily Joy' }).catch(function () {});
        return;
      }
      var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
      say('Picture saved 🖼️');
    }, 'image/png');
  }
  function monthSheet(y, m) {
    var now = today();
    if (y === undefined) { y = now.getFullYear(); m = now.getMonth(); }
    var st = monthStats(y, m), isNow = y === now.getFullYear() && m === now.getMonth();
    var head = st.total >= 80 ? 'What a month! 🎉' : st.total >= 30 ? 'Great month! 🌟' : st.total ? 'Every step counts 🌱' : 'A quiet month 🌙';
    var py = m ? y : y - 1, pm = m ? m - 1 : 11, ny = m < 11 ? y : y + 1, nm = m < 11 ? m + 1 : 0;
    var canNext = !(isNow);
    var html = '<h2>🗓️ Your month</h2><div class="month-card">' +
      '<div class="mc-nav"><button type="button" class="mc-arrow" id="mcPrev" aria-label="Previous month">‹</button><b>' + MONL[m] + ' ' + y + '</b>' +
      '<button type="button" class="mc-arrow" id="mcNext" aria-label="Next month"' + (canNext ? '' : ' disabled') + '>›</button></div>' +
      '<div class="mc-big">' + st.total + '</div><div class="mc-sub">' + (st.total === 1 ? 'task finished' : 'tasks finished') + (isNow ? ' so far' : '') + ' · ' + head + '</div>' +
      monthLines(y, m, st).map(function (l) { return '<div class="mc-line">' + l[0] + ' ' + esc(l[1]) + '</div>'; }).join('') + '</div>' +
      '<div class="sheet-actions"><button type="button" class="btn soft" id="mcSave">🖼️ Save / share picture</button>' +
      '<button type="button" class="btn primary" id="mcOk">Nice! 🎈</button></div>';
    openSheet(html, function () {
      $('mcOk').onclick = closeSheet;
      $('mcPrev').onclick = function () { monthSheet(py, pm); };
      $('mcNext').onclick = function () { monthSheet(ny, nm); };
      $('mcSave').onclick = function () { saveMonthImage(y, m, st); };
      if (st.total && !monthSheet.quiet) setTimeout(confetti, 300);
    });
  }
  // On the first days of a month, offer last month's card once (only if something was finished).
  function monthDue() {
    var now = new Date(); if (now.getDate() > 3) return null;
    var pm = new Date(now.getFullYear(), now.getMonth() - 1, 1), k = pm.getFullYear() + '-' + pad(pm.getMonth() + 1);
    if (lsGet(MONSHOWN) === k) return null;
    return monthStats(pm.getFullYear(), pm.getMonth()).total ? pm : null;
  }

  // ---------- Sunday backup nudge ----------
  var BACKUPNUDGE = 'dailyjoy.backupNudge';
  function backupNudgeDue() {
    if (!tasks.length || today().getDay() !== 0) return false;
    return lsGet(BACKUPNUDGE) !== key(today());
  }
  function backupNudgeSheet() {
    lsSet(BACKUPNUDGE, key(today()));
    var html = '<h2>📦 Sunday backup</h2><p class="muted">Your tasks live only on this phone. Copy your backup code and keep it somewhere safe, like Notes or a message to yourself. It takes five seconds.</p>' +
      '<div class="sheet-actions"><button type="button" class="btn soft" id="bnNo">Not now</button>' +
      '<button type="button" class="btn primary" id="bnCopy">📋 Copy backup code</button></div>';
    openSheet(html, function () {
      $('bnNo').onclick = closeSheet;
      $('bnCopy').onclick = function () {
        makeBackupCode().then(copyText).then(function (ok) { closeSheet(); say(ok ? 'Backup code copied 📋 Paste it somewhere safe' : 'Could not copy. Try Menu > Export'); });
      };
    });
  }

  // Shown when the app is opened (for example by tapping the evening notification), never over something else.
  // A card asked for by tapping a briefing / wrap-up notification: it waits here until nothing else is on screen.
  var pendingCard = '';
  function showCard(kind) { if (kind === 'brief' || kind === 'wrap') { pendingCard = kind; autoPrompts(); } }
  try { var oq = /[?&]open=(brief|wrap)\b/.exec(location.search); if (oq) { pendingCard = oq[1]; history.replaceState(null, '', location.pathname); } } catch (e) {}
  function autoPrompts() {
    if (alarmShowing || !$('sheet').hidden || !$('alarm').hidden || $('splash')) return;
    // Someone who already uses the app (has tasks or a name) never sees the first-run welcome.
    if (!lsGet(WELCOMED)) {
      if (tasks.length || myName()) lsSet(WELCOMED, '1');
      else { welcomeSheet(); return; }
    }
    if (pendingImport) { var pi = pendingImport; pendingImport = ''; importText(pi, true); return; }
    if (pendingCard) { var pc = pendingCard; pendingCard = ''; if (pc === 'brief') briefSheet(); else wrapSheet(true); return; }
    if (briefDue()) { briefSheet(); return; }
    if (wrapDue()) { wrapSheet(); return; }
    var mon = recapDue();
    if (mon && weekStats(mon).total) { lsSet(RECAPSHOWN, key(mon)); recapSheet(mon); return; }
    var pm = monthDue();
    if (pm) { lsSet(MONSHOWN, pm.getFullYear() + '-' + pad(pm.getMonth() + 1)); monthSheet(pm.getFullYear(), pm.getMonth()); return; }
    if (backupNudgeDue()) { backupNudgeSheet(); return; }
    if (sdNudgeDue()) sdNudgeSheet();
  }

  // A random code that identifies this phone to the server. Smart add uses it for the daily allowance.
  // (Same storage key as before, so existing phones keep their code and their allowance.)
  function phoneCode() {
    var c = lsGet(PHONE);
    if (!c) {
      var a = new Uint8Array(12), s = '';
      (window.crypto || window.msCrypto).getRandomValues(a);
      for (var i = 0; i < a.length; i++) s += 'abcdefghjkmnpqrstuvwxyz23456789'.charAt(a[i] % 31);
      c = s; lsSet(PHONE, c);
    }
    return c;
  }

  // ---------- Effects (sparkle & confetti) ----------
  var fx = $('fx'), ctx = fx.getContext('2d'), parts = [], running = false;
  function sizeFx() {
    var r = window.devicePixelRatio || 1;
    fx.width = innerWidth * r; fx.height = innerHeight * r;
    ctx.setTransform(r, 0, 0, r, 0, 0);
  }
  function reduced() { return matchMedia('(prefers-reduced-motion: reduce)').matches; }
  function sparkle(el, n) {
    if (!el || reduced()) return;
    var b = el.getBoundingClientRect(), cx = b.left + b.width / 2, cy = b.top + b.height / 2;
    for (var i = 0; i < n; i++) {
      var a = (i / n) * Math.PI * 2 + Math.random() * .4, sp = 2 + Math.random() * 2.5;
      parts.push({ x: cx, y: cy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: 0.02, s: 3 + Math.random() * 3,
                   c: pick(CONFETTI), life: 34 + Math.random() * 10, star: true, rot: 0, vr: 0 });
    }
    loop();
  }
  function confetti() {
    if (reduced()) return;
    var w = innerWidth;
    for (var i = 0; i < 140; i++) {
      parts.push({ x: w / 2 + (Math.random() - .5) * w * .3, y: innerHeight * .35, vx: (Math.random() - .5) * 13, vy: -6 - Math.random() * 9,
                   g: 0.28, s: 6 + Math.random() * 6, c: pick(CONFETTI), life: 110 + Math.random() * 60, star: false,
                   rot: Math.random() * 6, vr: (Math.random() - .5) * .35 });
    }
    loop();
  }
  function loop() {
    if (running) return;
    running = true; sizeFx();
    (function step() {
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      parts = parts.filter(function (p) { return p.life > 0 && p.y < innerHeight + 30; });
      parts.forEach(function (p) {
        p.life--; p.vy += p.g; p.vx *= .985; p.x += p.vx; p.y += p.vy; p.rot += p.vr;
        ctx.globalAlpha = Math.min(1, p.life / 25);
        ctx.fillStyle = p.c;
        if (p.star) { ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(0, p.s * (p.life / 44)), 0, Math.PI * 2); ctx.fill(); }
        else {
          ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
          ctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2 * (0.6 + Math.abs(Math.sin(p.rot * 2)))); ctx.restore();
        }
      });
      ctx.globalAlpha = 1;
      if (parts.length) requestAnimationFrame(step); else { running = false; ctx.clearRect(0, 0, innerWidth, innerHeight); }
    })();
  }

  // ---------- Wiring ----------
  $('addForm').addEventListener('submit', addTask);
  // Sticky add bar: shows at the bottom only when the top add card has scrolled out of view.
  $('stickyAdd').addEventListener('submit', function (e) {
    e.preventDefault();
    var inp = $('stickyTitle'), text = inp.value.trim();
    if (!text) { inp.focus(); return; }
    inp.value = '';
    addByVoice(text, true);
  });
  (function () {
    var bar = $('stickyAdd'), field = $('newTitle'), shown = false;
    var probe = document.createElement('div');
    probe.style.cssText = 'position:fixed;top:0;height:env(safe-area-inset-top);visibility:hidden;pointer-events:none';
    document.body.appendChild(probe);
    function check() {
      // Show once the real input starts sliding under the status bar (or out of sight).
      var inset = probe.offsetHeight || 0;
      var on = field.getBoundingClientRect().top < inset + 8;
      if (on !== shown) { shown = on; bar.classList.toggle('show', on); }
    }
    window.addEventListener('scroll', check, { passive: true });
    window.addEventListener('resize', check);
    check();
  })();
  // No pinch zoom (iPhone sends these gesture events for a pinch).
  ['gesturestart', 'gesturechange', 'gestureend'].forEach(function (ev) { document.addEventListener(ev, function (e) { e.preventDefault(); }); });
  $('topMic').onclick = $('stickyMic').onclick = voiceAdd;
  // The add box is one line until you tap it; then the day, category, repeat and time buttons appear.
  // It folds again when you tap somewhere else, unless something is typed or picked.
  (function () {
    var box = $('addForm');
    function idle() { return !$('newTitle').value.trim() && !newDay && !newTime && !newRepeat && newCat === 'general' && newPrio === 1; }
    $('newTitle').addEventListener('focus', function () { box.classList.add('open'); });
    document.addEventListener('click', function (e) {
      if (!box.classList.contains('open') || (e.target.closest && e.target.closest('#addForm, #sheet, #backdrop')) || document.activeElement === $('newTitle')) return;
      if (idle()) box.classList.remove('open');
    });
  })();
  $('tabs').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    var t = b.dataset.tab, cur = document.body.dataset.tab || 'today';
    if (t === 'today') { if (cur === 'today') { setView(today()); window.scrollTo({ top: 0, behavior: reduced() ? 'auto' : 'smooth' }); } else closeSheet(); return; }
    if (t === cur && !$('sheet').hidden) return;
    if (t === 'upcoming') upcomingSheet(); else if (t === 'someday') somedaySheet(); else joySheet();
  });
  $('catChip').onclick = function () { catSheet(newCat, function (v) { newCat = v; renderAddChips(); }); };
  $('repChip').onclick = function () { repeatSheet(newRepeat, function (v) { newRepeat = v; renderAddChips(); }); };
  $('prioChip').onclick = function () { prioSheet(newPrio, function (v) { newPrio = v; renderAddChips(); }); };
  $('newTime').addEventListener('change', function () { newTime = this.value || ''; renderAddChips(); });
  $('newTime').addEventListener('input', function () { newTime = this.value || ''; renderAddChips(); });
  $('timeClear').onclick = function () { newTime = ''; renderAddChips(); };
  $('dayChips').addEventListener('click', function (e) {
    var b = e.target.closest('.chip'); if (!b) return;
    if (b.dataset.day === 'weekend' && newDay === 'weekend') { newWkOff++; if (newWkOff > 5) { newWkOff = 0; newDay = ''; } }   // each tap steps to the next weekend, then off
    else { newDay = newDay === b.dataset.day ? '' : b.dataset.day; newWkOff = 0; }   // tap again to switch it off
    renderAddChips();
  });

  $('days').addEventListener('click', function (e) { var b = e.target.closest('.day'); if (b) setView(parseKey(b.dataset.k)); });
  $('prevWeek').onclick = function () { setView(addDays(view, -7)); };
  $('nextWeek').onclick = function () { setView(addDays(view, 7)); };
  $('title').onclick = function () { setView(today()); };
  $('palBtn').onclick = joySheet;
  $('nowBtn').onclick = function () { nowSheet(); };
  $('planBtn').onclick = planSheet;
  $('ringBtn').onclick = joySheet;
  $('ringBtn').onkeydown = function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); joySheet(); } };
  // Tap the month label to jump to any date (the real date input sits invisibly on top so iOS shows its picker).
  $('jumpDate').addEventListener('change', function () { if (this.value) setView(parseKey(this.value)); });

  // swipe the hero left/right to change day; swiping on the row of week days changes the whole week
  (function () {
    var sx = 0, sy = 0, on = false, onWeek = false, dir = null, el = null, trail = [], base = 0, slid = 0, lo = 0, hi = 0;
    var hero = document.querySelector('.hero');
    hero.addEventListener('touchstart', function (e) {
      var t = e.touches[0]; sx = t.clientX; sy = t.clientY; on = e.touches.length === 1; dir = null; trail = [];
      onWeek = !!(e.target.closest && e.target.closest('.week, .week-month'));
    }, { passive: true });
    // The list moves along with the finger; on the row of days the next or previous week comes in with it.
    hero.addEventListener('touchmove', function (e) {
      if (!on) return;
      var dx = e.touches[0].clientX - sx, dy = e.touches[0].clientY - sy;
      if (dir === null) {
        if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
        dir = Math.abs(dx) > Math.abs(dy) * (onWeek ? 1 : 1.5) ? 'h' : 'v';
        if (dir === 'h' && onWeek) { base = weekX() - (dx < 0 ? -10 : 10); lo = hi = 0; weekStop(); }   // caught in the middle of a slide: it goes on from there
        else if (dir === 'h' && !reduced()) { el = $('list'); el.classList.remove('slide-r', 'slide-l'); el.style.transition = 'none'; }
      }
      if (dir !== 'h') return;
      trail.push({ x: dx, t: Date.now() }); if (trail.length > 12) trail.shift();
      if (onWeek) { var max = weekStep(); weekMove(Math.max(-1.5 * max, Math.min(1.5 * max, base + dx))); lo = Math.min(lo, dx); hi = Math.max(hi, dx); }
      else if (el) { el.style.transform = 'translateX(' + dx * .45 + 'px)'; el.style.opacity = String(Math.max(.35, 1 - Math.abs(dx) / 320)); }
    }, { passive: true });
    function rest(back) {
      var l = el; el = null; if (!l) return;
      l.style.transition = back ? 'transform .32s cubic-bezier(.32,.72,0,1), opacity .2s' : ''; l.style.transform = ''; l.style.opacity = '';
      if (back) setTimeout(function () { if (l !== el) l.style.transition = ''; }, 340);
    }
    hero.addEventListener('touchcancel', function () { if (on && onWeek && dir === 'h') weekGlide(weekX()); on = false; rest(true); }, { passive: true });
    $('days').addEventListener('click', function (e) { if (Date.now() - slid < 350) e.stopImmediatePropagation(); }, true);   // the end of a slide is not a tap on a day
    hero.addEventListener('touchend', function (e) {
      if (!on) return; on = false;
      var t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy;
      if (onWeek) {
        if (dir !== 'h') return;
        slid = Date.now();
        var sp = flickSpeed(trail), far = dx + sp * 160;   // where the finger would roll on to
        if (Math.abs(far) > weekStep() * .33 && far * dx > 0 && (far < 0 ? hi < 25 : lo > -25)) setView(   // going there and back again is a change of mind
          addDays(view, far < 0 ? 7 : -7), Math.abs(sp) > .5);
        else weekGlide(weekX());
        return;
      }
      var v = flickSpeed(trail), go = Math.abs(dx) > Math.abs(dy) * 1.5 && ((Math.abs(dx) > 60 && v * dx >= -.3 * Math.abs(dx)) || (Math.abs(dx) > 28 && Math.abs(v) > .35 && v * dx > 0));
      rest(!go);
      if (go) setView(addDays(view, dx < 0 ? 1 : -1));
    }, { passive: true });
  })();

  // Swipe a task: left = done, right = pin it to the top (or unpin).
  // Minutes until a timed reminder is due (0 when it has no time or the time has come).
  function minutesUntil(t) {
    if (!t.Time) return 0;
    var d = parseKey(t.Date), p = t.Time.split(':');
    var due = new Date(d.getFullYear(), d.getMonth(), d.getDate(), +p[0], +p[1]);
    return Math.max(0, Math.ceil((due - Date.now()) / 60000));
  }
  function waitText(mins) {
    if (mins < 2) return 'a minute';
    if (mins < 60) return mins + ' minutes';
    if (mins < 60 * 24) { var h = Math.floor(mins / 60), m = mins % 60; return h + (h === 1 ? ' hour' : ' hours') + (m && h < 6 ? ' ' + m + ' min' : ''); }
    var dd = Math.round(mins / 1440); return dd + (dd === 1 ? ' day' : ' days');
  }
  var EARLY = [
    'Early bird! 🐦',
    'Ahead of schedule! 🚀',
    'Look at you, time traveller ⏰',
    'Future you says thanks 🙏',
    'Done before it was due 😎',
    'Speedrun complete! 🏁',
    'Way ahead of the clock 🕰️',
    'Who needs reminders anyway? 💪'
  ];
  var BACK_TO_TODO = [
    'Back on the list! ↩️',
    'Round two! 🔁',
    'Plot twist, it’s not over 🎬',
    'Back in the game 🎮',
    'Unfinished business 🕵️',
    'Second helping coming up 🍽️',
    'Rewound! ⏪',
    'Okay, one more time 💪'
  ];
  var lastSwipe = 0;
  // Swipe right: pin the task to the top of its day (Top 3), or unpin it if it is already pinned.
  function togglePin(id) {
    var t = find(id); if (!t) return;
    if (t.Done) { say('Finished tasks can’t be pinned'); return; }
    if (t.Top) { withUndo('Unpinned 📌', function () { t.Top = false; t.TopOrder = undefined; }); return; }
    var pinned = tasksOn(t.Date).filter(function (x) { return x !== t && x.Top && !x.Done; });
    if (pinned.length >= 3) { say('Top 3 is full for that day. Unpin one first 📌'); return; }
    withUndo('Pinned to the top 📌', function () { t.Top = true; t.TopOrder = undefined; });
  }
  swipeRows($('list'), function (e) { return e.target.closest('.task[data-id]'); }, function (c, dx) {
    var t = find(c.dataset.id), done = c.classList.contains('done');
    if (dx < 0) return done ? { cls: 'undo', e: '↩️', t: 'To do' } : { cls: 'done', e: '✅', t: 'Done' };
    return done ? null : t && t.Top ? { cls: 'unpin', e: '📌', t: 'Unpin' } : { cls: 'pin', e: '📌', t: 'Pin' };
  }, function (id, act, c) {
    if (act === 'pin' || act === 'unpin') { togglePin(id); return; }
    var tk = find(id); if (!tk) return;
    if (tk.Done) { toggle(id, c); say(pick(BACK_TO_TODO)); return; }   // swipe a finished task back onto the to-do list
    var wait = minutesUntil(tk), news = toggle(id, c);
    // finished before its time: cheer the early bird (unless the whole day is done; that has its own party)
    if (wait > 0 && !news && !tasksOn(tk.Date).every(function (x) { return x.Done; })) say(pick(EARLY) + ' — ' + waitText(wait) + ' ahead of time');
  }, function () { lastSwipe = Date.now(); });

  $('list').addEventListener('click', function (e) {
    if (e.target.closest('#doneFold')) { lsSet(DONEFOLD, lsGet(DONEFOLD) === '1' ? '0' : '1'); render(); return; }
    if (Date.now() - lastSwipe < 400) { e.preventDefault(); return; }   // the end of a swipe is not a tap, not even on a link
    var card = e.target.closest('.task'); if (!card) return;
    if (e.target.closest('a')) return;   // a link in the notes: the phone opens it
    if (e.target.closest('.check')) toggle(card.dataset.id, card);
    else if (e.target.closest('.t-basket')) basketTap(card.dataset.id);
    else if (e.target.closest('.t-num')) contactSheet(card.dataset.id);
    else if (e.target.closest('.t-steps')) { stepsOpen[card.dataset.id] = !stepsOpen[card.dataset.id]; stepsFresh = card.dataset.id; render(); stepsFresh = ''; }
    else if (e.target.closest('.st-tick')) stepTap(card.dataset.id, +e.target.closest('.st-tick').dataset.i);
    else if (e.target.closest('.st-box')) return;   // between two steps: not a tap on the task
    else editSheet(card.dataset.id);
  });
  document.querySelector('.filters').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (b) { filter = b.dataset.f; if (filter === 'all') catFilter = null; render(); }
  });
  $('cats').addEventListener('click', function (e) {
    var b = e.target.closest('.pill'); if (b) { 
      catFilter = catFilter === b.dataset.c ? null : b.dataset.c; render();   // tap again to see every category
      var on = $('cats').querySelector('.on'); if (on) on.scrollIntoView({ inline: 'center', block: 'nearest' });
    }
  });
  $('bannerBtn').onclick = lateSheet;
  $('themeBtn').onclick = function () { setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'); };
  $('menuBtn').onclick = menuSheet; markNewTheme();
  $('clipBtn').onclick = pasteImport;
  $('backdrop').onclick = closeSheet;
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeSheet(); });
  $('importFile').addEventListener('change', function () { if (this.files[0]) importTasks(this.files[0]); this.value = ''; });

  // other tabs / the day rolling over
  window.addEventListener('storage', function (e) { if (e.key === STORE || e.key === SERIES) { tasks = load(); series = loadSeries(); render(); } if (e.key === SOMEDAY) someday = loadSomeday(); });
  var lastDay = key(today());
  function tick() {
    var k = key(today());
    if (k !== lastDay) { if (key(view) === lastDay) view = today(); lastDay = k; }
    fillRepeats();
    render();
    checkAlarms();
    if (pushOn && Date.now() - pushLast > 10 * 60000) syncPush();   // refresh the server's list now and then
    autoPrompts();
  }
  document.addEventListener('visibilitychange', function () { if (!document.hidden) tick(); });
  setInterval(tick, 60000);
  setInterval(checkAlarms, 3000);
  // iOS can pause a page's timers; check again the moment the app wakes, regains focus, or the server's push arrives.
  window.addEventListener('focus', checkAlarms);
  window.addEventListener('pageshow', checkAlarms);
  if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', function (e) { if (e.data && e.data.type === 'due') { checkAlarms(); if (e.data.open) showCard(e.data.open); } });
  window.addEventListener('resize', function () { if (running) sizeFx(); });

  // "Add to Home Screen" hint for iPhone Safari
  (function () {
    var ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    var standalone = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
    var closed = false; try { closed = localStorage.getItem(HINT) === '1'; } catch (e) {}
    if (ios && !standalone && !closed) $('installHint').hidden = false;
    $('hintClose').onclick = function () { $('installHint').hidden = true; try { localStorage.setItem(HINT, '1'); } catch (e) {} };
  })();

  // No-connection notice: shown only when the phone has no network at all (no Wi-Fi and no cellular).
  (function () {
    var bar = $('offlineBar');
    if (!bar) return;
    function check() {
      if (navigator.onLine === false) { if (!bar.dataset.closed) bar.hidden = false; }
      else { bar.hidden = true; delete bar.dataset.closed; }
    }
    $('offlineClose').onclick = function () { bar.hidden = true; bar.dataset.closed = '1'; };
    window.addEventListener('offline', check);
    window.addEventListener('online', check);
    window.addEventListener('pageshow', check);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) check(); });
    check();
  })();

  // ---------- Updating by itself ----------
  // A new version is loaded as soon as nothing is going on, and the same day and place on the page come back.
  // When you are in the middle of something it waits, and offers a Refresh button in the meantime.
  var RELOADED = 'dailyjoy.reloaded', lastTouch = 0, updateWait = null;
  ['pointerdown', 'touchmove', 'keydown', 'wheel'].forEach(function (ev) { document.addEventListener(ev, function () { lastTouch = Date.now(); }, { passive: true }); });
  function calm() {
    var a = document.activeElement, busy = Object.keys(basketJobs).some(function (k) { return basketJobs[k].state === 'busy'; });
    return !document.hidden && !unsaved && !busy && !listening && !smartBusy && !alarmShowing && !celBusy && !pinDrag && !pendingImport &&
      $('sheet').hidden && !$('celebrate') && !$('toast').classList.contains('show') &&   // the message may hold an Undo
      !$('newTitle').value && !$('stickyTitle').value && !newDay && !newTime && !newRepeat &&
      !(a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) && Date.now() - lastTouch > 1500;
  }
  function refreshNow() {
    try { sessionStorage.setItem(RELOADED, JSON.stringify({ at: Date.now(), day: key(view), y: Math.round(window.scrollY), today: key(today()) })); } catch (e) {}
    location.reload();
  }
  function newVersion() {
    // The page itself may already be the new one: opening the app loads the newest files when the internet is quick.
    fetch('sw.js', { cache: 'no-store' }).then(function (r) { return r.ok ? r.text() : ''; }).catch(function () { return ''; }).then(function (s) {
      if (s.indexOf("'" + APP_VERSION + "'") >= 0) return;
      var last = 0, since = Date.now();
      try { last = (JSON.parse(sessionStorage.getItem(RELOADED) || '{}') || {}).at || 0; } catch (e) {}
      if (Date.now() - last < 60000) { $('updateBar').hidden = false; return; }   // it just did: never go round in circles
      clearInterval(updateWait);
      updateWait = setInterval(function () {
        if (calm()) { clearInterval(updateWait); refreshNow(); }
        else if (Date.now() - since > 20000 && !document.hidden) $('updateBar').hidden = false;
      }, 300);
    });
  }
  function afterRefresh() {
    var r = null;
    try { r = JSON.parse(sessionStorage.getItem(RELOADED) || 'null'); } catch (e) {}
    if (!r || r.told || !(Date.now() - r.at < 15000)) return;
    r.told = 1; try { sessionStorage.setItem(RELOADED, JSON.stringify(r)); } catch (e) {}
    if (validDate(r.day) && r.today === key(today())) { view = parseKey(r.day); render(); }
    if (r.y > 0) window.scrollTo(0, r.y);
    say('Daily Joy is up to date ✨');
  }

  // Offline support
  var swReg = null;
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    // A new version takes over while this page is open; this page's code is still the old one until it reloads.
    navigator.serviceWorker.addEventListener('controllerchange', newVersion);
    $('updateBtn').onclick = refreshNow;
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').then(function (reg) { swReg = reg; reg.update().catch(function () {}); }).catch(function () {});
    });
    // While the app stays open, look for a new version when you come back to it, and every 5 minutes.
    var lastUpdateCheck = 0;
    function lookForUpdate() {
      if (!swReg || navigator.onLine === false || document.hidden) return;
      if (Date.now() - lastUpdateCheck < 60000) return;
      lastUpdateCheck = Date.now(); swReg.update().catch(function () {});
    }
    document.addEventListener('visibilitychange', function () { if (!document.hidden) lookForUpdate(); });
    window.addEventListener('focus', lookForUpdate);
    setInterval(lookForUpdate, 5 * 60000);
  }

  // keep the browser chrome colour in step with the theme on first load
  applyPalette(palSaved());

  // Launch splash: the little show plays once a day (about 1.9 s from launch), then zooms away; a tap skips it.
  // Later the same day only the logo shows for a blink (html.quick, set in index.html).
  var quickOpen = document.documentElement.classList.contains('quick');
  lsSet('dailyjoy.welcomeDay', new Date().toDateString());
  (function () {
    var sp = $('splash'); if (!sp) return;
    var gone = false;
    function hide() {
      if (gone) return; gone = true;
      sp.classList.add('gone'); setTimeout(function () { sp.remove(); }, quickOpen ? 220 : 480);
    }
    var since = (window.performance && performance.now) ? performance.now() : 0;
    setTimeout(hide, quickOpen ? Math.max(60, 350 - since) : reduced() ? 400 : Math.max(300, 1900 - since));
    sp.addEventListener('click', hide);
    sp.addEventListener('touchstart', hide, { passive: true });
  })();

  fillRepeats();
  render();
  afterRefresh();
  loadPics();
  checkAlarms();
  takeImportHash();   // opened from a backup link
  window.addEventListener('hashchange', function () { takeImportHash(); if (pendingImport && !$('sheet').hidden) closeSheet(); setTimeout(autoPrompts, 400); });
  setTimeout(autoPrompts, quickOpen ? 1200 : 2600);   // after the splash has gone
})();
