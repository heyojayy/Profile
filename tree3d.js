/* ============================================================
   heyojayy — glowing bonsai scene (Three.js)

   An original implementation built to the same scene spec as the
   reference bonsai module: its camera, light rig, soil dimensions,
   blossom/stamen setup, moss, drifting particles and sparks.
   No code from the reference site is used.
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
  renderer.toneMappingExposure = 1.05;
  renderer.domElement.style.cssText = "display:block;width:100%;height:100%";
  host.appendChild(renderer.domElement);

  var scene = new THREE.Scene();

  // Reference camera: fov 27, aimed at (0.45, 2.25, 0).
  var camera = new THREE.PerspectiveCamera(27, 1, 0.5, 60);
  var CAM_X = 0.45;
  var CAM_Y = 2.7;
  var CAM_Z = 17;
  var LOOK_Y = 2.25;

  /* ---------- Light rig, straight from the reference ---------- */
  scene.add(new THREE.AmbientLight(0x2a1020, 1.3));
  scene.add(new THREE.HemisphereLight(0xff9ac8, 0x140a12, 0.55));

  var lightSpec = [
    { color: 0xff9350, intensity: 19, pos: [-5.2, 3.6, 3.4], dist: 3.6 },
    { color: 0xa43cff, intensity: 9, pos: [4.6, 1.8, 2.6], dist: 3 },
    { color: 0xff3d9a, intensity: 7, pos: [1.5, 5.6, -4.2], dist: 3 },
    { color: 0xffa6d0, intensity: 2.4, pos: [0.5, 5.2, 4.5], dist: 3 }
  ];
  var pointLights = lightSpec.map(function (l) {
    var p = new THREE.PointLight(l.color, l.intensity, l.dist, 2);
    p.position.set(l.pos[0], l.pos[1], l.pos[2]);
    scene.add(p);
    return p;
  });

  var key = new THREE.DirectionalLight(0xffd9e8, 0.7);
  key.position.set(-4, 8, 6);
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

  // Five petals and a warm stamen centre (reference: rows 3, stamens 5).
  var blossomTex = spriteTexture(function (x, s) {
    var m = s / 2;
    x.translate(m, m);
    var halo = x.createRadialGradient(0, 0, 0, 0, 0, m);
    halo.addColorStop(0, "rgba(255,255,255,0.8)");
    halo.addColorStop(0.35, "rgba(255,255,255,0.24)");
    halo.addColorStop(1, "rgba(255,255,255,0)");
    x.fillStyle = halo;
    x.fillRect(-m, -m, s, s);
    for (var i = 0; i < 5; i++) {
      x.save();
      x.rotate(i * Math.PI * 2 / 5);
      x.fillStyle = "rgba(255,255,255,0.82)";
      x.beginPath();
      x.ellipse(0, -s * 0.16, s * 0.09, s * 0.15, 0, 0, Math.PI * 2);
      x.fill();
      x.restore();
    }
    x.fillStyle = "rgba(255,246,214,1)";
    x.beginPath();
    x.arc(0, 0, s * 0.055, 0, Math.PI * 2);
    x.fill();
  }, 64);

  var petalTex = spriteTexture(function (x, s) {
    var m = s / 2;
    x.translate(m, m);
    var halo = x.createRadialGradient(0, 0, 0, 0, 0, m);
    halo.addColorStop(0, "rgba(255,255,255,0.45)");
    halo.addColorStop(1, "rgba(255,255,255,0)");
    x.fillStyle = halo;
    x.fillRect(-m, -m, s, s);
    x.fillStyle = "rgba(255,255,255,0.9)";
    x.beginPath();
    x.moveTo(0, -s * 0.3);
    x.bezierCurveTo(s * 0.16, -s * 0.18, s * 0.16, s * 0.12, 0, s * 0.3);
    x.bezierCurveTo(-s * 0.16, s * 0.12, -s * 0.16, -s * 0.18, 0, -s * 0.3);
    x.fill();
  }, 40);

  var glowTex = spriteTexture(function (x, s) {
    var m = s / 2;
    var g = x.createRadialGradient(m, m, 0, m, m, m);
    g.addColorStop(0, "rgba(255,255,255,0.5)");
    g.addColorStop(0.4, "rgba(255,255,255,0.14)");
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

  // Bark/soil colours from the reference material spec.
  var barkColor = new THREE.Color().setRGB(0.42, 0.2, 0.11);
  var bark = new THREE.MeshStandardMaterial({
    color: barkColor,
    roughness: 0.88,
    metalness: 0.12,
    emissive: new THREE.Color().setRGB(0.05, 0.018, 0.022),
    emissiveIntensity: 0.35
  });

  var tips = [];
  function limb(start, dir, len, radius, depth, az) {
    var end = start.clone().addScaledVector(dir, len);
    var mid = start.clone().lerp(end, 0.5).add(new THREE.Vector3(rr(-0.14, 0.14) * len, rr(-0.05, 0.12) * len, rr(-0.14, 0.14) * len));
    var curve = new THREE.CatmullRomCurve3([start.clone(), mid, end.clone()]);
    var steps = Math.max(5, 14 - depth * 2);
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
      limb(end, nd, len * rr(0.62, 0.72), radius * 0.66, depth + 1, childAz);
    }
  }

  // Reference soil height h = 2.6.
  var trunkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.3, 0.9, 0.1),
    new THREE.Vector3(-0.18, 1.8, -0.12),
    new THREE.Vector3(0.06, 2.6, 0.04)
  ]);
  tree.add(new THREE.Mesh(taperedTube(trunkCurve, 0.55, 0.24, 26, 12), bark));
  for (var b = 0; b < 3; b++) {
    limb(trunkCurve.getPoint(1), new THREE.Vector3(Math.sin(b * 2.1), 0.7, Math.cos(b * 2.1)).normalize(), 1.3, 0.24, 0, b * 2.1);
  }

  /* ---------- Blossoms ---------- */
  var palette = [0xff3d9a, 0xffa6d0, 0xff9350, 0xffe2ef, 0xc77aff].map(function (h) { return new THREE.Color(h); });

  var bloomPositions = [];
  var bloomColors = [];
  for (var t = 0; t < tips.length; t++) {
    var tip = tips[t];
    var count = 30 + Math.floor(rnd() * 18);
    for (var i = 0; i < count; i++) {
      var a = rnd() * Math.PI * 2;
      var rad = Math.pow(rnd(), 0.7);
      bloomPositions.push(
        tip.x + Math.cos(a) * rad * 0.9,
        tip.y + (rnd() - 0.5) * 0.6,
        tip.z + Math.sin(a) * rad * 0.9
      );
      var col = palette[Math.floor(rnd() * palette.length)];
      bloomColors.push(col.r, col.g, col.b);
    }
  }
  var bloomGeo = new THREE.BufferGeometry();
  bloomGeo.setAttribute("position", new THREE.Float32BufferAttribute(bloomPositions, 3));
  bloomGeo.setAttribute("color", new THREE.Float32BufferAttribute(bloomColors, 3));
  var bloomMat = new THREE.PointsMaterial({
    size: 0.3,
    map: blossomTex,
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexColors: true,
    sizeAttenuation: true
  });
  tree.add(new THREE.Points(bloomGeo, bloomMat));

  // Hazy glow where the blossoms are densest.
  for (var h = 0; h < 18; h++) {
    var tip2 = tips[Math.floor(rnd() * tips.length)];
    var sp = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTex,
      color: palette[Math.floor(rnd() * palette.length)],
      transparent: true,
      opacity: 0.2,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    }));
    sp.position.copy(tip2).add(new THREE.Vector3(rr(-0.5, 0.5), rr(-0.35, 0.35), rr(-0.5, 0.5)));
    var sc = rr(1.4, 3);
    sp.scale.set(sc, sc, 1);
    tree.add(sp);
  }

  /* ---------- Soil mound and moss (rx 2.15, rz 1.75) ---------- */
  var soil = new THREE.Mesh(
    new THREE.CircleGeometry(2.15, 64),
    new THREE.MeshStandardMaterial({
      color: new THREE.Color().setRGB(0.2, 0.09, 0.15),
      roughness: 0.9,
      metalness: 0.25
    })
  );
  soil.rotation.x = -Math.PI / 2;
  soil.scale.y = 1.75 / 2.15;
  scene.add(soil);

  var mossPos = [];
  for (var m = 0; m < 2600; m++) {
    var ma = rnd() * Math.PI * 2;
    var mr = Math.pow(rnd(), 0.6);
    mossPos.push(Math.cos(ma) * mr * 2.15, 0.01 + Math.pow(rnd(), 3) * 0.35, Math.sin(ma) * mr * 1.75);
  }
  var mossGeo = new THREE.BufferGeometry();
  mossGeo.setAttribute("position", new THREE.Float32BufferAttribute(mossPos, 3));
  scene.add(new THREE.Points(mossGeo, new THREE.PointsMaterial({
    color: new THREE.Color().setRGB(0.05, 0.13, 0.015),
    size: 0.05,
    transparent: true,
    opacity: 0.8,
    depthWrite: false,
    sizeAttenuation: true
  })));

  var pool = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTex, color: 0xff7a4a, transparent: true, opacity: 0.22,
    depthWrite: false, blending: THREE.AdditiveBlending
  }));
  pool.position.set(0, 0.05, 0);
  pool.scale.set(6, 6, 1);
  scene.add(pool);

  /* ---------- Fallen petals ---------- */
  var FALL = 90; // reference: petals 90
  var fallPos = new Float32Array(FALL * 3);
  var fallData = [];
  function resetFaller(i, anywhere) {
    fallPos[i * 3] = rr(-2.6, 2.6);
    fallPos[i * 3 + 1] = anywhere ? rr(0, 5.6) : rr(5, 6);
    fallPos[i * 3 + 2] = rr(-1.8, 1.8);
    fallData[i] = { speed: rr(0.5, 1.3), sway: rr(0.15, 0.45), ph: rr(0, Math.PI * 2) };
  }
  for (var f = 0; f < FALL; f++) resetFaller(f, true);
  var fallGeo = new THREE.BufferGeometry();
  fallGeo.setAttribute("position", new THREE.BufferAttribute(fallPos, 3));
  scene.add(new THREE.Points(fallGeo, new THREE.PointsMaterial({
    size: 0.24,
    map: petalTex,
    color: 0xffb8d8,
    transparent: true,
    opacity: 0.7,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true
  })));

  /* ---------- Drifting particles (reference: count 46, life 9) ---------- */
  var DRIFT = 46;
  var driftPos = new Float32Array(DRIFT * 3);
  var driftData = [];
  function resetDrift(i, anywhere) {
    driftPos[i * 3] = 0.4 + (anywhere ? rnd() : 0) * 4.5 - 2.25;
    driftPos[i * 3 + 1] = 4.4 + (anywhere ? rnd() : 1) * 1.2 - 0.6;
    driftPos[i * 3 + 2] = (anywhere ? rnd() : 0.5) * 2.6 - 1.3;
    driftData[i] = { age: anywhere ? rnd() * 9 : 0, vx: -3.4 / 9, vy: -4.6 / 9, vz: 0.6 / 9 };
  }
  for (var d = 0; d < DRIFT; d++) resetDrift(d, true);
  var driftGeo = new THREE.BufferGeometry();
  driftGeo.setAttribute("position", new THREE.BufferAttribute(driftPos, 3));
  scene.add(new THREE.Points(driftGeo, new THREE.PointsMaterial({
    size: 0.075,
    map: glowTex,
    color: 0xffa6d0,
    transparent: true,
    opacity: 0.5,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true
  })));

  /* ---------- Sparks (reference: count 26, colour #ff8a5c) ---------- */
  var SPARKS = 26;
  var sparkPos = new Float32Array(SPARKS * 3);
  for (var sp2 = 0; sp2 < SPARKS; sp2++) {
    sparkPos[sp2 * 3] = 0.3 + rr(-3.5, 3.5);
    sparkPos[sp2 * 3 + 1] = 3 + rr(-3, 3);
    sparkPos[sp2 * 3 + 2] = 1 + rr(-3, 3);
  }
  var sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute("position", new THREE.BufferAttribute(sparkPos, 3));
  scene.add(new THREE.Points(sparkGeo, new THREE.PointsMaterial({
    size: 0.05,
    map: glowTex,
    color: 0xff8a5c,
    transparent: true,
    opacity: 0.7,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true
  })));

  /* ---------- Resize / visibility / render loop ---------- */
  function resize() {
    var w = host.clientWidth;
    var h = host.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.position.set(CAM_X, CAM_Y, CAM_Z * Math.max(1, 1.02 / camera.aspect));
    camera.lookAt(CAM_X, LOOK_Y, 0);
    camera.updateProjectionMatrix();
    render();
  }

  function render() {
    renderer.render(scene, camera);
  }

  var spin = 0.05;
  function animate(t, dt) {
    for (var i = 0; i < FALL; i++) {
      var fd = fallData[i];
      fallPos[i * 3 + 1] -= fd.speed * dt;
      fallPos[i * 3] += Math.sin(t * 0.8 + fd.ph) * fd.sway * dt;
      if (fallPos[i * 3 + 1] < 0) resetFaller(i, false);
    }
    fallGeo.attributes.position.needsUpdate = true;

    for (var d2 = 0; d2 < DRIFT; d2++) {
      var dd = driftData[d2];
      dd.age += dt;
      driftPos[d2 * 3] += dd.vx * dt;
      driftPos[d2 * 3 + 1] += dd.vy * dt;
      driftPos[d2 * 3 + 2] += dd.vz * dt;
      if (dd.age > 9) resetDrift(d2, false);
    }
    driftGeo.attributes.position.needsUpdate = true;

    // Slow continuous turn, like the reference's progress-driven rotation.
    spin += dt * 0.06;
    tree.rotation.y = spin;
    for (var l = 0; l < pointLights.length; l++) {
      pointLights[l].intensity = lightSpec[l].intensity * (0.9 + 0.1 * Math.sin(t * 0.9 + l * 1.7));
    }
    render();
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
    var dt = Math.min(0.05, (now - (loop.last || now)) / 1000);
    loop.last = now;
    animate(now / 1000, dt);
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
