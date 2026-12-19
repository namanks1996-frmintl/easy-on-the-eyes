// Home page: the hero glow, the simulated Mac, the wellness reminder previews and the break mode demos.
(function () {
  'use strict';
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function $(id) { return document.getElementById(id); }
  function onView(el, cb, opts) {
    if (!('IntersectionObserver' in window)) { cb(true); return; }
    new IntersectionObserver(function (es) { cb(es[es.length - 1].isIntersecting); }, opts || {}).observe(el);
  }

  /* ---------- Hero glow: a small WebGL shader, drawn at low resolution and scaled up soft ---------- */
  (function heroGlow() {
    var canvas = document.querySelector('.hero-glow');
    if (!canvas) return;
    var gl = canvas.getContext('webgl', { antialias: false, depth: false, stencil: false, alpha: false });
    if (!gl) return; // the CSS gradient behind it stays
    var vs = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
    var fs = [
      'precision mediump float;',
      'uniform vec2 R;uniform float T;',
      'vec3 ramp(float x){x=fract(x)*6.;',
      ' vec3 c0=vec3(.30,.25,1.),c1=vec3(.79,.50,1.),c2=vec3(1.,.36,.58),c3=vec3(1.,.56,.20),c4=vec3(1.,.90,.36),c5=vec3(.50,.32,1.);',
      ' if(x<1.)return mix(c0,c1,x);if(x<2.)return mix(c1,c2,x-1.);if(x<3.)return mix(c2,c3,x-2.);',
      ' if(x<4.)return mix(c3,c4,x-3.);if(x<5.)return mix(c4,c5,x-4.);return mix(c5,c0,x-5.);}',
      'void main(){',
      ' vec2 uv=gl_FragCoord.xy/R;float a=R.x/R.y;',
      ' float x=(uv.x-.5)*a;float y=1.-uv.y;float t=T*.12;',
      ' float edge=.52+.09*sin(x*2.3+t)+.05*sin(x*5.7-t*1.3)+.03*sin(x*11.+t*1.9);',
      ' float w=x*7.+.8*sin(x*1.3-t*.7);',
      ' float s1=pow(.5+.5*sin(w*2.1+t*.9),2.);',
      ' float s2=pow(.5+.5*sin(w*5.3-t*1.4+1.7),5.);',
      ' float curtain=smoothstep(edge+.2+.12*s1,edge-.14,y);',
      ' float lum=curtain*(.22+.62*s1+.5*s2);',
      ' lum*=.6+.4*smoothstep(0.,.3,y);',
      ' vec3 col=ramp(x*.34+t*.05+y*.1)*lum;',
      ' gl_FragColor=vec4(col,1.);',
      '}'
    ].join('\n');
    function shader(type, src) {
      var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null;
    }
    var v = shader(gl.VERTEX_SHADER, vs), f = shader(gl.FRAGMENT_SHADER, fs);
    if (!v || !f) return;
    var prog = gl.createProgram(); gl.attachShader(prog, v); gl.attachShader(prog, f); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    var loc = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    var uR = gl.getUniformLocation(prog, 'R'), uT = gl.getUniformLocation(prog, 'T');
    var SCALE = 0.2, start = performance.now(), seed = 30 + Math.random() * 30;
    function draw(t) {
      var w = Math.max(2, Math.round(canvas.clientWidth * SCALE)), h = Math.max(2, Math.round(canvas.clientHeight * SCALE));
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); }
      gl.uniform2f(uR, w, h); gl.uniform1f(uT, t); gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    draw(seed);
    canvas.classList.add('is-on');
    if (reduceMotion) { window.addEventListener('resize', function () { draw(seed); }); return; }
    var visible = true, raf = 0, last = 0;
    function frame(now) {
      raf = 0;
      if (!visible || document.hidden) return;
      if (now - last > 33) { last = now; draw(seed + (now - start) / 1000); }
      raf = requestAnimationFrame(frame);
    }
    function kick() { if (visible && !document.hidden && !raf) raf = requestAnimationFrame(frame); }
    onView(canvas, function (v) { visible = v; kick(); });
    document.addEventListener('visibilitychange', kick);
  })();

  /* ---------- The simulated Mac (a port of the Framer "Interactive Sandbox") ---------- */
  (function sandbox() {
    var mac = $('mac');
    if (!mac) return;
    var mbTime = $('mbTime'), mbLabel = $('mbLabel');
    var nudge = $('nudge'), nudgeTime = $('nudgeTime'), nudgeSub = $('nudgeSub');
    var pauseIcon = $('pauseIcon'), pauseLabel = $('pauseLabel');
    var badge = $('cursorBadge'), badgeText = $('cursorText');
    var bs = $('breakscreen'), bsTime = $('bsTime'), bsTip = $('bsTip'), bsClock = $('bsClock');
    var wave1 = $('wave1'), wave2 = $('wave2');
    var idle = $('idle'), ring = [].slice.call(idle.querySelectorAll('.idle-ring path')), caption = $('simCaption');
    var snooze1 = mac.querySelector('[data-act="snooze1"]'), snooze2 = mac.querySelector('[data-act="snooze2"]');
    var steps = [].slice.call(document.querySelectorAll('.sim-steps [data-go]'));
    var canHover = window.matchMedia('(hover: hover)').matches;
    var TIPS = [ // the same tips the app shows
      'Look at something 20 feet away and let your shoulders drop',
      'Trace the outline of a window in the distance with your eyes',
      'Find something green across the room and count its corners',
      'Focus on the furthest ceiling corner and take a deep breath',
      'Blink slowly ten times while looking at an object far away',
      'Follow the edge of a distant doorway from top to bottom',
      'Look out a window and find three things that are moving',
      'Close your eyes tightly for three seconds, then relax your jaw',
      'Scan the room for something blue and trace its shape slowly',
      'Gently tilt your head back and let your eyes rest completely'
    ];
    var CAPTIONS = {
      workspace: 'You’re at work. A break is on its way.',
      countdown: 'Pre-break nudge (Pro): a heads-up before the break. Start it now, snooze it or pause.' + (canHover ? ' The countdown follows your pointer.' : ''),
      paused: 'Paused. The countdown picks up again by itself, or press the button to resume now.',
      'break': 'The break: look at something about 20 feet away for a few seconds.' + (canHover ? ' Hover Skip to see the snooze options.' : ''),
      'idle-delay': 'You step away from your Mac. Time away doesn’t count toward your next break.',
      'idle-toast': 'Back from away: it asks whether that was a break, instead of springing an overdue one on you.'
    };
    // The sandbox's timings, in seconds
    var WORK = 3.5, COUNTDOWN = 12, BREAK = 10, IDLE_DELAY = 2, TOAST = 5, PAUSE = 10;
    var phase = 'workspace', secs = COUNTDOWN, left = BREAK, paused = false, pauseLeft = 0, used1 = false, used2 = false;
    var timer = null, running = false, hovering = false, lastCaption = '';
    var toastElapsed = 0, toastRaf = 0, toastLast = 0, waveRaf = 0, waveLast = 0, waveT = 0;

    function two(n) { return (n < 10 ? '0' : '') + n; }
    function clock(s) { s = Math.max(0, s); return two(Math.floor(s / 60)) + ':' + two(s % 60); }
    function timeOfDay(d) { var h = d.getHours() % 12 || 12; return h + ':' + two(d.getMinutes()) + (d.getHours() < 12 ? ' AM' : ' PM'); }
    function menuClock() {
      var d = new Date(), days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      $('mbDate').textContent = days[d.getDay()] + ' ' + d.getDate() + ' ' + months[d.getMonth()];
      $('mbClock').textContent = timeOfDay(d);
      bsClock.textContent = timeOfDay(d);
    }
    function setLayer(el, on) {
      el.classList.toggle('is-on', on);
      if (on) el.removeAttribute('inert'); else el.setAttribute('inert', '');
    }
    function say(key) {
      var text = CAPTIONS[key] || '';
      if (text && text !== lastCaption) { caption.textContent = text; lastCaption = text; }
    }
    function showBadge() { badge.classList.toggle('is-on', canHover && hovering && phase === 'countdown' && !paused); }
    function render() {
      mac.setAttribute('data-stage', phase);
      setLayer(nudge, phase === 'countdown');
      setLayer(bs, phase === 'break');
      setLayer(idle, phase === 'idle-toast');
      var label = phase === 'countdown' ? clock(secs) : phase === 'break' ? 'Break' : phase === 'idle-toast' ? 'Idle' : '00:00';
      mbTime.textContent = label;
      mbLabel.textContent = ' menu bar timer';
      nudgeTime.textContent = paused ? 'Paused' : clock(secs);
      nudgeSub.textContent = paused ? 'Resuming countdown in ' + pauseLeft + 's...' : 'Your eyes deserve a short rest soon...';
      pauseIcon.setAttribute('href', paused ? '#s-play' : '#s-pause');
      pauseLabel.textContent = paused ? pauseLeft + 's' : 'Pause';
      snooze1.disabled = used1; snooze2.disabled = used2;
      badgeText.textContent = 'Break in ' + secs + 's';
      bsTime.textContent = clock(left);
      showBadge();
      steps.forEach(function (b) {
        var g = b.getAttribute('data-go');
        var on = (g === 'nudge' && phase === 'countdown') || (g === 'break' && phase === 'break') || (g === 'away' && /^idle/.test(phase));
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
    }

    function go(next) {
      phase = next;
      if (next === 'idle-toast') { toastElapsed = 0; setRing(1); }
      render(); say(paused && next === 'countdown' ? 'paused' : next);
      schedule();
    }
    function startCountdown() { secs = COUNTDOWN; paused = false; pauseLeft = 0; used1 = false; used2 = false; go('countdown'); }
    function startBreak() {
      bsTip.textContent = TIPS[Math.floor(Math.random() * TIPS.length)];
      left = BREAK; go('break');
    }
    function reset() { secs = COUNTDOWN; paused = false; pauseLeft = 0; used1 = false; used2 = false; go('workspace'); }

    // One step of the clock: what a second (or a phase's wait) ending means in each phase
    function step() {
      switch (phase) {
        case 'workspace': startCountdown(); return;
        case 'countdown':
          if (paused) { if (--pauseLeft <= 0) { paused = false; say('countdown'); } }
          else if (--secs <= 0) { startBreak(); return; }
          break;
        case 'break':
          if (--left <= 0) { go('idle-delay'); return; }
          break;
        case 'idle-delay': go('idle-toast'); return;
      }
      render(); schedule();
    }
    function schedule() {
      clearTimeout(timer); cancelAnimationFrame(toastRaf); cancelAnimationFrame(waveRaf);
      if (!running) return;
      if (phase === 'idle-toast') { toastLast = 0; toastRaf = requestAnimationFrame(toastFrame); return; }
      if (phase === 'break' && !reduceMotion) { waveLast = 0; waveRaf = requestAnimationFrame(waveFrame); }
      timer = setTimeout(step, (phase === 'workspace' ? WORK : phase === 'idle-delay' ? IDLE_DELAY : 1) * 1000);
    }

    // "Was that a break?": the border runs down clockwise, then the demo starts over
    function setRing(progress) {
      ring.forEach(function (p) { p.style.strokeDashoffset = String(100 * (1 - progress)); });
    }
    function toastFrame(now) {
      if (phase !== 'idle-toast' || !running) return;
      if (toastLast) toastElapsed += now - toastLast;
      toastLast = now;
      var progress = Math.max(0, 1 - toastElapsed / (TOAST * 1000));
      setRing(progress);
      if (progress > 0) toastRaf = requestAnimationFrame(toastFrame); else reset();
    }

    // The break screen's aurora: two sine waves, redrawn about 30 times a second
    function wavePath(frequency, amplitude, offset) {
      var width = 1000, height = 700, mid = height / 2, d = 'M 0 ' + mid;
      for (var x = 0; x <= width; x += 20) {
        d += ' L ' + x + ' ' + (mid + Math.sin(x / width * frequency * Math.PI * 2 + offset) * amplitude).toFixed(1);
      }
      return d + ' L ' + width + ' ' + height + ' L 0 ' + height + ' Z';
    }
    function drawWaves() {
      wave1.setAttribute('d', wavePath(1.1, 85 + Math.sin(waveT * 0.4) * 15, waveT * 0.6));
      wave2.setAttribute('d', wavePath(0.75, 100 + Math.cos(waveT * 0.3) * 20, -waveT * 0.4));
    }
    function waveFrame(now) {
      if (phase !== 'break' || !running) return;
      if (!waveLast || now - waveLast >= 33) {
        if (waveLast) waveT += (now - waveLast) / 1000 * 1.2; // the original adds 0.02 a frame at 60 fps
        waveLast = now;
        drawWaves();
      }
      waveRaf = requestAnimationFrame(waveFrame);
    }

    mac.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-act]');
      if (!btn || btn.disabled) return;
      switch (btn.getAttribute('data-act')) {
        case 'start': startBreak(); break;
        case 'close': reset(); break;
        case 'snooze1': if (!used1) { secs += 60; used1 = true; render(); } break;
        case 'snooze2': if (!used2) { secs += 120; used2 = true; render(); } break;
        case 'pause':
          paused = !paused; pauseLeft = paused ? PAUSE : 0;
          render(); say(paused ? 'paused' : 'countdown'); schedule();
          break;
        case 'skip': go('idle-delay'); break;
        case 'stay': case 'reset': reset(); break;
      }
    });
    if (canHover) {
      mac.addEventListener('mousemove', function (e) {
        var r = mac.getBoundingClientRect();
        badge.style.transform = 'translate(' + (e.clientX - r.left + 15) + 'px,' + (e.clientY - r.top + 5) + 'px)';
      });
      mac.addEventListener('mouseenter', function () { hovering = true; showBadge(); });
      mac.addEventListener('mouseleave', function () { hovering = false; showBadge(); });
    }
    steps.forEach(function (b) {
      b.addEventListener('click', function () {
        var g = b.getAttribute('data-go');
        if (g === 'nudge') startCountdown();
        else if (g === 'break') startBreak();
        else go('idle-delay');
      });
    });

    menuClock(); setInterval(menuClock, 30000);
    drawWaves(); setRing(1);
    render();
    onView(mac, function (v) { running = v; schedule(); }, { threshold: 0.35 });
  })();

  /* ---------- Wellness reminders: the app's own Lottie animations and sounds ---------- */
  (function wellness() {
    var grid = document.querySelector('.reminders');
    if (!grid) return;
    var NAMES = ['blink', 'posture', 'hydration'], REST_FRAME = 80;
    var anims = {}, ready = {}, queued = {}, state = 'idle', waiting = [], audio = null, audioBtn = null;

    function withLottie(cb) {
      if (state === 'ready') return cb();
      waiting.push(cb);
      if (state === 'loading') return;
      state = 'loading';
      var s = document.createElement('script');
      s.src = 'js/lottie.min.js';
      s.onload = function () {
        state = 'ready';
        NAMES.forEach(function (n) {
          var a = window.lottie.loadAnimation({
            container: $('anim-' + n), renderer: 'svg', loop: false, autoplay: false,
            path: 'media/' + n + '.json', rendererSettings: { preserveAspectRatio: 'xMidYMid meet' }
          });
          anims[n] = a;
          a.addEventListener('DOMLoaded', function () {
            ready[n] = true;
            if (queued[n]) { queued[n] = false; a.goToAndPlay(0, true); } else a.goToAndStop(REST_FRAME, true);
          });
          a.addEventListener('complete', function () { a.goToAndStop(REST_FRAME, true); });
        });
        waiting.splice(0).forEach(function (f) { f(); });
      };
      s.onerror = function () { state = 'failed'; };
      document.head.appendChild(s);
    }
    function play(n) {
      withLottie(function () {
        if (ready[n]) anims[n].goToAndPlay(0, true); else queued[n] = true;
      });
    }
    function stopSound() {
      if (audio) { audio.pause(); audio = null; }
      if (audioBtn) { audioBtn.setAttribute('aria-pressed', 'false'); audioBtn = null; }
    }
    grid.addEventListener('click', function (e) {
      var stage = e.target.closest('[data-anim]'), snd = e.target.closest('[data-sound]');
      if (stage) play(stage.getAttribute('data-anim'));
      if (snd) {
        var n = snd.getAttribute('data-sound'), same = audioBtn === snd;
        stopSound();
        if (same) return;
        audio = new Audio('media/' + n + '.m4a'); audioBtn = snd;
        snd.setAttribute('aria-pressed', 'true');
        audio.addEventListener('ended', stopSound);
        audio.play().catch(stopSound);
        play(n);
      }
    });
    var seen = false;
    onView(grid, function (v) {
      if (!v || seen) return;
      seen = true;
      withLottie(function () {
        if (reduceMotion) return;
        NAMES.forEach(function (n, i) { setTimeout(function () { play(n); }, 300 + i * 450); });
      });
    }, { rootMargin: '0px 0px -15% 0px' });
  })();

  /* ---------- Break modes: what happens when you try to skip ---------- */
  (function modes() {
    var cards = [].slice.call(document.querySelectorAll('#modeCards .mode'));
    if (!cards.length) return;
    var TOTAL = 20;
    function run(card) {
      var mode = card.getAttribute('data-mode'), demo = card.querySelector('.mode-demo');
      var time = demo.querySelector('.capsule-time'), skip = demo.querySelector('.skip');
      var label = skip.querySelector('span'), icon = skip.querySelector('use');
      var chip = demo.querySelector('.snooze-chip'), done = demo.querySelector('.done-msg');
      stop(card);
      var t = 0;
      done.classList.remove('is-on'); chip.classList.remove('is-on');
      function paint() {
        time.textContent = '00:' + String(Math.max(TOTAL - t, 0)).padStart(2, '0');
        var on = true, text = 'Skip this break', ic = '#i-forward';
        if (mode === 'balanced' && t < 5) { on = false; text = 'Skip in ' + (5 - t) + 's'; ic = '#i-timer'; }
        if (mode === 'brutal') {
          on = false;
          if (t < 10) { text = 'Snooze unlocks in ' + (10 - t) + 's'; ic = '#i-timer'; }
          else { text = 'Brutal mode'; ic = '#i-nosign'; chip.classList.add('is-on'); }
        }
        skip.disabled = !on; label.textContent = text; icon.setAttribute('href', ic);
      }
      function finish(msg) {
        stop(card);
        done.querySelector('span').textContent = msg; done.classList.add('is-on');
        card._restart = setTimeout(function () { run(card); }, 2400);
      }
      skip.onclick = function () { if (!skip.disabled) finish('Skipped'); };
      chip.onclick = function () { if (chip.classList.contains('is-on')) finish('Snoozed for a minute'); };
      paint();
      card._tick = setInterval(function () { t += 1; if (t >= TOTAL) finish('Break complete'); else paint(); }, 1000);
    }
    function stop(card) { clearInterval(card._tick); clearTimeout(card._restart); }
    var wrap = $('modeCards');
    onView(wrap, function (v) { cards.forEach(v ? run : stop); }, { threshold: 0.25 });
    var replay = $('modesReplay');
    if (replay) replay.addEventListener('click', function () { cards.forEach(run); });
  })();
})();
