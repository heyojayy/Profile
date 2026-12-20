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

  /* ---------- Glowing blossom tree ---------- */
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
    var sparkles = [];
    var fallers = [];
    var layer = document.createElement("canvas");
    var lctx = layer.getContext("2d");
    var size = { w: 0, h: 0, dpr: 1 };

    // Neon blossom palette: hot pink, soft pink, warm orange, violet
    var TONES = [
      "255,61,154",
      "255,106,180",
      "255,166,208",
      "255,147,80",
      "255,214,230",
      "214,140,255"
    ];

    function makeBloomSprite(rgb, variant) {
      var s = 56;
      var sc = document.createElement("canvas");
      sc.width = s;
      sc.height = s;
      var x = sc.getContext("2d");
      x.translate(s / 2, s / 2);

      // Soft halo
      var halo = x.createRadialGradient(0, 0, 0, 0, 0, 26);
      halo.addColorStop(0, "rgba(" + rgb + ",0.65)");
      halo.addColorStop(0.45, "rgba(" + rgb + ",0.22)");
      halo.addColorStop(1, "rgba(" + rgb + ",0)");
      x.fillStyle = halo;
      x.beginPath();
      x.arc(0, 0, 26, 0, Math.PI * 2);
      x.fill();

      // Five rounded, glowing petals
      for (var i = 0; i < 5; i++) {
        x.save();
        x.rotate(i * (Math.PI * 2 / 5) + variant * 0.16);
        var g = x.createLinearGradient(0, -3, 0, -18);
        g.addColorStop(0, "rgba(" + rgb + ",0.95)");
        g.addColorStop(1, "rgba(255,236,246,0.85)");
        x.fillStyle = g;
        x.beginPath();
        x.ellipse(0, -9, 4.6, 8.2, 0, 0, Math.PI * 2);
        x.fill();
        x.restore();
      }

      var core = x.createRadialGradient(0, 0, 0, 0, 0, 5);
      core.addColorStop(0, "rgba(255,255,246,0.98)");
      core.addColorStop(0.5, "rgba(255,224,180,0.9)");
      core.addColorStop(1, "rgba(" + rgb + ",0)");
      x.fillStyle = core;
      x.beginPath();
      x.arc(0, 0, 5, 0, Math.PI * 2);
      x.fill();
      return sc;
    }

    function makePetalSprite(rgb) {
      var s = 32;
      var sc = document.createElement("canvas");
      sc.width = s;
      sc.height = s;
      var x = sc.getContext("2d");
      x.translate(s / 2, s / 2);
      var halo = x.createRadialGradient(0, 0, 0, 0, 0, 14);
      halo.addColorStop(0, "rgba(" + rgb + ",0.5)");
      halo.addColorStop(1, "rgba(" + rgb + ",0)");
      x.fillStyle = halo;
      x.beginPath();
      x.arc(0, 0, 14, 0, Math.PI * 2);
      x.fill();
      var g = x.createLinearGradient(0, -8, 0, 8);
      g.addColorStop(0, "rgba(255,236,244,0.95)");
      g.addColorStop(1, "rgba(" + rgb + ",0.95)");
      x.fillStyle = g;
      x.beginPath();
      x.moveTo(0, -8);
      x.bezierCurveTo(7, -5, 7, 4, 0, 9);
      x.bezierCurveTo(-7, 4, -7, -5, 0, -8);
      x.fill();
      return sc;
    }

    var bloomSprites = [];
    for (var pi = 0; pi < TONES.length; pi++) {
      bloomSprites.push([
        makeBloomSprite(TONES[pi], 0),
        makeBloomSprite(TONES[pi], 1),
        makeBloomSprite(TONES[pi], 2)
      ]);
    }
    var petalSprites = TONES.slice(0, 5).map(function (rgb) { return makePetalSprite(rgb); });

    function cluster(x, y, len) {
      var w = size.w;
      var h = size.h;
      var spread = 10 + len * 0.8 + Math.min(w, h) * 0.02;
      var count = 16 + Math.floor(rnd() * 16);
      for (var i = 0; i < count; i++) {
        var a = rnd() * Math.PI * 2;
        var r = Math.pow(rnd(), 0.72) * spread;
        var px = x + Math.cos(a) * r;
        var py = y + Math.sin(a) * r * 0.82;
        blossoms.push({
          x: px,
          y: py,
          size: 5 + rnd() * 7,
          rot: rnd() * Math.PI * 2,
          tone: rnd(),
          z: rnd(),
          ph: rnd() * Math.PI * 2,
          variant: Math.floor(rnd() * 3)
        });
        if (rnd() < 0.07 && sparkles.length < 300) {
          sparkles.push({ x: px, y: py, ph: rnd() * Math.PI * 2 });
        }
      }
    }

    function grow(x, y, ang, len, width, depth) {
      var x2 = x + Math.cos(ang) * len;
      var y2 = y + Math.sin(ang) * len;
      var cx = (x + x2) / 2 + (rnd() - 0.5) * len * 0.14;
      branches.push({
        x1: x, y1: y, cx: cx, cy: (y + y2) / 2,
        x2: x2, y2: y2, w: width, d: depth
      });

      if (depth >= 6 || len < 7) {
        cluster(x2, y2, Math.max(len, 8));
        return;
      }

      var kids = depth < 2 ? 3 : (rnd() < 0.35 ? 3 : 2);
      for (var k = 0; k < kids; k++) {
        if (rnd() < 0.05) continue;
        var child = ang + (rnd() - 0.5) * (depth < 2 ? 1 : 0.75);
        if (depth === 0) child += (k - 1) * 0.22;
        child += (-Math.PI / 2 - child) * (depth > 2 ? 0.14 : 0.05);
        while (child < -Math.PI) child += Math.PI * 2;
        while (child > Math.PI) child -= Math.PI * 2;
        if (child > -0.2) child = -0.2 - (child + 0.2) * 0.5;
        if (child < -Math.PI + 0.2) child = -Math.PI + 0.2 + (-Math.PI + 0.2 - child) * 0.5;
        grow(x2, y2, child, len * rr(0.7, 0.85), width * rr(0.62, 0.74), depth + 1);
      }
    }

    function spawnFaller(anywhere) {
      var w = size.w;
      var h = size.h;
      return {
        x: w * (0.16 + rnd() * 0.68),
        y: anywhere ? h * (0.05 + rnd() * 0.7) : h * (0.05 + rnd() * 0.1),
        vy: 7 + rnd() * 16,
        sway: 10 + rnd() * 24,
        freq: 0.5 + rnd() * 1.2,
        ph: rnd() * Math.PI * 2,
        rot: rnd() * Math.PI * 2,
        vr: (rnd() - 0.5) * 2.2,
        sz: 3 + rnd() * 3.5,
        tone: Math.floor(rnd() * petalSprites.length),
        alpha: 0.4 + rnd() * 0.5
      };
    }

    function build() {
      branches = [];
      blossoms = [];
      sparkles = [];
      seed = 20261219;

      var w = c.w();
      var h = c.h();
      if (!w || !h) return;
      size.w = w;
      size.h = h;
      size.dpr = Math.min(window.devicePixelRatio || 1, 2);

      var trunk = Math.max(18, w * 0.045);
      grow(w * 0.5, h * 0.94, -Math.PI / 2, h * 0.2, trunk, 0);

      layer.width = canvas.width;
      layer.height = canvas.height;
      lctx.setTransform(size.dpr, 0, 0, size.dpr, 0, 0);
      lctx.clearRect(0, 0, w, h);
      lctx.lineCap = "round";
      lctx.lineJoin = "round";

      // Coloured atmosphere behind the crown
      lctx.globalCompositeOperation = "lighter";
      var cx = w * 0.5;
      var cy = h * 0.33;
      var g = lctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(w, h) * 0.55);
      g.addColorStop(0, "rgba(255,61,154,0.2)");
      g.addColorStop(0.45, "rgba(190,40,130,0.09)");
      g.addColorStop(1, "rgba(0,0,0,0)");
      lctx.fillStyle = g;
      lctx.fillRect(0, 0, w, h);
      lctx.globalCompositeOperation = "source-over";

      // Flared base
      lctx.fillStyle = "rgba(46,10,26,0.96)";
      lctx.beginPath();
      lctx.moveTo(w * 0.5 - trunk * 0.9, h * 0.995);
      lctx.quadraticCurveTo(w * 0.5 - trunk * 0.68, h * 0.95, w * 0.5 - trunk * 0.46, h * 0.9);
      lctx.lineTo(w * 0.5 + trunk * 0.46, h * 0.9);
      lctx.quadraticCurveTo(w * 0.5 + trunk * 0.68, h * 0.95, w * 0.5 + trunk * 0.9, h * 0.995);
      lctx.closePath();
      lctx.fill();

      // Smooth, chunky branches with a warm core and a neon edge
      var ordered = branches.slice().sort(function (a, b) { return a.d - b.d; });
      for (var b = 0; b < ordered.length; b++) {
        var br = ordered[b];
        var lw = Math.max(1.6, br.w * (1 - br.d * 0.07));
        lctx.beginPath();
        lctx.moveTo(br.x1, br.y1);
        lctx.quadraticCurveTo(br.cx, br.cy, br.x2, br.y2);

        lctx.strokeStyle = "rgba(46,10,26,0.96)";
        lctx.lineWidth = lw;
        lctx.stroke();

        lctx.strokeStyle = br.d < 2 ? "rgba(214,52,116,0.82)" : "rgba(168,36,92,0.72)";
        lctx.lineWidth = lw * 0.52;
        lctx.stroke();

        if (br.d < 3) {
          lctx.globalCompositeOperation = "lighter";
          lctx.strokeStyle = "rgba(255,134,196,0.22)";
          lctx.lineWidth = Math.max(1, lw * 0.22);
          lctx.stroke();
          lctx.globalCompositeOperation = "source-over";
        }
      }

      // Pool of light at the roots
      lctx.globalCompositeOperation = "lighter";
      var gg = lctx.createRadialGradient(w * 0.5, h * 0.96, 0, w * 0.5, h * 0.96, w * 0.4);
      gg.addColorStop(0, "rgba(255,110,80,0.3)");
      gg.addColorStop(0.5, "rgba(190,30,100,0.12)");
      gg.addColorStop(1, "rgba(0,0,0,0)");
      lctx.fillStyle = gg;
      lctx.fillRect(0, h * 0.68, w, h * 0.32);

      // A few larger, hazy blooms
      for (var q = 0; q < blossoms.length; q += 9) {
        var hb = blossoms[q];
        var hbSprite = bloomSprites[Math.min(TONES.length - 1, Math.floor(hb.tone * TONES.length))][hb.variant];
        var hs = hb.size * 2.1 / 17;
        lctx.save();
        lctx.translate(hb.x, hb.y);
        lctx.scale(hs, hs);
        lctx.globalAlpha = 0.07;
        lctx.drawImage(hbSprite, -28, -28);
        lctx.restore();
      }

      // Fallen petals
      for (var gp = 0; gp < 75; gp++) {
        var gx = w * (0.14 + rnd() * 0.72);
        var gy = h * (0.935 + rnd() * 0.055);
        var ga = Math.max(0, 1 - Math.abs(gx - w * 0.5) / (w * 0.45));
        var gs = petalSprites[Math.floor(rnd() * petalSprites.length)];
        var scale = (2.5 + rnd() * 3.5) / 8;
        lctx.save();
        lctx.translate(gx, gy);
        lctx.rotate(rnd() * Math.PI);
        lctx.scale(scale, scale * 0.75);
        lctx.globalAlpha = 0.2 + ga * 0.5;
        lctx.drawImage(gs, -16, -16);
        lctx.restore();
      }
      lctx.globalAlpha = 1;
      lctx.globalCompositeOperation = "source-over";

      // Bright blossoms on top
      blossoms.sort(function (a, b) { return a.z - b.z; });
      for (var i = 0; i < blossoms.length; i++) {
        var p = blossoms[i];
        var sprite = bloomSprites[Math.min(TONES.length - 1, Math.floor(p.tone * TONES.length))][p.variant];
        var s2 = p.size / 17;
        lctx.save();
        lctx.translate(p.x, p.y);
        lctx.rotate(p.rot);
        lctx.scale(s2, s2);
        lctx.globalAlpha = 0.58 + p.z * 0.42;
        lctx.drawImage(sprite, -28, -28);
        lctx.restore();
      }

      var want = Math.round(Math.min(110, Math.max(55, w / 9)));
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

      // Slow shimmer through the blossoms
      for (var i = 0; i < sparkles.length; i += 2) {
        var s = sparkles[i];
        var v = Math.sin(t * 1.5 + s.ph);
        if (v < 0.82) continue;
        var a = (v - 0.82) / 0.18;
        ctx.fillStyle = "rgba(255,240,246," + (a * 0.5).toFixed(3) + ")";
        ctx.beginPath();
        ctx.arc(s.x, s.y, 1.4 + a * 1.6, 0, Math.PI * 2);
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

        var scale = p.sz / 8;
        ctx.save();
        ctx.translate(px, p.y);
        ctx.rotate(p.rot);
        ctx.scale(scale, scale);
        ctx.globalAlpha = p.alpha;
        ctx.drawImage(petalSprites[p.tone], -16, -16);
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

  // The 3D scene calls this if WebGL is unavailable.
  window.renderFallbackTree = initTree;
})();
