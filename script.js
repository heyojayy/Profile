/* ============================================================
   heyojayy — portfolio
   Nav state, scroll reveal, particle wave and particle tree
   ============================================================ */
(function () {
  "use strict";

  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- Nav on scroll ---------- */
  var nav = document.getElementById("nav");

  function onScroll() {
    if (!nav) return;
    nav.classList.toggle("is-stuck", window.scrollY > 24);
  }

  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });

  /* ---------- Reveal on scroll ---------- */
  var revealEls = Array.prototype.slice.call(document.querySelectorAll(".reveal"));

  if (reduceMotion || !("IntersectionObserver" in window)) {
    revealEls.forEach(function (el) { el.classList.add("in"); });
  } else {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("in");
          io.unobserve(entry.target);
        }
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.12 });

    revealEls.forEach(function (el) { io.observe(el); });
  }

  /* ---------- Work cards: active card ---------- */
  var cards = Array.prototype.slice.call(document.querySelectorAll(".card"));

  function setActiveCard(card) {
    cards.forEach(function (c) { c.classList.toggle("is-active", c === card); });
  }

  cards.forEach(function (card) {
    card.addEventListener("pointerenter", function () { setActiveCard(card); });
    card.addEventListener("focusin", function () { setActiveCard(card); });
  });

  /* ---------- Canvas helper ---------- */
  function setupCanvas(canvas) {
    var ctx = canvas.getContext("2d");
    var w = 0;
    var h = 0;
    var dpr = 1;

    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = Math.max(1, Math.round(w * dpr));
      canvas.height = Math.max(1, Math.round(h * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    resize();
    window.addEventListener("resize", function () {
      resize();
      if (canvas.onResize) canvas.onResize();
    });

    return { ctx: ctx, resize: resize, w: function () { return w; }, h: function () { return h; } };
  }

  /* ---------- Particle wave ---------- */
  function initWave() {
    var canvas = document.getElementById("wave");
    if (!canvas) return;

    var c = setupCanvas(canvas);
    var ctx = c.ctx;

    var COUNT = 3600;
    var parts = [];

    for (var i = 0; i < COUNT; i++) {
      var d = Math.random();
      parts.push({
        x: Math.random(),
        d: d * d,                         // denser near the crest
        sp: 0.3 + Math.random() * 1.4,    // drift speed
        sz: Math.random() < 0.14 ? 2 : 1,
        ph: Math.random() * Math.PI * 2
      });
    }

    function profile(x, t) {
      // Big moving ridges
      var v = 0.32;
      v += 0.20 * Math.sin(x * 7.5 + t * 0.55);
      v += 0.13 * Math.sin(x * 15.0 - t * 0.9 + 1.3);
      v += 0.07 * Math.sin(x * 29.0 + t * 1.5 + 0.4);

      // Three tall peaks that wander slowly
      var peaks = [
        [0.24 + 0.07 * Math.sin(t * 0.21), 0.080, 0.34 + 0.08 * Math.sin(t * 0.33)],
        [0.52 + 0.06 * Math.sin(t * 0.17 + 2.0), 0.060, 0.24 + 0.07 * Math.sin(t * 0.27 + 1.0)],
        [0.80 + 0.06 * Math.sin(t * 0.19 + 4.0), 0.075, 0.28 + 0.07 * Math.sin(t * 0.24 + 2.4)]
      ];

      for (var k = 0; k < peaks.length; k++) {
        var dx = x - peaks[k][0];
        v += peaks[k][2] * Math.exp(-(dx * dx) / (2 * peaks[k][1] * peaks[k][1]));
      }

      // Taper the ends so the wave sits in the frame
      var edge = Math.min(1, Math.min(x, 1 - x) / 0.07);
      v *= 0.25 + 0.75 * edge;

      return Math.max(0.06, Math.min(1, v));
    }

    function colorFor(d, ridge) {
      // crest: pale pink → yellow → orange → deep red
      var v = d * (0.55 + ridge * 0.6);
      if (v < 0.045) return "255,196,186";
      if (v < 0.15) return "255,209,63";
      if (v < 0.34) return "255,128,28";
      if (v < 0.7) return "236,58,52";
      return "196,22,58";
    }

    function draw(t) {
      var w = c.w();
      var h = c.h();
      if (!w || !h) return;

      ctx.clearRect(0, 0, w, h);
      ctx.globalCompositeOperation = "lighter";

      for (var i = 0; i < COUNT; i++) {
        var p = parts[i];
        var x = (p.x + t * 0.0035 * p.sp) % 1;
        if (x < 0) x += 1;

        var ridge = profile(x, t);
        var topY = h - ridge * h * 0.94;
        var y = topY + p.d * (h - topY);

        var shimmer = 0.62 + 0.38 * Math.sin(t * 2.2 + p.ph);
        var rgb = colorFor(p.d, ridge);
        var alpha = (0.28 + 0.55 * (1 - p.d)) * shimmer;

        ctx.fillStyle = "rgba(" + rgb + "," + alpha.toFixed(3) + ")";
        ctx.fillRect(x * w, y, p.sz, p.sz);
      }

      ctx.globalCompositeOperation = "source-over";
    }

    if (reduceMotion) {
      draw(3);
      canvas.onResize = function () { draw(3); };
      return;
    }

    var start = null;

    function loop(now) {
      if (start === null) start = now;
      draw((now - start) / 1000);
      requestAnimationFrame(loop);
    }

    requestAnimationFrame(loop);
  }

  /* ---------- Particle tree ---------- */
  function initTree() {
    var canvas = document.getElementById("tree");
    if (!canvas) return;

    var c = setupCanvas(canvas);
    var ctx = c.ctx;

    // Small seeded random so the tree stays the same on resize
    var seed = 20261219;
    function rnd() {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    }

    var branches = [];
    var leaves = [];

    function grow(x, y, ang, len, width, depth) {
      var x2 = x + Math.cos(ang) * len;
      var y2 = y + Math.sin(ang) * len;
      branches.push({ x1: x, y1: y, x2: x2, y2: y2, w: width, d: depth });

      if (depth >= 5 || len < 8) {
        var n = 44 + Math.floor(rnd() * 26);
        for (var i = 0; i < n; i++) {
          var a = rnd() * Math.PI * 2;
          var r = Math.pow(rnd(), 1.5) * (len * 1.5 + 26);
          leaves.push({
            x: x2 + Math.cos(a) * r * 1.15,
            y: y2 + Math.sin(a) * r * 0.72,
            w: 1 + Math.pow(rnd(), 3) * 2.2,
            h: 1 + Math.pow(rnd(), 3) * 2.2,
            tone: rnd(),
            ph: rnd() * Math.PI * 2
          });
        }
        return;
      }

      var kids = depth === 0 ? 3 : 2 + (rnd() < 0.35 ? 1 : 0);
      for (var k = 0; k < kids; k++) {
        var spread = (rnd() - 0.5) * 1.25;
        // on the trunk keep the first split mostly upward
        var child = ang + spread + (depth === 0 ? (k - 1) * 0.16 : 0);
        grow(x2, y2, child, len * (0.66 + rnd() * 0.16), width * 0.66, depth + 1);
      }
    }

    function build() {
      branches = [];
      leaves = [];
      seed = 20261219;
      var h = c.h();
      var w = c.w();
      grow(w * 0.5, h * 0.97, -Math.PI / 2, h * 0.25, 26, 0);
    }

    function leafColor(tone, highlight) {
      if (highlight > 0.55) return "255,214,205";
      if (tone > 0.72) return "255,138,122";
      if (tone > 0.38) return "232,46,62";
      return "158,14,44";
    }

    function draw(t) {
      var w = c.w();
      var h = c.h();
      if (!w || !h) return;

      ctx.clearRect(0, 0, w, h);
      ctx.globalCompositeOperation = "lighter";

      // Soft glow behind the canopy
      var cx = w * 0.5;
      var cy = h * 0.36;
      var g = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(w, h) * 0.52);
      g.addColorStop(0, "rgba(190,24,52,0.20)");
      g.addColorStop(0.55, "rgba(140,12,40,0.08)");
      g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);

      // Branches as dotted lines of deep red particles
      for (var b = 0; b < branches.length; b++) {
        var br = branches[b];
        var len = Math.hypot(br.x2 - br.x1, br.y2 - br.y1);
        var steps = Math.max(2, Math.floor(len / 3));
        for (var s = 0; s <= steps; s++) {
          var u = s / steps;
          ctx.fillStyle = "rgba(170,16,44," + (0.5 - br.d * 0.045).toFixed(3) + ")";
          ctx.fillRect(
            br.x1 + (br.x2 - br.x1) * u + (Math.random() - 0.5),
            br.y1 + (br.y2 - br.y1) * u + (Math.random() - 0.5),
            Math.max(1, br.w * (1 - u * 0.5)),
            Math.max(1, br.w * (1 - u * 0.5))
          );
        }
      }

      // Ground glow under the tree
      var gg = ctx.createRadialGradient(w * 0.5, h * 0.97, 0, w * 0.5, h * 0.97, w * 0.42);
      gg.addColorStop(0, "rgba(220,32,52,0.35)");
      gg.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = gg;
      ctx.fillRect(0, h * 0.72, w, h * 0.28);

      for (var i = 0; i < leaves.length; i++) {
        var p = leaves[i];
        var tw = reduceMotion ? 1 : 0.55 + 0.45 * Math.sin(t * 1.4 + p.ph);
        var hl = (Math.sin(p.ph * 3.1 + p.tone * 6.2) * 0.5 + 0.5) * 0.5 + p.tone * 0.5;
        ctx.fillStyle = "rgba(" + leafColor(p.tone, hl) + "," + (0.24 + 0.5 * tw).toFixed(3) + ")";
        ctx.fillRect(p.x, p.y, p.w, p.h);
      }

      ctx.globalCompositeOperation = "source-over";
    }

    build();
    draw(0);
    canvas.onResize = function () { build(); draw(0); };

    if (reduceMotion) return;

    var start = null;

    function loop(now) {
      if (start === null) start = now;
      var t = (now - start) / 1000;
      if (!canvas.isConnected) return;
      var rect = canvas.getBoundingClientRect();
      // Only draw while the tree is near the screen
      if (rect.bottom > -80 && rect.top < window.innerHeight + 80) draw(t);
      requestAnimationFrame(loop);
    }

    requestAnimationFrame(loop);
  }

  initWave();
  initTree();
})();
