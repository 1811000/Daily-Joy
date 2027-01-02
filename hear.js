// A microphone that records what you say and lets the Smart add server turn it into words. The iPhone's own voice typing
// often hears nothing after its first use (iOS 27, WebKit bug 321436); this one works every time, and finds out by itself
// whether you speak Arabic or English. It has the same shape as the browser's SpeechRecognition, so app.js can use either one.
// The recording is sent once to be turned into words. It is never saved, not here and not on the server.
(function () {
  'use strict';
  var RATE = 16000, AC = window.AudioContext || window.webkitAudioContext;

  function session(type) { try { if (navigator.audioSession) navigator.audioSession.type = type; } catch (e) {} }

  // o: { url, code: fn, language: '' | 'ar' | 'en' }
  function Recorder(o) { this.o = o; this.over = false; this.close = function () {}; }
  Recorder.ready = !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && AC && window.fetch && window.AbortController);

  Recorder.prototype.start = function () {
    var me = this;
    // Nothing at all after half a minute (the question "may Daily Joy use the microphone?" can take a while): give up
    me.timer = setTimeout(function () { me.fail('busy'); }, 30000);
    me.close = function () { clearTimeout(me.timer); session('auto'); };
    session('play-and-record');
    navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } }).then(function (sound) {
      function hush() { sound.getTracks().forEach(function (t) { t.stop(); }); }
      if (me.over) { hush(); return; }
      var ctx = new AC(), tap = ctx.createScriptProcessor(4096, 1, 1), parts = [], step = 4096 / ctx.sampleRate;
      var floor = .01, loud = 0, silent = 0, time = 0;
      clearTimeout(me.timer);
      me.close = function () { clearTimeout(me.timer); tap.onaudioprocess = null; hush(); ctx.close().catch(function () {}); session('auto'); };
      me.take = function () { return wav(parts, ctx.sampleRate); };
      me.timer = setTimeout(function () { if (!parts.length) me.fail('busy'); }, 3000);
      tap.onaudioprocess = function (e) {
        var now = e.inputBuffer.getChannelData(0), sum = 0, level;
        for (var i = 0; i < now.length; i++) sum += now[i] * now[i];
        level = Math.sqrt(sum / now.length);
        if (!parts.length && me.onstart) me.onstart();
        parts.push(now.slice());
        time += step;
        // Speech is clearly louder than the quietest moments of the room
        if (level > Math.max(.012, floor * 3)) { loud += step; silent = 0; } else silent += step;
        floor = Math.min(floor * 1.01, Math.max(level, .001));
        me.spoke = loud > .2;
        if ((me.spoke && silent > 1.8) || (!me.spoke && time > 8) || time > 30) me.stop();
      };
      ctx.createMediaStreamSource(sound).connect(tap);
      tap.connect(ctx.destination);
      return ctx.resume();
    }).catch(function (e) { me.fail(e && e.name === 'NotAllowedError' ? 'not-allowed' : 'busy'); });
  };
  Recorder.prototype.fail = function (why) {
    if (this.over) return;
    this.over = true; this.close();
    if (this.onerror) this.onerror({ error: why });
    if (this.onend) this.onend();
  };
  Recorder.prototype.abort = function () { this.over = true; this.close(); if (this.wait) this.wait.abort(); };
  // The sentence is over: the microphone goes off at once, then the recording becomes words.
  Recorder.prototype.stop = function () {
    var me = this;
    if (me.over || me.wait) return;
    me.wait = new AbortController();
    me.close();
    if (!me.spoke) { me.over = true; me.onend(); return; }
    if (me.onsend) me.onsend();
    var timer = setTimeout(function () { me.wait.abort(); }, 20000);
    fetch(me.o.url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: me.wait.signal,
      body: JSON.stringify({ audio: me.take(), code: me.o.code(), language: me.o.language || '' }) }).then(function (r) {
      if (!r.ok) throw { status: r.status };
      return r.json();
    }).then(function (d) {
      clearTimeout(timer);
      if (me.over) return;
      me.over = true;
      var words = String((d && d.text) || '').replace(/\s+/g, ' ').trim(), got = [{ transcript: words }];
      got.isFinal = true;
      if (words) me.onresult({ resultIndex: 0, results: [got] });
      me.onend();
    }).catch(function (e) { clearTimeout(timer); me.fail(e && (e.status === 429 || e.status === 503) ? 'closed' : 'busy'); });
  };

  // A small 16 kHz WAV file of the recording, in base64
  function wav(parts, rate) {
    var len = parts.reduce(function (n, p) { return n + p.length; }, 0), all = new Float32Array(len), at = 0, by = rate / RATE;
    parts.forEach(function (p) { all.set(p, at); at += p.length; });
    var n = Math.floor(len / by), out = new DataView(new ArrayBuffer(44 + n * 2)), i;
    function word(at, s) { for (var k = 0; k < s.length; k++) out.setUint8(at + k, s.charCodeAt(k)); }
    word(0, 'RIFF'); out.setUint32(4, 36 + n * 2, true); word(8, 'WAVEfmt '); out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, 1, true);
    out.setUint32(24, RATE, true); out.setUint32(28, RATE * 2, true); out.setUint16(32, 2, true); out.setUint16(34, 16, true); word(36, 'data'); out.setUint32(40, n * 2, true);
    for (i = 0; i < n; i++) {
      var from = Math.floor(i * by), to = Math.max(from + 1, Math.floor((i + 1) * by)), sum = 0;
      for (var j = from; j < to; j++) sum += all[j];
      out.setInt16(44 + i * 2, Math.max(-1, Math.min(1, sum / (to - from))) * 32767, true);
    }
    var bytes = new Uint8Array(out.buffer), text = '';
    for (i = 0; i < bytes.length; i += 8192) text += String.fromCharCode.apply(null, bytes.subarray(i, i + 8192));
    return btoa(text);
  }

  window.DJHear = Recorder;
})();
