/* sound.js — общий озвучиватель для всех игр.
   Подключение: <script src="sound.js"></script>
   SAY.say('apple'); SAY.say('B',{slow:true});
   SAY.onStatus = function(t){ ... }; */
var SAY = (function () {
  var GEN = 0, lastKey = '', lastT = 0;
  var audio = new Audio();
  var enabled = true;
  var onStatus = null;
  var onBlocked = null;

  var NET = [
    'https://api.streamelements.com/kappa/v2/speech?voice=Amy&text=',
    'https://api.streamelements.com/kappa/v2/speech?voice=Emma&text=',
    'https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=en-GB&q='
  ];
  var NET_NAME = ['Amy', 'Emma', 'Google'];

  var cache = {};
  try { cache = JSON.parse(localStorage.getItem('sayCache') || '{}'); } catch (e) { cache = {}; }
  function saveCache() {
    try { localStorage.setItem('sayCache', JSON.stringify(cache)); } catch (e) {}
  }

  function status(t) { if (onStatus) onStatus(t); }

  function stopAll() {
    try { speechSynthesis.cancel(); } catch (e) {}
    try { audio.pause(); audio.currentTime = 0; } catch (e) {}
  }

  function say(w, opts) {
    if (!enabled) { status('🔇 звук выключен'); return; }
    opts = opts || {};
    var n = Date.now();
    if (w === lastKey && n - lastT < 700) return;
    lastKey = w; lastT = n;
    var g = ++GEN;
    stopAll();
    var key = w + (opts.slow ? '~s' : '');
    if (cache[key]) { playCached(key, g, opts.slow); return; }
    net(w, key, g, opts, 0);
  }

  function playCached(key, g, slow) {
    if (g !== GEN) return;
    status('💾 из кэша');
    audio.onended = null;
    audio.onerror = function () {
      if (g !== GEN) return;
      delete cache[key]; saveCache();
      net(key.replace(/~s$/, ''), key, g, { slow: slow }, 0);
    };
    audio.src = cache[key];
    var p = audio.play();
    if (p && p.catch) p.catch(function () {
      if (g === GEN && onBlocked) onBlocked();
    });
  }

  function net(w, key, g, opts, i) {
    if (g !== GEN) return;
    if (i >= NET.length) { synth(w, g, opts.slow); return; }
    status('🌐 пробую запись ' + NET_NAME[i] + '…');
    var done = false;
    var to = setTimeout(function () {
      if (g === GEN && !done) { done = true; net(w, key, g, opts, i + 1); }
    }, 5000);
    audio.onplaying = function () {
      if (g === GEN && !done) {
        done = true; clearTimeout(to);
        status('🌐 играет запись: ' + NET_NAME[i]);
        cache[key] = audio.currentSrc || audio.src;
        saveCache();
      }
    };
    audio.onerror = function () {
      if (g === GEN && !done) { done = true; clearTimeout(to); net(w, key, g, opts, i + 1); }
    };
    audio.src = NET[i] + encodeURIComponent(w);
    var p = audio.play();
    if (p && p.catch) p.catch(function () {
      if (g === GEN && !done) { done = true; clearTimeout(to); net(w, key, g, opts, i + 1); }
    });
  }

  function pickVoice() {
    if (!window.speechSynthesis) return null;
    var vs = speechSynthesis.getVoices();
    var fem = ['hazel', 'serena', 'kate', 'zira', 'susan', 'samantha', 'victoria',
               'google uk english female', 'google us english'];
    var j, k;
    for (k = 0; k < fem.length; k++)
      for (j = 0; j < vs.length; j++)
        if (vs[j].name.toLowerCase().indexOf(fem[k]) >= 0 && /^en/i.test(vs[j].lang || '')) return vs[j];
    for (j = 0; j < vs.length; j++)
      if (/^en/i.test(vs[j].lang || '') && /female/i.test(vs[j].name)) return vs[j];
    for (j = 0; j < vs.length; j++)
      if (/^en/i.test(vs[j].lang || '')) return vs[j];
    return null;
  }

  function synth(w, g, slow) {
    if (g !== GEN) return;
    if (!window.speechSynthesis) { status('🔇 звука нет — нажмите 🔊?'); if (onBlocked) onBlocked(); return; }
    var v = pickVoice();
    if (!v) { status('🔇 английского голоса нет — нажмите 🔊?'); if (onBlocked) onBlocked(); return; }
    var u = new SpeechSynthesisUtterance(w);
    u.voice = v; u.lang = v.lang; u.rate = slow ? 0.55 : 0.9;
    u.onstart = function () { if (g === GEN) status('🗣 играет синтез: ' + v.name + ' (не запись!)'); };
    u.onerror = function () { if (g === GEN) { status('🔇 звук не сработал — нажмите 🔊?'); if (onBlocked) onBlocked(); } };
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
  }

  document.addEventListener('click', function u() {
    document.removeEventListener('click', u);
    try { speechSynthesis.getVoices(); } catch (e) {}
    try { audio.src = 'data:audio/mp3;base64,SQ=='; var p = audio.play(); if (p && p.catch) p.catch(function(){}); } catch (e) {}
  }, { once: true });

  return {
    say: say,
    stop: function () { GEN++; stopAll(); },
    setEnabled: function (v) { enabled = !!v; if (!v) { GEN++; stopAll(); } },
    isEnabled: function () { return enabled; },
    set onStatus(f) { onStatus = f; },
    set onBlocked(f) { onBlocked = f; }
  };
})();
