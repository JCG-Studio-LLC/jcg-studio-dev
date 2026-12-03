/* Hyperloop concept: the endless zoom.
   Every scene is one still with a hard-edged opening (the capsule's nose glass, a gangway). The next still sits inside
   that opening. Scrolling zooms about the opening until it covers the screen; by then the next still is the whole picture.
   The camera is always on the capsule's axis, looking down its length, so every hand-over is a straight move forward.
   Two sets of stills: L (3:2, wide screens) and P (2:3, phones), each with its own opening, so the opening's shape
   is close to the screen's shape and the hand-over is a clean pass through the frame.
   Copy below is ChatGPT's (build/cozy/copy-brief.out.md). Stills: stills/capsule/ (prompts in build/capsule/). */
(function () {
  'use strict';
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';   // a reload starts outside the capsule
  var film = /[?&]film\b/.test(location.search);          // a recorder is driving the page: no easing of its own, words swap at once
  var still = film || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (film) document.documentElement.classList.add('film');

  // portal = the opening in this still, in the still's own pixels (x, y, w, h, corner radius). null = no way on yet.
  var SCENES = [
    { label: 'Inside the tube', line: 'Your capsule travels deep underground through the dark.',
      L: { src: 'assets/tube-L.jpg', w: 1536, h: 1024, portal: null },
      P: { src: 'assets/tube-P.jpg', w: 1024, h: 1536, portal: null } },
    { label: 'The cafe', line: 'The cafe is open to everyone on board.',
      L: { src: 'assets/cafe-L.jpg', w: 1536, h: 1024, portal: null },
      P: { src: 'assets/cafe-P.jpg', w: 1024, h: 1536, portal: null } },
    { label: 'The restaurant', line: 'Everyone on board can eat here.',
      L: { src: 'assets/rest-L.jpg', w: 1536, h: 1024, portal: null },
      P: { src: 'assets/rest-P.jpg', w: 1024, h: 1536, portal: null } },
    { label: 'Your family suite', line: 'Set the lights, sound, wall display and glass dimming.',
      L: { src: 'assets/suite-L.jpg', w: 1536, h: 1024, portal: null },
      P: { src: 'assets/suite-P.jpg', w: 1024, h: 1536, portal: null },
      // the same room under other light: laid over the still and faded by the Day / Evening / Night control
      alts: { day: { L: 'assets/suite-day-L.jpg', P: 'assets/suite-day-P.jpg' }, night: { L: 'assets/suite-night-L.jpg', P: 'assets/suite-night-P.jpg' } } }
  ];
  var PORTALS = window.__PORTALS || null;          // measured openings, written by build/portals.py into portals.js
  var SEG = 2.4;        // screens of scrolling per hand-over
  var HOLD = 0.1;       // share of each hand-over spent resting at either end
  var FMAX = 1.6;       // most a still may be pushed in at rest; past that the old frame fades instead

  var trip = document.getElementById('trip'), canvas = document.getElementById('zoom'), ctx = canvas.getContext('2d');
  var el = { room: document.getElementById('room'), line: document.getElementById('line'), next: document.getElementById('next'),
             nextname: document.getElementById('nextname'), thumb: document.getElementById('thumb'), modes: document.getElementById('modes') };
  var vw = 0, vh = 0, dpr = 1, set = '', imgs = [], K = [], N = [], fade = [], cur = 0, target = 0, beat = -1, raf = 0, last = 0, born = 0, alt = {}, force = null;
  var segs = SCENES.length - 1;

  function d(i) { return SCENES[i][set]; }
  function portal(i) { var s = d(i); return (PORTALS && PORTALS[set] && PORTALS[set][i]) || s.portal; }

  function load() {
    imgs = SCENES.map(function (s, i) {
      var im = new Image(); im.decoding = 'async';
      im.onload = function () { im.ok = true; if (imgs[0] && imgs[0].ok && !born) { born = performance.now(); document.documentElement.classList.add('ready'); } kick(); };
      im.src = d(i).src + '?v=20261202p';
      return im;
    });
    alt = {};
    SCENES.forEach(function (s, i) {
      if (!s.alts) return;
      alt[i] = {};
      Object.keys(s.alts).forEach(function (id) {
        var im = new Image(); im.decoding = 'async'; im.onload = function () { im.ok = true; kick(); };
        im.src = s.alts[id][set] + '?v=20261202p';
        alt[i][id] = { img: im, a: 0, to: 0 };
      });
    });
    beat = -1;
  }

  function layout() {
    var w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    vw = w; vh = h; dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(vw * dpr); canvas.height = Math.round(vh * dpr);
    var o = vw / vh < 0.85 ? 'P' : 'L';
    if (o !== set) { set = o; load(); }
    trip.style.height = 'calc(100lvh + ' + (segs * SEG * vh) + 'px)';
    // where each still rests (K), and how each still sits inside the one before it (N)
    K = []; N = []; fade = [];
    for (var i = 0; i < SCENES.length; i++) {
      var s = d(i), cover = Math.max(vw / s.w, vh / s.h), f = 1;
      if (i > 0) {
        var p = portal(i - 1);
        if (p) {
          var m = Math.max(p.w / s.w, p.h / s.h);                       // this still covers the opening
          N[i - 1] = { m: m, qx: p.x + p.w / 2 - m * s.w / 2, qy: p.y + p.h / 2 - m * s.h / 2 };
          var need = Math.max(vw / (cover * p.w / m), vh / (cover * p.h / m), 1);   // push in until the opening covers the screen
          f = Math.min(need, FMAX); fade[i - 1] = need > FMAX + 0.01;
        }
      }
      var sc = cover * f;
      K[i] = { s: sc, ox: (vw - sc * s.w) / 2, oy: (vh - sc * s.h) / 2 };
      if (i > 0 && N[i - 1] && portal(i - 1).pts && !fade[i - 1]) {
        // a traced opening has curved corners: if they do not clear the screen's corners at rest, the old frame fades out
        var n = N[i - 1], pp = portal(i - 1).pts, k = K[i];
        fade[i - 1] = ![[0, 0], [vw, 0], [vw, vh], [0, vh]].every(function (c) {
          return inside(pp, n.qx + n.m * (c[0] - k.ox) / k.s, n.qy + n.m * (c[1] - k.oy) / k.s);
        });
      }
    }
    read(); cur = target; kick();
  }

  function read() {
    var total = trip.offsetHeight - vh, top = trip.getBoundingClientRect().top;
    target = total > 0 ? Math.min(1, Math.max(0, -top / total)) : 0;
  }
  function inside(pts, x, y) {      // is the point inside the outline
    var hit = false;
    for (var i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      var a = pts[i], b = pts[j];
      if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) hit = !hit;
    }
    return hit;
  }
  function ease(x) { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); }

  function path(p, t) {      // the opening of a still, on screen: a traced outline, or a rounded rectangle
    if (p.pts) {
      for (var i = 0; i < p.pts.length; i++) ctx[i ? 'lineTo' : 'moveTo'](t.ox + p.pts[i][0] * t.s, t.oy + p.pts[i][1] * t.s);
      ctx.closePath(); return;
    }
    var x = t.ox + p.x * t.s, y = t.oy + p.y * t.s, w = p.w * t.s, h = p.h * t.s, r = Math.min((p.r || 0) * t.s, w / 2, h / 2);
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function paint(i, t, hole, alpha) {
    var im = imgs[i], s = d(i); if (!im || !im.ok) return;
    // draw only the part of the still that is on screen (huge scaled draws are slow in Safari)
    var sx = Math.max(0, -t.ox / t.s), sy = Math.max(0, -t.oy / t.s), ex = Math.min(s.w, (vw - t.ox) / t.s), ey = Math.min(s.h, (vh - t.oy) / t.s);
    if (ex <= sx || ey <= sy) return;
    ctx.save(); ctx.globalAlpha = alpha;
    if (hole) { ctx.beginPath(); ctx.rect(0, 0, vw, vh); path(hole, t); ctx.clip('evenodd'); }
    ctx.drawImage(im, sx, sy, ex - sx, ey - sy, t.ox + sx * t.s, t.oy + sy * t.s, (ex - sx) * t.s, (ey - sy) * t.s);
    if (alt[i]) for (var id in alt[i]) {          // the same room under other light, faded over it
      var x = alt[i][id];
      if (x.a > 0.004 && x.img.ok) { ctx.globalAlpha = alpha * x.a; ctx.drawImage(x.img, sx, sy, ex - sx, ey - sy, t.ox + sx * t.s, t.oy + sy * t.s, (ex - sx) * t.s, (ey - sy) * t.s); }
    }
    ctx.globalAlpha = alpha;
    if (hole) {              // a soft dark lip just outside the opening gives the frame some depth
      ctx.beginPath(); path(hole, t); ctx.lineWidth = Math.max(1.5, 0.012 * hole.w * t.s); ctx.strokeStyle = 'rgba(6, 4, 3, .4)'; ctx.stroke();
    }
    ctx.restore();
  }

  function draw() {
    if (!K.length) return;
    var pos = cur * segs, k = Math.min(segs - 1, Math.floor(pos)), g = pos - k;
    if (segs < 1) { k = 0; g = 0; }
    var u = N[k] ? ease((g - HOLD) / (1 - 2 * HOLD)) : 0;
    if (force) { k = force.k; u = force.u; }
    var A = K[k], T = { s: A.s, ox: A.ox, oy: A.oy };
    if (N[k] && u > 0) {
      var n = N[k], B = K[k + 1], sB = B.s / n.m, oBx = B.ox - sB * n.qx, oBy = B.oy - sB * n.qy;
      if (Math.abs(A.s - sB) > 1e-6) {       // a pure zoom about the one point that does not move
        var px = (oBx - A.ox) / (A.s - sB), py = (oBy - A.oy) / (A.s - sB), cx = A.s * px + A.ox, cy = A.s * py + A.oy;
        T.s = A.s * Math.pow(sB / A.s, u); T.ox = cx - T.s * px; T.oy = cy - T.s * py;
      }
    }
    if (k === 0 && born && !still) {          // the first picture settles back a touch as it arrives
      var a = Math.min(1, (performance.now() - born) / 2200), z = 1 + 0.045 * Math.pow(1 - a, 3);
      T = { s: T.s * z, ox: vw / 2 - (vw / 2 - T.ox) * z, oy: vh / 2 - (vh / 2 - T.oy) * z };
      if (a < 1) kick();
    }
    var T1 = N[k] ? { s: T.s * N[k].m, ox: T.ox + T.s * N[k].qx, oy: T.oy + T.s * N[k].qy } : null;
    var T2 = T1 && N[k + 1] ? { s: T1.s * N[k + 1].m, ox: T1.ox + T1.s * N[k + 1].qx, oy: T1.oy + T1.s * N[k + 1].qy } : null;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#000000'; ctx.fillRect(0, 0, vw, vh);
    ctx.imageSmoothingQuality = 'high';
    if (T2) paint(k + 2, T2, null, 1);
    if (T1) paint(k + 1, T1, T2 ? portal(k + 1) : null, 1);
    paint(k, T, T1 ? portal(k) : null, fade[k] ? 1 - ease((u - 0.72) / 0.28) : 1);

    // the words: one beat at a time
    var b = N[k] && u > 0.5 ? k + 1 : k;
    if (b !== beat) { beat = b; say(b); }
  }

  var swapT = 0;
  function say(b) {
    var s = SCENES[b], nx = SCENES[b + 1], parts = [el.room, el.line, el.nextname];
    parts.forEach(function (p) { p.classList.add('out'); });
    clearTimeout(swapT);
    function swap() {
      el.room.textContent = ('0' + (b + 1)).slice(-2) + ' · ' + s.label; el.line.textContent = s.line;
      if (nx) { el.nextname.textContent = nx.label; el.thumb.style.backgroundImage = 'url(' + nx[set].src + '?v=20261202p)'; }
      el.next.classList.toggle('gone', !nx); el.next.tabIndex = nx ? 0 : -1;
      el.modes.classList.toggle('gone', !s.alts);
      parts.forEach(function (p) { p.classList.remove('out'); });
    }
    if (still) swap(); else swapT = setTimeout(swap, 260);
  }

  function frame(now) {
    raf = 0;
    var dt = Math.min(64, now - (last || now)); last = now;
    var gap = target - cur;
    if (still || Math.abs(gap) < 0.00015) cur = target; else { cur += gap * (1 - Math.pow(0.86, dt / 16.7)); kick(); }
    for (var i in alt) for (var id in alt[i]) {          // the room's light eases over
      var x = alt[i][id], dg = x.to - x.a;
      if (still || Math.abs(dg) < 0.004) x.a = x.to; else { x.a += dg * (1 - Math.pow(0.9, dt / 16.7)); kick(); }
    }
    draw();
  }
  function kick() { if (!raf) raf = requestAnimationFrame(frame); }

  // tapping Next rides to the next carriage
  var ride = 0;
  function stopRide() { if (ride) { cancelAnimationFrame(ride); ride = 0; } }
  function goNext() {
    if (beat < 0 || beat >= segs) return;
    var total = trip.offsetHeight - vh, from = window.scrollY, to = trip.offsetTop + total * ((beat + 1) / segs), t0 = performance.now(), dur = still ? 1 : 3200;
    stopRide();
    (function step(now) {
      var x = Math.min(1, (now - t0) / dur), e = x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
      window.scrollTo(0, from + (to - from) * e);
      ride = x < 1 ? requestAnimationFrame(step) : 0;
    })(t0);
  }
  // Day / Evening / Night: the room you are in under other light (Evening is the still itself)
  function setMode(id) {
    var a = alt[beat]; if (!a) return;
    for (var k in a) a[k].to = k === id ? 1 : 0;
    [].forEach.call(el.modes.querySelectorAll('button'), function (b) { b.setAttribute('aria-pressed', b.dataset.mode === id ? 'true' : 'false'); });
    kick();
  }
  el.modes.addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) setMode(b.dataset.mode); });
  el.next.addEventListener('click', goNext);
  document.getElementById('cta').addEventListener('click', goNext);     // "Step inside" does the same
  ['wheel', 'touchstart', 'keydown'].forEach(function (ev) { window.addEventListener(ev, stopRide, { passive: true }); });

  window.addEventListener('scroll', function () { read(); kick(); }, { passive: true });
  var lw = 0, lh = 0;
  window.addEventListener('resize', function () {      // phones resize on every address-bar slide; only a real change counts
    var w = canvas.clientWidth, h = canvas.clientHeight;
    if (w !== lw || Math.abs(h - lh) > 2) { lw = w; lh = h; layout(); }
  });
  window.__zoom = { go: function (t) { force = null; cur = target = t; draw(); },
    at: function (k, u) { force = { k: k, u: u }; draw(); },                      // for a recorder: hand-over k at progress u
    light: function (id, amounts) {                                              // for a recorder: press a light button, set each version's strength
      var a = alt[SCENES.length - 1]; if (!a) return;
      [].forEach.call(el.modes.querySelectorAll('button'), function (b) { b.setAttribute('aria-pressed', b.dataset.mode === id ? 'true' : 'false'); });
      for (var k in a) { a[k].a = a[k].to = (amounts && amounts[k]) || 0; }
      draw();
    },
    ready: function () { return imgs.every(function (im) { return im.ok; }) && Object.keys(alt).every(function (i) { return Object.keys(alt[i]).every(function (id) { return alt[i][id].img.ok; }); }); }, peek: function () { return { cur: cur, target: target, beat: beat, set: set, vw: vw, vh: vh, K: K, N: N, fade: fade }; } };
  lw = canvas.clientWidth; lh = canvas.clientHeight; layout();
})();
