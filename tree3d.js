/* ============================================================
   heyojayy — glowing bonsai scene (Three.js)
   An original, stylised take on a neon cherry bonsai:
   gnarled trunk, soft blossoms, moss and drifting petals.
   ============================================================ */
import * as THREE from "./vendor/three.module.js";

(function () {
  "use strict";

  var host = document.getElementById("tree-3d");
  if (!host) return;

  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Seeded random keeps the tree identical between reloads.
  var seed = 20261219;
  function rnd() {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  function rr(a, b) { return a + rnd() * (b - a); }

  function fallback() {
    var canvas = document.createElement("canvas");
    canvas.id = "tree";
    canvas.setAttribute("aria-hidden", "true");
    host.appendChild(canvas);
    if (typeof window.renderFallbackTree === "function") window.renderFallbackTree();
  }

  var renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
  } catch (e) {
    fallback();
    return;
  }
  if (!renderer.getContext()) {
    fallback();
    return;
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.domElement.style.cssText = "display:block;width:100%;height:100%";
  host.appendChild(renderer.domElement);

  var scene = new THREE.Scene();
  var camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
  camera.position.set(0, 1.8, 6.4);
  camera.lookAt(0, 1.25, 0);

  /* ---------- Lighting: the pink / orange / violet key ---------- */
  scene.add(new THREE.AmbientLight(0x2a1020, 1.6));
  scene.add(new THREE.HemisphereLight(0xff9ac8, 0x140a12, 0.9));

  var lights = [
    { color: 0xff3d9a, intensity: 16, pos: [2.8, 3.2, 2.6] },
    { color: 0xff9350, intensity: 11, pos: [-3.0, 1.9, 2.2] },
    { color: 0xa43cff, intensity: 9, pos: [1.4, 4.4, -2.8] },
    { color: 0xffa6d0, intensity: 7, pos: [-1.6, 3.0, -2.4] }
  ];
  var pointLights = lights.map(function (l) {
    var p = new THREE.PointLight(l.color, l.intensity, 14, 2);
    p.position.set(l.pos[0], l.pos[1], l.pos[2]);
    scene.add(p);
    return p;
  });

  var key = new THREE.DirectionalLight(0xffd9e8, 1.1);
  key.position.set(-4, 7, 6);
  scene.add(key);

  /* ---------- Sprite textures ---------- */
  function spriteTexture(draw, size) {
    var canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    draw(canvas.getContext("2d"), size);
    var tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  var blossomTex = spriteTexture(function (x, s) {
    var m = s / 2;
    x.translate(m, m);
    var halo = x.createRadialGradient(0, 0, 0, 0, 0, m);
    halo.addColorStop(0, "rgba(255,255,255,0.85)");
    halo.addColorStop(0.35, "rgba(255,255,255,0.28)");
    halo.addColorStop(1, "rgba(255,255,255,0)");
    x.fillStyle = halo;
    x.fillRect(-m, -m, s, s);
    for (var i = 0; i < 5; i++) {
      x.save();
      x.rotate(i * Math.PI * 2 / 5);
      x.fillStyle = "rgba(255,255,255,0.85)";
      x.beginPath();
      x.ellipse(0, -s * 0.16, s * 0.09, s * 0.15, 0, 0, Math.PI * 2);
      x.fill();
      x.restore();
    }
    x.fillStyle = "rgba(255,255,255,1)";
    x.beginPath();
    x.arc(0, 0, s * 0.055, 0, Math.PI * 2);
    x.fill();
  }, 64);

  var petalTex = spriteTexture(function (x, s) {
    var m = s / 2;
    x.translate(m, m);
    var halo = x.createRadialGradient(0, 0, 0, 0, 0, m);
    halo.addColorStop(0, "rgba(255,255,255,0.5)");
    halo.addColorStop(1, "rgba(255,255,255,0)");
    x.fillStyle = halo;
    x.fillRect(-m, -m, s, s);
    x.fillStyle = "rgba(255,255,255,0.92)";
    x.beginPath();
    x.moveTo(0, -s * 0.3);
    x.bezierCurveTo(s * 0.16, -s * 0.18, s * 0.16, s * 0.12, 0, s * 0.3);
    x.bezierCurveTo(-s * 0.16, s * 0.12, -s * 0.16, -s * 0.18, 0, -s * 0.3);
    x.fill();
  }, 40);

  var glowTex = spriteTexture(function (x, s) {
    var m = s / 2;
    var g = x.createRadialGradient(m, m, 0, m, m, m);
    g.addColorStop(0, "rgba(255,255,255,0.55)");
    g.addColorStop(0.4, "rgba(255,255,255,0.16)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    x.fillStyle = g;
    x.fillRect(0, 0, s, s);
  }, 128);

  /* ---------- Tapered branch geometry ---------- */
  function taperedTube(curve, r0, r1, steps, sides) {
    var frames = curve.computeFrenetFrames(steps, false);
    var pos = [];
    var nor = [];
    var uv = [];
    var idx = [];
    for (var i = 0; i <= steps; i++) {
      var t = i / steps;
      var p = curve.getPointAt(t);
      var n = frames.normals[i];
      var b = frames.binormals[i];
      var r = r0 + (r1 - r0) * t;
      for (var j = 0; j <= sides; j++) {
        var v = j / sides * Math.PI * 2;
        var s = Math.sin(v);
        var c = -Math.cos(v);
        var nx = n.x * c + b.x * s;
        var ny = n.y * c + b.y * s;
        var nz = n.z * c + b.z * s;
        pos.push(p.x + r * nx, p.y + r * ny, p.z + r * nz);
        nor.push(nx, ny, nz);
        uv.push(t, j / sides);
      }
    }
    for (var a = 1; a <= steps; a++) {
      for (var q = 1; q <= sides; q++) {
        var i0 = (sides + 1) * (a - 1) + (q - 1);
        var i1 = (sides + 1) * a + (q - 1);
        var i2 = (sides + 1) * a + q;
        var i3 = (sides + 1) * (a - 1) + q;
        idx.push(i0, i1, i3, i1, i2, i3);
      }
    }
    var g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    return g;
  }

  var tree = new THREE.Group();
  scene.add(tree);

  var bark = new THREE.MeshStandardMaterial({
    color: 0x40161f,
    roughness: 0.88,
    metalness: 0.08,
    emissive: 0x260610,
    emissiveIntensity: 0.55
  });

  var tips = [];
  function limb(start, dir, len, radius, depth, az) {
    var end = start.clone().addScaledVector(dir, len);
    var mid = start.clone().lerp(end, 0.5).add(new THREE.Vector3(rr(-0.12, 0.12) * len, rr(-0.04, 0.1) * len, rr(-0.12, 0.12) * len));
    var curve = new THREE.CatmullRomCurve3([start.clone(), mid, end.clone()]);
    var steps = Math.max(5, 13 - depth * 2);
    var sides = depth === 0 ? 9 : 6;
    tree.add(new THREE.Mesh(taperedTube(curve, radius, radius * 0.68, steps, sides), bark));

    if (depth >= 4) {
      tips.push(end.clone());
      return;
    }

    var kids = depth === 0 ? 3 : (rnd() < 0.3 ? 3 : 2);
    for (var k = 0; k < kids; k++) {
      var childAz = az + (depth === 0 ? (k - 1) * 2.1 : rr(-0.85, 0.85)) + rr(-0.2, 0.2);
      var el = rr(0.18, 0.75) - depth * 0.04;
      var nd = new THREE.Vector3(
        Math.sin(childAz) * Math.cos(el),
        Math.sin(el),
        Math.cos(childAz) * Math.cos(el)
      ).normalize();
      limb(end, nd, len * rr(0.62, 0.74), radius * 0.66, depth + 1, childAz);
    }
  }

  // Slightly gnarled, low trunk
  var trunkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.62, 0),
    new THREE.Vector3(0.16, 0.05, 0.05),
    new THREE.Vector3(-0.09, 0.68, -0.06),
    new THREE.Vector3(0.02, 1.18, 0.02)
  ]);
  tree.add(new THREE.Mesh(taperedTube(trunkCurve, 0.34, 0.16, 24, 12), bark));
  for (var b = 0; b < 3; b++) {
    limb(trunkCurve.getPoint(1), new THREE.Vector3(Math.sin(b * 2.1), 0.65, Math.cos(b * 2.1)).normalize(), 0.86, 0.15, 0, b * 2.1);
  }

  /* ---------- Blossoms ---------- */
  var palette = [0xff3d9a, 0xffa6d0, 0xff9350, 0xffe2ef, 0xc77aff].map(function (h) { return new THREE.Color(h); });

  var bloomPositions = [];
  var bloomColors = [];
  for (var t = 0; t < tips.length; t++) {
    var tip = tips[t];
    var count = 34 + Math.floor(rnd() * 18);
    for (var i = 0; i < count; i++) {
      var a = rnd() * Math.PI * 2;
      var rad = Math.pow(rnd(), 0.7);
      bloomPositions.push(
        tip.x + Math.cos(a) * rad * 0.5,
        tip.y + (rnd() - 0.5) * 0.34,
        tip.z + Math.sin(a) * rad * 0.5
      );
      var col = palette[Math.floor(rnd() * palette.length)];
      bloomColors.push(col.r, col.g, col.b);
    }
  }
  var bloomGeo = new THREE.BufferGeometry();
  bloomGeo.setAttribute("position", new THREE.Float32BufferAttribute(bloomPositions, 3));
  bloomGeo.setAttribute("color", new THREE.Float32BufferAttribute(bloomColors, 3));
  var bloomMat = new THREE.PointsMaterial({
    size: 0.16,
    map: blossomTex,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexColors: true,
    sizeAttenuation: true
  });
  var blooms = new THREE.Points(bloomGeo, bloomMat);
  tree.add(blooms);

  // A handful of bigger, hazy blossoms
  for (var h = 0; h < 14; h++) {
    var tip2 = tips[Math.floor(rnd() * tips.length)];
    var sp = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTex,
      color: palette[Math.floor(rnd() * palette.length)],
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    }));
    sp.position.copy(tip2).add(new THREE.Vector3(rr(-0.3, 0.3), rr(-0.2, 0.2), rr(-0.3, 0.3)));
    var sc = rr(0.9, 1.9);
    sp.scale.set(sc, sc, 1);
    tree.add(sp);
  }

  /* ---------- Moss and ground ---------- */
  var mossPos = [];
  for (var m = 0; m < 900; m++) {
    var ma = rnd() * Math.PI * 2;
    var mr = Math.pow(rnd(), 0.6) * 1.5;
    mossPos.push(Math.cos(ma) * mr, -0.62 + Math.pow(rnd(), 3) * 0.22, Math.sin(ma) * mr);
  }
  var mossGeo = new THREE.BufferGeometry();
  mossGeo.setAttribute("position", new THREE.Float32BufferAttribute(mossPos, 3));
  var moss = new THREE.Points(mossGeo, new THREE.PointsMaterial({
    color: 0x6f9f5e,
    size: 0.035,
    transparent: true,
    opacity: 0.7,
    depthWrite: false,
    sizeAttenuation: true
  }));
  scene.add(moss);

  var ground = new THREE.Mesh(
    new THREE.CircleGeometry(2.1, 48),
    new THREE.MeshStandardMaterial({ color: 0x1a0c14, roughness: 1, metalness: 0 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.63;
  scene.add(ground);

  var pool = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTex, color: 0xff7a4a, transparent: true, opacity: 0.3,
    depthWrite: false, blending: THREE.AdditiveBlending
  }));
  pool.position.set(0, -0.6, 0);
  pool.scale.set(4.2, 4.2, 1);
  scene.add(pool);

  /* ---------- Falling petals ---------- */
  var FALL = 110;
  var fallPos = new Float32Array(FALL * 3);
  var fallData = [];
  function resetFaller(i, anywhere) {
    fallPos[i * 3] = rr(-2.1, 2.1);
    fallPos[i * 3 + 1] = anywhere ? rr(-0.5, 3.6) : rr(2.9, 3.8);
    fallPos[i * 3 + 2] = rr(-1.3, 1.3);
    fallData[i] = { speed: rr(0.25, 0.7), sway: rr(0.1, 0.4), ph: rr(0, Math.PI * 2) };
  }
  for (var f = 0; f < FALL; f++) resetFaller(f, true);
  var fallGeo = new THREE.BufferGeometry();
  fallGeo.setAttribute("position", new THREE.BufferAttribute(fallPos, 3));
  var fallMat = new THREE.PointsMaterial({
    size: 0.13,
    map: petalTex,
    color: 0xffb8d8,
    transparent: true,
    opacity: 0.8,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true
  });
  scene.add(new THREE.Points(fallGeo, fallMat));

  /* ---------- Resize / visibility / render loop ---------- */
  function resize() {
    var w = host.clientWidth;
    var h = host.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.position.z = 6.4 * Math.max(1, 0.92 / camera.aspect);
    camera.lookAt(0, 1.25, 0);
    camera.updateProjectionMatrix();
    render(0);
  }

  function render(t) {
    renderer.render(scene, camera);
  }

  function animate(t) {
    var dt = Math.min(0.05, t - (animate.last || t));
    animate.last = t;
    for (var i = 0; i < FALL; i++) {
      var d = fallData[i];
      fallPos[i * 3 + 1] -= d.speed * dt;
      fallPos[i * 3] += Math.sin(t * 0.8 + d.ph) * d.sway * dt;
      if (fallPos[i * 3 + 1] < -0.6) resetFaller(i, false);
    }
    fallGeo.attributes.position.needsUpdate = true;
    tree.rotation.y = Math.sin(t * 0.12) * 0.06;
    for (var l = 0; l < pointLights.length; l++) {
      pointLights[l].intensity = lights[l].intensity * (0.88 + 0.12 * Math.sin(t * 0.9 + l * 1.7));
    }
    render(t);
  }

  if (reduceMotion) {
    resize();
    return;
  }

  var visible = false;
  var raf = 0;
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (entries) {
      visible = entries[0].isIntersecting;
      if (visible && !raf) raf = requestAnimationFrame(loop);
    }, { rootMargin: "120px" }).observe(host);
  } else {
    visible = true;
  }

  function loop(now) {
    raf = 0;
    if (!visible || document.hidden) return;
    animate(now / 1000);
    raf = requestAnimationFrame(loop);
  }

  document.addEventListener("visibilitychange", function () {
    if (!document.hidden && visible && !raf) raf = requestAnimationFrame(loop);
  });

  if ("ResizeObserver" in window) new ResizeObserver(resize).observe(host);
  else window.addEventListener("resize", resize);
  resize();
  if (visible) raf = requestAnimationFrame(loop);
})();
