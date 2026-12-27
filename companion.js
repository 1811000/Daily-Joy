// The companion: a small drawn animal that grows with the level, wears a hat and lives in a room.
// Everything is drawn here as SVG text, so it looks the same on every phone and needs no pictures to load.
// DJPal.draw({ kind, level, hat, mood }) is the animal, DJPal.scene({ …, room }) is the animal in its room, DJPal.head(…) is just the head.
(function () {
  'use strict';

  function el(d, fill, extra) { return '<path d="' + d + '" fill="' + fill + '"' + (extra || '') + '/>'; }
  function oval(x, y, rx, ry, fill, extra) { return '<ellipse cx="' + x + '" cy="' + y + '" rx="' + rx + '" ry="' + ry + '" fill="' + fill + '"' + (extra || '') + '/>'; }
  function box(x, y, w, h, r, fill, extra) { return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="' + r + '" fill="' + fill + '"' + (extra || '') + '/>'; }
  function line(d, c, w) { return '<path d="' + d + '" fill="none" stroke="' + c + '" stroke-width="' + w + '" stroke-linecap="round" stroke-linejoin="round"/>'; }
  function both(s) { return s + '<g transform="matrix(-1 0 0 1 200 0)">' + s + '</g>'; }   // the same on the other side

  // ---------- The animals ----------
  // The head is centred on 100,98 and the top of it is at y 56. ears go behind the head, face goes on it.
  var KINDS = {
    '🐱': { main: '#f7a94b', dark: '#e2872a', light: '#fff1dc',
      ears: both(el('M58 84 L56 40 Q57 34 63 38 L92 60 Z', '#f7a94b') + el('M63 72 L62 48 L80 61 Z', '#ffc9c4')),
      face: line('M100 57 V71 M88 59 L90 69 M112 59 L110 69', '#e2872a', 5) + oval(100, 116, 21, 14, '#fff1dc') + both(line('M66 112 L47 108 M66 118 L48 121', '#c9742a', 2.4)),
      tail: line('M130 160 Q168 160 160 126', '#f7a94b', 13), nose: '#f0728a' },
    '🐶': { main: '#d79a62', dark: '#8f5a34', light: '#fff0dd',
      ears: '', over: both(el('M66 62 Q42 60 43 96 Q45 122 58 118 Q70 110 70 78 Z', '#8f5a34')),
      face: oval(82, 92, 15, 18, '#b9794a') + oval(100, 115, 25, 18, '#fff0dd'),
      tail: line('M130 158 Q154 154 156 134', '#d79a62', 13), nose: '#4a2f22', bigNose: true, tongue: true },
    '🐰': { main: '#f3ecf7', dark: '#d9cbe4', light: '#ffffff',
      ears: both(el('M70 70 Q52 8 72 6 Q92 6 92 62 Z', '#f3ecf7') + el('M75 60 Q64 18 73 16 Q84 18 84 58 Z', '#ffc3d3')),
      face: oval(100, 116, 19, 13, '#ffffff'), tail: oval(136, 160, 13, 13, '#ffffff'), nose: '#f0728a', teeth: true },
    '🦊': { main: '#f2783c', dark: '#c9531d', light: '#fff4e8',
      ears: both(el('M57 86 L48 36 Q49 28 57 33 L94 60 Z', '#f2783c') + el('M48 36 Q49 28 57 33 L64 38 L51 52 Z', '#5a3426') + el('M61 70 L59 48 L78 62 Z', '#fff4e8')),
      face: el('M55 104 Q74 98 88 110 Q100 120 112 110 Q126 98 145 104 Q138 140 100 140 Q62 140 55 104 Z', '#fff4e8'),
      tail: line('M128 162 Q172 166 168 128', '#f2783c', 22) + oval(168, 124, 11, 13, '#fff4e8'), nose: '#5a3426' },
    '🐼': { main: '#ffffff', dark: '#3a3644', light: '#ffffff', limbs: '#3a3644',
      ears: both(oval(64, 62, 17, 17, '#3a3644')),
      face: both('<ellipse cx="80" cy="98" rx="14" ry="17" transform="rotate(24 80 98)" fill="#3a3644"/>'), eyes: '#ffffff', tail: '', nose: '#3a3644' },
    '🐥': { main: '#ffd54a', dark: '#f2b01e', light: '#fff0b3', limbs: '#ffc62e', feet: '#f58a2e',
      ears: '', top: line('M100 58 Q96 44 88 42 M100 58 Q102 42 110 40', '#f2b01e', 5),
      face: '', tail: '', beak: true },
    '🦄': { main: '#fbf3ff', dark: '#e2cdf4', light: '#ffffff',
      ears: both(el('M66 74 L62 44 Q64 38 70 42 L88 60 Z', '#fbf3ff') + el('M70 64 L68 50 L79 60 Z', '#ffc3e0')),
      top: el('M91 60 L100 20 L109 60 Z', '#ffcf4d') + line('M94 50 L107 45 M96 39 L105 35', '#f2a93b', 3) +
        el('M108 58 Q134 50 146 76 Q156 104 146 128 Q138 116 140 104 Q128 100 130 86 Q116 82 108 58 Z', '#ff9ed2') + el('M124 62 Q148 66 150 98 Q142 92 138 80 Q128 76 124 62 Z', '#a99bff'),
      face: oval(100, 118, 25, 15, '#ffe3f1'), tail: line('M130 160 Q160 162 158 132', '#ff9ed2', 13) + line('M134 166 Q168 172 168 146', '#a99bff', 7), nose: '#e58ab8', nostrils: true },
    '🐢': { main: '#8ed16f', dark: '#5fae4a', light: '#f6edc4', shell: true,
      ears: '', face: both(oval(68, 82, 5, 4, '#74bf58')) + oval(100, 66, 7, 4, '#74bf58'), tail: '', nose: '', nostrils: true }
  };

  // ---------- Growing up ----------
  var STAGES = [
    { from: 1, name: 'Baby', size: .74 },
    { from: 3, name: 'Little one', size: .86 },
    { from: 6, name: 'All grown up', size: 1 },
    { from: 10, name: 'Superhero', size: 1 }
  ];
  function stage(level) { for (var i = STAGES.length - 1; i > 0; i--) if (level >= STAGES[i].from) return i; return 0; }

  // ---------- Hats: drawn over the head, whose top edge is at y 56 ----------
  var HATS = [
    { id: 'bow', n: 'Bow', from: 2, s: el('M100 60 Q76 38 72 52 Q70 72 100 62 Q130 72 128 52 Q124 38 100 60 Z', '#ff5d8f') + oval(100, 60, 7, 7, '#d83a70') },
    { id: 'cap', n: 'Cap', from: 3, s: el('M60 72 Q62 40 100 40 Q138 40 140 72 Q100 60 60 72 Z', '#3b82f6') + el('M60 72 Q100 58 140 72 Q148 84 132 82 Q100 72 68 82 Q52 84 60 72 Z', '#1d5fd1') + oval(100, 41, 5, 4, '#1d5fd1') },
    { id: 'flowers', n: 'Flower crown', from: 4, s: line('M60 74 Q100 48 140 74', '#4a9d57', 6) + [[64, 71, '#ff7eb0'], [82, 61, '#ffd34d'], [100, 57, '#ff7eb0'], [118, 61, '#a78bfa'], [136, 71, '#ffd34d']].map(function (f) {
      return [0, 72, 144, 216, 288].map(function (a) { return '<circle cx="' + f[0] + '" cy="' + (f[1] - 6) + '" r="5" fill="' + f[2] + '" transform="rotate(' + a + ' ' + f[0] + ' ' + f[1] + ')"/>'; }).join('') + oval(f[0], f[1], 3.6, 3.6, '#fff'); }).join('') },
    { id: 'party', n: 'Party hat', from: 5, s: el('M74 66 L100 14 L126 66 Q100 54 74 66 Z', '#a855f7') + line('M83 48 L112 38 M78 60 L120 52', '#ffd34d', 5) + oval(100, 14, 8, 8, '#ff7eb0') },
    { id: 'tophat', n: 'Top hat', from: 6, s: el('M76 62 L72 22 Q100 14 128 22 L124 62 Z', '#3a3350') + el('M75 52 L74 42 Q100 50 126 42 L125 52 Q100 60 75 52 Z', '#ff5d8f') + el('M54 64 Q100 46 146 64 Q144 74 134 71 Q100 58 66 71 Q56 74 54 64 Z', '#2a2540') },
    { id: 'phones', n: 'Headphones', from: 7, s: line('M56 96 Q54 46 100 46 Q146 46 144 96', '#4b4461', 8) + both(box(44, 84, 20, 32, 9, '#ff5d8f') + box(41, 90, 8, 20, 4, '#d83a70')) },
    { id: 'chef', n: 'Chef hat', from: 8, s: el('M70 62 Q48 50 62 34 Q72 20 86 28 Q100 10 114 28 Q128 20 138 34 Q152 50 130 62 Z', '#ffffff', ' stroke="#e3dbea" stroke-width="2"') + el('M70 60 Q100 50 130 60 L129 72 Q100 60 71 72 Z', '#efe8f5') },
    { id: 'grad', n: 'Graduate', from: 9, s: el('M72 70 L72 48 L128 48 L128 70 Q100 56 72 70 Z', '#2f2b4a') + el('M100 24 L152 44 L100 62 L48 44 Z', '#3f3a63') + line('M100 43 L142 49 V66', '#ffd34d', 3.4) + oval(142, 70, 5, 7, '#ffd34d') },
    { id: 'crown', n: 'Crown', from: 10, s: el('M66 68 L60 30 L82 46 L100 22 L118 46 L140 30 L134 68 Q100 54 66 68 Z', '#ffcf3f') + el('M66 68 Q100 54 134 68 L133 60 Q100 47 67 60 Z', '#f0a92a') + oval(100, 40, 5, 6, '#ff5d8f') + oval(60, 30, 4.5, 4.5, '#ff5d8f') + oval(140, 30, 4.5, 4.5, '#ff5d8f') },
    { id: 'wizard', n: 'Wizard', from: 13, s: el('M70 64 Q92 40 96 8 Q112 8 124 20 Q114 22 116 32 L132 64 Z', '#5b46d6') + el('M48 68 Q100 44 152 68 Q146 78 134 74 Q100 60 66 74 Q54 78 48 68 Z', '#4736b0') + el('M100 32 l3 7 7 1 -5 5 1 7 -6 -4 -6 4 1 -7 -5 -5 7 -1 Z', '#ffd34d') },
    { id: 'space', n: 'Astronaut', from: 16, s: '<circle cx="100" cy="96" r="59" fill="#cfe9ff" fill-opacity=".28" stroke="#eef3fb" stroke-width="7"/>' + line('M62 66 Q74 50 90 46', '#ffffff', 5) + both(box(33, 86, 12, 26, 6, '#ff8a3d')) },
    { id: 'halo', n: 'Rainbow halo', from: 20, s: [['#ff6b81', 0], ['#ffb03a', 5], ['#ffe45c', 10], ['#5fd38a', 15], ['#5aa9ff', 20]].map(function (r) { return line('M' + (48 + r[1]) + ' 56 Q100 ' + (-12 + r[1] * 2) + ' ' + (152 - r[1]) + ' 56', r[0], 5.4); }).join('') + both(oval(56, 58, 16, 9, '#ffffff')) }
  ];

  // ---------- Rooms: 320 x 200, the companion stands in the middle at y 186 ----------
  function dots(list, c) { return list.map(function (p) { return oval(p[0], p[1], p[2] || 2, p[2] || 2, c); }).join(''); }
  function flower(x, y, c) { return line('M' + x + ' ' + y + ' v14', '#4a9d57', 3) + dots([[x - 5, y], [x + 5, y], [x, y - 5], [x, y + 5]], c).replace(/r([xy])="2"/g, 'r$1="4.6"') + oval(x, y, 3, 3, '#fff3b0'); }
  function book(x, y, w, h, c) { return box(x, y - h, w, h, 1.5, c); }
  function shelf(y, x, list) { var s = '', at = x; list.forEach(function (b) { s += book(at, y, b[0], b[1], b[2]); at += b[0] + 1; }); return s + box(x - 5, y, 78, 5, 2, '#8a5a3c'); }
  var ROOMS = [
    { id: 'bedroom', n: 'Cosy bedroom', from: 1, s: box(0, 0, 320, 200, 0, '#ffe3e6') + box(0, 150, 320, 50, 0, '#e9b98f') + box(0, 146, 320, 5, 0, '#fff') +
      box(26, 22, 74, 74, 8, '#fff') + box(32, 28, 62, 62, 4, '#a9dcff') + oval(78, 42, 8, 8, '#ffe27a') + oval(46, 84, 22, 12, '#9ad98c') + line('M63 28 V90 M32 59 H94', '#fff', 4) +
      box(218, 104, 96, 58, 8, '#c98b5a') + box(212, 122, 108, 40, 10, '#ff9db5') + box(222, 110, 38, 20, 9, '#fff') + box(212, 142, 108, 20, 8, '#ff7f9f') +
      line('M262 32 V46', '#b98a5e', 3) + el('M242 66 L252 44 H272 L282 66 Z', '#ffd873') + oval(160, 184, 84, 12, '#fff6ee') },
    { id: 'garden', n: 'Garden', from: 3, s: box(0, 0, 320, 200, 0, '#bfe7ff') + oval(268, 38, 20, 20, '#ffe27a') + oval(70, 44, 26, 10, '#fff') + oval(88, 36, 18, 11, '#fff') + oval(196, 58, 20, 8, '#fff') +
      oval(60, 168, 130, 56, '#9edc84') + oval(270, 172, 120, 52, '#8ed074') + box(0, 160, 320, 40, 0, '#7fc566') +
      box(30, 82, 12, 60, 5, '#9a6a45') + oval(36, 74, 34, 32, '#5fb35a') + dots([[22, 66, 4], [44, 58, 4], [50, 82, 4], [28, 88, 4]], '#ff6b6b') +
      [240, 258, 276, 294, 312].map(function (x) { return el('M' + x + ' 112 l6 -8 6 8 V158 h-12 Z', '#fff'); }).join('') + box(234, 122, 90, 6, 2, '#fff') + box(234, 142, 90, 6, 2, '#fff') +
      flower(78, 164, '#ff7eb0') + flower(232, 170, '#ffb03a') + flower(20, 172, '#a78bfa') + flower(258, 176, '#ff7eb0') },
    { id: 'library', n: 'Little library', from: 5, s: box(0, 0, 320, 200, 0, '#e8dcc8') + box(0, 152, 320, 48, 0, '#a8704a') + box(0, 148, 320, 5, 0, '#8a5a3c') +
      box(12, 14, 90, 138, 5, '#a36b45') + box(18, 20, 78, 126, 3, '#7b4c30') + shelf(58, 23, [[9, 30, '#ff6b6b'], [7, 26, '#ffd34d'], [10, 32, '#5aa9ff'], [8, 24, '#fff'], [9, 29, '#5fd38a'], [8, 33, '#a78bfa']]) +
      shelf(98, 23, [[8, 28, '#5fd38a'], [11, 31, '#ff9db5'], [7, 25, '#fff'], [9, 30, '#ffb03a'], [12, 22, '#5aa9ff']]) + shelf(138, 23, [[10, 27, '#a78bfa'], [8, 31, '#ffd34d'], [8, 24, '#ff6b6b'], [11, 29, '#fff'], [9, 32, '#5aa9ff']]) +
      box(232, 20, 60, 52, 6, '#8a5a3c') + box(238, 26, 48, 40, 3, '#ffe9b8') + el('M238 66 L254 44 L266 58 L274 50 L286 66 Z', '#6fb27a') +
      line('M294 152 V104', '#5a3b28', 4) + el('M278 106 L286 84 H302 L310 106 Z', '#ffd873') + box(222, 118, 58, 40, 14, '#d9566f') + box(214, 132, 74, 28, 12, '#ef6f86') + oval(160, 184, 86, 12, '#d9566f') + oval(160, 184, 72, 8, '#ef8a9c') },
    { id: 'beach', n: 'Beach hut', from: 8, s: box(0, 0, 320, 200, 0, '#ffe0bd') + oval(236, 60, 26, 26, '#ff9f5a') + box(0, 86, 320, 60, 0, '#4fc0d9') + line('M20 102 h30 M90 112 h34 M200 100 h40 M262 116 h30', '#bff0f7', 4) +
      el('M0 138 Q80 124 160 136 Q240 148 320 134 V200 H0 Z', '#ffe9b0') + line('M52 156 Q48 100 60 60', '#9a6a45', 9) +
      el('M60 62 Q30 44 12 68 Q38 58 60 62 Q28 66 24 94 Q44 70 60 62 Q74 36 104 52 Q80 52 60 62 Q92 62 98 88 Q80 68 60 62 Z', '#3fa35c') +
      line('M268 176 L252 100', '#fff', 5) + el('M208 112 Q220 72 256 72 Q288 80 296 100 Z', '#ff5d8f') + el('M232 106 Q236 80 256 72 Q264 84 270 100 Z', '#fff') + oval(222, 178, 12, 12, '#fff') + el('M222 166 A12 12 0 0 1 234 178 L222 178 Z', '#ff5d8f') + el('M222 190 A12 12 0 0 1 210 178 L222 178 Z', '#5aa9ff') },
    { id: 'treehouse', n: 'Treehouse', from: 12, s: box(0, 0, 320, 200, 0, '#2f3f78') + oval(262, 36, 18, 18, '#fff1b8') + oval(270, 31, 16, 16, '#2f3f78') + dots([[40, 24], [90, 40], [150, 18], [200, 44], [300, 74], [230, 20], [120, 62]], '#fff') +
      oval(40, 60, 62, 40, '#2c6b52') + oval(300, 92, 58, 36, '#2c6b52') + box(38, 70, 244, 88, 6, '#b8794c') + line('M38 92 H282 M38 114 H282 M38 136 H282', '#a0663d', 3) + el('M24 76 L160 14 L296 76 Z', '#8a4f33') +
      box(58, 92, 42, 40, 20, '#ffe08a') + box(222, 92, 42, 40, 20, '#ffe08a') + line('M79 92 V132 M58 112 H100 M243 92 V132 M222 112 H264', '#8a4f33', 3) + box(0, 156, 320, 44, 0, '#7a4a30') + line('M0 172 H320', '#68402a', 3) +
      line('M40 80 Q100 98 160 82 Q220 98 280 80', '#5a3b28', 2) + dots([[70, 89, 4], [130, 88, 4], [190, 89, 4], [250, 88, 4]], '#ffd34d') + oval(160, 186, 80, 11, '#5fb35a') },
    { id: 'space', n: 'Space station', from: 15, s: box(0, 0, 320, 200, 0, '#cfd6ea') + box(20, 16, 280, 112, 34, '#8f9bbd') + box(28, 24, 264, 96, 28, '#171a3d') + dots([[50, 44], [84, 94], [118, 40], [206, 38], [184, 98], [270, 96], [250, 40], [60, 74], [140, 104]], '#fff') +
      oval(236, 70, 26, 26, '#ff9f5a') + '<ellipse cx="236" cy="70" rx="42" ry="9" fill="none" stroke="#ffe0a8" stroke-width="5" transform="rotate(-16 236 70)"/>' + oval(84, 62, 17, 17, '#5aa9ff') + oval(79, 58, 8, 6, '#7fd38a') +
      box(0, 140, 320, 60, 0, '#aab4d3') + box(16, 134, 74, 40, 8, '#6f7ba3') + dots([[30, 148, 5], [66, 160, 5]], '#ff6b81') + dots([[48, 148, 5], [30, 162, 5]], '#5fd38a') + dots([[66, 148, 5], [48, 162, 5]], '#ffd34d') + box(232, 134, 72, 40, 8, '#6f7ba3') + box(240, 141, 56, 26, 4, '#171a3d') + line('M244 156 l10 -8 8 12 10 -10 8 6 10 -4', '#5fd38a', 3) + oval(160, 186, 82, 11, '#8f9bbd') },
    { id: 'palace', n: 'Palace', from: 20, s: box(0, 0, 320, 200, 0, '#6b3fa0') + [20, 100, 180, 260].map(function (x) { return box(x, 0, 20, 160, 0, '#7a4bb4'); }).join('') + box(0, 152, 320, 48, 0, '#f3dff7') + line('M0 152 H320', '#ffcf3f', 5) +
      box(108, 40, 104, 116, 20, '#ffcf3f') + box(118, 50, 84, 106, 14, '#e0416f') + oval(160, 40, 11, 11, '#ff7eb0') + el('M0 0 H84 Q70 60 0 96 Z', '#e0416f') + el('M320 0 H236 Q250 60 320 96 Z', '#e0416f') + line('M84 0 Q70 60 0 96 M236 0 Q250 60 320 96', '#ffcf3f', 4) +
      box(28, 96, 16, 60, 3, '#fff') + box(276, 96, 16, 60, 3, '#fff') + oval(36, 84, 7, 11, '#ffb03a') + oval(284, 84, 7, 11, '#ffb03a') + el('M112 200 L128 156 H192 L208 200 Z', '#e0416f') }
  ];

  function animal(o, headOnly) {
    var k = KINDS[o.kind] || KINDS['🐱'], st = stage(o.level || 1), limbs = k.limbs || k.main, feet = k.feet || limbs, s = '';
    var sleepy = o.mood === 'sleepy', happy = o.mood === 'happy';
    if (!headOnly) {
      if (st === 3) s += el('M72 134 Q40 170 46 184 Q100 196 154 184 Q160 170 128 134 Z', '#e0416f');   // the cape
      s += st ? k.tail : '';
      if (k.shell) s += oval(100, 156, 46, 32, '#8a6a3f') + oval(100, 154, 40, 28, '#a88350');
      s += both(oval(82, 180, 15, 9, feet));
      s += oval(100, 154, 33, 30, k.main) + oval(100, 160, 21, 21, k.light);
      s += both('<ellipse cx="68" cy="150" rx="9" ry="17" transform="rotate(28 68 150)" fill="' + limbs + '"/>');
    }
    s += k.ears + oval(100, 98, 47, 42, k.main) + (k.face || '') + (k.over || '') + (k.top || '');
    // eyes
    var ey = 97, dark = k.eyes || '#3a2a33';
    if (sleepy) s += both(line('M73 98 Q80 104 87 98', dark, 4));
    else if (happy) s += both(line('M73 100 Q80 91 87 100', dark, 4.4));
    else s += both(oval(80, ey, k.eyes ? 6 : 7, k.eyes ? 7 : 8.6, dark) + oval(k.eyes ? 81 : 82.4, ey - 3, k.eyes ? 2.6 : 2.7, k.eyes ? 3 : 2.7, k.eyes ? '#3a2a33' : '#fff'));
    s += both(oval(65, 111, 7.5, 5, '#ff8fa3', ' fill-opacity=".55"'));
    // nose and mouth
    if (k.beak) s += el('M86 108 Q100 98 114 108 Q100 124 86 108 Z', '#f58a2e') + line('M88 108.5 Q100 113 112 108.5', '#cf6a17', 2);
    else {
      if (k.nose && !k.nostrils) s += k.bigNose ? oval(100, 107, 8, 6, k.nose) : el('M94 106 H106 Q104 113 100 113 Q96 113 94 106 Z', k.nose);
      if (k.nostrils) s += both(oval(94, 112, 2, 2.6, k.nose || '#4c8a3a'));
      if (k.tongue && !sleepy) s += el('M94 119 H106 V126 Q100 134 94 126 Z', '#ff7f93');
      if (k.teeth) s += box(96, 118, 8, 8, 2, '#fff', ' stroke="#d9cbe4" stroke-width="1"');
      s += line(k.nostrils ? 'M91 120 Q100 128 109 120' : 'M91 116 Q95.500 121 100 115 Q104.500 121 109 116', k.eyes ? '#3a3644' : '#5a3a3f', 2.8);
    }
    if (!headOnly) {
      if (st === 0) s += el('M58 152 L68 164 L79 151 L90 164 L101 151 L112 164 L123 151 L133 164 L142 152 Q146 192 100 194 Q54 192 58 152 Z', '#fffaf0', ' stroke="#e8dcc8" stroke-width="2"') + dots([[78, 176, 4], [112, 180, 3], [122, 172, 4]], '#ffc3d3');   // still in the egg shell
      if (st === 2) s += el('M70 132 Q100 148 130 132 Q132 142 126 146 Q100 156 74 146 Q68 142 70 132 Z', '#3bb3a0') + el('M112 146 L126 170 L112 174 L104 150 Z', '#2f9a89');   // a scarf
      if (st === 3) s += line('M72 134 Q100 150 128 134', '#e0416f', 6) + el('M100 144 l4 9 10 1 -7 7 2 10 -9 -5 -9 5 2 -10 -7 -7 10 -1 Z', '#ffd34d');
    }
    var h = o.hat && HATS.filter(function (x) { return x.id === o.hat; })[0];
    return s + (h ? h.s : '');
  }
  var OPEN = '<svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false" viewBox="';

  window.DJPal = {
    kinds: Object.keys(KINDS), hats: HATS, rooms: ROOMS, stages: STAGES, stage: stage,
    head: function (o) { return OPEN + '26 4 148 148">' + animal(o, true) + '</svg>'; },
    draw: function (o) { return OPEN + '0 -4 200 204">' + animal(o) + '</svg>'; },
    hat: function (h) { return OPEN + ({ bow: '64 34 72 44', cap: '48 32 104 56', flowers: '50 42 100 44', party: '62 2 76 68', tophat: '46 12 108 66', chef: '48 12 104 66', grad: '40 18 118 66', crown: '50 14 100 60', wizard: '42 2 116 82', halo: '32 4 136 70' }[h.id] || '28 28 144 132') + '">' + h.s + '</svg>'; },
    room: function (r) { return OPEN + '0 0 320 200" preserveAspectRatio="xMidYMid slice">' + r.s + '</svg>'; },
    scene: function (o) {
      var r = ROOMS.filter(function (x) { return x.id === o.room; })[0] || ROOMS[0], size = STAGES[stage(o.level || 1)].size * .8;
      return OPEN + '0 0 320 200" preserveAspectRatio="xMidYMax slice">' + r.s + oval(160, 188, 44 * size, 6, '#000', ' fill-opacity=".14"') +
        '<g transform="translate(' + (160 - 100 * size) + ' ' + (190 - 190 * size) + ') scale(' + size + ')"><g class="pal-live">' + animal(o) + '</g></g></svg>';
    }
  };
})();
