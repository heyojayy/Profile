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

  /* ---------- Light-blue leaf tree ---------- */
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

    var branches = [];
    var leaves = [];
    var fallers = [];
    var layer = document.createElement("canvas");
    var lctx = layer.getContext("2d");
    var size = { w: 0, h: 0, dpr: 1 };

    // Light-blue palette, darkest at the edges, brightest at the crown
    var TONES = [
      "30,90,160",
      "46,122,194",
      "72,158,220",
      "110,190,238",
      "156,214,246",
      "198,232,252",
      "230,246,255"
    ];

    function grow(x, y, ang, len, width, depth) {
      var x2 = x + Math.cos(ang) * len;
      var y2 = y + Math.sin(ang) * len;
      branches.push({ x1: x, y1: y, x2: x2, y2: y2, w: width, d: depth });

      if (depth >= 6 || len < 7) {
        // Dense leaf cluster at the tip of the branch
        var count = 58 + Math.floor(rnd() * 38);
        var spread = len * 1.9 + Math.min(size.w, size.h) * 0.062;
        for (var i = 0; i < count; i++) {
          var a = rnd() * Math.PI * 2;
          var r = Math.pow(rnd(), 1.3) * spread;
          leaves.push({
            x: x2 + Math.cos(a) * r * 1.15,
            y: y2 + Math.sin(a) * r * 0.78,
            rx: 2.4 + Math.pow(rnd(), 2) * 6,
            ry: 1.3 + Math.pow(rnd(), 2) * 3,
            rot: rnd() * Math.PI,
            tone: rnd(),
            ph: rnd() * Math.PI * 2
          });
        }
        return;
      }

      var kids = depth === 0 ? 3 : 2 + (rnd() < 0.4 ? 1 : 0);
      for (var k = 0; k < kids; k++) {
        var spreadAng = (rnd() - 0.5) * 1.15;
        var child = ang + spreadAng + (depth === 0 ? (k - 1) * 0.2 : 0);
        grow(x2, y2, child, len * (0.7 + rnd() * 0.14), width * 0.68, depth + 1);
      }
    }

    function leafColor(tone, bright) {
      var v = Math.min(0.999, tone * 0.72 + bright * 0.55);
      return TONES[Math.floor(v * TONES.length)];
    }

    function spawnFaller(anywhere) {
      var w = size.w;
      var h = size.h;
      var top = h * 0.1;
      var bottom = h * 0.72;
      return {
        x: w * (0.18 + rnd() * 0.64),
        y: anywhere ? top + rnd() * (bottom - top) : top + rnd() * h * 0.08,
        vy: 8 + rnd() * 16,
        sway: 10 + rnd() * 22,
        freq: 0.5 + rnd() * 1.1,
        ph: rnd() * Math.PI * 2,
        rot: rnd() * Math.PI * 2,
        vr: (rnd() - 0.5) * 2.2,
        rx: 2.4 + rnd() * 3.6,
        ry: 1.2 + rnd() * 1.9,
        tone: rnd(),
        alpha: 0.45 + rnd() * 0.5
      };
    }

    function build() {
      branches = [];
      leaves = [];
      seed = 20261219;
      var w = c.w();
      var h = c.h();
      if (!w || !h) return;
      size.w = w;
      size.h = h;
      size.dpr = Math.min(window.devicePixelRatio || 1, 2);

      grow(w * 0.5, h * 0.97, -Math.PI / 2, h * 0.2, Math.max(10, w * 0.028), 0);

      // Static layer: glow, trunk, branches, canopy leaves
      layer.width = canvas.width;
      layer.height = canvas.height;
      lctx.setTransform(size.dpr, 0, 0, size.dpr, 0, 0);
      lctx.clearRect(0, 0, w, h);
      lctx.globalCompositeOperation = "lighter";

      var cx = w * 0.5;
      var cy = h * 0.34;
      var g = lctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(w, h) * 0.55);
      g.addColorStop(0, "rgba(72,158,220,0.26)");
      g.addColorStop(0.55, "rgba(30,90,160,0.10)");
      g.addColorStop(1, "rgba(0,0,0,0)");
      lctx.fillStyle = g;
      lctx.fillRect(0, 0, w, h);

      // Trunk and branches: layered blue strokes with a soft glow
      lctx.lineCap = "round";
      for (var b = 0; b < branches.length; b++) {
        var br = branches[b];
        var lw = Math.max(1, br.w * (1 - br.d * 0.08));
        var mx = (br.x1 + br.x2) / 2;
        var my = (br.y1 + br.y2) / 2;
        lctx.beginPath();
        lctx.moveTo(br.x1, br.y1);
        lctx.quadraticCurveTo(mx + (br.x2 - br.x1) * 0.08, my, br.x2, br.y2);
        lctx.strokeStyle = br.d < 2 ? "rgba(46,122,194,0.9)" : "rgba(30,90,160,0.75)";
        lctx.lineWidth = lw * 0.62;
        lctx.stroke();
        lctx.strokeStyle = "rgba(198,232,252,0.35)";
        lctx.lineWidth = Math.max(0.8, lw * 0.2);
        lctx.stroke();
      }

      // Ground glow
      var gg = lctx.createRadialGradient(w * 0.5, h * 0.97, 0, w * 0.5, h * 0.97, w * 0.44);
      gg.addColorStop(0, "rgba(110,190,238,0.42)");
      gg.addColorStop(0.5, "rgba(46,122,194,0.16)");
      gg.addColorStop(1, "rgba(0,0,0,0)");
      lctx.fillStyle = gg;
      lctx.fillRect(0, h * 0.68, w, h * 0.32);

      // Fallen leaves
      for (var gp = 0; gp < 70; gp++) {
        var gx = w * (0.14 + rnd() * 0.72);
        var gy = h * (0.935 + rnd() * 0.055);
        var ga = Math.max(0, 1 - Math.abs(gx - w * 0.5) / (w * 0.45));
        lctx.save();
        lctx.translate(gx, gy);
        lctx.rotate(rnd() * Math.PI);
        lctx.fillStyle = "rgba(" + TONES[rnd() < 0.5 ? 2 : 3] + "," + (0.18 + ga * 0.45).toFixed(3) + ")";
        lctx.beginPath();
        lctx.ellipse(0, 0, 2.5 + rnd() * 3.5, 1.2 + rnd() * 1.4, 0, 0, Math.PI * 2);
        lctx.fill();
        lctx.restore();
      }

      // Canopy leaves
      for (var i = 0; i < leaves.length; i++) {
        var p = leaves[i];
        var bright = 1 - Math.min(1, Math.hypot(p.x - cx, p.y - cy) / (Math.max(w, h) * 0.52));
        var rgb = leafColor(p.tone, bright * bright);
        var alpha = 0.3 + 0.55 * Math.min(1, bright * 1.25) * (0.55 + 0.45 * p.tone);

        lctx.save();
        lctx.translate(p.x, p.y);
        lctx.rotate(p.rot);
        lctx.fillStyle = "rgba(" + rgb + "," + alpha.toFixed(3) + ")";
        lctx.beginPath();
        lctx.ellipse(0, 0, p.rx, p.ry, 0, 0, Math.PI * 2);
        lctx.fill();
        lctx.restore();
      }

      lctx.globalCompositeOperation = "source-over";

      // Falling and drifting leaves
      var want = Math.round(Math.min(130, Math.max(60, w / 7)));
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

      // Soft twinkle over the canopy
      for (var i = 0; i < leaves.length; i += 5) {
        var p = leaves[i];
        var piece = Math.sin(t * 1.6 + p.ph);
        if (piece < 0.72) continue;
        var a = (piece - 0.72) / 0.28;
        ctx.fillStyle = "rgba(230,246,255," + (a * 0.55).toFixed(3) + ")";
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, p.rx * 0.8, p.ry * 0.8, p.rot, 0, Math.PI * 2);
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
        if (p.y > h * 0.955) {
          fallers[i] = spawnFaller(false);
          continue;
        }

        ctx.save();
        ctx.translate(px, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = "rgba(" + TONES[3 + Math.floor(p.tone * 3)] + "," + p.alpha.toFixed(3) + ")";
        ctx.beginPath();
        ctx.ellipse(0, 0, p.rx, p.ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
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
