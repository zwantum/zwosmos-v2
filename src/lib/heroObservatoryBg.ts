// @ts-nocheck
import * as THREE from 'three';

export interface HeroBgInstance {
  setMode: (mode: 'dark' | 'light' | 'sepia') => void;
  destroy: () => void;
}

export function mountHeroObservatoryBg(
  host: HTMLElement,
  opts?: { parallax?: boolean; shootingStars?: boolean; telescopes?: boolean; quality?: number; mode?: 'dark' | 'light' | 'sepia' }
): HeroBgInstance | null {

  

  /* Palettes per colour mode. ridges: far → near. */
  var PALETTES = {
    dark: {
      fog: 0x08071a, ridges: [0x1f1b4c, 0x1a1743, 0x15123a, 0x110e30, 0x0c0a26, 0x07061b],
      rims: [0x42e2ff, 0x6fcfff, 0xa2afff, 0xc39cf0, 0xf466b6, 0xf466b6], rimO: [.30, .26, .24, .22, .30, .42],
      mist: 0x3a6fb4, mistO: .18, glow: 0x2a6f8f, glowO: .55,
      neb: [0xf466b6, 0x42e2ff, 0xa2afff, 0x4b2144, 0xf466b6], nebK: 1,
      star: [1, 1, 1], starA: 1, meteor: 0xd8f4ff,
      metal: 0x1d1a44, tube: 0x24205a, accent: 0xa2afff, lens: 0x42e2ff,
      rimA: 0x42e2ff, rimB: 0xf466b6, amb: 0x3a3570, slit: 0xffb870, knoll: 0x040312, knollRim: 0xf466b6,
      obsBody: 0x2c2a5c, obsDome: 0x7072ae, obsTrim: 0x1a1840, warm: 0xffc070, interior: 0x05040c
    },
    light: {   /* dusk: the sky is still dark enough for light hero text */
      fog: 0x3a3a7e, ridges: [0x6d66ac, 0x5c579c, 0x4c488b, 0x3c3977, 0x2c2a62, 0x1d1b4a],
      rims: [0xffd6ae, 0xffc6b2, 0xf7b4ca, 0xe2aae2, 0xc8aaff, 0xaacaff], rimO: [.38, .34, .3, .28, .3, .36],
      mist: 0xffb4a0, mistO: .22, glow: 0xff9c7c, glowO: .6,
      neb: [0xf28ab8, 0x7fd8f0, 0xb8b8ff, 0x9a6ab0, 0xffb0a0], nebK: .55,
      star: [1, 1, 1], starA: .62, meteor: 0xfff2e0,
      metal: 0x2a2860, tube: 0x34307a, accent: 0xd0d6ff, lens: 0x9fe8ff,
      rimA: 0xffc8a0, rimB: 0xf0a0d0, amb: 0x6a68b0, slit: 0xffd08a, knoll: 0x141236, knollRim: 0xffc8a0,
      obsBody: 0x4a4890, obsDome: 0xa2a2d6, obsTrim: 0x2e2c66, warm: 0xffd08a, interior: 0x0c0a22
    },
    sepia: {   /* warm vintage night */
      fog: 0x1c130c, ridges: [0x4d3825, 0x423020, 0x37281b, 0x2c2016, 0x21180f, 0x17100a],
      rims: [0xf0c27a, 0xe8b070, 0xdea068, 0xd49060, 0xd08868, 0xd9788a], rimO: [.30, .28, .26, .24, .28, .36],
      mist: 0xc98a4a, mistO: .17, glow: 0xc98a4a, glowO: .5,
      neb: [0xd98a5a, 0xe0b070, 0xb88a6a, 0x6a3a2a, 0xe8a070], nebK: .85,
      star: [1, .88, .7], starA: .95, meteor: 0xffe6c0,
      metal: 0x2e2218, tube: 0x3a2a1c, accent: 0xe8c08a, lens: 0xf0c27a,
      rimA: 0xf0c27a, rimB: 0xd9788a, amb: 0x5a4030, slit: 0xf0b060, knoll: 0x0d0805, knollRim: 0xf0c27a,
      obsBody: 0x4a3626, obsDome: 0xa0703f, obsTrim: 0x2a1d12, warm: 0xffc070, interior: 0x090503
    }
  };

    function mount(host: HTMLElement, opts: any) {
    opts = Object.assign({ parallax: true, shootingStars: true, telescopes: true, quality: 1, mode: 'dark' }, opts || {});
    if (!host) return null;
    var T = THREE;
    var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    var amp = reduce ? .45 : 1;               /* reduced motion: gentler parallax */
    var renderer;
    try { renderer = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' }); }
    catch (e) { return null; }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25) * opts.quality);
    renderer.setClearColor(0x000000, 0);
    host.appendChild(renderer.domElement);

    var scene = new T.Scene();
    scene.fog = new T.FogExp2(0x08071a, 0.0016);
    var camera = new T.PerspectiveCamera(55, 1, 0.1, 1400);
    var BASE = { x: 0, y: 0.5, z: 14 }, LOOK = new T.Vector3(0, 2.4, 0);
    camera.position.set(BASE.x, BASE.y, BASE.z);

    function rand(a, b) { return a + Math.random() * (b - a); }
    function gauss() { return (Math.random() + Math.random() + Math.random() + Math.random() - 2) / 2; }
    function canvasTex(size, draw) {
      var c = document.createElement('canvas'); c.width = c.height = size;
      draw(c.getContext('2d'), size); var t = new T.CanvasTexture(c); t.needsUpdate = true; return t;
    }
    var layers = [];                          /* { g, fx, fy } — parallax factor per layer */
    function layer(fx, fy) { var g = new T.Group(); scene.add(g); layers.push({ g: g, fx: fx, fy: fy }); return g; }

    /* ── stars (custom twinkle shader) ── */
    var COLORS = [0xeef0f8, 0xeef0f8, 0xcdd2e0, 0x42e2ff, 0xa2afff, 0xf466b6, 0xffd9a8].map(function (c) { return new T.Color(c); });
    var starMats = [];
    function starLayer(parent, count, zMin, zMax, spreadX, yMin, yMax, sMin, sMax, band) {
      var pos = new Float32Array(count * 3), size = new Float32Array(count), phase = new Float32Array(count), tint = new Float32Array(count * 3);
      for (var i = 0; i < count; i++) {
        var x, y;
        if (band) { var u = rand(-1, 1); x = u * spreadX; y = 70 - u * spreadX * 0.32 + gauss() * band; }
        else { x = rand(-spreadX, spreadX); y = rand(yMin, yMax); }
        pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = rand(zMin, zMax);
        size[i] = rand(sMin, sMax) * (Math.random() < 0.04 ? 2.2 : 1);
        phase[i] = Math.random();
        var c = band ? (Math.random() < .5 ? COLORS[4] : COLORS[2]) : COLORS[(Math.random() * COLORS.length) | 0];
        tint[i * 3] = c.r; tint[i * 3 + 1] = c.g; tint[i * 3 + 2] = c.b;
      }
      var g = new T.BufferGeometry();
      g.setAttribute('position', new T.BufferAttribute(pos, 3));
      g.setAttribute('size', new T.BufferAttribute(size, 1));
      g.setAttribute('phase', new T.BufferAttribute(phase, 1));
      g.setAttribute('tint', new T.BufferAttribute(tint, 3));
      var m = new T.ShaderMaterial({
        uniforms: { uTime: { value: 0 }, uPR: { value: renderer.getPixelRatio() }, uAlpha: { value: 1 }, uTint: { value: new T.Vector3(1, 1, 1) } },
        vertexShader: [
          'attribute float size; attribute float phase; attribute vec3 tint;',
          'uniform float uTime; uniform float uPR; varying vec3 vC; varying float vA;',
          'void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); gl_Position = projectionMatrix * mv;',
          ' gl_PointSize = size * uPR * (240.0 / -mv.z);',
          ' vA = 0.55 + 0.45 * sin(uTime * (0.6 + phase * 1.8) + phase * 6.2831); vC = tint; }'
        ].join('\n'),
        fragmentShader: [
          'uniform float uAlpha; uniform vec3 uTint; varying vec3 vC; varying float vA;',
          'void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.0, d); a = pow(a, 1.7);',
          ' gl_FragColor = vec4(vC * uTint, a * vA * uAlpha); }'
        ].join('\n'),
        transparent: true, depthWrite: false, blending: T.AdditiveBlending
      });
      m.userData.a0 = band ? 0.55 : 1;
      starMats.push(m);
      var p = new T.Points(g, m); parent.add(p); return p;
    }
    var narrow = host.clientWidth < 700;
    var Lfar = layer(.15, .08), Lneb = layer(.6, .3), Lmid = layer(.9, .4);
    var skyFar = starLayer(Lfar, narrow ? 2200 : 3800, -320, -200, 540, -40, 320, 2.2, 4.4);
    var milky = starLayer(Lfar, narrow ? 2600 : 5200, -300, -240, 540, 0, 0, 1.4, 2.8, 26);
    var skyMid = starLayer(Lmid, narrow ? 500 : 900, -170, -90, 280, -10, 170, 2.0, 3.8);

    /* ── nebulae ── */
    var cloud = canvasTex(256, function (ctx, s) {
      for (var i = 0; i < 46; i++) {
        var r = rand(s * .08, s * .3), a = rand(0, Math.PI * 2), d = Math.pow(Math.random(), .7) * s * .28;
        var x = s / 2 + Math.cos(a) * d, y = s / 2 + Math.sin(a) * d * .7;
        var g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, 'rgba(255,255,255,' + rand(.05, .12) + ')'); g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = g; ctx.fillRect(0, 0, s, s);
      }
    });
    var nebulae = [];
    [[-120, 120, -230, 230, .7], [140, 90, -250, 260, .55], [20, 170, -280, 300, .5], [-200, 40, -220, 170, .9], [230, 190, -300, 220, .45]]
      .forEach(function (n, i) {
        var m = new T.SpriteMaterial({ map: cloud, transparent: true, opacity: n[4], depthWrite: false, blending: T.AdditiveBlending, rotation: rand(0, 6) });
        var s = new T.Sprite(m); s.position.set(n[0], n[1], n[2]); s.scale.set(n[3], n[3] * .7, 1);
        s.userData = { base: new T.Color(), spin: rand(-.012, .012), o0: n[4], o: n[4], ph: i * 1.3 };
        Lneb.add(s); nebulae.push(s);
      });

    /* ── horizon glow + mist texture ── */
    var bandTex = canvasTex(128, function (ctx, s) {
      var g = ctx.createLinearGradient(0, 0, 0, s); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.65, 'rgba(255,255,255,.6)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, s, s);
    });
    var Lglow = layer(.25, .12);
    var glow = new T.Mesh(new T.PlaneGeometry(900, 70), new T.MeshBasicMaterial({ map: bandTex, transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false }));
    glow.position.set(0, -15, -170); Lglow.add(glow);

    /* ── ridges: five mountain layers + ground, each its own parallax layer with a mist veil ── */
    function ridgeY(x, base, amp, seed, rough) {
      rough = rough || 1;
      /* smooth, rolling profile (low frequencies only) */
      return base + amp * (Math.sin(x * .045 + seed) * .6 + Math.sin(x * .11 + seed * 2.1) * .28 + Math.sin(x * .23 + seed * 3.7) * .12);
    }
    var RIDGES = [  /* z, base, amp, seed, half-width, roughness, parallax fx, fy */
      [-140, -17.4, 8.0, 1.7, 460, 1.4, .35, .14],
      [-95, -17.0, 5.0, 3.1, 330, 1.2, .7, .26],
      [-60, -15.0, 3.5, 4.2, 240, 1.0, 1.2, .4],
      [-32, -11.6, 2.4, 5.6, 160, .9, 1.8, .55],
      [-16, -8.6, 1.6, 7.3, 110, .8, 2.5, .72],
      [0, -3.9, .35, 2.6, 75, .5, 3.2, .92]
    ];
    var ridgeParts = [];
    RIDGES.forEach(function (R, i) {
      var g = layer(R[6], R[7]);
      var sh = new T.Shape(), w = R[4], step = w / 160, pts = [];
      sh.moveTo(-w, R[1] - 70);
      for (var x = -w; x <= w + .01; x += step) { var y = ridgeY(x, R[1], R[2], R[3], R[5]); sh.lineTo(x, y); pts.push(new T.Vector3(x, y + .02, R[0] + .01)); }
      sh.lineTo(w, R[1] - 70); sh.lineTo(-w, R[1] - 70);
      var mat = new T.MeshBasicMaterial({ fog: false });
      var mesh = new T.Mesh(new T.ShapeGeometry(sh), mat); mesh.position.z = R[0]; g.add(mesh);
      var rimMat = new T.LineBasicMaterial({ transparent: true, fog: false });
      g.add(new T.Line(new T.BufferGeometry().setFromPoints(pts), rimMat));
      var mistMat = null;
      if (i < RIDGES.length - 1) {   /* mist veil at the foot of each ridge, in front of it */
        mistMat = new T.MeshBasicMaterial({ map: bandTex, transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false });
        var mist = new T.Mesh(new T.PlaneGeometry(w * 2, R[2] * 2.4 + 5), mistMat);
        mist.position.set(0, R[1] - R[2] * .2, R[0] + .6); g.add(mist);
      }
      ridgeParts.push({ mat: mat, rim: rimMat, mist: mistMat, g: g, R: R });
    });
    var GROUND = RIDGES[5];
    function groundY(x) { return ridgeY(x, GROUND[1], GROUND[2], GROUND[3], GROUND[5]); }


    /* ── telescope layer: own knolls in the foreground, strongest parallax ── */
    var Lscope = layer(4.4, 1.3);
    var scopes = [], knollMats = [], knollRims = [];
    var metal = new T.MeshStandardMaterial({ metalness: .75, roughness: .35 });
    var tubeMat = new T.MeshStandardMaterial({ metalness: .6, roughness: .3 });
    var accent = new T.MeshStandardMaterial({ metalness: .9, roughness: .25, emissiveIntensity: .6 });
    var lensMat = new T.MeshBasicMaterial({ transparent: true, opacity: .45 });
    var dewMat = new T.MeshStandardMaterial({ metalness: .5, roughness: .5, side: T.DoubleSide });
    if (opts.telescopes) {
      var up = new T.Vector3(0, 1, 0);
      var rod = function (a, b, r0, r1, mat) {
        var dir = new T.Vector3().subVectors(b, a), len = dir.length();
        var m = new T.Mesh(new T.CylinderGeometry(r1, r0, len, 10), mat);
        m.position.copy(a).addScaledVector(dir, .5); m.quaternion.setFromUnitVectors(up, dir.normalize()); return m;
      };
      var telescope = function () {
        var g = new T.Group(), top = new T.Vector3(0, 3, 0);
        for (var i = 0; i < 3; i++) {
          var a = i * 2.094 + .4, foot = new T.Vector3(Math.cos(a) * 1.3, 0, Math.sin(a) * 1.3);
          g.add(rod(foot, top, .065, .045, metal));
          g.add(rod(new T.Vector3(Math.cos(a) * .55, 1.75, Math.sin(a) * .55), new T.Vector3(0, 1.65, 0), .02, .02, metal));
        }
        var tray = new T.Mesh(new T.CylinderGeometry(.5, .5, .05, 3), metal); tray.position.y = 1.65; g.add(tray);
        var head = new T.Mesh(new T.CylinderGeometry(.22, .28, .4, 18), metal); head.position.y = 3.15; g.add(head);
        var pivot = new T.Group(); pivot.position.set(0, 3.5, 0); g.add(pivot);
        var tube = new T.Mesh(new T.CylinderGeometry(.3, .3, 3.8, 40), tubeMat); tube.position.y = .7; pivot.add(tube);
        var dew = new T.Mesh(new T.CylinderGeometry(.35, .35, .8, 40, 1, true), dewMat); dew.position.y = 3.0; pivot.add(dew);
        var lens = new T.Mesh(new T.CircleGeometry(.29, 40), lensMat); lens.position.y = 2.62; lens.rotation.x = -Math.PI / 2; pivot.add(lens);
        [-0.6, 1.5].forEach(function (y) { var r = new T.Mesh(new T.TorusGeometry(.32, .035, 10, 40), accent); r.position.y = y; r.rotation.x = Math.PI / 2; pivot.add(r); });
        var finder = new T.Mesh(new T.CylinderGeometry(.07, .07, 1.0, 16), tubeMat); finder.position.set(.44, 1.6, 0); pivot.add(finder);
        var fb = new T.Mesh(new T.BoxGeometry(.18, .1, .1), metal); fb.position.set(.34, 1.35, 0); pivot.add(fb);
        var foc = new T.Mesh(new T.CylinderGeometry(.11, .11, .45, 16), metal); foc.position.y = -1.42; pivot.add(foc);
        var eye = new T.Mesh(new T.CylinderGeometry(.065, .065, .38, 12), accent); eye.rotation.z = Math.PI / 2; eye.position.set(.28, -1.3, 0); pivot.add(eye);
        var bar = new T.Mesh(new T.CylinderGeometry(.035, .035, 1.6, 10), metal); bar.rotation.z = Math.PI / 2; bar.position.set(-.85, -.1, 0); pivot.add(bar);
        var wt = new T.Mesh(new T.CylinderGeometry(.22, .22, .32, 20), metal); wt.rotation.z = Math.PI / 2; wt.position.set(-1.45, -.1, 0); pivot.add(wt);
        return { g: g, pivot: pivot };
      };
      var knoll = function () {   /* a small rise the telescope stands on */
        var sh = new T.Shape(), pts = [], W = 7.5;
        sh.moveTo(-W, -14);
        for (var x = -W; x <= W + .01; x += .25) {
          var k = 1 - Math.pow(x / W, 2), y = .95 * Math.pow(Math.max(k, 0), .7) - .15 + Math.sin(x * 1.7) * .05;
          sh.lineTo(x, y); pts.push(new T.Vector3(x, y + .02, .01));
        }
        sh.lineTo(W, -14); sh.lineTo(-W, -14);
        var km = new T.MeshBasicMaterial({ fog: false }); knollMats.push(km);
        var kr = new T.LineBasicMaterial({ transparent: true, opacity: .4, fog: false }); knollRims.push(kr);
        var grp = new T.Group();
        grp.add(new T.Mesh(new T.ShapeGeometry(sh), km));
        grp.add(new T.Line(new T.BufferGeometry().setFromPoints(pts), kr));
        return grp;
      };
      [[-.72, .5, 1]].forEach(function (cfg) {
        var holder = new T.Group(), k = knoll(), t = telescope();
        t.base = cfg[0]; t.g.rotation.y = cfg[1]; t.g.position.y = .78; t.size = cfg[2];
        holder.add(k); holder.add(t.g); Lscope.add(holder);
        t.holder = holder; scopes.push(t);
      });
    }

    /* ── observatory (right): base with panels, door + lamp, catwalk, ribbed dome with open slit and telescope ── */
    var obsBody = new T.MeshStandardMaterial({ metalness: .55, roughness: .45 });
    var obsDome = new T.MeshStandardMaterial({ metalness: .85, roughness: .26 });
    var obsTrim = new T.MeshStandardMaterial({ metalness: .6, roughness: .4 });
    var interiorMat = new T.MeshBasicMaterial({ side: T.DoubleSide });
    var warmMat = new T.MeshBasicMaterial({ });
    var slitMat = new T.MeshBasicMaterial({ transparent: true, opacity: .7, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending });
    var haloTex = canvasTex(64, function (ctx, s) { var g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.25, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, s, s); });
    var haloMats = [];
    function halo(parent, x, y, z, s) { var m = new T.SpriteMaterial({ map: haloTex, transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: .8 }); haloMats.push(m); var sp = new T.Sprite(m); sp.position.set(x, y, z); sp.scale.set(s, s, 1); parent.add(sp); return sp; }
    function strip(r, w, xo, thetaMax, mat) {   /* constant-width band along the dome meridian, facing +z */
      var segs = 48, pos = [], idx = [];
      for (var i = 0; i <= segs; i++) {
        var th = i / segs * thetaMax;
        [-1, 1].forEach(function (sd) { var x = xo + sd * w / 2, rr = Math.sqrt(Math.max(r * r - x * x, 0)); pos.push(x, rr * Math.cos(th), rr * Math.sin(th)); });
      }
      for (var j = 0; j < segs; j++) { var a = j * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
      var g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
      return new T.Mesh(g, mat);
    }
    var obs = null;
    function observatory() {
      var g = new T.Group(), R = 2.2;
      var plinth = new T.Mesh(new T.CylinderGeometry(R * 1.12, R * 1.18, .32, 64), obsTrim); plinth.position.y = .16; g.add(plinth);
      var base = new T.Mesh(new T.CylinderGeometry(R, R * 1.03, 2.4, 64), obsBody); base.position.y = 1.5; g.add(base);
      for (var i = 0; i < 18; i++) { var a = i / 18 * Math.PI * 2; var s = new T.Mesh(new T.BoxGeometry(.035, 2.3, .035), obsTrim); s.position.set(Math.cos(a) * R * 1.012, 1.5, Math.sin(a) * R * 1.012); g.add(s); }
      [1.0, 2.0].forEach(function (y) { var b = new T.Mesh(new T.TorusGeometry(R * 1.012, .022, 6, 72), obsTrim); b.rotation.x = Math.PI / 2; b.position.y = y; g.add(b); });
      /* door with a warm gap of light, lamp above, one lit window */
      var door = new T.Mesh(new T.BoxGeometry(.78, 1.5, .12), obsTrim); door.position.set(0, 1.07, R + .02); g.add(door);
      var gap = new T.Mesh(new T.PlaneGeometry(.05, 1.38), warmMat); gap.position.set(.27, 1.07, R + .09); g.add(gap);
      var lamp = new T.Mesh(new T.SphereGeometry(.07, 12, 8), warmMat); lamp.position.set(0, 2.02, R + .12); g.add(lamp);
      halo(g, 0, 2.02, R + .2, 1.1);
      var wa = -.95, win = new T.Mesh(new T.PlaneGeometry(.38, .26), warmMat);
      win.position.set(Math.sin(wa) * (R + .03), 1.95, Math.cos(wa) * (R + .03)); win.rotation.y = wa; g.add(win);
      halo(g, Math.sin(wa) * (R + .15), 1.95, Math.cos(wa) * (R + .15), .7);
      /* catwalk deck + railing */
      var deck = new T.Mesh(new T.CylinderGeometry(R * 1.24, R * 1.24, .08, 72), obsTrim); deck.position.y = 2.72; g.add(deck);
      var rail = new T.Mesh(new T.TorusGeometry(R * 1.22, .02, 6, 72), obsTrim); rail.rotation.x = Math.PI / 2; rail.position.y = 3.18; g.add(rail);
      for (var p = 0; p < 24; p++) { var pa = p / 24 * Math.PI * 2; var post = new T.Mesh(new T.CylinderGeometry(.015, .015, .46, 6), obsTrim); post.position.set(Math.cos(pa) * R * 1.22, 2.95, Math.sin(pa) * R * 1.22); g.add(post); }
      /* antenna on the deck */
      var mast = new T.Mesh(new T.CylinderGeometry(.025, .03, 1.7, 8), obsTrim); mast.position.set(-R * 1.05, 3.6, -R * .45); g.add(mast);
      var dish = new T.Mesh(new T.SphereGeometry(.26, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2.6), obsDome); dish.material = obsDome; dish.position.set(-R * 1.05, 4.45, -R * .45); dish.rotation.set(-1.9, 0, .5); g.add(dish);
      var tipLight = new T.Mesh(new T.SphereGeometry(.045, 8, 6), new T.MeshBasicMaterial({ color: 0xff4d6d })); tipLight.position.set(-R * 1.05, 4.48, -R * .45); g.add(tipLight);
      var tipHalo = halo(g, -R * 1.05, 4.48, -R * .45, .5); haloMats.pop(); tipHalo.material.color.set(0xff4d6d);
      /* dome: shell, ribs, open slit with glow, slid-back shutter, telescope peeking out */
      var dome = new T.Group(); dome.position.y = 2.76; g.add(dome);
      dome.add(new T.Mesh(new T.SphereGeometry(R * 1.02, 72, 36, 0, Math.PI * 2, 0, Math.PI / 2), obsDome));
      for (var k = 0; k < 8; k++) { var rib = new T.Mesh(new T.TorusGeometry(R * 1.03, .02, 6, 64, Math.PI), obsTrim); rib.rotation.y = k / 8 * Math.PI + Math.PI / 16; dome.add(rib); }
      var ringBase = new T.Mesh(new T.TorusGeometry(R * 1.03, .04, 8, 72), obsTrim); ringBase.rotation.x = Math.PI / 2; dome.add(ringBase);
      dome.add(strip(R * 1.04, .5, 0, 1.52, interiorMat));
      dome.add(strip(R * 1.045, .2, 0, 1.48, slitMat));
      dome.add(strip(R * 1.05, .05, -.27, 1.52, obsTrim));
      dome.add(strip(R * 1.05, .05, .27, 1.52, obsTrim));
      var shutter = strip(R * 1.07, .56, 0, 1.3, obsDome); shutter.rotation.y = .5; dome.add(shutter);
      var tp = new T.Group(); tp.position.set(0, .25, 0); tp.rotation.x = .8; dome.add(tp);
      var otube = new T.Mesh(new T.CylinderGeometry(.24, .24, 2.6, 28), tubeMat); otube.position.y = 1.25; tp.add(otube);
      var oring = new T.Mesh(new T.TorusGeometry(.25, .03, 8, 28), accent); oring.rotation.x = Math.PI / 2; oring.position.y = 2.3; tp.add(oring);
      var olens = new T.Mesh(new T.CircleGeometry(.22, 28), lensMat); olens.rotation.x = -Math.PI / 2; olens.position.y = 2.56; tp.add(olens);
      return { g: g, dome: dome, tipHalo: tipHalo };
    }
    if (opts.telescopes) {
      var oh = new T.Group(); oh.add(knoll()); obs = observatory(); obs.g.position.y = .74; obs.g.rotation.y = -.38; oh.add(obs.g);
      Lscope.add(oh); obs.holder = oh;
    }

    /* ── lights ── */
    var ambient = new T.AmbientLight(0x3a3570, .55); scene.add(ambient);
    scene.add(new T.HemisphereLight(0x5a5ac8, 0x08071a, .45));
    var rimC = new T.DirectionalLight(0x42e2ff, 1.4); rimC.position.set(-8, 9, -12); scene.add(rimC);
    var rimP = new T.DirectionalLight(0xf466b6, 1.0); rimP.position.set(10, 6, -8); scene.add(rimP);
    var key = new T.DirectionalLight(0xa2afff, .55); key.position.set(-2, 5, 14); scene.add(key);

    /* ── shooting stars ── */
    var streakTex = canvasTex(256, function (ctx, s) {
      var g = ctx.createLinearGradient(0, 0, s, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.7, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,1)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(0, s * .5); ctx.lineTo(s, s * .36); ctx.lineTo(s, s * .64); ctx.closePath(); ctx.fill();
    });
    var meteors = [], Lmet = layer(.5, .2);
    for (var mi = 0; mi < 6; mi++) {
      var mm = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: streakTex, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending, fog: false }));
      var hd = new T.Sprite(new T.SpriteMaterial({ map: haloTex, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending, fog: false }));
      mm.visible = hd.visible = false; Lmet.add(mm); Lmet.add(hd); meteors.push({ m: mm, head: hd, t: 0, life: 1, v: new T.Vector3(), dir: new T.Vector3(), len: 1 });
    }
    var nextMeteor = 1.2;
    function spawnMeteor() {
      var m = meteors.find(function (x) { return !x.m.visible; }); if (!m) return;
      var deg = Math.random() < .5 ? rand(200, 232) : rand(-52, -20), ang = deg * Math.PI / 180;
      var dir = new T.Vector3(Math.cos(ang), Math.sin(ang), 0);
      m.dir.copy(dir); m.v.copy(dir).multiplyScalar(rand(60, 120));
      m.m.position.set(rand(-110, 110), rand(15, 80), rand(-150, -60)); m.m.rotation.z = Math.atan2(dir.y, dir.x);
      m.len = rand(12, 26); m.m.scale.set(m.len, rand(.7, 1.1), 1); m.head.scale.set(2.4, 2.4, 1);
      m.t = 0; m.life = rand(.6, 1.2); m.m.visible = m.head.visible = true;
    }

    /* ── colour modes ── */
    function setMode(name) {
      var p = PALETTES[name] || PALETTES.dark;
      scene.fog.color.set(p.fog);
      ridgeParts.forEach(function (r, i) {
        r.mat.color.set(p.ridges[i]); r.rim.color.set(p.rims[i]); r.rim.opacity = p.rimO[i];
        if (r.mist) { r.mist.color.set(p.mist); r.mist.opacity = p.mistO * (1 - i * .12); }
      });
      glow.material.color.set(p.glow); glow.material.opacity = p.glowO;
      nebulae.forEach(function (n, i) { n.userData.base.set(p.neb[i]); n.material.color.set(p.neb[i]); n.userData.o = n.userData.o0 * p.nebK; });
      starMats.forEach(function (m) { m.uniforms.uTint.value.set(p.star[0], p.star[1], p.star[2]); m.uniforms.uAlpha.value = m.userData.a0 * p.starA; });
      meteors.forEach(function (m) { m.m.material.color.set(p.meteor); m.head.material.color.set(p.meteor); });
      metal.color.set(p.metal); tubeMat.color.set(p.tube); dewMat.color.set(p.metal);
      accent.color.set(p.accent); accent.emissive.set(p.metal); lensMat.color.set(p.lens);
      slitMat.color.set(p.slit);
      obsBody.color.set(p.obsBody); obsDome.color.set(p.obsDome); obsTrim.color.set(p.obsTrim);
      interiorMat.color.set(p.interior); warmMat.color.set(p.warm); haloMats.forEach(function (m) { m.color.set(p.warm); });
      knollMats.forEach(function (m) { m.color.set(p.knoll); }); knollRims.forEach(function (m) { m.color.set(p.knollRim); });
      rimC.color.set(p.rimA); rimP.color.set(p.rimB); ambient.color.set(p.amb);
      if (!running) render(clock.elapsedTime);
    }

    /* ── layout ── */
    var W = 1, H = 1, mouse = { x: 0, y: 0 }, cur = { x: 0, y: 0 }, scrollK = 0;
    function halfWidthAt(z) { return Math.tan(camera.fov * Math.PI / 360) * (BASE.z - z) * camera.aspect; }
    function placeScopes() {
      if (!scopes.length) return;
      var hw = halfWidthAt(3), A = scopes[0], B = obs;
      if (hw > 5.2) {
        var sm = Math.min(.8, Math.max(.6, hw / 11));
        var xa = -Math.min(10, hw * .8), xb = Math.min(10, hw * .8);
        A.holder.position.set(xa, groundY(xa) + .1, 3); A.holder.scale.setScalar(sm);
        B.holder.position.set(xb, groundY(xb) + .05, 1.2); B.holder.scale.setScalar(sm * .85);
        B.holder.visible = true;
      } else {
        var xm = -hw * .74;
        A.holder.position.set(xm, groundY(xm) + .1, 3); A.holder.scale.setScalar(.5);
        B.holder.visible = false;
      }
    }
    function resize() {
      W = host.clientWidth || 1; H = host.clientHeight || 1;
      renderer.setSize(W, H, false); camera.aspect = W / H; camera.updateProjectionMatrix();
      starMats.forEach(function (m) { m.uniforms.uPR.value = renderer.getPixelRatio(); });
      placeScopes();
      if (!running) render(clock.elapsedTime);
    }
    if (opts.parallax) {
      addEventListener('pointermove', function (e) { mouse.x = (e.clientX / innerWidth) * 2 - 1; mouse.y = (e.clientY / innerHeight) * 2 - 1; }, { passive: true });
      addEventListener('scroll', function () { scrollK = Math.min(1, Math.max(0, scrollY / Math.max(1, H))); }, { passive: true });
    }

    /* ── render loop ── */
    var clock = new T.Clock(false), running = false, visible = true;
    function render(t) {
      cur.x += (mouse.x - cur.x) * .045; cur.y += (mouse.y - cur.y) * .045;
      var px = (cur.x + Math.sin(t * .07) * .35) * amp, py = (cur.y + Math.sin(t * .05) * .15) * amp;
      /* each layer slides by its own factor: far layers barely, telescopes most */
      for (var i = 0; i < layers.length; i++) {
        var L = layers[i];
        L.g.position.x = -px * L.fx;
        L.g.position.y = py * L.fy - scrollK * L.fy * 2.2 * amp;
      }
      camera.position.x = BASE.x + px * 1.2;
      camera.position.y = BASE.y - py * .5 - scrollK * 1.6 * amp;
      LOOK.x = px * -.4; LOOK.y = 2.4 - scrollK * 1.0 * amp;
      camera.lookAt(LOOK);
      starMats.forEach(function (m) { m.uniforms.uTime.value = t; });
      skyFar.rotation.z = t * .0035; milky.rotation.z = t * .0035; skyMid.rotation.z = t * .005;
      nebulae.forEach(function (n) {
        n.material.rotation += n.userData.spin * .016;
        n.material.opacity = n.userData.o * (.82 + .18 * Math.sin(t * .25 + n.userData.ph));
        var hsl = {}; n.userData.base.getHSL(hsl);
        n.material.color.setHSL((hsl.h + Math.sin(t * .05 + n.userData.ph) * .04 + 1) % 1, hsl.s, hsl.l);
      });
      scopes.forEach(function (s, i) { s.pivot.rotation.z = s.base + Math.sin(t * .18 + i * 2) * .06; s.pivot.rotation.x = Math.sin(t * .11 + i) * .05; });
      slitMat.opacity = .5 + .25 * Math.sin(t * .8);
      if (obs) {
        obs.dome.rotation.y = -.15 + Math.sin(t * .1) * .22;            /* dome slowly tracks across the sky */
        obs.tipHalo.material.opacity = (Math.sin(t * 3) > .6) ? .9 : .15; /* blinking aviation light */
      }
      renderer.render(scene, camera);
    }
    function frame() {
      if (!running) return;
      var dt = Math.min(clock.getDelta(), .05), t = clock.elapsedTime;
      if (opts.shootingStars) {
        nextMeteor -= dt;
        if (nextMeteor <= 0) { spawnMeteor(); if (Math.random() < .25) setTimeout(spawnMeteor, rand(150, 600)); nextMeteor = rand(.8, 3.2); }
        meteors.forEach(function (m) {
          if (!m.m.visible) return; m.t += dt; var k = m.t / m.life;
          m.m.position.addScaledVector(m.v, dt);
          m.head.position.copy(m.m.position).addScaledVector(m.dir, m.len / 2);
          var o = k < .15 ? k / .15 : Math.max(0, 1 - (k - .15) / .85);
          m.m.material.opacity = o; m.head.material.opacity = o * .9;
          if (k >= 1) m.m.visible = m.head.visible = false;
        });
      }
      render(t);
      requestAnimationFrame(frame);
    }
    function start() { if (running) return; running = true; if (!clock.running) clock.start(); clock.getDelta(); requestAnimationFrame(frame); }
    function stop() { running = false; }

    setMode(opts.mode);
    var ro = new ResizeObserver(resize); ro.observe(host); resize();
    var io = new IntersectionObserver(function (es) { visible = es[0].isIntersecting; visible && !document.hidden ? start() : stop(); }, { threshold: 0 });
    io.observe(host);
    document.addEventListener('visibilitychange', function () { visible && !document.hidden ? start() : stop(); });
    requestAnimationFrame(function () { requestAnimationFrame(function () { host.classList.add('is-live'); }); });
    return {
      setMode: setMode, stop: stop, start: start,
      destroy: function () { stop(); ro.disconnect(); io.disconnect(); renderer.dispose(); host.removeChild(renderer.domElement); }
    };
  }
  return mount(host, opts);
}
