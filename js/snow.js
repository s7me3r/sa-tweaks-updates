/* SA Tweaks interactive snowfall. Self-contained, no dependencies.
   Canvas sits behind the page (pointer-events:none); mouse/touch are read from window,
   so links and buttons keep working. Move = flakes swirl away, click/tap = burst,
   hold = keeps spawning. Respects prefers-reduced-motion and pauses when the tab is hidden. */
(function () {
  'use strict';
  // Options (script tag attributes): data-z = canvas z-index (default 0, behind content),
  // data-ground="off" hides the snowy corners, data-ground-size = max mound height in px.
  var cfg = document.currentScript || {getAttribute: function () { return null; }};
  var Z = cfg.getAttribute('data-z') || '0';
  var GROUND = cfg.getAttribute('data-ground') !== 'off';
  var GSIZE = +cfg.getAttribute('data-ground-size') || 90;
  var FA = +Z > 0 ? .65 : 1;   // softer flakes when drawn in front of content
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var c = document.createElement('canvas');
  c.setAttribute('aria-hidden', 'true');
  c.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:' + Z + ';pointer-events:none';
  document.body.insertBefore(c, document.body.firstChild);
  var x = c.getContext('2d');
  var W = 0, H = 0, dpr = 1, flakes = [], N = 0, hills = null;
  var ptr = { x: -1e4, y: -1e4, vx: 0, vy: 0, down: false, on: false };
  var MAX = 700, running = false, last = 0, raf = 0, holdT = 0;

  function target() {
    var n = Math.round(W * H / 9000);           // density by area
    return Math.max(60, Math.min(n, W < 700 ? 110 : 220));
  }
  function mk(y) {
    var z = Math.random();                       // depth 0 far .. 1 near
    return { x: Math.random() * W, y: y == null ? Math.random() * H : y,
             z: z, r: .7 + z * 2.1, vx: 0, vy: 0, ph: Math.random() * 6.28,
             a: .35 + z * .6 };
  }
  function buildHills() {
    // snowy ground in both bottom corners, drawn once to an offscreen canvas
    var o = document.createElement('canvas'); o.width = W * dpr; o.height = H * dpr;
    var g = o.getContext('2d'); g.scale(dpr, dpr);
    var hw = Math.min(W * .22, 320), hh = Math.min(H * .1, GSIZE);
    function mound(left) {
      g.save(); if (!left) { g.translate(W, 0); g.scale(-1, 1); }
      var gr = g.createLinearGradient(0, H - hh, 0, H);
      gr.addColorStop(0, '#f4f6fa'); gr.addColorStop(1, '#cdd3de');
      g.fillStyle = gr; g.beginPath(); g.moveTo(0, H); g.lineTo(0, H - hh);
      for (var i = 0; i <= 24; i++) {
        var t = i / 24, e = Math.pow(1 - t, 2.2);
        var wob = Math.sin(t * 9 + (left ? 0 : 2)) * 3 + Math.sin(t * 23) * 1.2;
        g.lineTo(t * hw, H - hh * e - 2 + wob * e);
      }
      g.lineTo(hw, H); g.closePath(); g.fill(); g.restore();
    }
    if (GROUND) { mound(true); mound(false); }
    hills = o;
  }
  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = innerWidth; H = innerHeight;
    c.width = W * dpr; c.height = H * dpr;
    x.setTransform(dpr, 0, 0, dpr, 0, 0);
    N = target();
    while (flakes.length < N) flakes.push(mk());
    if (flakes.length > N + 60) flakes.length = N + 60;
    buildHills();
    if (reduce) draw(0);
  }
  function burst(px, py, n) {
    for (var i = 0; i < n; i++) {
      var f = mk(py), a = Math.random() * 6.283, s = 1.5 + Math.random() * 5;
      f.x = px; f.vx = Math.cos(a) * s * 60; f.vy = Math.sin(a) * s * 60 - 40;
      flakes.push(f);
    }
    if (flakes.length > MAX) flakes.splice(0, flakes.length - MAX);
  }
  function step(dt) {
    var R = 130, R2 = R * R, t = last / 1000;
    for (var i = flakes.length - 1; i >= 0; i--) {
      var f = flakes[i], sp = 22 + f.z * 48;
      var wind = Math.sin(t * .4 + f.ph) * 14 + Math.sin(t * .13 + f.y * .004) * 10;
      if (ptr.on) {
        var dx = f.x - ptr.x, dy = f.y - ptr.y, d2 = dx * dx + dy * dy;
        if (d2 < R2 && d2 > .01) {
          var d = Math.sqrt(d2), k = (1 - d / R) * (1 - d / R);
          f.vx += (dx / d * 900 + ptr.vx * .9 - dy / d * 500) * k * dt;   // push + swirl + drag along
          f.vy += (dy / d * 900 + ptr.vy * .9 + dx / d * 500) * k * dt;
        }
      }
      f.vx *= Math.pow(.2, dt); f.vy *= Math.pow(.2, dt);
      f.x += (wind * (.4 + f.z) + f.vx) * dt;
      f.y += (sp + f.vy) * dt;
      if (f.y > H + 6 || f.x < -30 || f.x > W + 30) {
        if (flakes.length > N) { flakes.splice(i, 1); continue; }
        f.y = -6; f.x = Math.random() * W; f.vx = f.vy = 0;
      }
    }
    ptr.vx *= .85; ptr.vy *= .85;
  }
  function draw() {
    x.clearRect(0, 0, W, H);
    x.fillStyle = '#fff';
    for (var i = 0; i < flakes.length; i++) {
      var f = flakes[i];
      x.globalAlpha = f.a * FA;
      x.beginPath(); x.arc(f.x, f.y, f.r, 0, 6.283); x.fill();
    }
    x.globalAlpha = 1;
    if (hills) x.drawImage(hills, 0, 0, W, H);
  }
  function loop(ts) {
    var dt = Math.min((ts - last) / 1000 || .016, .05); last = ts;
    step(dt); draw();
    raf = requestAnimationFrame(loop);
  }
  function start() { if (!running && !reduce) { running = true; last = performance.now(); raf = requestAnimationFrame(loop); } }
  function stop() { running = false; cancelAnimationFrame(raf); }

  function move(e) {
    var nx = e.clientX, ny = e.clientY;
    if (ptr.on) { ptr.vx = (nx - ptr.x) * 8; ptr.vy = (ny - ptr.y) * 8; }
    ptr.x = nx; ptr.y = ny; ptr.on = true;
  }
  addEventListener('pointermove', move, { passive: true });
  addEventListener('pointerdown', function (e) {
    move(e); ptr.down = true;
    if (reduce) return;
    burst(e.clientX, e.clientY, e.pointerType === 'touch' ? 22 : 36);
    clearInterval(holdT);
    holdT = setInterval(function () { if (ptr.down) burst(ptr.x, ptr.y, 4); }, 90);
  }, { passive: true });
  function up() { ptr.down = false; clearInterval(holdT); }
  addEventListener('pointerup', up, { passive: true });
  addEventListener('pointercancel', function () { up(); ptr.on = false; }, { passive: true });
  document.addEventListener('mouseleave', function () { ptr.on = false; });
  addEventListener('resize', resize);
  document.addEventListener('visibilitychange', function () { document.hidden ? stop() : start(); });
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener &&
    matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', function (e) {
      reduce = e.matches; reduce ? (stop(), draw()) : start();
    });

  resize(); start();
  window.SASnow = { burst: burst };
})();
