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

  /* ---------- ASCII blossom tree ---------- */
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

    var layer = document.createElement("canvas");
    var lctx = layer.getContext("2d");
    var size = { w: 0, h: 0, dpr: 1 };
    var cols = 0;
    var rows = 0;
    var cellW = 0;
    var cellH = 0;
    var fontSize = 0;
    var grid = [];
    var sparkles = [];
    var fallers = [];

    // Light-blue ink, from dim trunk to bright blossoms
    var INK = [
      "rgba(120,176,224,0.8)",
      "rgba(164,212,255,0.92)",
      "rgba(198,232,255,0.9)",
      "rgba(236,248,255,0.98)"
    ];
    var FONT = function () { return fontSize + "px 'Courier New', Courier, monospace"; };

    function put(col, row, ch, tone) {
      col = Math.round(col);
      row = Math.round(row);
      if (col < 0 || col >= cols || row < 0 || row >= rows) return;
      var old = grid[row][col];
      if (old && old.tone > tone) return;
      grid[row][col] = { ch: ch, tone: tone };
    }

    function drawLine(c0, r0, c1, r1, tone, thick) {
      var dx = c1 - c0;
      var dy = r1 - r0;
      var steps = Math.max(Math.abs(dx), Math.abs(dy)) * 2;
      var ch;
      if (Math.abs(dy) >= Math.abs(dx) * 1.6) ch = "|";
      else if (dx * dy < 0) ch = "/";
      else ch = "\\";

      for (var i = 0; i <= steps; i++) {
        var t = i / steps;
        var cc = c0 + dx * t;
        var rr2 = r0 + dy * t;
        put(cc, rr2, ch, tone);
        if (thick) {
          put(cc + 1, rr2, ch, tone);
          put(cc - 1, rr2, ch, tone);
        }
      }
    }

    // A soft-edged clump of blossom characters
    function blob(col, row, rx, ry, density) {
      var minR = Math.max(0, Math.floor(row - ry));
      var maxR = Math.min(rows - 1, Math.ceil(row + ry));
      var minC = Math.max(0, Math.floor(col - rx));
      var maxC = Math.min(cols - 1, Math.ceil(col + rx));

      for (var r = minR; r <= maxR; r++) {
        for (var q = minC; q <= maxC; q++) {
          var nx = (q - col) / rx;
          var ny = (r - row) / ry;
          var d = nx * nx + ny * ny;
          if (d > 1) continue;
          if (rnd() > density - d * 0.3) continue;

          var pick = rnd();
          var ch = pick < 0.12 ? "@" : (pick < 0.4 ? "*" : (pick < 0.68 ? "o" : (pick < 0.86 ? "." : "+")));
          var tone = rnd() < 0.48 - d * 0.22 ? 3 : 2;
          put(q, r, ch, tone);
          if (tone === 3 && sparkles.length < 400) {
            sparkles.push({ c: q, r: r, ph: rnd() * Math.PI * 2 });
          }
        }
      }
    }

    function spawnFaller(anywhere) {
      return {
        c: cols * (0.16 + rnd() * 0.68),
        r: anywhere ? rnd() * rows * 0.82 : rnd() * 2,
        vy: 1.1 + rnd() * 2.6,
        sway: 0.3 + rnd() * 1.1,
        freq: 0.6 + rnd() * 1.3,
        ph: rnd() * Math.PI * 2,
        ch: rnd() < 0.55 ? "*" : (rnd() < 0.6 ? "o" : "."),
        tone: rnd() < 0.3 ? 3 : 2,
        alpha: 0.35 + rnd() * 0.55
      };
    }

    function build() {
      seed = 20261219;
      var w = c.w();
      var h = c.h();
      if (!w || !h) return;
      size.w = w;
      size.h = h;
      size.dpr = Math.min(window.devicePixelRatio || 1, 2);

      fontSize = Math.max(10, Math.min(20, w / 44));
      cellW = fontSize * 0.6;
      cellH = fontSize * 1.12;
      cols = Math.max(24, Math.floor(w / cellW));
      rows = Math.max(18, Math.floor(h / cellH));

      grid = [];
      for (var r = 0; r < rows; r++) {
        var row = [];
        for (var q = 0; q < cols; q++) row.push(null);
        grid.push(row);
      }
      sparkles = [];

      var mid = cols / 2;
      var base = rows - 2;
      var fork = Math.round(rows * 0.58);
      var crownR = Math.round(rows * 0.29);
      var crownRx = cols * 0.3;
      var crownRy = rows * 0.24;

      // Ground rule, with dots fading away from the roots
      for (var gx = 0; gx < cols; gx++) {
        var near = Math.abs(gx - mid) < cols * 0.26;
        put(gx, rows - 1, near ? "_" : ".", 0);
      }

      // Roots, trunk, then the main limbs reaching into the crown
      drawLine(mid, base - 1, mid - 4, rows - 1, 0, false);
      drawLine(mid, base - 1, mid + 4, rows - 1, 0, false);
      drawLine(mid, base, mid, fork, 0, true);
      drawLine(mid, fork, mid - cols * 0.11, crownR + 2, 0, false);
      drawLine(mid, fork, mid + cols * 0.11, crownR + 2, 0, false);
      drawLine(mid, fork, mid, crownR - 2, 0, false);
      drawLine(mid, fork + 2, mid - cols * 0.16, crownR + 6, 1, false);
      drawLine(mid, fork + 3, mid + cols * 0.16, crownR + 6, 1, false);

      // Overlapping clumps make a rounded, textured canopy
      blob(mid, crownR, crownRx, crownRy, 0.98);
      blob(mid - crownRx * 0.55, crownR + crownRy * 0.3, crownRx * 0.5, crownRy * 0.62, 0.95);
      blob(mid + crownRx * 0.55, crownR + crownRy * 0.28, crownRx * 0.5, crownRy * 0.62, 0.95);
      blob(mid, crownR - crownRy * 0.42, crownRx * 0.62, crownRy * 0.55, 0.95);

      // A few blossoms scattered on the ground
      for (var f = 0; f < Math.round(cols * 0.55); f++) {
        var fx = Math.round(cols * (0.16 + rnd() * 0.68));
        put(fx, rows - 1 - Math.floor(rnd() * 2), rnd() < 0.5 ? "." : "*", rnd() < 0.3 ? 3 : 2);
      }

      layer.width = canvas.width;
      layer.height = canvas.height;
      lctx.setTransform(size.dpr, 0, 0, size.dpr, 0, 0);
      lctx.clearRect(0, 0, w, h);

      // Faint cool halo behind the text
      lctx.globalCompositeOperation = "lighter";
      var g = lctx.createRadialGradient(w * 0.5, h * 0.36, 0, w * 0.5, h * 0.36, Math.max(w, h) * 0.5);
      g.addColorStop(0, "rgba(92,158,226,0.09)");
      g.addColorStop(0.6, "rgba(60,116,186,0.035)");
      g.addColorStop(1, "rgba(0,0,0,0)");
      lctx.fillStyle = g;
      lctx.fillRect(0, 0, w, h);
      lctx.globalCompositeOperation = "source-over";

      lctx.font = FONT();
      lctx.textBaseline = "top";
      for (var ry = 0; ry < rows; ry++) {
        for (var rx = 0; rx < cols; rx++) {
          var cell = grid[ry][rx];
          if (!cell) continue;
          lctx.fillStyle = INK[cell.tone];
          lctx.fillText(cell.ch, rx * cellW, ry * cellH);
        }
      }

      var want = Math.round(Math.min(26, Math.max(12, cols / 5)));
      fallers = [];
      for (var i = 0; i < want; i++) fallers.push(spawnFaller(true));
    }

    function drawStem(t) {
      var w = size.w;
      var h = size.h;
      if (!w || !h) return;

      ctx.clearRect(0, 0, w, h);
      ctx.globalCompositeOperation = "lighter";
      ctx.drawImage(layer, 0, 0, w, h);
      ctx.globalCompositeOperation = "source-over";

      ctx.font = FONT();
      ctx.textBaseline = "top";

      // A few blossoms flicker softly
      for (var i = 0; i < sparkles.length; i += 2) {
        var s = sparkles[i];
        var v = Math.sin(t * 1.7 + s.ph);
        if (v < 0.86) continue;
        ctx.fillStyle = "rgba(240,250,255," + (((v - 0.86) / 0.14) * 0.75).toFixed(3) + ")";
        ctx.fillText("*", s.c * cellW, s.r * cellH);
      }
    }

    function stepFallers(t, dt) {
      for (var i = 0; i < fallers.length; i++) {
        var p = fallers[i];
        p.r += p.vy * dt;
        p.ph += dt * 0.9;

        var cc = p.c + Math.sin(p.ph * p.freq) * p.sway;
        if (p.r > rows - 1) {
          fallers[i] = spawnFaller(false);
          continue;
        }

        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = INK[p.tone];
        ctx.fillText(p.ch, cc * cellW, p.r * cellH);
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
        stepFallers(t, dt);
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
