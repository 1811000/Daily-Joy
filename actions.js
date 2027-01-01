// Reads a task's words and finds what one tap could do with them: a phone number to call, a WhatsApp chat to open,
// a place to show on the map. Everything runs on the phone; nothing is sent anywhere until a button is tapped.
(function () {
  'use strict';

  // ---------- Phone numbers ----------
  // Egyptian numbers (010…, 02…, 19xxx after "call") and any number that starts with + or 00.
  function latin(s) {   // ٠١٢ and ۰۱۲ to 012 (same length, so positions stay right)
    return s.replace(/[\u0660-\u0669]/g, function (c) { return c.charCodeAt(0) - 0x660; }).replace(/[\u06f0-\u06f9]/g, function (c) { return c.charCodeAt(0) - 0x6f0; });
  }
  function phones(text) {   // [{show: '010 1234 5678', tel: '+201012345678', wa: '201012345678' or ''}]
    var s = latin(String(text || '')).replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '').replace(/[\u2007\u2009\u202f]/g, ' ').replace(/[\u2010-\u2012]/g, '-'), out = [], seen = {}, m;
    var rx = /(^|[^\dA-Za-z+\/.:_-])(\+?\d(?:[ \u00a0().-]{0,2}\d){6,16})(?![\d\/:]|[A-Za-z]|\.\d)/g;
    function add(show, tel, wa) { if (!seen[tel]) { seen[tel] = 1; out.push({ show: show.trim(), tel: tel, wa: wa }); } }
    while ((m = rx.exec(s))) {
      var show = m[2], n = show.replace(/\D/g, '');
      if (/^\d{1,4}[-. ]\d{1,2}[-. ]\d{1,4}(?!\d)/.test(show) && /^(?:\d{1,2}([-. ])\d{1,2}\1(?:19|20)\d\d|(?:19|20)\d\d([-. ])\d{1,2}\2\d{1,2})(?!\d)/.test(show)) continue;   // a date
      if (show[0] === '+') { if (/^[1-9]\d{7,14}$/.test(n)) add(show, '+' + n, /^20(?!1)/.test(n) ? '' : n); }
      else if (/^00[1-9]\d{7,14}$/.test(n)) { n = n.slice(2); add(show, '+' + n, /^20(?!1)/.test(n) ? '' : n); }
      else if (/^01[0125]\d{8}$/.test(n)) add(show, '+20' + n.slice(1), '20' + n.slice(1));
      else if (/^201[0125]\d{8}$/.test(n)) add(show, '+' + n, n);
      else if (/^0[2-9]\d{7,8}$/.test(n)) add(show, '+20' + n.slice(1), '');   // a landline has no WhatsApp
    }
    // Short hotlines (19991) only next to a word that says it is a phone
    var hot = /(?:^|\s)(?:call|phone|ring|tel|hotline|number|dial|اتصل|كلم|رقم|تليفون|الخط الساخن)(?:\s*[:\-]|\s)(?:[^\d\n]{0,30}\s)?(1[5-9]\d{3})(?![\d\/:.-]\d|\d)/gi;
    while ((m = hot.exec(s))) add(m[1], m[1], '');
    // A line written by "Add number" is always a number, whatever the country: it is dialled as it is
    if (!out.length) { m = /^Phone:[ \t]*((?:1[ -]?[0125])(?:[ -]?\d){8})(?!\d)/m.exec(s); if (m) { var g = m[1].replace(/\D/g, ''); add('0' + g, '+20' + g, '20' + g); return out; }   // a mobile without its first 0
      if (part(s)) return out;   // cut short: nothing to dial yet
      m = /^Phone:[ \t]*(\+?[\d ().-]{3,24}\d|\d{3,4})(?=$| ·|\n)/m.exec(s); if (m) add(m[1], m[1].replace(/[^\d+]/g, ''), ''); }
    return out;
  }

  // An Egyptian number the way people write it, 010 1234 5678: a contact can be saved as +20 10…, or be filled in without its first 0.
  function local(v) {
    var n = latin(String(v || '')).replace(/[^\d+]/g, ''), m = /^(?:\+|00)?20?(0?1[0125]\d{8})$/.exec(n) || /^(1[0125]\d{8})$/.exec(n);
    if (m) { n = m[1].replace(/^0?/, '0'); return n.slice(0, 3) + ' ' + n.slice(3, 7) + ' ' + n.slice(7); }
    m = /^(?:\+|00)200?([2-9]\d{7,8})$/.exec(n);
    return m ? '0' + m[1] : '';
  }

  // The iPhone's AutoFill can cut an Egyptian number short. How many digits a mobile number still needs; 0 when nothing is missing.
  function missing(v) { var m = /^0?(1[0125]\d{5,7})$/.exec(latin(String(v || '')).replace(/[^\d+]/g, '')); return m ? 10 - m[1].length : 0; }
  // {num: the digits so far, name: …} when a task's notes hold a number that was cut short.
  var PART = /^Phone:[ \t]*(0?[ -]?1[ -]?[0125](?:[ -]?\d){5,7})(?:[ \t]*·[ \t]*(.*))?$/m;
  function part(notes) { var m = PART.exec(String(notes || '')); return m ? { num: m[1].replace(/\D/g, ''), name: m[2] || '', line: m[0] } : null; }

  // ---------- Places ----------
  var AREAS = 'new cairo|cairo|giza|maadi|zamalek|heliopolis|nasr city|dokki|mohandessin|mohandeseen|mohandiseen|garden city|downtown cairo|korba|agouza|shubra|ain shams|mokattam|' +
    'fifth settlement|5th settlement|first settlement|tagamoa|tagamo3|el rehab|al rehab|rehab city|madinaty|shorouk|el obour|obour city|badr city|new capital|sheikh zayed|el sheikh zayed|zayed city|' +
    '6th of october city|october city|smart village|haram street|faisal street|tahrir square|khan el khalili|city stars|citystars|cairo festival city|mall of egypt|mall of arabia|arkan|point 90|' +
    'alexandria|north coast|sahel|porto marina|el alamein|new alamein|marsa matrouh|siwa|hurghada|el gouna|gouna|sharm el sheikh|sharm el-sheikh|dahab|nuweiba|taba|marsa alam|safaga|ain sokhna|sokhna|' +
    'port said|suez|ismailia|luxor|aswan|fayoum|tanta|mansoura|zagazig|damietta|minya|assiut|sohag|qena|beni suef|dubai|abu dhabi|riyadh|jeddah|mecca|makkah|madinah|doha|kuwait city|istanbul|london|paris';
  var AREAS_AR = '(?:القاهرة|الجيزة|المعادي|الزمالك|مدينة نصر|مصر الجديدة|التجمع الخامس|التجمع|الدقي|المهندسين|الرحاب|مدينتي|الشروق|العبور|الشيخ زايد|مدينة 6 اكتوبر|مدينة 6 أكتوبر|المقطم|شبرا|العجوزة|وسط البلد|' +
    'العاصمة الادارية|العاصمة الإدارية|الاسكندرية|الإسكندرية|اسكندرية|الساحل الشمالي|العلمين|مرسى مطروح|الغردقة|الجونة|شرم الشيخ|مرسى علم|العين السخنة|السخنة|بورسعيد|السويس|الاسماعيلية|الإسماعيلية|الأقصر|الاقصر|أسوان|اسوان|الفيوم|طنطا|المنصورة|الزقازيق)';
  var AREA = new RegExp('(^|[\\s,(])(' + AREAS + ')(?=$|[\\s,.;:!?)])', 'i');
  var AREA_AR = new RegExp('(^|[\\s،,(])(?:و?(?:ب|ف|لل|ل)?)' + AREAS_AR.replace(/ال(?=[\u0600-\u06ff])/g, '(?:ال)?') + '(?=$|[\\s،,.؛:!؟?)])');
  var NOTPLACE = /^(?:home|house|work|school|college|office|night|noon|midnight|least|last|first|once|all|bed|lunch|dinner|breakfast|the|my|his|her|their|our|a|an|mom|mum|dad|mama|baba|church|gym|uni|university|sunday|monday|tuesday|wednesday|thursday|friday|saturday|today|tomorrow|january|february|march|april|may|june|july|august|september|october|november|december)$/i;
  var LABEL = /^\s*(?:📍\s*|(?:place|address|location|where|المكان|العنوان|عنوان|مكان)\s*[:\-–]\s*)(\S.{1,150}?)\s*$/im;
  function trim(s) { return s.replace(/^[\s,،.;:\-–(]+|[\s,،.;:\-–)!?؟]+$/g, ''); }
  // The place in a task's words, as something to search the map for; '' when there is none.
  function place(title, notes) {
    title = String(title || ''); notes = String(notes || '');
    var m = LABEL.exec(notes) || LABEL.exec(title);
    if (m) return trim(m[1]);
    if (/^\s*(?:call|phone|email|text|message|whatsapp|track|return|order|اتصل|كلم|اطلب)\b/i.test(title) || /^\s*(?:اتصل|كلم|اطلب)\s/.test(title)) return '';
    if (/\b(?:match|vs|weather|flight price|time zone|magazine)\b|ماتش|الأهلي|الاهلي/i.test(title)) return '';
    m = AREA.exec(title) || AREA_AR.exec(title);
    if (m) {
      var at = m.index + m[1].length, end = m.index + m[0].length, before = title.slice(0, at);
      var p = /^(.*(?:^|\s)(?:at|in|to|from|near|@|في|فى|عند|من|الى|إلى|لـ?)\s+)(.*)$/i.exec(before);   // "Coffee at Costa, Zamalek": what comes after the last "at"
      if (p) return trim(p[2] + title.slice(at, end));
      return trim((before + title.slice(at, end)).replace(/^\s*(?:go to|go|visit|see|meet|book|have|زيارة|زور|روح)\s+/i, ''));   // "Dentist, Maadi"
    }
    // "Dinner at Zooba": a name with a capital after "at"
    m = /(?:^|\s)(?:at|@)\s+((?:the\s+)?[A-Z][\w'’&.-]*(?:\s+(?:[A-Z0-9][\w'’&.-]*|&|and(?=\s+[A-Z])|el|al|of(?=\s+[A-Z])))*)/.exec(title);
    if (m && !/\b(?:look|good|bad|work|working|laugh|sign|aim|better|sale|be)\s+(?:at|@)\s/i.test(title.slice(0, m.index + 4))) {
      var name = trim(m[1]), first = name.split(/\s+/)[0];
      if (name.length > 2 && !/['’]s$/i.test(name) && !NOTPLACE.test(first)) return name;
      if (/^the$/i.test(first) && /\s/.test(name)) return name;
    }
    return '';
  }

  // ---------- A pasted list ----------
  // "- [x] milk", "• eggs", "2) bread" on their own lines: [{T: 'milk', D: true}, …]
  function lines(text) {
    return String(text || '').split(/\r\n|[\r\n\u2028\u2029]/).map(function (l) {
      var done = /^\s*(?:[-*•]\s*)?(?:\[[xX✓✔]\]|[☑✅✔✓])/.test(l);
      l = l.replace(/^\s*(?:[-*•◦‣▪●○·–—]+\s+|[•◦‣▪●○·]\s*|[\d٠-٩]{1,2}\s*[.)\-]\s+)?/, '').replace(/^\s*(?:\[[ xX✓✔]?\]|[☐☑✅✔✓□]\uFE0F?)\s*/, '').trim();
      return { T: l, D: done };
    }).filter(function (x) { return x.T; });
  }

  // ---------- Who to call ----------
  // "Call Mona about the car": {name: 'Mona', …}. "Call someone" has no name yet: {name: '', word: 'someone', at: 5}. null when it is not about calling a person.
  var CALL = /(?:^|[\s,.:;!\-–،(])(?:(?:call|dial|whatsapp)(?:\s+back)?(?=$|[\s,.!?:])|(?:ا|أ|إ)?تصل(?:ي)?(?=$|[\s:])|(?:ا|أ)?كلم(?:ي)?(?=$|[\s:])|(?:رن|رني)\s+على(?=$|\s))[\s:]*/i;
  var NOTCALL = /^(?:of|off|with|it|in|for|log|logs|sheet|meeting|notes|list|time|recording|cent(?:er|re)|quality|status|web|group|backup|update)(?=$|[\s,.!?])/i;
  var STOP = /\s*(?:[,،.;:!?؟(\n–\/]|\s-\s|\s(?:about|to|at|for|re|regarding|on|in|and|when|before|after|by|from|if|tomorrow|today|tonight|now|back|again|this|next|sunday|monday|tuesday|wednesday|thursday|friday|saturday|عشان|علشان|بخصوص|بكرة|بكره|النهاردة|الساعة|يوم|و)(?=$|\s)).*$/i;
  function whom(title) {
    var s = String(title || ''), name, at, any, m = /(?:^|\s)give\s+(.{1,40}?)\s+a\s+(?:call|ring)(?=$|[\s,.!?])/i.exec(s);
    if (m) { name = m[1]; at = s.indexOf(name, m.index + m[0].search(/\S/) + 4); }
    else {
      m = CALL.exec(s); if (!m) return null;
      at = m.index + m[0].length; var before = (s.slice(0, m.index) + (/^[\s,.:;!\-–،(]/.test(m[0]) ? m[0][0] : '')).trim(), rest = s.slice(at);
      // "Zoom call", "missed call from…": the word before makes it a thing, not something to do
      if (before && !/(?:^|[\s,.:;!\-–،])(?:and|then|to|please|pls|must|should|also|or|later|&|\+|لازم|و|ثم)$/i.test(before) && !/[,.:;!\-–،(]$/.test(before) && /[a-z0-9]$/i.test(before)) return null;
      if (NOTCALL.test(rest)) return null;
      name = rest.replace(/^(Dr|Mr|Mrs|Ms|Prof|Eng)\./i, '$1').replace(STOP, '').trim().slice(0, 40);
      if (/تصل/.test(m[0])) name = name.replace(/^ب(?=\S{2})/, '');   // "اتصل بأحمد"
      if (/^(?:about|to|at|for|re|on|in|and|tomorrow|today|tonight|now|back|again|by|before|after)$/i.test(name)) name = '';
    }
    any = /^(?:someone|somebody|some one|anyone|a friend|him|her|them|people|حد|شخص)$/i.test(name);
    return { name: any ? '' : name, word: any ? name : '', at: at };
  }

  window.DJActs = { phones: phones, place: place, lines: lines, whom: whom, local: local, part: part, missing: missing };
})();
