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
        } else if (entry.boundingClientRect.top > 0) {
          // The part is below the screen again after scrolling up.
          // Hide it so it fades in once more on the next scroll down.
          entry.target.classList.remove("in");
        }
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });

    revealEls.forEach(function (el) { io.observe(el); });
  }

  /* ---------- Work cards: active card ---------- */
  var cards = Array.prototype.slice.call(document.querySelectorAll(".card"));
  var activeIndex = 0;
  cards.forEach(function (c, i) { if (c.classList.contains("is-active")) activeIndex = i; });

  function setActiveCard(card) {
    cards.forEach(function (c) { c.classList.toggle("is-active", c === card); });
  }

  cards.forEach(function (card, i) {
    card.addEventListener("pointerenter", function () { activeIndex = i; setActiveCard(card); });
    card.addEventListener("focusin", function () { activeIndex = i; setActiveCard(card); });
  });

  // Let the highlight walk through the cards while the work section is on screen.
  // It pauses when the pointer or keyboard focus is on the cards.
  var cardsWrap = document.querySelector(".cards");
  var workSection = document.getElementById("work");

  if (cards.length > 1 && cardsWrap && !reduceMotion) {
    var cardsPaused = false;
    var workVisible = false;

    cardsWrap.addEventListener("pointerenter", function () { cardsPaused = true; });
    cardsWrap.addEventListener("pointerleave", function () { cardsPaused = false; });
    cardsWrap.addEventListener("focusin", function () { cardsPaused = true; });
    cardsWrap.addEventListener("focusout", function () { cardsPaused = false; });

    if (workSection && "IntersectionObserver" in window) {
      new IntersectionObserver(function (entries) {
        workVisible = entries[0].isIntersecting;
      }, { threshold: 0.25 }).observe(workSection);
    } else {
      workVisible = true;
    }

    setInterval(function () {
      if (cardsPaused || !workVisible || document.hidden) return;
      activeIndex = (activeIndex + 1) % cards.length;
      setActiveCard(cards[activeIndex]);
    }, 3200);
  }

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

  /* ---------- Red blossom tree ---------- */
  function initTree() {
    var canvas = document.getElementById("tree");
    if (!canvas) return;

    var c = setupCanvas(canvas);
    var ctx = c.ctx;

    // Seeded random so the tree keeps its shape on resize
    var seed = 20261219;
    function rnd() {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    }
    function rr(a, b) { return a + rnd() * (b - a); }

    var branches = [];
    var blossoms = [];
    var fallers = [];
    var layer = document.createElement("canvas");
    var lctx = layer.getContext("2d");
    var size = { w: 0, h: 0, dpr: 1 };

    // Deep rose through pale blush, with a few green leaves mixed in
    var PETALS = [
      "158,18,48",
      "194,30,64",
      "224,56,92",
      "242,104,138",
      "255,152,180",
      "255,196,214",
      "255,230,236"
    ];
    var LEAVES = ["72,108,72", "104,142,88", "136,162,104"];

    /* -- Sprite factories. Flowers are drawn once, then stamped across the canopy. -- */
    function makeBlossomSprite(rgb, variant) {
      var s = 72;
      var sc = document.createElement("canvas");
      sc.width = s;
      sc.height = s;
      var x = sc.getContext("2d");
      x.translate(s / 2, s / 2);

      for (var i = 0; i < 5; i++) {
        x.save();
        x.rotate(i * (Math.PI * 2 / 5) + (variant - 1) * 0.09);

        // Soft shadow gives each petal a little depth
        x.fillStyle = "rgba(58,4,20,0.18)";
        x.beginPath();
        x.moveTo(1, 2);
        x.bezierCurveTo(-9, -5, -11, -17, 2, -25);
        x.bezierCurveTo(11, -17, 9, -5, 1, 2);
        x.fill();

        var g = x.createLinearGradient(0, 0, 0, -25);
        g.addColorStop(0, "rgba(" + rgb + ",0.98)");
        g.addColorStop(0.5, "rgba(" + rgb + ",0.95)");
        g.addColorStop(1, "rgba(255,238,242,0.93)");
        x.fillStyle = g;
        x.beginPath();
        x.moveTo(0, 0);
        x.bezierCurveTo(-8, -5, -10, -16, 0, -24);
        x.bezierCurveTo(10, -16, 8, -5, 0, 0);
        x.fill();

        x.strokeStyle = "rgba(255,255,255,0.22)";
        x.lineWidth = 1;
        x.beginPath();
        x.moveTo(0, -3);
        x.quadraticCurveTo(-1, -12, 0, -19);
        x.stroke();
        x.restore();
      }

      // Warm centre and tiny stamens
      var cg = x.createRadialGradient(0, 0, 0, 0, 0, 7);
      cg.addColorStop(0, "rgba(255,250,214,0.98)");
      cg.addColorStop(0.45, "rgba(255,214,150,0.85)");
      cg.addColorStop(1, "rgba(" + rgb + ",0)");
      x.fillStyle = cg;
      x.beginPath();
      x.arc(0, 0, 7, 0, Math.PI * 2);
      x.fill();

      x.strokeStyle = "rgba(255,232,196,0.72)";
      x.lineWidth = 0.9;
      for (var j = 0; j < 7; j++) {
        var a = j * (Math.PI * 2 / 7) + variant;
        x.beginPath();
        x.moveTo(Math.cos(a) * 1.5, Math.sin(a) * 1.5);
        x.lineTo(Math.cos(a) * 5.5, Math.sin(a) * 5.5);
        x.stroke();
      }
      return sc;
    }

    function makeLeafSprite(rgb) {
      var s = 48;
      var sc = document.createElement("canvas");
      sc.width = s;
      sc.height = s;
      var x = sc.getContext("2d");
      x.translate(s / 2, s / 2);
      var g = x.createLinearGradient(-12, -10, 12, 12);
      g.addColorStop(0, "rgba(" + rgb + ",0.95)");
      g.addColorStop(0.5, "rgba(" + rgb + ",0.85)");
      g.addColorStop(1, "rgba(28,50,36,0.92)");
      x.fillStyle = g;
      x.beginPath();
      x.moveTo(0, -16);
      x.bezierCurveTo(12, -10, 12, 10, 0, 17);
      x.bezierCurveTo(-12, 10, -12, -10, 0, -16);
      x.fill();
      x.strokeStyle = "rgba(220,236,200,0.4)";
      x.lineWidth = 0.8;
      x.beginPath();
      x.moveTo(0, -14);
      x.lineTo(0, 14);
      x.stroke();
      return sc;
    }

    function makePetalSprite(rgb) {
      var s = 40;
      var sc = document.createElement("canvas");
      sc.width = s;
      sc.height = s;
      var x = sc.getContext("2d");
      x.translate(s / 2, s / 2);
      var g = x.createLinearGradient(0, -12, 0, 12);
      g.addColorStop(0, "rgba(255,236,240,0.95)");
      g.addColorStop(1, "rgba(" + rgb + ",0.95)");
      x.fillStyle = g;
      x.beginPath();
      x.moveTo(0, -12);
      x.bezierCurveTo(9, -9, 11, 5, 0, 13);
      x.bezierCurveTo(-11, 5, -9, -9, 0, -12);
      x.fill();
      x.globalCompositeOperation = "destination-out";
      x.beginPath();
      x.moveTo(0, -13);
      x.lineTo(-3, -8);
      x.lineTo(3, -8);
      x.closePath();
      x.fill();
      return sc;
    }

    var bloomSprites = [];
    for (var pi = 0; pi < PETALS.length; pi++) {
      bloomSprites.push([
        makeBlossomSprite(PETALS[pi], 0),
        makeBlossomSprite(PETALS[pi], 1),
        makeBlossomSprite(PETALS[pi], 2)
      ]);
    }
    var leafSprites = LEAVES.map(function (rgb) { return makeLeafSprite(rgb); });
    var petalSprites = PETALS.slice(1, 6).map(function (rgb) { return makePetalSprite(rgb); });

    function cubic(p0, p1, p2, p3, t) {
      var mt = 1 - t;
      var a = mt * mt * mt;
      var b = 3 * mt * mt * t;
      var k = 3 * mt * t * t;
      var d = t * t * t;
      return {
        x: a * p0.x + b * p1.x + k * p2.x + d * p3.x,
        y: a * p0.y + b * p1.y + k * p2.y + d * p3.y
      };
    }

    function cluster(x, y, len) {
      var w = size.w;
      var h = size.h;
      var spread = 12 + len * 0.85 + Math.min(w, h) * 0.016;
      var count = 20 + Math.floor(rnd() * 14);
      for (var i = 0; i < count; i++) {
        var a = rnd() * Math.PI * 2;
        var r = Math.pow(rnd(), 0.78) * spread;
        var isLeaf = rnd() < 0.11;
        blossoms.push({
          x: x + Math.cos(a) * r,
          y: y + Math.sin(a) * r * 0.82,
          size: isLeaf ? 5 + rnd() * 5 : 4.5 + rnd() * 5.5,
          rot: rnd() * Math.PI * 2,
          tone: rnd(),
          z: rnd(),
          ph: rnd() * Math.PI * 2,
          leaf: isLeaf,
          variant: Math.floor(rnd() * 3)
        });
      }
    }

    function grow(x, y, ang, len, width, depth, bend) {
      var p0 = { x: x, y: y };
      var p3 = { x: x + Math.cos(ang) * len, y: y + Math.sin(ang) * len };
      var px = -Math.sin(ang);
      var py = Math.cos(ang);
      var b = bend * len * 0.32;
      var p1 = {
        x: x + Math.cos(ang) * len * 0.32 + px * b,
        y: y + Math.sin(ang) * len * 0.32 + py * b
      };
      var p2 = {
        x: x + Math.cos(ang) * len * 0.7 + px * b * 0.75,
        y: y + Math.sin(ang) * len * 0.7 + py * b * 0.75
      };
      branches.push({
        p0: p0, p1: p1, p2: p2, p3: p3,
        w0: width, w1: width * 0.72, d: depth,
        seed: Math.floor(rnd() * 1000000)
      });

      var endAng = Math.atan2(p3.y - p2.y, p3.x - p2.x);

      if (depth >= 6 || len < 7) {
        cluster(p3.x, p3.y, Math.max(len, 8));
        return;
      }

      var kids = depth < 2 ? 3 : (rnd() < 0.34 ? 3 : 2);
      for (var k = 0; k < kids; k++) {
        if (rnd() < 0.05) continue; // natural gaps in the crown
        var spread = depth < 2 ? 0.95 : 0.72;
        var childBend = (rnd() - 0.5) * 0.9 + bend * 0.35;
        var child = endAng + (rnd() - 0.5) * spread;
        if (depth === 0) child += (k - 1) * 0.26;

        // Younger wood reaches up instead of drooping back down
        child += (-Math.PI / 2 - child) * (depth > 2 ? 0.16 : 0.06);
        while (child < -Math.PI) child += Math.PI * 2;
        while (child > Math.PI) child -= Math.PI * 2;
        if (child > -0.22) child = -0.22 - (child + 0.22) * 0.5;
        if (child < -Math.PI + 0.22) child = -Math.PI + 0.22 + (-Math.PI + 0.22 - child) * 0.5;

        grow(p3.x, p3.y, child, len * rr(0.7, 0.85), width * rr(0.62, 0.73), depth + 1, childBend);
      }
    }

    function drawBranch(g) {
      var length = Math.hypot(g.p3.x - g.p0.x, g.p3.y - g.p0.y);
      var steps = Math.max(4, Math.min(18, Math.ceil(length / 6)));
      var left = [];
      var right = [];
      var mid = [];
      var norms = [];

      for (var i = 0; i <= steps; i++) {
        var t = i / steps;
        var mt = 1 - t;
        var pt = cubic(g.p0, g.p1, g.p2, g.p3, t);
        var dx = 3 * mt * mt * (g.p1.x - g.p0.x) + 6 * mt * t * (g.p2.x - g.p1.x) + 3 * t * t * (g.p3.x - g.p2.x);
        var dy = 3 * mt * mt * (g.p1.y - g.p0.y) + 6 * mt * t * (g.p2.y - g.p1.y) + 3 * t * t * (g.p3.y - g.p2.y);
        var m = Math.hypot(dx, dy) || 1;
        var nx = -dy / m;
        var ny = dx / m;
        var half = (g.w0 * (1 - t) + g.w1 * t) / 2;
        left.push({ x: pt.x + nx * half, y: pt.y + ny * half });
        right.push({ x: pt.x - nx * half, y: pt.y - ny * half });
        mid.push(pt);
        norms.push({ x: nx, y: ny, h: half });
      }

      // Shade the branch across its width so it reads as a round trunk
      var halfIdx = Math.floor(steps / 2);
      var lm = left[halfIdx];
      var rm = right[halfIdx];
      var grad = lctx.createLinearGradient(lm.x, lm.y, rm.x, rm.y);
      if (g.d < 2) {
        grad.addColorStop(0, "rgba(48,12,18,0.98)");
        grad.addColorStop(0.42, "rgba(104,34,42,0.97)");
        grad.addColorStop(0.64, "rgba(168,76,78,0.9)");
        grad.addColorStop(1, "rgba(48,12,18,0.98)");
      } else {
        grad.addColorStop(0, "rgba(58,16,22,0.94)");
        grad.addColorStop(0.42, "rgba(92,30,38,0.92)");
        grad.addColorStop(0.64, "rgba(138,56,62,0.82)");
        grad.addColorStop(1, "rgba(58,16,22,0.94)");
      }

      lctx.beginPath();
      lctx.moveTo(left[0].x, left[0].y);
      for (var j = 1; j <= steps; j++) lctx.lineTo(left[j].x, left[j].y);
      for (var q = steps; q >= 0; q--) lctx.lineTo(right[q].x, right[q].y);
      lctx.closePath();
      lctx.fillStyle = grad;
      lctx.fill();

      // Long bark streaks follow the curve
      var sr = (g.seed % 997) / 997;
      lctx.save();
      lctx.globalAlpha = 0.1 + 0.09 * sr;
      lctx.strokeStyle = g.d < 2 ? "rgba(20,4,8,0.9)" : "rgba(32,8,14,0.75)";
      lctx.lineWidth = Math.max(0.5, Math.min(1.7, g.w0 * 0.03));
      for (var s = 0; s < 3; s++) {
        var f = -0.6 + sr * 0.35 + s * 0.3;
        lctx.beginPath();
        for (var v = 0; v <= steps; v++) {
          var n = norms[v];
          var wob = Math.sin(v * 1.7 + s * 2 + g.seed) * 0.06;
          var off = (f + wob) * n.h;
          var bx = mid[v].x + n.x * off;
          var by = mid[v].y + n.y * off;
          if (v === 0) lctx.moveTo(bx, by);
          else lctx.lineTo(bx, by);
        }
        lctx.stroke();
      }
      lctx.restore();

      // Thin warm rim light on one edge
      lctx.strokeStyle = "rgba(255,150,150,0.14)";
      lctx.lineWidth = Math.max(0.6, g.w0 * 0.018);
      lctx.beginPath();
      lctx.moveTo(left[0].x, left[0].y);
      for (var e = 1; e <= steps; e++) lctx.lineTo(left[e].x, left[e].y);
      lctx.stroke();
    }

    function spawnFaller(anywhere) {
      var w = size.w;
      var h = size.h;
      return {
        x: w * (0.15 + rnd() * 0.7),
        y: anywhere ? h * (0.06 + rnd() * 0.66) : h * (0.06 + rnd() * 0.1),
        vy: 7 + rnd() * 15,
        sway: 12 + rnd() * 26,
        freq: 0.5 + rnd() * 1.2,
        ph: rnd() * Math.PI * 2,
        rot: rnd() * Math.PI * 2,
        vr: (rnd() - 0.5) * 2.4,
        sz: 3 + rnd() * 3.5,
        tone: Math.floor(rnd() * petalSprites.length),
        alpha: 0.4 + rnd() * 0.5
      };
    }

    function build() {
      branches = [];
      blossoms = [];
      seed = 20261219;

      var w = c.w();
      var h = c.h();
      if (!w || !h) return;
      size.w = w;
      size.h = h;
      size.dpr = Math.min(window.devicePixelRatio || 1, 2);

      var trunk = Math.max(18, w * 0.05);

      grow(w * 0.5, h * 0.94, -Math.PI / 2, h * 0.2, trunk, 0, 0);

      layer.width = canvas.width;
      layer.height = canvas.height;
      lctx.setTransform(size.dpr, 0, 0, size.dpr, 0, 0);
      lctx.clearRect(0, 0, w, h);

      // Ambient light behind the crown
      lctx.globalCompositeOperation = "lighter";
      var cx = w * 0.5;
      var cy = h * 0.34;
      var g = lctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(w, h) * 0.55);
      g.addColorStop(0, "rgba(190,26,64,0.2)");
      g.addColorStop(0.55, "rgba(120,10,40,0.08)");
      g.addColorStop(1, "rgba(0,0,0,0)");
      lctx.fillStyle = g;
      lctx.fillRect(0, 0, w, h);
      lctx.globalCompositeOperation = "source-over";

      // Flared, rooted base so the trunk feels anchored
      lctx.fillStyle = "rgba(54,14,20,0.96)";
      lctx.beginPath();
      lctx.moveTo(w * 0.5 - trunk * 0.95, h * 0.995);
      lctx.quadraticCurveTo(w * 0.5 - trunk * 0.7, h * 0.955, w * 0.5 - trunk * 0.48, h * 0.92);
      lctx.lineTo(w * 0.5 + trunk * 0.48, h * 0.92);
      lctx.quadraticCurveTo(w * 0.5 + trunk * 0.7, h * 0.955, w * 0.5 + trunk * 0.95, h * 0.995);
      lctx.closePath();
      lctx.fill();

      // Trunk first, then finer branches on top
      var ordered = branches.slice().sort(function (a, b) { return a.d - b.d; });
      for (var b = 0; b < ordered.length; b++) drawBranch(ordered[b]);

      // Warm pool of light and fallen petals at the roots
      lctx.globalCompositeOperation = "lighter";
      var gg = lctx.createRadialGradient(w * 0.5, h * 0.96, 0, w * 0.5, h * 0.96, w * 0.42);
      gg.addColorStop(0, "rgba(226,44,72,0.3)");
      gg.addColorStop(0.5, "rgba(140,14,42,0.12)");
      gg.addColorStop(1, "rgba(0,0,0,0)");
      lctx.fillStyle = gg;
      lctx.fillRect(0, h * 0.7, w, h * 0.3);
      lctx.globalCompositeOperation = "source-over";

      for (var gp = 0; gp < 80; gp++) {
        var gx = w * (0.12 + rnd() * 0.76);
        var gy = h * (0.94 + rnd() * 0.055);
        var ga = Math.max(0, 1 - Math.abs(gx - w * 0.5) / (w * 0.45));
        var sprite = petalSprites[Math.floor(rnd() * petalSprites.length)];
        var scale = (2.2 + rnd() * 3.4) / 10;
        lctx.save();
        lctx.translate(gx, gy);
        lctx.rotate(rnd() * Math.PI * 2);
        lctx.scale(scale, scale * 0.7);
        lctx.globalAlpha = 0.2 + ga * 0.5;
        lctx.drawImage(sprite, -20, -20);
        lctx.restore();
      }

      // Back blossoms first, front blossoms last
      blossoms.sort(function (a, b) { return a.z - b.z; });
      for (var i = 0; i < blossoms.length; i++) {
        var p = blossoms[i];
        var sprite2 = p.leaf
          ? leafSprites[Math.floor(p.tone * leafSprites.length)]
          : bloomSprites[Math.min(PETALS.length - 1, Math.floor(p.tone * PETALS.length))][p.variant];
        var s2 = p.size / (p.leaf ? 16 : 24);
        lctx.save();
        lctx.translate(p.x, p.y);
        lctx.rotate(p.rot);
        lctx.scale(s2, s2);
        lctx.globalAlpha = p.leaf ? 0.6 + p.z * 0.35 : 0.68 + p.z * 0.32;
        lctx.drawImage(sprite2, p.leaf ? -24 : -36, p.leaf ? -24 : -36);
        lctx.restore();
      }

      var want = Math.round(Math.min(90, Math.max(45, w / 10)));
      fallers = [];
      for (var f = 0; f < want; f++) fallers.push(spawnFaller(true));
    }

    function drawStem(t) {
      var w = size.w;
      var h = size.h;
      if (!w || !h) return;

      ctx.clearRect(0, 0, w, h);
      ctx.globalCompositeOperation = "lighter";
      ctx.drawImage(layer, 0, 0, w, h);

      // A few blossoms catch the light as the scene breathes
      for (var i = 0; i < blossoms.length; i += 13) {
        var p = blossoms[i];
        if (p.leaf) continue;
        var piece = Math.sin(t * 1.5 + p.ph);
        if (piece < 0.82) continue;
        var a = (piece - 0.82) / 0.18;
        ctx.fillStyle = "rgba(255,226,232," + (a * 0.4).toFixed(3) + ")";
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, p.size * 0.75, p.size * 0.55, p.rot, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.globalCompositeOperation = "source-over";
    }

    function stepFallers(t, dt) {
      var w = size.w;
      var h = size.h;
      for (var i = 0; i < fallers.length; i++) {
        var p = fallers[i];
        p.y += p.vy * dt;
        p.rot += p.vr * dt;
        p.ph += dt * 0.9;

        var px = p.x + Math.sin(p.ph * p.freq) * p.sway * 0.05;
        if (p.y > h * 0.965) {
          fallers[i] = spawnFaller(false);
          continue;
        }

        var scale = p.sz / 10;
        ctx.save();
        ctx.translate(px, p.y);
        ctx.rotate(p.rot);
        ctx.scale(scale, scale);
        ctx.globalAlpha = p.alpha;
        ctx.drawImage(petalSprites[p.tone], -20, -20);
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    }

    build();

    if (reduceMotion) {
      drawStem(0);
      canvas.onResize = function () { build(); drawStem(0); };
      return;
    }

    var start = null;
    var last = 0;

    function frame(now) {
      if (start === null) { start = now; last = now; }
      var t = (now - start) / 1000;
      var dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!canvas.isConnected) return;

      var rect = canvas.getBoundingClientRect();
      if (rect.bottom > -80 && rect.top < window.innerHeight + 80) {
        drawStem(t);
        ctx.globalCompositeOperation = "lighter";
        stepFallers(t, dt);
        ctx.globalCompositeOperation = "source-over";
      }
      requestAnimationFrame(frame);
    }

    drawStem(0);
    canvas.onResize = function () { build(); drawStem(0); };
    requestAnimationFrame(frame);
  }

  initWave();
  initTree();
})();
