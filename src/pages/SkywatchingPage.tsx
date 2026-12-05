import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import Header from '../components/layout/Header';
import Footer from '../components/layout/Footer';
import { useTheme } from '../contexts/ThemeContext';
import { useSEO } from '../lib/seoService';
import { getSkywatchIndex, normalizeWeekKey } from '../lib/skywatchService';
import './SkywatchingPage.css';

export const SkywatchingPage: React.FC = () => {
  const { theme } = useTheme();
  const rootRef = useRef<HTMLDivElement | null>(null);

  useSEO({
    title: 'Zwosmos Skywatch · Weekly Night Sky Guide for India',
    description:
      'Zwosmos Skywatch is a free weekly night sky guide for India: meteor showers, planets, Moon phases, comets and deep-sky targets, with viewing times in IST and where in India to look.',
    type: 'website'
  });

  // Sync app theme (dark / light / sepia) to data-mode so skywatching.html CSS & Three.js sky react identically
  useEffect(() => {
    document.documentElement.dataset.mode = theme;
  }, [theme]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    let destroyed = false;
    const cleanups: Array<() => void> = [];
    const on = (
      target: EventTarget,
      type: string,
      listener: EventListenerOrEventListenerObject,
      options?: boolean | AddEventListenerOptions
    ) => {
      target.addEventListener(type, listener, options);
      cleanups.push(() => target.removeEventListener(type, listener, options));
    };

    /* ---------- config ---------- */
    const WEEK_URL = (slug: string) => `/skywatching/${encodeURIComponent(normalizeWeekKey(slug))}`;
    const IMG_URL = (id: string) => `/images/${id}.webp`;
    const PAGE_SIZE = 12;
    const PREVIEW = (() => {
      try {
        return /[?&]preview\b/.test(location.search);
      } catch {
        return false;
      }
    })();

    /* ---------- helpers ---------- */
    const $ = <T extends Element = HTMLElement>(s: string) => root.querySelector(s) as T | null;
    const esc = (s: unknown) =>
      String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] || c));
    const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const pd = (d: string) => {
      const [y, m, dd] = d.split('-').map(Number);
      return { y, m, d: dd };
    };
    const todayIST = () => new Date(Date.now() + 19800000).toISOString().slice(0, 10);
    const range = (a: string, b: string) => {
      const s = pd(a);
      const e = pd(b);
      return s.y !== e.y
        ? `${s.d} ${MON[s.m - 1]} ${s.y} – ${e.d} ${MON[e.m - 1]} ${e.y}`
        : s.m === e.m
          ? `${s.d}–${e.d} ${MON[e.m - 1]} ${e.y}`
          : `${s.d} ${MON[s.m - 1]} – ${e.d} ${MON[e.m - 1]} ${e.y}`;
    };
    function moonPath(f: number, wax: boolean, cx: number, cy: number, r: number) {
      if (f >= 0.995) return `M${cx},${cy - r}A${r},${r} 0 1 1 ${cx},${cy + r}A${r},${r} 0 1 1 ${cx},${cy - r}Z`;
      if (f <= 0.005) return '';
      const rx = Math.abs(1 - 2 * f) * r;
      const cres = f < 0.5;
      const s1 = wax ? 1 : 0;
      const s2 = wax ? (cres ? 0 : 1) : cres ? 1 : 0;
      return `M${cx},${cy - r}A${r},${r} 0 0 ${s1} ${cx},${cy + r}A${rx},${r} 0 0 ${s2} ${cx},${cy - r}Z`;
    }
    const rad = Math.PI / 180;
    const dJ = (ms: number) => ms / 864e5 - 10957.5;
    function moonAt(ms: number) {
      const d = dJ(ms);
      const g = (357.529 + 0.98560028 * d) * rad;
      const sl = 280.459 + 0.98564736 * d + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g);
      const M = (134.963 + 13.064993 * d) * rad;
      const F = (93.272 + 13.22935 * d) * rad;
      const D2 = (297.85 + 12.190749 * d) * rad * 2;
      const ml =
        218.316 +
        13.176396 * d +
        6.289 * Math.sin(M) +
        1.274 * Math.sin(D2 - M) +
        0.658 * Math.sin(D2) +
        0.214 * Math.sin(2 * M) -
        0.186 * Math.sin(g) -
        0.114 * Math.sin(2 * F);
      const mb = 5.128 * Math.sin(F);
      const dl = ((ml - sl) % 360 + 360) % 360;
      const el = Math.acos(Math.cos(dl * rad) * Math.cos(mb * rad));
      return { f: (1 - Math.cos(el)) / 2, wax: dl < 180 };
    }
    const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;

    /* ---------- starfield ---------- */
    const cv = $<HTMLCanvasElement>('#sky');
    const cx2d = cv ? cv.getContext('2d') : null;
    let stars: Array<{ x: number; y: number; r: number; b: number; p: number; s: number; big: boolean }> = [];
    let SC = '255,255,255';
    let SA = 1;
    const still = RM;

    function drawStarfield(t: number) {
      if (!cx2d) return;
      cx2d.clearRect(0, 0, innerWidth, innerHeight);
      for (const s of stars) {
        const w = 0.5 + 0.5 * Math.sin(s.p + t * 0.001 * s.s);
        const k = Math.pow(w, 2.2);
        const a = s.b * (0.08 + 0.92 * k) * SA;
        if (s.big) {
          const R = s.r * 5;
          const g = cx2d.createRadialGradient(s.x, s.y, 0, s.x, s.y, R);
          g.addColorStop(0, `rgba(${SC},${(a * 0.35).toFixed(3)})`);
          g.addColorStop(1, `rgba(${SC},0)`);
          cx2d.fillStyle = g;
          cx2d.beginPath();
          cx2d.arc(s.x, s.y, R, 0, 6.283);
          cx2d.fill();
        }
        cx2d.fillStyle = `rgba(${SC},${a.toFixed(3)})`;
        cx2d.beginPath();
        cx2d.arc(s.x, s.y, s.r * (0.75 + 0.4 * k), 0, 6.283);
        cx2d.fill();
      }
    }

    function starCol() {
      const cs = getComputedStyle(document.documentElement);
      SC = cs.getPropertyValue('--star').trim() || '255,255,255';
      SA = parseFloat(cs.getPropertyValue('--stara')) || 1;
      if (still) drawStarfield(0);
    }

    function sizeStarfield() {
      if (!cv || !cx2d) return;
      const dpr = Math.min(devicePixelRatio || 1, 2);
      cv.width = innerWidth * dpr;
      cv.height = innerHeight * dpr;
      cx2d.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = Math.round((innerWidth * innerHeight) / 4800);
      stars = Array.from({ length: n }, () => {
        const big = Math.random() < 0.07;
        return {
          x: Math.random() * innerWidth,
          y: Math.random() * innerHeight,
          r: big ? 1.3 + Math.random() * 0.9 : Math.random() * 1.05 + 0.25,
          b: big ? 1 : 0.45 + Math.random() * 0.55,
          p: Math.random() * 6.283,
          s: 0.7 + Math.random() * 2.6,
          big
        };
      });
      if (still) drawStarfield(0);
    }

    let starRaf = 0;
    const starLoop = (t: number) => {
      if (destroyed) return;
      if (!document.hidden) drawStarfield(t);
      starRaf = requestAnimationFrame(starLoop);
    };
    on(window, 'resize', sizeStarfield);
    starCol();
    sizeStarfield();
    starRaf = requestAnimationFrame(starLoop);
    cleanups.push(() => cancelAnimationFrame(starRaf));

    /* ---------- real sky: Sun & Moon ---------- */
    const LOC = { name: 'Nagpur', country: 'India', lat: 21.15, lon: 79.09, tz: 'Asia/Kolkata' };
    const NOW = () => (window as any).__skyTime || Date.now();
    function eclSun(d: number) {
      const g = (357.529 + 0.98560028 * d) * rad;
      const q = 280.459 + 0.98564736 * d;
      return { lon: q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g), lat: 0 };
    }
    function eclMoon(d: number) {
      const L = 218.316 + 13.176396 * d;
      const M = (134.963 + 13.064993 * d) * rad;
      const F = (93.272 + 13.22935 * d) * rad;
      const D2 = (297.85 + 12.190749 * d) * rad * 2;
      const Ms = (357.529 + 0.98560028 * d) * rad;
      return {
        lon:
          L +
          6.289 * Math.sin(M) +
          1.274 * Math.sin(D2 - M) +
          0.658 * Math.sin(D2) +
          0.214 * Math.sin(2 * M) -
          0.186 * Math.sin(Ms) -
          0.114 * Math.sin(2 * F),
        lat: 5.128 * Math.sin(F)
      };
    }
    function horiz(o: { lon: number; lat: number }, d: number) {
      const e = (23.439 - 4e-7 * d) * rad;
      const l = o.lon * rad;
      const b = o.lat * rad;
      const x = Math.cos(b) * Math.cos(l);
      const y = Math.cos(b) * Math.sin(l) * Math.cos(e) - Math.sin(b) * Math.sin(e);
      const z = Math.cos(b) * Math.sin(l) * Math.sin(e) + Math.sin(b) * Math.cos(e);
      const ra = Math.atan2(y, x);
      const dec = Math.asin(z);
      const H = (280.46061837 + 360.98564736629 * d + LOC.lon) * rad - ra;
      const p = LOC.lat * rad;
      const alt = Math.asin(Math.sin(p) * Math.sin(dec) + Math.cos(p) * Math.cos(dec) * Math.cos(H));
      const az = Math.atan2(-Math.cos(dec) * Math.sin(H), Math.sin(dec) * Math.cos(p) - Math.cos(dec) * Math.cos(H) * Math.sin(p));
      return { alt: alt / rad, az: (az / rad + 360) % 360 };
    }
    const sunH = (ms: number) => {
      const d = dJ(ms);
      return horiz(eclSun(d), d);
    };
    const moonH = (ms: number) => {
      const d = dJ(ms);
      return horiz(eclMoon(d), d);
    };
    function nextCross(fn: (ms: number) => { alt: number; az: number }, ms: number, lv: number, up: boolean) {
      let a = fn(ms).alt - lv;
      for (let i = 1; i <= 150; i++) {
        const t = ms + i * 6e5;
        const b = fn(t).alt - lv;
        if (up ? a < 0 && b >= 0 : a >= 0 && b < 0) return t - 6e5 + 6e5 * (a / (a - b));
        a = b;
      }
      return null;
    }
    const C16 = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
    const c16 = (az: number) => C16[Math.round(az / 22.5) % 16];
    const TZC: { f: Intl.DateTimeFormat | null; tz: string | null } = { f: null, tz: null };
    function tzOff(ms: number) {
      const tz = LOC.tz || 'Asia/Kolkata';
      if (tz === 'Asia/Kolkata') return 19800000;
      try {
        if (TZC.tz !== tz || !TZC.f) {
          TZC.f = new Intl.DateTimeFormat('en-US', {
            timeZone: tz,
            hourCycle: 'h23',
            year: 'numeric',
            month: 'numeric',
            day: 'numeric',
            hour: 'numeric',
            minute: 'numeric',
            second: 'numeric'
          });
          TZC.tz = tz;
        }
        const p = TZC.f.formatToParts(new Date(ms));
        const g = (t: string) => +(p.find((x) => x.type === t)?.value || 0);
        return Date.UTC(g('year'), g('month') - 1, g('day'), g('hour') % 24, g('minute'), g('second')) - Math.floor(ms / 1000) * 1000;
      } catch {
        return 19800000;
      }
    }
    const hhmm = (ms: number) => new Date(ms + tzOff(ms)).toISOString().slice(11, 16);
    function tzAbbr() {
      const tz = LOC.tz || 'Asia/Kolkata';
      if (tz === 'Asia/Kolkata') return 'IST';
      let first = '';
      for (const lc of ['en-US', 'en-GB', 'en-AU', 'en-NZ', 'en-CA', 'en-ZA', 'en-IN']) {
        try {
          const v =
            new Intl.DateTimeFormat(lc, { timeZone: tz, timeZoneName: 'short' })
              .formatToParts(new Date())
              .find((x) => x.type === 'timeZoneName')?.value || '';
          if (!first) first = v;
          if (!/^(GMT|UTC)[+-−]/.test(v)) return v;
        } catch { }
      }
      return first;
    }
    const localParts = (ms: number) => {
      const d = new Date(ms + tzOff(ms));
      return { y: d.getUTCFullYear(), m: d.getUTCMonth(), d: d.getUTCDate(), h: d.getUTCHours(), mi: d.getUTCMinutes() };
    };
    const localAt = (y: number, m: number, d: number, h: number) => {
      const g = Date.UTC(y, m, d, h);
      const t = g - tzOff(g);
      return g - tzOff(t);
    };
    const phName = (f: number, wax: boolean) =>
      f < 0.03
        ? 'New Moon'
        : f > 0.97
          ? 'Full Moon'
          : Math.abs(f - 0.5) < 0.04
            ? wax
              ? 'First quarter'
              : 'Last quarter'
            : (wax ? 'Waxing ' : 'Waning ') + (f < 0.5 ? 'crescent' : 'gibbous');

    /* palettes: night modes fixed, light mode keyed to the real Sun altitude */
    interface SkyPal {
      top: string;
      mid: string;
      hor: string;
      ga: string;
      gb: string;
      gk: number;
      ridge: string[];
      mist: string;
      ma: number;
      stars: number;
      mw: number;
      cloud: string;
      ca: number;
      ff: number;
    }
    const P = (
      top: string,
      mid: string,
      hor: string,
      ga: string,
      gb: string,
      gk: number,
      ridge: string[],
      mist: string,
      ma: number,
      stars: number,
      mw: number,
      cloud: string,
      ca: number,
      ff: number
    ): SkyPal => ({ top, mid, hor, ga, gb, gk, ridge, mist, ma, stars, mw, cloud, ca, ff });

    const NIGHT: Record<string, SkyPal> = {
      dark: P('#03050d', '#0a1430', '#22305f', '#ff8a3d', '#22c7b5', 0.42, ['#020308', '#040814', '#081026', '#0e1838', '#16234a'], '#2a3c74', 0.26, 1, 1, '#141c3c', 0.32, 1),
      sepia: P('#170f1d', '#4a2a3a', '#e39256', '#ff9a4a', '#4fb3a4', 0.45, ['#0d0607', '#1a0f13', '#2d1a20', '#46292b', '#6a423c'], '#a8735e', 0.24, 0.7, 0.6, '#5a3436', 0.45, 0.8)
    };
    const DAYKEYS: Array<[number, SkyPal]> = [
      [-18, P('#0c1640', '#1f3272', '#33447e', '#ff9a5a', '#5fc7d4', 0.12, ['#060a1c', '#0c1430', '#16204a', '#223066', '#344488'], '#5a6cae', 0.22, 0.75, 0.55, '#1a2450', 0.35, 1)],
      [-12, P('#0d1a48', '#24407f', '#5a5a92', '#ff9a5a', '#6fd0dc', 0.25, ['#070b20', '#0f173a', '#1b275a', '#2e3c78', '#4d5994'], '#7d8cc4', 0.24, 0.5, 0.3, '#2a3060', 0.4, 0.8)],
      [-6, P('#14245a', '#3a58a0', '#f0a37a', '#ffa060', '#7fd8e6', 0.45, ['#080d24', '#121b42', '#223069', '#3a4a8c', '#6470a8'], '#97a6d2', 0.26, 0.15, 0, '#5a4a7a', 0.55, 0.4)],
      [-1, P('#28488e', '#7a7ab0', '#ff9a50', '#ff7a30', '#ffc080', 0.75, ['#140f1e', '#221a32', '#3a2c4e', '#5d4670', '#8c6c90'], '#ffb08a', 0.26, 0, 0, '#ff9a78', 0.8, 0.1)],
      [4, P('#3a6cc0', '#8cb0e0', '#ffd09a', '#ffb060', '#ffe0b0', 0.5, ['#18202c', '#283446', '#43546e', '#6c7c98', '#a0a8c0'], '#ffe2c4', 0.3, 0, 0, '#ffe8cc', 0.85, 0)],
      [15, P('#2c6ad4', '#6fa8ec', '#d4ebfa', '#fff2d8', '#ffffff', 0.25, ['#16242e', '#22384a', '#3c5a70', '#6a8aa2', '#a2bccf'], '#eef5fb', 0.18, 0, 0, '#ffffff', 0.85, 0)],
      [45, P('#1f5fcf', '#5c9ceb', '#c4e2f8', '#fff6e6', '#ffffff', 0.2, ['#142230', '#20364a', '#38566e', '#6486a0', '#9cb8cc'], '#eef5fb', 0.16, 0, 0, '#ffffff', 0.85, 0)]
    ];
    const NUMK = ['gk', 'ma', 'stars', 'mw', 'ca', 'ff'] as const;
    const COLK = ['top', 'mid', 'hor', 'ga', 'gb', 'mist', 'cloud'] as const;
    function lerpPal(a: SkyPal, b: SkyPal, k: number): SkyPal {
      const o: any = {
        ridge: a.ridge.map((c, i) => {
          const x = new THREE.Color(c);
          x.lerp(new THREE.Color(b.ridge[i]), k);
          return '#' + x.getHexString();
        })
      };
      COLK.forEach((n) => {
        const x = new THREE.Color(a[n]);
        x.lerp(new THREE.Color(b[n]), k);
        o[n] = '#' + x.getHexString();
      });
      NUMK.forEach((n) => (o[n] = a[n] + (b[n] - a[n]) * k));
      return o as SkyPal;
    }
    function dayPal(alt: number): SkyPal {
      if (alt <= DAYKEYS[0][0]) return DAYKEYS[0][1];
      for (let i = 1; i < DAYKEYS.length; i++) {
        const [a0, p0] = DAYKEYS[i - 1];
        const [a1, p1] = DAYKEYS[i];
        if (alt <= a1) return lerpPal(p0, p1, (alt - a0) / (a1 - a0));
      }
      return DAYKEYS[DAYKEYS.length - 1][1];
    }

    function skyState() {
      const mode = document.documentElement.dataset.mode || 'dark';
      const now = NOW();
      const sNow = sunH(now);
      let t = now;
      let preview = false;
      if (mode !== 'light' && sNow.alt > -6) {
        const lp = localParts(now);
        t = localAt(lp.y, lp.m, lp.d, 21);
        preview = true;
      }
      const sun = sunH(t);
      const moon = moonH(t);
      const ph = moonAt(t);
      let pal: SkyPal;
      let prim: 'sun' | 'moon' | null;
      if (mode === 'light') {
        pal = dayPal(sun.alt);
        prim = sun.alt > -1 ? 'sun' : moon.alt > -1 ? 'moon' : null;
      } else {
        pal = NIGHT[mode] || NIGHT.dark;
        prim = moon.alt > -1 ? 'moon' : null;
      }
      const k = moon.alt > 0 ? ph.f * Math.min(1, moon.alt / 20) : 0;
      if (mode !== 'light' || sun.alt < -6) {
        pal = Object.assign({}, pal, { stars: pal.stars * (1 - 0.45 * k), mw: pal.mw * (1 - 0.7 * k) });
        if (mode === 'dark') {
          const m = new THREE.Color(pal.mid);
          m.lerp(new THREE.Color('#1c2d5e'), 0.45 * k);
          pal.mid = '#' + m.getHexString();
        }
      }
      return { mode, now, t, preview, sun, moon, ph, pal, prim, sunK: mode === 'light' ? Math.max(0, Math.min(1, (sun.alt + 2) / 3)) : 0 };
    }

    /* ---------- three.js horizon ---------- */
    function initHorizon() {
      const host = $('#hz');
      if (!host) return;
      const prevColorManagement = THREE.ColorManagement.enabled;
      THREE.ColorManagement.enabled = false;
      cleanups.push(() => {
        THREE.ColorManagement.enabled = prevColorManagement;
      });
      let R: THREE.WebGLRenderer;
      try {
        R = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
        if (!R.getContext()) throw 0;
      } catch {
        host.classList.add('nogl');
        return;
      }
      R.outputColorSpace = THREE.LinearSRGBColorSpace;
      const coarse = matchMedia('(pointer:coarse)').matches;
      const lite = coarse || innerWidth < 720;
      R.setPixelRatio(Math.min(devicePixelRatio || 1, lite ? 1.5 : 2));
      R.autoClear = false;
      host.prepend(R.domElement);
      R.domElement.setAttribute('aria-hidden', 'true');

      const scene = new THREE.Scene();
      const cam = new THREE.PerspectiveCamera(48, 1, 0.1, 1400);
      const fscene = new THREE.Scene();
      const fcam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 2);
      const col = (h: string) => new THREE.Color(h);

      let seed = 20261124;
      const rnd = () => {
        seed |= 0;
        seed = (seed + 0x6d2b79f5) | 0;
        let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
        t = t + Math.imul(t ^ (t >>> 7), 61 | t) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
      const gauss = () => {
        let u = 0,
          v = 0;
        while (!u) u = rnd();
        while (!v) v = rnd();
        return Math.sqrt(-2 * Math.log(u)) * Math.cos(6.283 * v);
      };
      const T = { value: 0 };
      const DPR = { value: R.getPixelRatio() };
      const quadVS = 'varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';

      const cur: any = { ridge: [0, 1, 2, 3, 4].map(() => col('#000')), sunK: 0 };
      COLK.forEach((n) => (cur[n] = col('#000')));
      NUMK.forEach((n) => (cur[n] = 0));
      let st: ReturnType<typeof skyState> | null = null;
      let first = true;

      /* sky dome with sun & moon glow */
      const SU = {
        uTop: { value: cur.top },
        uMid: { value: cur.mid },
        uHor: { value: cur.hor },
        uGA: { value: cur.ga },
        uGB: { value: cur.gb },
        uGK: { value: 0 },
        uSun: { value: new THREE.Vector3(0, -1, 0) },
        uSunC: { value: col('#fff4e0') },
        uSunK: { value: 0 },
        uMoon: { value: new THREE.Vector3(0, -1, 0) },
        uMoonK: { value: 0 }
      };
      const sky = new THREE.Mesh(
        new THREE.SphereGeometry(700, 40, 24),
        new THREE.ShaderMaterial({
          uniforms: SU,
          side: THREE.BackSide,
          depthWrite: false,
          depthTest: false,
          vertexShader: 'varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
          fragmentShader: `uniform vec3 uTop,uMid,uHor,uGA,uGB,uSun,uSunC,uMoon;uniform float uGK,uSunK,uMoonK;varying vec3 vP;
          void main(){vec3 d=normalize(vP);float h=d.y;vec3 c=mix(uHor,uMid,smoothstep(-.02,.2,h));c=mix(c,uTop,smoothstep(.16,.78,h));
          float g=exp(-max(h+.03,0.)*10.);c+=mix(uGA,uGB,smoothstep(-.9,.9,d.x))*g*uGK*(.7+.3*cos(d.x*2.4));
          float s=max(dot(d,uSun),0.);c+=uSunC*(pow(s,6.)*.1+pow(s,60.)*.12)*uSunK;c+=uSunC*g*pow(s,2.)*.25*uSunK;
          float m=max(dot(d,uMoon),0.);c+=vec3(.55,.64,.85)*(pow(m,8.)*.05+pow(m,90.)*.16)*uMoonK;
          gl_FragColor=vec4(c,1.);}`
        })
      );
      sky.renderOrder = -10;
      scene.add(sky);

      /* stars, milky way, dust */
      const ptVS = `attribute float aS;attribute float aP;attribute vec3 aC;uniform float uT,uDpr,uA,uTw;varying float vA;varying vec3 vC;
        void main(){vec4 mv=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mv;
        float tw=1.-uTw+uTw*(.5+.5*sin(uT*(.5+fract(aP*7.31)*2.6)+aP*6.283));vA=uA*tw;vC=aC;gl_PointSize=aS*uDpr*(.82+.36*tw);}`;
      const ptFS = 'varying float vA;varying vec3 vC;uniform float uSoft;void main(){float d=length(gl_PointCoord-.5);float a=smoothstep(.5,0.,d);a=mix(a*a*a,exp(-d*d*18.)-.01,uSoft);gl_FragColor=vec4(vC,a*vA);}';
      const ptMat = (tw: number, soft: number) =>
        new THREE.ShaderMaterial({
          uniforms: { uT: T, uDpr: DPR, uA: { value: 0 }, uTw: { value: tw }, uSoft: { value: soft } },
          vertexShader: ptVS,
          fragmentShader: ptFS,
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending
        });
      function cloud(n: number, gen: (i: number) => { p: number[]; s: number; c: number[] }, mat: THREE.Material) {
        const Pp = new Float32Array(n * 3);
        const S = new Float32Array(n);
        const Ph = new Float32Array(n);
        const C = new Float32Array(n * 3);
        for (let i = 0; i < n; i++) {
          const o = gen(i);
          Pp.set(o.p, i * 3);
          S[i] = o.s;
          Ph[i] = rnd();
          C.set(o.c, i * 3);
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(Pp, 3));
        g.setAttribute('aS', new THREE.BufferAttribute(S, 1));
        g.setAttribute('aP', new THREE.BufferAttribute(Ph, 1));
        g.setAttribute('aC', new THREE.BufferAttribute(C, 3));
        return new THREE.Points(g, mat);
      }
      const celestial = new THREE.Group();
      celestial.rotation.x = -0.4;
      const spin = new THREE.Group();
      celestial.add(spin);
      scene.add(celestial);
      const SC_ARR = [
        [1, 1, 1],
        [0.82, 0.9, 1],
        [1, 0.9, 0.78],
        [0.7, 0.95, 1],
        [1, 0.8, 0.66]
      ];
      const Rs = 480;
      const dirUp = () => new THREE.Vector3(gauss(), Math.abs(gauss()) * 0.9 + 0.02, gauss()).normalize();
      const starMat = ptMat(0.8, 0);
      const mwMat = ptMat(0.35, 0);
      const dustMat = ptMat(0, 1);
      spin.add(
        cloud(
          lite ? 1800 : 3600,
          () => {
            const v = dirUp().multiplyScalar(Rs);
            const b = rnd() < 0.035;
            return { p: [v.x, v.y, v.z], s: b ? 3.2 + rnd() * 2.6 : 1 + rnd() * 1.7, c: SC_ARR[(rnd() * 5) | 0] };
          },
          starMat
        )
      );
      const nB = new THREE.Vector3(0.72, 0.62, 0.3).normalize();
      const e1 = new THREE.Vector3(0.3, 0, -1).normalize();
      e1.sub(nB.clone().multiplyScalar(e1.dot(nB))).normalize();
      const e2 = new THREE.Vector3().crossVectors(nB, e1);
      const band = (sig: number) => {
        for (; ;) {
          const core = rnd() < 0.45;
          const th = core ? gauss() * 0.35 : (rnd() - 0.5) * Math.PI * 2;
          const v = e1
            .clone()
            .multiplyScalar(Math.cos(th))
            .add(e2.clone().multiplyScalar(Math.sin(th)))
            .add(nB.clone().multiplyScalar(gauss() * sig * (core ? 1.5 : 1)))
            .normalize();
          if (v.y > -0.04) return v;
        }
      };
      const MWC = [
        [1, 0.86, 0.7],
        [0.62, 0.95, 0.92],
        [0.95, 0.95, 1],
        [1, 0.7, 0.5],
        [0.5, 0.85, 1]
      ];
      spin.add(
        cloud(
          lite ? 4500 : 10000,
          () => {
            const v = band(0.075).multiplyScalar(Rs - 5);
            return { p: [v.x, v.y, v.z], s: 0.8 + rnd() * 1.6, c: MWC[(rnd() * 5) | 0] };
          },
          mwMat
        )
      );
      spin.add(
        cloud(
          lite ? 260 : 520,
          () => {
            const v = band(0.06).multiplyScalar(Rs - 10);
            return { p: [v.x, v.y, v.z], s: (lite ? 26 : 36) + rnd() * 46, c: rnd() < 0.5 ? [0.13, 0.78, 0.71] : [1, 0.54, 0.24] };
          },
          dustMat
        )
      );

      /* realistic Moon */
      const MU = { uL: { value: new THREE.Vector3(0, 0, 1) }, uA: { value: 0 }, uEarth: { value: 0 }, uDay: { value: 0 }, uPx: { value: 60 } };
      const moon = new THREE.Mesh(
        new THREE.PlaneGeometry(1, 1),
        new THREE.ShaderMaterial({
          uniforms: MU,
          transparent: true,
          depthWrite: false,
          vertexShader: quadVS,
          fragmentShader: `uniform vec3 uL;uniform float uA,uEarth,uDay,uPx;varying vec2 vU;
          float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
          vec2 h2(vec2 p){return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5453);}
          float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
          float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<6;i++){s+=a*n(p);p*=2.03;a*=.5;}return s;}
          float blob(vec2 p,vec2 c,vec2 r,float w){vec2 q=(p-c)/r;return smoothstep(1.05,.25,length(q)+(fbm(p*7.+c*9.)-.5)*w);}
          float crat(vec2 p,vec2 L,float sc,float th){vec2 g=p*sc,i=floor(g),f=fract(g);float s=0.;
           for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 o=vec2(float(x),float(y)),r=h2(i+o);if(r.y<th)continue;float rad=.16+.26*r.x;vec2 c=o+.5+(h2(i+o+7.)-.5)*.5,d=f-c;float l=length(d)/rad;
            if(l<1.35){vec2 dir=d/max(length(d),1e-4);float sl=dot(dir,L);float inside=1.-smoothstep(.78,.98,l),rim=smoothstep(.72,.95,l)*(1.-smoothstep(1.,1.35,l));s+=inside*(-sl)*.36*l+rim*(sl*.26+.05);}}return s;}
          void main(){vec2 p=vU*2.-1.;float r2=dot(p,p);if(r2>1.)discard;vec3 nn=vec3(p,sqrt(1.-r2));vec3 Ln=normalize(uL);
           float m=0.;m=max(m,blob(p,vec2(-.30,.36),vec2(.27,.22),.7));m=max(m,blob(p,vec2(.10,.36),vec2(.15,.14),.6));m=max(m,blob(p,vec2(.27,.12),vec2(.2,.17),.7));
           m=max(m,blob(p,vec2(.62,.30),vec2(.1,.12),.4));m=max(m,blob(p,vec2(.48,-.14),vec2(.13,.16),.6));m=max(m,blob(p,vec2(.30,-.24),vec2(.09,.08),.5));
           m=max(m,blob(p,vec2(-.56,.02),vec2(.3,.42),.9)*.85);m=max(m,blob(p,vec2(-.18,-.36),vec2(.17,.13),.6));m=max(m,blob(p,vec2(-.44,-.4),vec2(.09,.09),.4));m=max(m,blob(p,vec2(.0,.64),vec2(.45,.07),.5)*.7);
           float d=dot(nn,Ln);vec2 L2=normalize(Ln.xy+1e-4);float term=1.-smoothstep(0.,.55,d);
           float alb=.95-m*.27+(fbm(p*10.)-.5)*.09+(fbm(p*30.)-.5)*.05+(fbm(p*70.)-.5)*.03;
           alb+=(crat(p,L2,6.,.55)*(1.-m*.6)+crat(p+3.1,L2,13.,.45)*.7+crat(p+7.7,L2,26.,.5)*.25)*mix(.1,.85,term);
           vec2 ty=p-vec2(-.12,-.7);float tr=length(ty);alb+=smoothstep(.045,.0,tr)*.4+smoothstep(.65,.0,tr)*.05*(.5+.5*sin(atan(ty.y,ty.x)*15.));
           vec2 co=p-vec2(-.38,.12);float cr=length(co);alb+=smoothstep(.03,.0,cr)*.3;
           vec3 tint=mix(vec3(1.,.97,.92),vec3(.88,.9,.93),m);
           float lit=smoothstep(-.025,.06,d)*(.22+.78*pow(max(d,0.),.8));float limb=mix(.78,1.,pow(nn.z,.4));
           vec3 c=tint*alb*lit*limb*1.3+vec3(.2,.27,.42)*uEarth*alb*(1.-smoothstep(-.06,.06,d))*.5;
           float aa=2./max(uPx,8.);float edge=1.-smoothstep(1.-aa*2.,1.,sqrt(r2));float a=edge*uA*mix(mix(.6,1.,smoothstep(-.03,.08,d)),smoothstep(-.02,.12,d),uDay);
           gl_FragColor=vec4(c*mix(1.,.9,uDay)+vec3(.12,.18,.3)*uDay*lit,a);}`
        })
      );
      moon.renderOrder = 1;
      scene.add(moon);

      const glowTex = (stops: Array<[number, string]>) => {
        const c = document.createElement('canvas');
        c.width = c.height = 256;
        const x = c.getContext('2d')!;
        const g = x.createRadialGradient(128, 128, 0, 128, 128, 128);
        stops.forEach((s) => g.addColorStop(s[0], s[1]));
        x.fillStyle = g;
        x.fillRect(0, 0, 256, 256);
        return new THREE.CanvasTexture(c);
      };
      const halo = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: glowTex([
            [0, 'rgba(255,244,228,.55)'],
            [0.16, 'rgba(236,240,255,.32)'],
            [0.3, 'rgba(190,205,255,.1)'],
            [0.6, 'rgba(160,180,255,.03)'],
            [1, 'rgba(150,170,255,0)']
          ]),
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending
        })
      );
      scene.add(halo);
      const sunS = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: glowTex([
            [0, 'rgba(255,226,150,.95)'],
            [0.1, 'rgba(255,214,130,.7)'],
            [0.25, 'rgba(255,200,120,.22)'],
            [0.55, 'rgba(255,190,110,.06)'],
            [1, 'rgba(255,190,110,0)']
          ]),
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending
        })
      );
      sunS.renderOrder = 5;
      scene.add(sunS);
      const sunD = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: glowTex([
            [0, 'rgba(255,255,253,1)'],
            [0.5, 'rgba(255,250,228,1)'],
            [0.82, 'rgba(255,222,140,1)'],
            [0.92, 'rgba(255,196,96,.9)'],
            [1, 'rgba(255,180,80,0)']
          ]),
          transparent: true,
          depthWrite: false
        })
      );
      sunD.renderOrder = 6;
      scene.add(sunD);
      const rayTex = (() => {
        const c = document.createElement('canvas');
        c.width = c.height = 512;
        const g = c.getContext('2d')!;
        g.translate(256, 256);
        for (let i = 0; i < 36; i++) {
          const a = (i / 36) * Math.PI * 2;
          const w = i % 3 ? 0.018 : 0.035;
          const L = i % 2 ? 180 : 250;
          const gr = g.createLinearGradient(0, 0, Math.cos(a) * L, Math.sin(a) * L);
          gr.addColorStop(0, 'rgba(255,214,120,.9)');
          gr.addColorStop(1, 'rgba(255,214,120,0)');
          g.fillStyle = gr;
          g.beginPath();
          g.moveTo(0, 0);
          g.arc(0, 0, L, a - w, a + w);
          g.closePath();
          g.fill();
        }
        const r = g.createRadialGradient(0, 0, 0, 0, 0, 256);
        r.addColorStop(0, 'rgba(255,220,140,.9)');
        r.addColorStop(0.12, 'rgba(255,214,130,.35)');
        r.addColorStop(1, 'rgba(255,214,130,0)');
        g.globalCompositeOperation = 'destination-in';
        g.fillStyle = r;
        g.fillRect(-256, -256, 512, 512);
        return new THREE.CanvasTexture(c);
      })();
      const sunR = new THREE.Sprite(new THREE.SpriteMaterial({ map: rayTex, transparent: true, depthWrite: false }));
      sunR.renderOrder = 5;
      scene.add(sunR);

      const ghostTex = glowTex([
        [0, 'rgba(255,255,255,.0)'],
        [0.55, 'rgba(255,255,255,.15)'],
        [0.8, 'rgba(255,255,255,.55)'],
        [0.9, 'rgba(255,255,255,.12)'],
        [1, 'rgba(255,255,255,0)']
      ]);
      const ghosts = (
        [
          [0.55, 0.07, '#ffb070'],
          [0.2, 0.035, '#9ef3e8'],
          [-0.25, 0.12, '#22c7b5'],
          [-0.6, 0.05, '#ff8a3d'],
          [-1, 0.16, '#7fb0ff']
        ] as Array<[number, number, string]>
      ).map(([f, s, c]) => {
        const m = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: ghostTex,
            color: col(c),
            transparent: true,
            depthWrite: false,
            depthTest: false,
            blending: THREE.AdditiveBlending,
            opacity: 0
          })
        );
        m.userData = { f, s };
        fscene.add(m);
        return m;
      });
      void ghosts;

      /* ridges */
      const hash = (i: number, s: number) => {
        const x = Math.sin(i * 127.1 + s * 311.7) * 43758.5453;
        return x - Math.floor(x);
      };
      const vnoise = (x: number, s: number) => {
        const i = Math.floor(x);
        const f = x - i;
        const u = f * f * (3 - 2 * f);
        return hash(i, s) * (1 - u) + hash(i + 1, s) * u - 0.5;
      };
      const ridgeVS = 'attribute float aT;varying float vT;void main(){vT=aT;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
      const ridgeFS = 'uniform vec3 uC,uRim;uniform float uRk;varying float vT;void main(){vec3 c=mix(uC*.5,uC,smoothstep(.55,1.,vT));c+=uRim*pow(vT,70.)*uRk;gl_FragColor=vec4(c,1.);}';
      const L: Array<{ z: number; w: number; b: number; a: number; r: number; d: number; hAt?: (x: number) => number; u?: any; grp?: THREE.Group }> = [
        { z: -7, w: 70, b: -2.7, a: 2.4, r: 2.6, d: 8 },
        { z: -20, w: 120, b: -3, a: 3, r: 3.4, d: 5.5 },
        { z: -42, w: 210, b: -4, a: 4.6, r: 3.8, d: 3.4 },
        { z: -75, w: 360, b: -5, a: 6.8, r: 4.2, d: 1.8 },
        { z: -130, w: 620, b: -6, a: 11, r: 4.6, d: 0.6 }
      ];
      const mists: Array<{ m: THREE.Mesh; u: any; l: (typeof L)[0]; base: number; k: number }> = [];
      const rimC = col('#9fb8ff');
      L.forEach((l, k) => {
        const seg = lite ? 160 : 260;
        const pts: Array<[number, number]> = [];
        const sd = k * 13.7 + 3;
        const bot = l.b - l.a * 2 - 16;
        for (let i = 0; i <= seg; i++) {
          const t = i / seg;
          let hh = 0,
            am = 1,
            fr = 1;
          for (let o = 0; o < 5; o++) {
            hh += am * vnoise(t * l.r * fr * 4 + o * 17, sd + o);
            am *= 0.5;
            fr *= 2.07;
          }
          const pk = k >= 3 ? Math.pow(Math.max(0, vnoise(t * 3 + 9, sd * 2) + 0.5), 2) * 0.9 : 0;
          pts.push([-l.w / 2 + l.w * t, l.b + (hh + 0.5 + pk) * l.a]);
        }
        const sh = new THREE.Shape();
        sh.moveTo(-l.w / 2, bot);
        pts.forEach((p) => sh.lineTo(p[0], p[1]));
        sh.lineTo(l.w / 2, bot);
        const g = new THREE.ShapeGeometry(sh);
        const pos = g.attributes.position;
        const aT = new Float32Array(pos.count);
        l.hAt = (x: number) => {
          const f = ((x + l.w / 2) / l.w) * seg;
          const i = Math.max(0, Math.min(seg - 1, f | 0));
          const u = f - i;
          return pts[i][1] * (1 - u) + pts[i + 1][1] * u;
        };
        for (let i = 0; i < pos.count; i++) {
          const x = pos.getX(i);
          const y = pos.getY(i);
          aT[i] = Math.max(0, Math.min(1, (y - bot) / (l.hAt(x) - bot)));
        }
        g.setAttribute('aT', new THREE.BufferAttribute(aT, 1));
        l.u = { uC: { value: cur.ridge[k] }, uRim: { value: rimC }, uRk: { value: 0 } };
        l.grp = new THREE.Group();
        l.grp.position.z = l.z;
        l.grp.add(new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: l.u, vertexShader: ridgeVS, fragmentShader: ridgeFS })));
        scene.add(l.grp);
        if (k > 0) {
          const mu = { uC: { value: cur.mist }, uA: { value: 0 }, uT: T, uS: { value: k * 2.3 } };
          const mm = new THREE.Mesh(
            new THREE.PlaneGeometry(l.w * 1.2, l.a * 1.5),
            new THREE.ShaderMaterial({
              uniforms: mu,
              transparent: true,
              depthWrite: false,
              vertexShader: quadVS,
              fragmentShader:
                'uniform vec3 uC;uniform float uA,uT,uS;varying vec2 vU;void main(){float a=smoothstep(0.,.45,vU.y)*smoothstep(1.,.4,vU.y);a*=.5+.5*sin(vU.x*9.+uT*.16+uS)*sin(vU.x*23.-uT*.09+uS*2.);gl_FragColor=vec4(uC,a*uA);}'
            })
          );
          mm.position.set(0, l.b + l.a * 0.15, l.z + 3);
          scene.add(mm);
          mists.push({ m: mm, u: mu, l, base: mm.position.y, k });
        }
      });

      /* trees, observer, framing foreground pines */
      const detMat = new THREE.MeshBasicMaterial({ color: 0 });
      const det1Mat = new THREE.MeshBasicMaterial({ color: 0 });
      const fgMat = new THREE.MeshBasicMaterial({ color: 0 });
      function pineTris(P: number[], x: number, y: number, h: number) {
        const w = h * 0.36;
        P.push(x - w * 0.07, y - 0.3 * h, 0, x + w * 0.07, y - 0.3 * h, 0, x, y + h * 0.4, 0);
        for (let t = 0; t < 3; t++) {
          const y0 = y + h * (0.12 + t * 0.24);
          const ww = w * (1 - t * 0.24);
          P.push(x - ww, y0, 0, x + ww, y0, 0, x, y0 + h * 0.42, 0);
        }
      }
      const geo = (P: number[]) => {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3));
        return g;
      };
      function pines(l: (typeof L)[0], count: number, hmin: number, hmax: number, avoid: [number, number] | null) {
        const P: number[] = [];
        for (let i = 0; i < count; i++) {
          const x = (rnd() - 0.5) * l.w * 0.96;
          if (avoid && Math.abs(x - avoid[0]) < avoid[1]) continue;
          pineTris(P, x, (l.hAt ? l.hAt(x) : -2) - 0.08, hmin + rnd() * (hmax - hmin));
        }
        return geo(P);
      }
      L[0].grp!.add(new THREE.Mesh(pines(L[0], lite ? 55 : 90, 0.45, 1.5, [3.4, 1.3]), detMat));
      L[1].grp!.add(new THREE.Mesh(pines(L[1], lite ? 90 : 170, 0.7, 2, null), det1Mat));
      function observer() {
        const sh: THREE.Shape[] = [];
        const R2 = (cx: number, cy: number, w: number, h: number, a: number) => {
          const s = new THREE.Shape();
          const c = Math.cos(a);
          const si = Math.sin(a);
          const p = [
            [-w / 2, -h / 2],
            [w / 2, -h / 2],
            [w / 2, h / 2],
            [-w / 2, h / 2]
          ].map(([x, y]) => [cx + x * c - y * si, cy + x * si + y * c]);
          s.moveTo(p[0][0], p[0][1]);
          p.slice(1).forEach((q) => s.lineTo(q[0], q[1]));
          return s;
        };
        const head = new THREE.Shape();
        head.absarc(0, 0.46, 0.055, 0, Math.PI * 2, false);
        sh.push(head);
        const body = new THREE.Shape();
        body.moveTo(-0.07, 0.4);
        body.lineTo(0.07, 0.4);
        body.lineTo(0.085, 0.2);
        body.lineTo(0.06, 0);
        body.lineTo(0.025, 0);
        body.lineTo(0, 0.17);
        body.lineTo(-0.025, 0);
        body.lineTo(-0.06, 0);
        body.lineTo(-0.085, 0.2);
        sh.push(body);
        sh.push(
          R2(0.1, 0.33, 0.15, 0.035, -0.45),
          R2(0.34, 0.42, 0.42, 0.07, 0.62),
          R2(0.5, 0.55, 0.1, 0.1, 0.62),
          R2(0.25, 0.13, 0.022, 0.33, 0.35),
          R2(0.33, 0.13, 0.022, 0.33, -0.3),
          R2(0.29, 0.14, 0.02, 0.3, 0)
        );
        return new THREE.Mesh(new THREE.ShapeGeometry(sh), detMat);
      }
      const obs = observer();
      obs.scale.setScalar(1.25);
      L[0].grp!.add(obs);
      const fg = new THREE.Group();
      fg.position.z = -3.4;
      scene.add(fg);
      const fgL = new THREE.Group();
      const fgR = new THREE.Group();
      fg.add(fgL, fgR);
      {
        const P: number[] = [];
        pineTris(P, 0, 0, 4.6);
        pineTris(P, -0.9, -0.6, 3.2);
        pineTris(P, 0.8, -0.9, 2.4);
        fgL.add(new THREE.Mesh(geo(P), fgMat));
        const Q: number[] = [];
        pineTris(Q, 0, 0, 4);
        pineTris(Q, 1, -0.7, 3);
        pineTris(Q, -0.7, -1, 2.1);
        fgR.add(new THREE.Mesh(geo(Q), fgMat));
      }

      /* clouds */
      const ctex = (() => {
        const c = document.createElement('canvas');
        c.width = 512;
        c.height = 256;
        const x = c.getContext('2d')!;
        for (let i = 0; i < 26; i++) {
          const cx0 = 90 + rnd() * 330;
          const cy0 = 110 + gauss() * 22;
          const r = 40 + rnd() * 60;
          const g = x.createRadialGradient(cx0, cy0, 0, cx0, cy0, r);
          g.addColorStop(0, 'rgba(255,255,255,.55)');
          g.addColorStop(0.6, 'rgba(255,255,255,.18)');
          g.addColorStop(1, 'rgba(255,255,255,0)');
          x.fillStyle = g;
          x.fillRect(0, 0, 512, 256);
        }
        return new THREE.CanvasTexture(c);
      })();
      const clouds = Array.from({ length: lite ? 5 : 9 }, () => {
        const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: ctex, transparent: true, depthWrite: false, color: col('#fff'), opacity: 0 }));
        const z = -60 - rnd() * 200;
        const el = (4 + rnd() * 13) * rad;
        const w = (0.35 + rnd() * 0.5) * -z;
        s.scale.set(w, w * 0.42, 1);
        s.userData = { x: (rnd() - 0.5) * -z * 2.2, y: Math.tan(el) * -z + 1.4, z, v: (0.15 + rnd() * 0.35) * (-z / 120), a: 0.6 + rnd() * 0.4 };
        scene.add(s);
        return s;
      });

      /* fireflies */
      const ffU = { uT: T, uDpr: DPR, uA: { value: 0 } };
      const NF = lite ? 40 : 80;
      const fp = new Float32Array(NF * 3);
      const fa = new Float32Array(NF);
      for (let i = 0; i < NF; i++) {
        const z = -3 - rnd() * 16;
        const x = (rnd() - 0.5) * (-z * 2.4);
        fp.set([x, (z > -12 ? L[0].hAt!(x) : L[1].hAt!(x)) + 0.2 + rnd() * 1.6, z], i * 3);
        fa[i] = rnd();
      }
      const ffg = new THREE.BufferGeometry();
      ffg.setAttribute('position', new THREE.BufferAttribute(fp, 3));
      ffg.setAttribute('aP', new THREE.BufferAttribute(fa, 1));
      const ff = new THREE.Points(
        ffg,
        new THREE.ShaderMaterial({
          uniforms: ffU,
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          vertexShader:
            'attribute float aP;uniform float uT,uDpr;varying float vB;void main(){vec3 p=position+vec3(sin(uT*.3+aP*40.)*.5,sin(uT*.45+aP*70.)*.3,cos(uT*.25+aP*30.)*.4);vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;vB=pow(.5+.5*sin(uT*(.9+aP)+aP*60.),5.);gl_PointSize=uDpr*(10.+aP*8.)*(3./-mv.z+.25);}',
          fragmentShader:
            'uniform float uA;varying float vB;void main(){float d=length(gl_PointCoord-.5);float a=exp(-d*d*28.);gl_FragColor=vec4(mix(vec3(1.,.85,.4),vec3(.75,1.,.55),.4),a*vB*uA);}'
        })
      );
      scene.add(ff);

      /* shooting stars */
      const shU = { uA: { value: 0 } };
      const shoot = new THREE.Mesh(
        new THREE.PlaneGeometry(1, 1),
        new THREE.ShaderMaterial({
          uniforms: shU,
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          vertexShader: quadVS,
          fragmentShader:
            'uniform float uA;varying vec2 vU;void main(){float a=pow(vU.x,2.6)*smoothstep(1.,0.,abs(vU.y-.5)*2.);vec3 c=mix(vec3(.4,.95,.9),vec3(1.),pow(vU.x,4.));gl_FragColor=vec4(c,a*uA);}'
        })
      );
      scene.add(shoot);
      let sh0 = -1;
      let shN = 3;
      let shD = { t0: -9, dur: 1, x: 0, y: 120, len: 60, vx: 1, vy: -0.3 };
      function spawnShoot(t: number) {
        const a = -0.35 - rnd() * 0.5;
        const dir = rnd() < 0.5 ? -1 : 1;
        shD = { t0: t, dur: 0.8 + rnd() * 0.5, x: (rnd() - 0.5) * 320, y: 110 + rnd() * 100, len: 45 + rnd() * 45, vx: dir * Math.cos(a), vy: Math.sin(a) };
        shoot.rotation.z = Math.atan2(shD.vy, shD.vx);
      }

      /* layout */
      let th = 1;
      const HOR = 1;
      let TOP = 24;
      let OFF = 20;
      let camAz = 180;
      let camAzT = 180;
      function resize() {
        if (!host) return;
        const w = host.clientWidth;
        const h = host.clientHeight;
        R.setSize(w, h, false);
        cam.aspect = w / h;
        cam.fov = cam.aspect < 0.8 ? 62 : cam.aspect < 1.2 ? 54 : 46;
        cam.updateProjectionMatrix();
        th = Math.tan((cam.fov * rad) / 2) * cam.aspect;
        const ctr = Math.atan(10.6 / 108) / rad;
        TOP = ctr + (cam.fov / 2) * (cam.aspect < 1 ? 0.62 : 0.74);
        OFF = Math.atan(th * (cam.aspect < 1 ? 0.66 : 0.56)) / rad;
        fcam.left = -cam.aspect;
        fcam.right = cam.aspect;
        fcam.updateProjectionMatrix();
        const ox = cam.aspect < 1 ? 1.15 : 3.4;
        obs.position.set(ox, L[0].hAt!(ox) - 0.04, 0.3);
        const dist = 11.4;
        const hw = th * dist;
        const port = cam.aspect < 1;
        fgL.position.set(-hw * (port ? 1.02 : 0.96), port ? -3.6 : -3.1, 0);
        fgR.position.set(hw * (port ? 1.02 : 0.97), port ? -3.9 : -3.3, 0);
        fgL.scale.setScalar(port ? 0.85 : 1);
        fgR.scale.setScalar(port ? 0.85 : 1);
        DPR.value = R.getPixelRatio();
        if (st) aim();
        if (RM) render(0);
      }
      const hv = (alt: number, az: number) =>
        new THREE.Vector3(Math.sin(az * rad) * Math.cos(alt * rad), Math.sin(alt * rad), Math.cos(az * rad) * Math.cos(alt * rad));
      function sceneDir(b: { alt: number; az: number }) {
        const dAz = ((b.az - camAz + 540) % 360) - 180;
        const altC = b.alt < 0 ? HOR + b.alt * 1.2 : HOR + (TOP - HOR) * Math.pow(b.alt / 90, 0.62);
        return {
          v: new THREE.Vector3(Math.sin(dAz * rad) * Math.cos(altC * rad), Math.sin(altC * rad), -Math.cos(dAz * rad) * Math.cos(altC * rad)),
          on: Math.abs(dAz) < 100
        };
      }
      function aim() {
        if (!st) return;
        camAzT = st.prim ? ((st.prim === 'sun' ? st.sun.az : st.moon.az) - OFF + 360) % 360 : 180;
        if (first || RM) camAz = camAzT;
      }
      function update() {
        st = skyState();
        aim();
        readout();
        if (first) {
          snap();
          first = false;
        }
        if (RM) render(0);
      }
      function snap() {
        if (!st) return;
        const p = st.pal;
        COLK.forEach((n) => cur[n].set(p[n]));
        p.ridge.forEach((c, i) => cur.ridge[i].set(c));
        NUMK.forEach((n) => (cur[n] = p[n]));
        cur.sunK = st.sunK;
      }
      const tmpC = col('#000');
      function ease(k: number) {
        if (!st) return;
        const p = st.pal;
        COLK.forEach((n) => cur[n].lerp(tmpC.set(p[n]), k));
        p.ridge.forEach((c, i) => cur.ridge[i].lerp(tmpC.set(c), k));
        NUMK.forEach((n) => (cur[n] += (p[n] - cur[n]) * k));
        cur.sunK += (st.sunK - cur.sunK) * k;
        camAz += (((camAzT - camAz + 540) % 360) - 180) * k;
      }

      /* readout chip */
      function readout() {
        const el = $('#skyRead');
        if (!el || !st) return;
        const s = st;
        const m = s.moon;
        const ph = s.ph;
        const pct = Math.round(ph.f * 100);
        const name = phName(ph.f, ph.wax);
        let a: string;
        let b: string;
        let ic: string;
        const mic = `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="#3a4262"/><path d="${moonPath(ph.f, ph.wax, 12, 12, 9)}" fill="#f4ecd8"/></svg>`;
        if (s.mode === 'light' && s.sun.alt > -1) {
          const set = nextCross(sunH, s.t, -0.833, false);
          ic =
            '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="5" fill="#ffd27a"/><g stroke="#ffd27a" stroke-width="1.8" stroke-linecap="round"><path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8"/></g></svg>';
          a = `Sun now · ${Math.max(0, Math.round(s.sun.alt))}° up in the ${c16(s.sun.az)}`;
          b = `${set ? 'Sets ' + hhmm(set) + ' ' + tzAbbr() + ' · ' : ''}${hhmm(s.t)} ${tzAbbr()}, ${LOC.name}`;
        } else if (m.alt > -1) {
          ic = mic;
          a = `${s.preview ? 'Tonight 21:00' : 'Moon now'} · ${name}, ${pct}% lit`;
          b = `${Math.max(0, Math.round(m.alt))}° up in the ${c16(m.az)} · ${LOC.name}`;
        } else {
          const up = nextCross(moonH, s.t, 0.125, true);
          ic = mic;
          a = s.mode === 'light' ? 'Sun and Moon below the horizon' : `Moon below the horizon${s.preview ? ' at 21:00' : ''}`;
          b = `${name}, ${pct}% lit${up ? ' · rises ' + hhmm(up) + ' ' + tzAbbr() : ''}`;
          if (s.mode === 'light') {
            const sr = nextCross(sunH, s.t, -0.833, true);
            b = `${sr ? 'Sunrise ' + hhmm(sr) + ' ' + tzAbbr() + ' · ' : ''}Moon ${up ? 'rises ' + hhmm(up) : 'down'}`;
          }
        }
        el.innerHTML = `<span class="ic">${ic}</span><span class="tx"><b>${esc(a)}</b><span>${esc(b)}</span></span>`;
        el.hidden = false;
      }

      /* input */
      let tx = 0,
        ty = 0,
        cx = 0,
        cy = 0,
        lastIn = -9,
        sp = 0,
        gyro = false;
      on(
        host,
        'pointermove',
        (ev: Event) => {
          const e = ev as PointerEvent;
          if (e.pointerType === 'touch') return;
          const r = host.getBoundingClientRect();
          tx = ((e.clientX - r.left) / r.width) * 2 - 1;
          ty = ((e.clientY - r.top) / r.height) * 2 - 1;
          lastIn = performance.now() / 1000;
        },
        { passive: true }
      );
      on(
        host,
        'touchmove',
        (ev: Event) => {
          const e = ev as TouchEvent;
          const r = host.getBoundingClientRect();
          const t = e.touches[0];
          if (!t) return;
          tx = (((t.clientX - r.left) / r.width) * 2 - 1) * 0.9;
          ty = (((t.clientY - r.top) / r.height) * 2 - 1) * 0.5;
          lastIn = performance.now() / 1000;
        },
        { passive: true }
      );
      on(
        window,
        'deviceorientation',
        (ev: Event) => {
          const e = ev as DeviceOrientationEvent;
          if (e.gamma == null) return;
          gyro = true;
          tx = Math.max(-1, Math.min(1, e.gamma / 28));
          ty = Math.max(-1, Math.min(1, ((e.beta || 45) - 45) / 40));
          lastIn = performance.now() / 1000;
        },
        { passive: true }
      );

      const layers = [
        ['.kick', 16, 0.55],
        ['#ht', 26, 0.42],
        ['.lede', 11, 0.3],
        ['.cta', 7, 0.2],
        ['#skyRead', 5, 0.12]
      ]
        .map(([s, f, v]) => [...root!.querySelectorAll('#hz ' + s)].map((el) => ({ el: el as HTMLElement, f: f as number, v: v as number })))
        .flat();
      const htxt = $('#htxt');
      const cue = $('.cue');
      const look = new THREE.Vector3();
      const proj = new THREE.Vector3();

      function render(t: number) {
        T.value = t;
        if (!st || !host) return;
        if (!RM && t - lastIn > 2.5 && !gyro) {
          const k = Math.min(1, (t - lastIn - 2.5) / 3);
          tx += (Math.sin(t * 0.17) * 0.5 * k - tx) * 0.02;
          ty += (Math.sin(t * 0.11 + 1) * 0.22 * k - ty) * 0.02;
        }
        cx += (tx - cx) * 0.05;
        cy += (ty - cy) * 0.05;
        ease(RM ? 1 : 0.05);
        const hh = host.clientHeight || 1;
        const curScroll = Math.max(
          window.scrollY || 0,
          document.documentElement.scrollTop || 0,
          document.body.scrollTop || 0,
          document.getElementById('root')?.scrollTop || 0
        );
        const p = Math.max(0, Math.min(1, curScroll / hh));
        sp += (p - sp) * (RM ? 1 : 0.12);
        cam.position.set(cx * 2.8, 1.4 - cy * 0.7 + sp * 2.6, 8 + sp * 1.8);
        look.set(cx * 0.6, 12 - cy * 2 + sp * 40, -100);
        cam.lookAt(look);
        cam.rotateZ(-cx * 0.018);
        sky.position.copy(cam.position);
        celestial.position.copy(cam.position);
        spin.rotation.y = t * 0.0035 - camAz * rad;

        SU.uGK.value = cur.gk;
        L.forEach((l, k) => {
          l.u.uRk.value = k === 0 ? 0 : (0.1 + 0.25 * cur.sunK) * (1 - k * 0.12);
        });
        detMat.color.copy(cur.ridge[0]);
        det1Mat.color.copy(cur.ridge[1]).multiplyScalar(0.75);
        fgMat.color.copy(cur.ridge[0]).multiplyScalar(0.55);
        mists.forEach((m) => {
          m.u.uA.value = cur.ma * (1 - m.k * 0.1) * (1 + sp * 1.4);
          m.m.position.y = m.base - sp * m.l.d;
          m.m.position.x = Math.sin(t * 0.03 + m.u.uS.value) * 5;
        });
        starMat.uniforms.uA.value = cur.stars;
        mwMat.uniforms.uA.value = 0.9 * cur.mw;
        dustMat.uniforms.uA.value = 0.035 * cur.mw;
        ffU.uA.value = cur.ff * (lite ? 0.8 : 1);

        /* sun */
        const sd = sceneDir(st.sun);
        const sunVis = cur.sunK * (sd.on ? 1 : 0);
        SU.uSun.value.copy(sd.v);
        SU.uSunK.value = sunVis;
        const sAlt = st.sun.alt;
        const sc = sAlt < 2 ? '#ff8a3a' : sAlt < 10 ? '#ffc27a' : '#fff4e0';
        SU.uSunC.value.lerp(tmpC.set(sc), 0.05);
        sunS.position.copy(cam.position).addScaledVector(sd.v, 560);
        sunS.material.opacity = sunVis;
        sunS.material.color.copy(SU.uSunC.value);
        sunS.scale.setScalar((sAlt < 8 ? 150 : 170) * (cam.aspect < 1 ? 1.15 : 1));
        sunD.position.copy(sunS.position);
        sunD.scale.setScalar((sAlt < 6 ? 17 : 14) * (cam.aspect < 1 ? 1.25 : 1));
        sunD.material.opacity = sunVis;
        sunD.material.color.set(sAlt < 3 ? '#ffc890' : '#ffffff');
        sunR.position.copy(sunS.position);
        sunR.scale.setScalar((sAlt < 6 ? 80 : 95) * (cam.aspect < 1 ? 1.2 : 1));
        sunR.material.opacity = sunVis * (sAlt < 3 ? 0.35 : 0.55);
        sunR.material.rotation = t * 0.03;
        rimC.set(cur.sunK > 0.5 ? '#ffe6c4' : '#9fb8ff');

        /* moon */
        const md = sceneDir(st.moon);
        const mVis = Math.max(0, Math.min(1, (st.moon.alt + 2) / 2.5)) * (md.on ? 1 : 0);
        const mpos = cam.position.clone().addScaledVector(md.v, 420);
        mpos.y -= sp * 14;
        moon.position.copy(mpos);
        moon.quaternion.copy(cam.quaternion);
        const ang = cam.aspect < 1 ? 5.2 : 4.3;
        const diam = 2 * 420 * Math.tan((ang * rad) / 2);
        MU.uPx.value = (ang / cam.fov) * (host.clientHeight || 600) * R.getPixelRatio();
        moon.scale.set(diam, diam, 1);
        {
          const f = hv(st.moon.alt, st.moon.az);
          const s = hv(st.sun.alt, st.sun.az);
          const zen = new THREE.Vector3(0, 1, 0);
          const u = zen.clone().sub(f.clone().multiplyScalar(f.y)).normalize();
          const r = new THREE.Vector3().crossVectors(u, f);
          MU.uL.value.set(s.dot(r), s.dot(u), -s.dot(f));
          MU.uEarth.value = 1 - (1 - s.dot(f)) / 2;
        }
        MU.uA.value = mVis;
        MU.uDay.value = cur.sunK;
        halo.position.copy(mpos);
        halo.scale.setScalar(diam * (2.6 + st.ph.f * 2.6));
        halo.material.opacity = mVis * (0.25 + 0.75 * st.ph.f) * (1 - cur.sunK * 0.92);
        SU.uMoon.value.copy(md.v);
        SU.uMoonK.value = mVis * st.ph.f * (1 - cur.sunK);

        /* clouds */
        clouds.forEach((c) => {
          const u = c.userData;
          const span = -u.z * 1.25;
          u.x += u.v * 0.016;
          if (u.x > span) u.x = -span;
          c.position.set(u.x, u.y - sp * -u.z * 0.04, u.z);
          c.material.color.copy(cur.cloud);
          c.material.opacity = cur.ca * u.a * (st!.mode === 'light' ? 1 : 0.55);
        });

        /* shooting stars */
        if (!RM && cur.stars > 0.35) {
          if (sh0 < 0 || t - sh0 > shN) {
            sh0 = t;
            shN = 2.5 + rnd() * 5;
            spawnShoot(t);
          }
          const k = (t - shD.t0) / shD.dur;
          if (k >= 0 && k <= 1) {
            const e = k * k * (3 - 2 * k);
            shU.uA.value = Math.sin(Math.PI * k) * 0.95 * cur.stars;
            shoot.scale.set(shD.len * (0.3 + 0.7 * Math.min(1, k * 2)), 1.2, 1);
            shoot.position.copy(cam.position).add(new THREE.Vector3(shD.x + shD.vx * e * 110, shD.y + shD.vy * e * 110, -380));
          } else shU.uA.value = 0;
        } else shU.uA.value = 0;

        fg.position.x = 0;
        R.setClearColor(cur.top);
        R.clear();
        R.render(scene, cam);
        proj.copy(sunS.position).project(cam);
        void proj;

        {
          const day = st.mode === 'light' && st.sun.alt > 2.5;
          if (day !== host.classList.contains('day')) {
            host.classList.toggle('day', day);
          }
        }
        if (htxt) {
          layers.forEach((o) => {
            o.el.style.transform = `translate3d(${(-cx * o.f).toFixed(1)}px,${(-cy * o.f * 0.5 - sp * hh * o.v).toFixed(1)}px,0)`;
          });
          htxt.style.opacity = Math.max(0, 1 - sp * 1.6).toFixed(3);
          if (cue) (cue as HTMLElement).style.opacity = Math.max(0, 1 - sp * 4).toFixed(3);
        }
      }

      let vis = true;
      const io = new IntersectionObserver((e) => {
        vis = e[0].isIntersecting;
      }, { rootMargin: '40px' });
      io.observe(host);
      cleanups.push(() => io.disconnect());

      on(window, 'resize', resize);
      const mo = new MutationObserver(() => {
        starCol();
        update();
      });
      mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-mode'] });
      cleanups.push(() => mo.disconnect());

      const updInt = window.setInterval(update, 60000);
      cleanups.push(() => clearInterval(updInt));
      on(window, 'skyloc', update);
      on(document, 'visibilitychange', () => {
        if (!document.hidden) update();
      });

      resize();
      update();

      let hzRaf = 0;
      if (RM) {
        render(0);
        on(window, 'scroll', () => render(0), { passive: true });
      } else {
        const loop = (now: number) => {
          if (destroyed) return;
          hzRaf = requestAnimationFrame(loop);
          if (vis && !document.hidden) render(now / 1000);
        };
        hzRaf = requestAnimationFrame(loop);
      }

      cleanups.push(() => {
        cancelAnimationFrame(hzRaf);
        R.dispose();
        if (R.domElement.parentNode) R.domElement.parentNode.removeChild(R.domElement);
      });
    }

    /* ---------- planets: JPL Standish orbital elements ---------- */
    const PEL: Record<string, [[number, number, number, number, number, number], [number, number, number, number, number, number]]> = {
      mercury: [
        [0.38709927, 0.20563593, 7.00497902, 252.2503235, 77.45779628, 48.33076593],
        [0.00000037, 0.00001906, -0.00594749, 149472.67411175, 0.16047689, -0.12534081]
      ],
      venus: [
        [0.72333566, 0.00677672, 3.39467605, 181.9790995, 131.60246718, 76.67984255],
        [0.0000039, -0.00004107, -0.0007889, 58517.81538729, 0.00268329, -0.27769418]
      ],
      earth: [
        [1.00000261, 0.01671123, -0.00001531, 100.46457166, 102.93768193, 0],
        [0.00000562, -0.00004392, -0.01294668, 35999.37244981, 0.32327364, 0]
      ],
      mars: [
        [1.52371034, 0.0933941, 1.84969142, -4.55343205, -23.94362959, 49.55953891],
        [0.00001847, 0.00007882, -0.00813131, 19140.30268499, 0.44441088, -0.29257343]
      ],
      jupiter: [
        [5.202887, 0.04838624, 1.30439695, 34.39644051, 14.72847983, 100.47390909],
        [-0.00011607, -0.00013253, -0.00183714, 3034.74612775, 0.21252668, 0.20469106]
      ],
      saturn: [
        [9.53667594, 0.05386179, 2.48599187, 49.95424423, 92.59887831, 113.66242448],
        [-0.0012506, -0.00050991, 0.00193609, 1222.49362201, -0.41897216, -0.28867794]
      ],
      uranus: [
        [19.18916464, 0.04725744, 0.77263783, 313.23810451, 170.9542763, 74.01692503],
        [-0.00196176, -0.00004397, -0.00242939, 428.48202785, 0.40805281, 0.04240589]
      ],
      neptune: [
        [30.06992276, 0.00859048, 1.77004347, -55.12002969, 44.96476227, 131.78422574],
        [0.00026291, 0.00005105, 0.00035372, 218.45945325, -0.32241464, -0.00508664]
      ]
    };
    const PMAG: Record<string, (i: number) => number> = {
      mercury: (i) => -0.42 + 0.038 * i - 0.000273 * i * i + 0.000002 * i * i * i,
      venus: (i) => -4.4 + 0.0009 * i + 0.000239 * i * i - 0.00000065 * i * i * i,
      mars: (i) => -1.52 + 0.016 * i,
      jupiter: (i) => -9.4 + 0.005 * i,
      saturn: () => -8.88,
      uranus: () => -7.19,
      neptune: () => -6.87
    };
    const R_ = Math.PI / 180;
    function helio(name: string, T: number) {
      const [e0, r] = PEL[name];
      const [a, e, I, L, w, O] = e0.map((v, k) => v + r[k] * T);
      const M = ((L - w) % 360 + 540) % 360 - 180;
      const Mr = M * R_;
      let E = Mr + e * Math.sin(Mr);
      for (let k = 0; k < 8; k++) E -= (E - e * Math.sin(E) - Mr) / (1 - e * Math.cos(E));
      const xp = a * (Math.cos(E) - e);
      const yp = a * Math.sqrt(1 - e * e) * Math.sin(E);
      const om = (w - O) * R_;
      const Or = O * R_;
      const Ir = I * R_;
      const co = Math.cos(om),
        so = Math.sin(om),
        cO = Math.cos(Or),
        sO = Math.sin(Or),
        cI = Math.cos(Ir),
        sI = Math.sin(Ir);
      return [
        (co * cO - so * sO * cI) * xp + (-so * cO - co * sO * cI) * yp,
        (co * sO + so * cO * cI) * xp + (-so * sO + co * cO * cI) * yp,
        so * sI * xp + co * sI * yp
      ];
    }
    function planetGeo(name: string, ms: number) {
      const T = (ms / 864e5 - 10957.5) / 36525;
      const p = helio(name, T);
      const E = helio('earth', T);
      const g = [p[0] - E[0], p[1] - E[1], p[2] - E[2]];
      const D = Math.hypot(...g);
      const r = Math.hypot(...p);
      const R = Math.hypot(...E);
      const lon = (Math.atan2(g[1], g[0]) / R_ + 1.396971 * T + 360) % 360;
      const lat = Math.asin(g[2] / D) / R_;
      const sunLon = (Math.atan2(-E[1], -E[0]) / R_ + 1.396971 * T + 360) % 360;
      const el = Math.acos(Math.max(-1, Math.min(1, (-E[0] * g[0] - E[1] * g[1] - E[2] * g[2]) / (R * D)))) / R_;
      const i = Math.acos(Math.max(-1, Math.min(1, (r * r + D * D - R * R) / (2 * r * D)))) / R_;
      return { lon, lat, D, r, el, i, east: ((lon - sunLon + 540) % 360 - 180) > 0, mag: 5 * Math.log10(r * D) + PMAG[name](i) };
    }

    /* ---------- config for content sections ---------- */
    const SIM_LINKS = [
      { t: 'Eclipse Simulator', d: 'Solar and lunar eclipses, step by step, for classrooms.', href: '/interactive', art: 'ecl' },
      { t: 'Retrograde Mars', d: 'Why Mars seems to loop backwards across the sky.', href: '/interactive', art: 'mars' },
      { t: 'Moon: The Celestial Anchor', d: 'Tides, axial tilt and day length, explained in 3D.', href: '/interactive', art: 'moon' },
      { t: 'Frames of Motion', d: "The Sun's motion seen from different frames of reference.", href: '/interactive', art: 'frames' },
      { t: 'Jump Anywhere', d: 'How high could you jump on other worlds?', href: '/interactive', art: 'jump' }
    ];
    const SUBSCRIBE_URL = '';
    const WHATSAPP_URL = '';

    /* ---------- cities ---------- */
    type CityTuple = [string, string, number, number, string];
    const CITIES: CityTuple[] = [
      ['Nagpur', 'India', 21.15, 79.09, 'Asia/Kolkata'],
      ['Delhi', 'India', 28.61, 77.21, 'Asia/Kolkata'],
      ['Mumbai', 'India', 19.08, 72.88, 'Asia/Kolkata'],
      ['Kolkata', 'India', 22.57, 88.36, 'Asia/Kolkata'],
      ['Chennai', 'India', 13.08, 80.27, 'Asia/Kolkata'],
      ['Bengaluru', 'India', 12.97, 77.59, 'Asia/Kolkata'],
      ['Hyderabad', 'India', 17.39, 78.49, 'Asia/Kolkata'],
      ['Ahmedabad', 'India', 23.02, 72.57, 'Asia/Kolkata'],
      ['Pune', 'India', 18.52, 73.86, 'Asia/Kolkata'],
      ['Jaipur', 'India', 26.91, 75.79, 'Asia/Kolkata'],
      ['Lucknow', 'India', 26.85, 80.95, 'Asia/Kolkata'],
      ['Ranchi', 'India', 23.34, 85.31, 'Asia/Kolkata'],
      ['Patna', 'India', 25.59, 85.14, 'Asia/Kolkata'],
      ['Bhopal', 'India', 23.26, 77.41, 'Asia/Kolkata'],
      ['Bhubaneswar', 'India', 20.3, 85.82, 'Asia/Kolkata'],
      ['Guwahati', 'India', 26.14, 91.74, 'Asia/Kolkata'],
      ['Chandigarh', 'India', 30.73, 76.78, 'Asia/Kolkata'],
      ['Srinagar', 'India', 34.08, 74.8, 'Asia/Kolkata'],
      ['Leh', 'India', 34.15, 77.58, 'Asia/Kolkata'],
      ['Kochi', 'India', 9.93, 76.27, 'Asia/Kolkata'],
      ['Thiruvananthapuram', 'India', 8.52, 76.94, 'Asia/Kolkata'],
      ['Panaji', 'India', 15.49, 73.83, 'Asia/Kolkata'],
      ['Kathmandu', 'Nepal', 27.72, 85.32, 'Asia/Kathmandu'],
      ['Dhaka', 'Bangladesh', 23.81, 90.41, 'Asia/Dhaka'],
      ['Colombo', 'Sri Lanka', 6.93, 79.85, 'Asia/Colombo'],
      ['Karachi', 'Pakistan', 24.86, 67.01, 'Asia/Karachi'],
      ['Dubai', 'United Arab Emirates', 25.2, 55.27, 'Asia/Dubai'],
      ['Riyadh', 'Saudi Arabia', 24.71, 46.68, 'Asia/Riyadh'],
      ['Doha', 'Qatar', 25.29, 51.53, 'Asia/Qatar'],
      ['Muscat', 'Oman', 23.59, 58.41, 'Asia/Muscat'],
      ['Tehran', 'Iran', 35.69, 51.39, 'Asia/Tehran'],
      ['Istanbul', 'Türkiye', 41.01, 28.98, 'Europe/Istanbul'],
      ['Singapore', 'Singapore', 1.35, 103.82, 'Asia/Singapore'],
      ['Kuala Lumpur', 'Malaysia', 3.14, 101.69, 'Asia/Kuala_Lumpur'],
      ['Bangkok', 'Thailand', 13.76, 100.5, 'Asia/Bangkok'],
      ['Jakarta', 'Indonesia', -6.21, 106.85, 'Asia/Jakarta'],
      ['Manila', 'Philippines', 14.6, 120.98, 'Asia/Manila'],
      ['Hong Kong', 'China', 22.32, 114.17, 'Asia/Hong_Kong'],
      ['Shanghai', 'China', 31.23, 121.47, 'Asia/Shanghai'],
      ['Beijing', 'China', 39.9, 116.41, 'Asia/Shanghai'],
      ['Seoul', 'South Korea', 37.57, 126.98, 'Asia/Seoul'],
      ['Tokyo', 'Japan', 35.68, 139.69, 'Asia/Tokyo'],
      ['Sydney', 'Australia', -33.87, 151.21, 'Australia/Sydney'],
      ['Melbourne', 'Australia', -37.81, 144.96, 'Australia/Melbourne'],
      ['Perth', 'Australia', -31.95, 115.86, 'Australia/Perth'],
      ['Auckland', 'New Zealand', -36.85, 174.76, 'Pacific/Auckland'],
      ['London', 'United Kingdom', 51.51, -0.13, 'Europe/London'],
      ['Paris', 'France', 48.86, 2.35, 'Europe/Paris'],
      ['Berlin', 'Germany', 52.52, 13.4, 'Europe/Berlin'],
      ['Madrid', 'Spain', 40.42, -3.7, 'Europe/Madrid'],
      ['Rome', 'Italy', 41.9, 12.5, 'Europe/Rome'],
      ['Amsterdam', 'Netherlands', 52.37, 4.9, 'Europe/Amsterdam'],
      ['Stockholm', 'Sweden', 59.33, 18.07, 'Europe/Stockholm'],
      ['Moscow', 'Russia', 55.76, 37.62, 'Europe/Moscow'],
      ['Reykjavík', 'Iceland', 64.15, -21.94, 'Atlantic/Reykjavik'],
      ['Cairo', 'Egypt', 30.04, 31.24, 'Africa/Cairo'],
      ['Nairobi', 'Kenya', -1.29, 36.82, 'Africa/Nairobi'],
      ['Lagos', 'Nigeria', 6.52, 3.38, 'Africa/Lagos'],
      ['Johannesburg', 'South Africa', -26.2, 28.05, 'Africa/Johannesburg'],
      ['Cape Town', 'South Africa', -33.92, 18.42, 'Africa/Johannesburg'],
      ['New York', 'United States', 40.71, -74.01, 'America/New_York'],
      ['Toronto', 'Canada', 43.65, -79.38, 'America/Toronto'],
      ['Chicago', 'United States', 41.88, -87.63, 'America/Chicago'],
      ['Denver', 'United States', 39.74, -104.99, 'America/Denver'],
      ['Los Angeles', 'United States', 34.05, -118.24, 'America/Los_Angeles'],
      ['Vancouver', 'Canada', 49.28, -123.12, 'America/Vancouver'],
      ['Honolulu', 'United States', 21.31, -157.86, 'Pacific/Honolulu'],
      ['Mexico City', 'Mexico', 19.43, -99.13, 'America/Mexico_City'],
      ['São Paulo', 'Brazil', -23.55, -46.63, 'America/Sao_Paulo'],
      ['Buenos Aires', 'Argentina', -34.6, -58.38, 'America/Argentina/Buenos_Aires'],
      ['Lima', 'Peru', -12.05, -77.04, 'America/Lima'],
      ['Santiago', 'Chile', -33.45, -70.67, 'America/Santiago']
    ];
    const cityKey = (c: [string, string, ...any[]]) => c[0] + ', ' + c[1];
    function applyCity(c: CityTuple) {
      LOC.name = c[0];
      LOC.country = c[1];
      LOC.lat = c[2];
      LOC.lon = c[3];
      LOC.tz = c[4];
      TZC.f = null;
      try {
        localStorage.setItem('zw-sky-city', JSON.stringify(c));
      } catch { }
      root!.querySelectorAll('.cityname').forEach((e) => (e.textContent = LOC.name));
      const n = $('#cpn');
      const k = $('#cpc');
      if (n && k) {
        n.textContent = c[0];
        k.textContent = `${c[1]} · ${tzAbbr()}`;
      }
      dispatchEvent(new Event('skyloc'));
    }
    function initCity() {
      let c: any = null;
      try {
        c = JSON.parse(localStorage.getItem('zw-sky-city') || 'null');
      } catch { }
      if (!Array.isArray(c) || c.length !== 5) {
        let btz = '';
        try {
          btz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
        } catch { }
        c = btz === 'Asia/Kolkata' || btz === 'Asia/Calcutta' ? CITIES[0] : CITIES.find((x) => x[4] === btz) || CITIES[0];
      }
      applyCity(c as CityTuple);
      buildPicker();
    }
    function localNow(tz: string) {
      try {
        return new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date());
      } catch {
        return '';
      }
    }
    function buildPicker() {
      const cpick = $('#cpick');
      if (!cpick) return;
      const btn = $<HTMLButtonElement>('#cpbtn')!;
      const pop = $<HTMLDivElement>('#cppop')!;
      const q = $<HTMLInputElement>('#cpq')!;
      const list = $<HTMLUListElement>('#cplist')!;
      const geo = $<HTMLButtonElement>('#cpgeo')!;
      const gmsg = $<HTMLParagraphElement>('#cpmsg')!;
      let items: CityTuple[] = [];
      let act = -1;
      const draw = () => {
        const t = q.value.trim().toLowerCase();
        const curK = cityKey([LOC.name, LOC.country]);
        const f = CITIES.filter((c) => !t || c[0].toLowerCase().includes(t) || c[1].toLowerCase().includes(t));
        const groups: Array<[string, CityTuple[]]> = [
          ['India', f.filter((c) => c[1] === 'India')],
          ['Around the world', f.filter((c) => c[1] !== 'India')]
        ];
        items = [];
        list.innerHTML =
          groups
            .filter((g) => g[1].length)
            .map(
              ([g, a]) =>
                `<li class="cpg" role="presentation">${g}</li>` +
                a
                  .map((c) => {
                    const i = items.push(c) - 1;
                    const sel = cityKey(c) === curK;
                    return `<li class="cpo${sel ? ' sel' : ''}" role="option" id="cpo${i}" data-i="${i}" aria-selected="${sel}"><span><b>${esc(c[0])}</b><small>${esc(
                      c[1]
                    )}</small></span><em>${localNow(c[4])}</em><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg></li>`;
                  })
                  .join('')
            )
            .join('') || '<li class="cpe">No match. Try another spelling, or use your location.</li>';
        act = items.findIndex((c) => cityKey(c) === curK);
        if (t) act = items.length ? 0 : -1;
        mark();
      };
      const mark = () => {
        list.querySelectorAll('.cpo').forEach((o) => o.classList.toggle('act', +(o as HTMLElement).dataset.i! === act));
        const a = $('#cpo' + act);
        if (a) {
          a.scrollIntoView({ block: 'nearest' });
          q.setAttribute('aria-activedescendant', 'cpo' + act);
        }
      };
      const open = () => {
        pop.hidden = false;
        cpick.classList.add('open');
        btn.setAttribute('aria-expanded', 'true');
        q.value = '';
        gmsg.textContent = '';
        draw();
        setTimeout(() => q.focus(), 30);
      };
      const close = (f?: boolean) => {
        pop.hidden = true;
        cpick.classList.remove('open');
        btn.setAttribute('aria-expanded', 'false');
        if (f) btn.focus();
      };
      const choose = (c: CityTuple) => {
        applyCity(c);
        renderGlance();
        close(true);
      };
      btn.onclick = () => (pop.hidden ? open() : close());
      q.oninput = draw;
      q.onkeydown = (e) => {
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          act = Math.min(items.length - 1, act + 1);
          mark();
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          act = Math.max(0, act - 1);
          mark();
        } else if (e.key === 'Enter') {
          e.preventDefault();
          if (items[act]) choose(items[act]);
        } else if (e.key === 'Escape') close(true);
      };
      list.onclick = (e) => {
        const o = (e.target as HTMLElement).closest('.cpo') as HTMLElement | null;
        if (o && o.dataset.i !== undefined) choose(items[+o.dataset.i]);
      };
      on(document, 'pointerdown', (e) => {
        if (!pop.hidden && !cpick.contains(e.target as Node)) close();
      });
      on(document, 'keydown', (ev) => {
        const e = ev as KeyboardEvent;
        if (e.key === 'Escape' && !pop.hidden) close(true);
      });
      geo.onclick = () => {
        if (!navigator.geolocation) {
          gmsg.textContent = 'Location is not available in this browser.';
          return;
        }
        gmsg.textContent = 'Finding you…';
        navigator.geolocation.getCurrentPosition(
          (p) => {
            let tz = 'Asia/Kolkata';
            try {
              tz = Intl.DateTimeFormat().resolvedOptions().timeZone || tz;
            } catch { }
            choose(['Your location', `${p.coords.latitude.toFixed(2)}°, ${p.coords.longitude.toFixed(2)}°`, +p.coords.latitude.toFixed(3), +p.coords.longitude.toFixed(3), tz]);
          },
          () => {
            gmsg.textContent = 'Location permission was blocked. Pick the nearest city instead.';
          },
          { timeout: 8000, maximumAge: 6e5 }
        );
      };
    }

    /* ---------- shared helpers ---------- */
    const istParts = localParts;
    const istAt = localAt;
    const nightBase = () => {
      const n = NOW();
      const p = istParts(n);
      return istAt(p.y, p.m, p.d - (p.h < 6 ? 1 : 0), 12);
    };
    const hmin = (m: number) => `${(m / 60) | 0}h ${String(Math.round(m % 60)).padStart(2, '0')}m`;
    const moonIcon = (f: number, wax: boolean, cls?: string) =>
      `<svg class="${cls || ''}" viewBox="0 0 64 64" aria-hidden="true"><defs><radialGradient id="mi${f.toFixed(3)}" cx=".4" cy=".35"><stop offset="0" stop-color="#fffaf0"/><stop offset="1" stop-color="#d9cdb3"/></radialGradient></defs><circle cx="32" cy="32" r="26" fill="#2a2f45" opacity=".75"/><path d="${moonPath(
        f,
        wax,
        32,
        32,
        26
      )}" fill="url(#mi${f.toFixed(3)})"/><circle cx="32" cy="32" r="26" fill="none" stroke="var(--cb)"/></svg>`;
    const planetH = (name: string, ms: number) => {
      const g = planetGeo(name, ms);
      const d = dJ(ms);
      return Object.assign(horiz({ lon: g.lon, lat: g.lat }, d), { g });
    };

    /* ---------- tonight ---------- */
    function renderTonight() {
      const base = nightBase();
      const step = 5 * 6e4;
      const S: Array<{ t: number; s: number; m: number }> = [];
      for (let i = 0; i <= 288; i++) {
        const t = base + i * step;
        S.push({ t, s: sunH(t).alt, m: moonH(t).alt });
      }
      const cross = (k: 's' | 'm', lv: number, up: boolean) => {
        for (let i = 1; i < S.length; i++) {
          const a = S[i - 1][k] - lv;
          const b = S[i][k] - lv;
          if (up ? a < 0 && b >= 0 : a >= 0 && b < 0) return S[i - 1].t + step * (a / (a - b));
        }
        return null;
      };
      const r = {
        sunset: cross('s', -0.833, false),
        dusk: cross('s', -18, false),
        dawn: cross('s', -18, true),
        mrise: cross('m', 0.125, true),
        mset: cross('m', 0.125, false)
      };
      const free = S.filter((x) => x.s < -18 && x.m < 0.125).length * 5;
      const dark = S.filter((x) => x.s < -18).length * 5;
      const ph = moonAt(r.dusk || base + 8 * 36e5);
      const t0 = base + 4 * 36e5;
      const t1 = base + 20 * 36e5;
      const X = (t: number) => Math.max(0, Math.min(100, ((t - t0) / (t1 - t0)) * 100));
      const runs = (test: (x: { t: number; s: number; m: number }) => boolean, cls: string) => {
        let o = '';
        let st: number | null = null;
        S.forEach((x, i) => {
          const on = test(x) && x.t >= t0 && x.t <= t1;
          if (on && st == null) st = x.t;
          if ((!on || i === S.length - 1) && st != null) {
            o += `<i class="${cls}" style="left:${X(st)}%;width:${X(x.t) - X(st)}%"></i>`;
            st = null;
          }
        });
        return o;
      };
      let tk = '';
      for (let h = 18; h <= 30; h += 2) tk += `<span class="tk" style="left:${X(base + (h - 12) * 36e5)}%">${String(h % 24).padStart(2, '0')}:00</span>`;
      const n = NOW();
      const ttl = $('#ttl');
      if (ttl) ttl.innerHTML = `<div class="bar">${runs((x) => x.s < -0.833 && x.s >= -18, 'tw')}${runs((x) => x.s < -18, 'dk')}${runs((x) => x.m > 0.125 && x.s < -0.833, 'ml')}</div>${tk}${n > t0 && n < t1 ? `<span class="now" style="left:${X(n)}%" title="Now"></span>` : ''}`;
      const tmoon = $('#tmoon');
      if (tmoon) tmoon.innerHTML = moonIcon(ph.f, ph.wax) + `<b>${phName(ph.f, ph.wax)}</b><span>${Math.round(ph.f * 100)}% lit</span>`;
      const T = (ms: number | null) => (ms ? hhmm(ms) : '—');
      {
        const first = S.find((x) => x.s < -18 && x.m < 0.125);
        let v: string;
        if (free >= 150 && first)
          v = `<b>Good dark-sky night.</b> ${hmin(free)} of full darkness with the Moon down from about ${hhmm(first.t)}: right for the Milky Way, star clusters and meteors.`;
        else if (free > 0 && first)
          v = `<b>Short dark window.</b> About ${hmin(free)} with the Moon down from ${hhmm(first.t)}. Use it for faint targets; otherwise enjoy the Moon and bright planets.`;
        else
          v =
            ph.f > 0.6
              ? `<b>Moonlit night.</b> The ${phName(ph.f, ph.wax).toLowerCase()} is up through the dark hours, so faint stars fade. A great night for the Moon itself and the bright planets.`
              : `<b>Mostly moonlit.</b> The Moon is up through the dark hours; bright planets and star patterns are the best targets.`;
        const tv = $('#tverdict');
        if (tv) tv.innerHTML = v;
      }
      const tf = $('#tfacts');
      if (tf)
        tf.innerHTML = `<div><dt>Sunset</dt><dd>${T(r.sunset)}</dd></div><div><dt>Full darkness</dt><dd>${T(r.dusk)}<small> → ${T(r.dawn)}</small></dd></div><div><dt>Moonrise · set</dt><dd>${T(
          r.mrise
        )}<small> · ${T(r.mset)}</small></dd></div><div><dt>Moon-free dark sky</dt><dd>${free ? hmin(free) : 'None'}<small>${free && free < dark ? ' of ' + hmin(dark) : ''
          }</small></dd></div>`;
    }

    /* ---------- planets ---------- */
    const PL: Array<[string, string, string]> = [
      ['mercury', 'Mercury', '#c9b8a6'],
      ['venus', 'Venus', '#fff0c4'],
      ['mars', 'Mars', '#ff8a5c'],
      ['jupiter', 'Jupiter', '#f0cf9e'],
      ['saturn', 'Saturn', '#f3dfa8']
    ];
    const PLX: Array<[string, string, string]> = [
      ['uranus', 'Uranus', '#9fe7e2'],
      ['neptune', 'Neptune', '#8fb0ff']
    ];
    let PT = 'ev';
    const brightWord = (m: number) =>
      m < -3 ? 'Brilliant' : m < -1.5 ? 'Very bright' : m < 0 ? 'Bright' : m < 1.5 ? 'Easy to see' : m < 5.5 ? 'Faint, dark sky' : m < 6.5 ? 'Binoculars' : 'Telescope';
    function pglyph(id: string, c: string) {
      const ring =
        id === 'saturn' ? `<ellipse cx="17" cy="17" rx="15" ry="4.5" fill="none" stroke="${c}" stroke-width="1.6" transform="rotate(-18 17 17)" opacity=".85"/>` : '';
      return `<svg class="pg" viewBox="0 0 34 34" aria-hidden="true"><defs><radialGradient id="pg-${id}" cx=".35" cy=".3"><stop offset="0" stop-color="#fff"/><stop offset=".35" stop-color="${c}"/><stop offset="1" stop-color="${c}" stop-opacity=".55"/></radialGradient></defs>${ring}<circle cx="17" cy="17" r="${id === 'jupiter' ? 9 : id === 'saturn' ? 7.5 : 6.5
        }" fill="url(#pg-${id})"/></svg>`;
    }
    function renderPlanets() {
      const base = nightBase();
      const step = 10 * 6e4;
      const N = 96;
      const samples: Array<{ t: number; s: number }> = [];
      for (let i = 0; i <= N; i++) {
        const t = base + 4 * 36e5 + i * step;
        samples.push({ t, s: sunH(t).alt });
      }
      const rows = [...PL, ...PLX].map(([id, name, c]) => {
        const win: number[] = [];
        let best: { t: number; alt: number; az: number } | null = null;
        for (const x of samples) {
          if (x.s > -6) continue;
          const h = planetH(id, x.t);
          if (h.alt > 5) {
            win.push(x.t);
            if (!best || h.alt > best.alt) best = Object.assign({ t: x.t }, h);
          }
        }
        const g = planetGeo(id, base + 10 * 36e5);
        const mag = g.mag;
        let status: string;
        let cls = '';
        let when = '';
        const bestVal = best as { t: number; alt: number; az: number } | null;
        if (!win.length || !bestVal) {
          status = g.el < 20 ? `Too close to the Sun (${Math.round(g.el)}° away)` : 'Not well placed tonight';
          cls = 'off';
        } else {
          const a = win[0];
          const b = win[win.length - 1];
          const duskT = samples.find((x) => x.s <= -6)?.t || a;
          const dawnT = [...samples].reverse().find((x) => x.s <= -6)?.t || b;
          const ev = a - duskT <= 20 * 6e4;
          const mo = dawnT - b <= 20 * 6e4;
          when = ev && mo ? 'All night' : ev ? 'Evening' : mo ? 'Morning' : 'Late night';
          const setT = nextCross((m) => planetH(id, m), a, 0, false);
          const riseT = nextCross((m) => planetH(id, m), base + 4 * 36e5, 0, true);
          const extra = when === 'Evening' && setT ? ` · sets ${hhmm(setT)}` : (when === 'Morning' || when === 'Late night') && riseT ? ` · rises ${hhmm(riseT)}` : '';
          status = `${when} · best ${hhmm(bestVal.t)}, ${Math.round(bestVal.alt)}° up in the ${c16(bestVal.az)}${extra}`;
        }
        return { id, name, c, mag, status, cls, when, best: bestVal, outer: PLX.some((p) => p[0] === id) };
      });
      const order: Record<string, number> = { 'All night': 0, Evening: 1, 'Late night': 2, Morning: 3, '': 4 };
      rows.sort((a, b) => Number(a.outer) - Number(b.outer) || order[a.when] - order[b.when] || a.mag - b.mag);
      const plist = $('#plist');
      if (plist) {
        plist.innerHTML =
          rows
            .filter((r) => !r.outer)
            .map(
              (r) =>
                `<li class="${r.cls}">${pglyph(r.id, r.c)}<div><b>${r.name}</b><span>${esc(r.status)}</span></div><span class="mg" title="Magnitude ${r.mag.toFixed(
                  1
                )}">${brightWord(r.mag)}</span></li>`
            )
            .join('') +
          `<li class="ex"><span>With binoculars or a telescope: ${rows
            .filter((r) => r.outer)
            .map((r) => `${r.name} (${r.when && r.best ? r.when.toLowerCase() + ', ' + c16(r.best.az) : 'not placed'})`)
            .join(' · ')}</span></li>`;
      }
      drawStrip(base, rows);
    }
    function drawStrip(base: number, rows: Array<{ id: string; name: string; c: string; mag: number; outer: boolean }>) {
      const el = $('#pstrip');
      if (!el) return;
      const W = el.clientWidth || 600;
      const H = el.clientHeight || 150;
      const tt =
        PT === 'ev'
          ? (() => {
            const t = nextCross(sunH, base, -12, false);
            return t || base + 8 * 36e5;
          })()
          : PT === 'mid'
            ? base + 12 * 36e5
            : (() => {
              const t = nextCross(sunH, base + 14 * 36e5, -12, true);
              return t || base + 17 * 36e5;
            })();
      const cz = LOC.lat < 0 ? 0 : 180;
      const inV = (az: number) => Math.abs(((az - cz + 540) % 360) - 180) <= 100;
      const x = (az: number) => ((((az - cz + 540) % 360) - 180 + 90) / 180) * W;
      const y = (alt: number) => H - 18 - Math.min(1, Math.pow(Math.max(alt, 0) / 90, 0.8)) * (H - 36);
      let s = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="pstrip-hz" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a3d78" stop-opacity="0"/><stop offset="1" stop-color="#2a3d78" stop-opacity=".9"/></linearGradient></defs>`;
      for (let i = 0; i < 40; i++) {
        const a = (i * 53.7) % W;
        const sy = (i * 31.1) % (H - 30);
        s += `<circle cx="${a.toFixed(1)}" cy="${sy.toFixed(1)}" r="${i % 3 ? 0.6 : 0.9}" fill="#fff" opacity=".5"/>`;
      }
      s += `<rect x="0" y="${H - 40}" width="${W}" height="22" fill="url(#pstrip-hz)"/><rect x="0" y="${H - 18}" width="${W}" height="18" fill="#060a18"/><line x1="0" y1="${H - 18}" x2="${W}" y2="${H - 18}" stroke="rgba(255,255,255,.25)"/>`;
      const dirs: Array<[string, number, string]> =
        LOC.lat < 0
          ? [
            ['W', 270, 'start'],
            ['NW', 315, 'middle'],
            ['N', 0, 'middle'],
            ['NE', 45, 'middle'],
            ['E', 90, 'end']
          ]
          : [
            ['E', 90, 'start'],
            ['SE', 135, 'middle'],
            ['S', 180, 'middle'],
            ['SW', 225, 'middle'],
            ['W', 270, 'end']
          ];
      dirs.forEach(([l, a, an]) => {
        s += `<text x="${x(a) + (an === 'start' ? 6 : an === 'end' ? -6 : 0)}" y="${H - 5}" fill="#b7c0d6" font-size="11" font-weight="700" text-anchor="${an}">${l}</text>`;
      });
      const pts: Array<{ name: string; c: string; X: number; Y: number; m: number }> = [];
      rows
        .filter((r) => !r.outer)
        .forEach((r) => {
          const h = planetH(r.id, tt);
          if (h.alt > 0 && inV(h.az)) pts.push({ name: r.name, c: r.c, X: x(h.az), Y: y(h.alt), m: r.mag });
        });
      const m = moonH(tt);
      const ph = moonAt(tt);
      if (m.alt > 0 && inV(m.az)) {
        s += `<g transform="translate(${x(m.az)} ${y(m.alt)})"><circle r="10" fill="#2a2f45"/><path d="${moonPath(ph.f, ph.wax, 0, 0, 10)}" fill="#f4ecd8"/></g><text x="${x(m.az) + 14}" y="${y(m.alt) + 4
          }" fill="#d6ddeb" font-size="11">Moon</text>`;
      }
      pts.sort((a, b) => a.m - b.m);
      const placed: Array<{ x: number; y: number }> = [];
      pts.forEach((p) => {
        const r = Math.max(2.4, 5 - p.m * 0.7);
        let ly = p.Y - r - 6;
        for (const q of placed) {
          if (Math.abs(q.x - p.X) < 58 && Math.abs(q.y - ly) < 14) ly = q.y + (ly <= q.y ? -15 : 15);
        }
        if (ly < 26) ly = p.Y + r + 14;
        placed.push({ x: p.X, y: ly });
        const anc = p.X < 30 ? 'start' : p.X > W - 30 ? 'end' : 'middle';
        s += `<circle cx="${p.X}" cy="${p.Y}" r="${r * 2.6}" fill="${p.c}" opacity=".18"/><circle cx="${p.X}" cy="${p.Y}" r="${r}" fill="${p.c}"/><text x="${p.X}" y="${ly}" fill="#eef1f8" font-size="11.5" font-weight="700" text-anchor="${anc}">${p.name}</text>`;
      });
      s += `<text x="10" y="18" fill="#b7c0d6" font-size="11.5" font-weight="700">${hhmm(tt)} ${tzAbbr()} · looking ${LOC.lat < 0 ? 'north' : 'south'}</text></svg>`;
      el.innerHTML = s;
    }

    /* ---------- season ---------- */
    const CONST = [
      ['Orion', 'Taurus', 'Gemini', 'Canis Major', 'Auriga', 'Sirius'],
      ['Orion', 'Gemini', 'Canis Major', 'Canis Minor', 'Cancer', 'Procyon'],
      ['Leo', 'Cancer', 'Gemini', 'Hydra', 'Canis Major', 'Regulus'],
      ['Leo', 'Ursa Major', 'Virgo', 'Hydra', 'Cancer', 'Big Dipper'],
      ['Boötes', 'Virgo', 'Leo', 'Ursa Major', 'Corvus', 'Arcturus'],
      ['Scorpius', 'Boötes', 'Virgo', 'Libra', 'Hercules', 'Antares'],
      ['Scorpius', 'Sagittarius', 'Lyra', 'Hercules', 'Ophiuchus', 'Vega'],
      ['Sagittarius', 'Scorpius', 'Cygnus', 'Lyra', 'Aquila', 'Summer Triangle'],
      ['Cygnus', 'Aquila', 'Lyra', 'Capricornus', 'Sagittarius', 'Altair'],
      ['Pegasus', 'Andromeda', 'Cygnus', 'Aquarius', 'Piscis Austrinus', 'Fomalhaut'],
      ['Andromeda', 'Pegasus', 'Perseus', 'Cassiopeia', 'Pisces', 'Andromeda Galaxy'],
      ['Taurus', 'Perseus', 'Auriga', 'Aries', 'Orion', 'Pleiades']
    ];
    const SEASON_IN = (m: number): [string, string] =>
      m === 11 || m < 2 ? ['Winter', 'Dec – Feb'] : m < 5 ? ['Summer', 'Mar – May'] : m < 9 ? ['Monsoon', 'Jun – Sep'] : ['Post-monsoon', 'Oct – Nov'];
    const seasonFor = (m: number): [string, string, string] => {
      if (LOC.country === 'India') return [...SEASON_IN(m), 'Indian season'];
      const n = LOC.lat >= 0;
      const q = m === 11 || m < 2 ? 0 : m < 5 ? 1 : m < 8 ? 2 : 3;
      const N: Array<[string, string]> = [
        ['Winter', 'Dec – Feb'],
        ['Spring', 'Mar – May'],
        ['Summer', 'Jun – Aug'],
        ['Autumn', 'Sep – Nov']
      ];
      const S: Array<[string, string]> = [
        ['Summer', 'Dec – Feb'],
        ['Autumn', 'Mar – May'],
        ['Winter', 'Jun – Aug'],
        ['Spring', 'Sep – Nov']
      ];
      return [...(n ? N : S)[q], n ? 'Season (northern hemisphere)' : 'Season (southern hemisphere)'];
    };
    function sunLonAt(ms: number) {
      return ((eclSun(dJ(ms)).lon % 360) + 360) % 360;
    }
    function nextSeasonPoint(ms: number) {
      const curL = sunLonAt(ms);
      const tgt = ((Math.floor(curL / 90) + 1) * 90) % 360;
      const diff = (a: number) => ((sunLonAt(a) - tgt + 540) % 360) - 180;
      let t = ms;
      while (diff(t) < 0) t += 864e5;
      let lo = t - 864e5;
      let hi = t;
      for (let i = 0; i < 36; i++) {
        const m = (lo + hi) / 2;
        if (diff(m) < 0) lo = m;
        else hi = m;
      }
      const names: Record<number, string> = { 0: 'March equinox', 90: 'June solstice', 180: 'September equinox', 270: 'December solstice' };
      return { t: hi, name: names[tgt] };
    }
    function dayInfo(dayOffset: number) {
      const p = istParts(NOW());
      const b = istAt(p.y, p.m, p.d + dayOffset, 0);
      const rise = nextCross(sunH, b, -0.833, true);
      const set = rise ? nextCross(sunH, rise, -0.833, false) : null;
      return { rise, set, len: rise && set ? (set - rise) / 6e4 : 0 };
    }
    function renderSeason() {
      const t = dayInfo(0);
      const y = dayInfo(-1);
      const d = t.len - y.len;
      const n = NOW();
      const p = istParts(n);
      const sp = nextSeasonPoint(n);
      const days = Math.ceil((sp.t - n) / 864e5);
      const [sn, sr, sl] = seasonFor(p.m);
      const c = CONST[p.m];
      const pos = (ms: number | null) => {
        if (!ms) return 0;
        const q = localParts(ms);
        return ((q.h * 60 + q.mi) / 1440) * 100;
      };
      const sd = new Date(sp.t + tzOff(sp.t));
      const seasonEl = $('#season');
      if (seasonEl) {
        seasonEl.innerHTML = `<div class="sgrid"><div><div class="daylen">${hmin(t.len)}<small>Daylight today · ${d >= 0 ? '+' : '−'}${Math.abs(d * 60).toFixed(0)}s vs yesterday</small></div>
          <div class="daybar" aria-hidden="true"><i style="left:${pos(t.rise)}%;width:${pos(t.set) - pos(t.rise)}%"></i></div><div class="daylbl"><span>Sunrise ${t.rise ? hhmm(t.rise) : '—'
          }</span><span>Sunset ${t.set ? hhmm(t.set) : '—'}</span></div></div>
          <dl class="kvs"><div><dt>Next</dt><dd>${sp.name}<small> · ${sd.getUTCDate()} ${MON[sd.getUTCMonth()]} ${sd.getUTCFullYear()}, ${hhmm(sp.t)} ${tzAbbr()}</small></dd></div><div><dt>Countdown</dt><dd>${days} day${days === 1 ? '' : 's'
          }</dd></div><div><dt>${sl}</dt><dd>${sn}<small> · ${sr}</small></dd></div></dl></div>
          <div class="const"><h4>Up this month around 9 pm${LOC.lat < -10 ? ' (some northern patterns sit low or below your horizon)' : ''}</h4><div class="chipsm">${c
            .slice(0, 5)
            .map((x) => `<span>${x}</span>`)
            .join('')}<span class="hl">Look for: ${c[5]}</span></div></div>`;
      }
    }

    /* ---------- events ---------- */
    interface SkyEventItem {
      date: string;
      time?: string;
      type: string;
      title: string;
      detail: string;
      best?: string;
      moon?: string;
      rate?: number;
      india?: string;
      ld?: { y: number; m: number; d: number };
    }
    const EVT: Record<string, [string, string]> = {
      meteor: ['Meteor shower', '#ff6b6b'],
      eclipse_lunar: ['Lunar eclipse', '#a58bff'],
      eclipse_solar: ['Solar eclipse', '#ffb020'],
      planet: ['Planet', '#f2b84b'],
      season: ['Season', 'var(--te)'],
      moon: ['Moon', '#c9d4ff'],
      other: ['Sky event', 'var(--or)']
    };
    const MOONQ: Record<string, [string, string]> = {
      good: ['Dark sky', 'good'],
      fair: ['Some moonlight', 'fair'],
      poor: ['Bright Moon', 'poor']
    };
    let EVENTS: SkyEventItem[] | null = null;
    async function loadEvents() {
      try {
        const r = await fetch('/data/sky-events.json', { cache: 'no-store' });
        if (!r.ok) throw new Error('Failed');
        const json = await r.json();
        EVENTS = (json.events as SkyEventItem[]).sort((a, b) => a.date.localeCompare(b.date));
      } catch {
        EVENTS = [];
      }
      if (!destroyed) {
        renderEvents();
        renderCalendar();
      }
    }
    const evInst = (e: SkyEventItem) => Date.parse(`${e.date}T${e.time || '12:00'}:00+05:30`);
    const ldStr = (d: { y: number; m: number; d: number }) => `${d.y}-${String(d.m).padStart(2, '0')}-${String(d.d).padStart(2, '0')}`;
    const evLD = (e: SkyEventItem) => {
      if (!e.time || LOC.tz === 'Asia/Kolkata') return pd(e.date);
      const q = localParts(evInst(e));
      return { y: q.y, m: q.m + 1, d: q.d };
    };
    const localToday = () => {
      const q = localParts(NOW());
      return ldStr({ y: q.y, m: q.m + 1, d: q.d });
    };
    const evTime = (e: SkyEventItem) => `${hhmm(evInst(e))} ${tzAbbr()}`;
    const isIN = () => LOC.country === 'India';
    function evArt(type: string, big: boolean) {
      const id = 'ea' + Math.random().toString(36).slice(2, 7);
      const A: Record<string, string> = {
        meteor: `<defs><linearGradient id="${id}" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#ff8f6b"/></linearGradient></defs>${[
          [96, 8, 40, 64, 0],
          [110, 26, 62, 74, 0.6],
          [84, 4, 20, 48, 1.2],
          [118, 50, 80, 88, 1.8]
        ]
          .map(
            ([a, b, c, d, dl]) =>
              `<path class="streak" d="M${a} ${b}L${c} ${d}" stroke="url(#${id})" stroke-width="2.4" stroke-linecap="round" style="animation-delay:${dl}s"/>`
          )
          .join('')}<circle cx="104" cy="16" r="9" fill="none" stroke="#ff8a8a" stroke-dasharray="2 3" opacity=".7"/><circle cx="104" cy="16" r="2.4" fill="#ffb0b0"/>`,
        eclipse_lunar: `<defs><radialGradient id="${id}" cx=".45" cy=".4"><stop offset="0" stop-color="#ffb38a"/><stop offset="1" stop-color="#7a2e22"/></radialGradient></defs><circle cx="64" cy="48" r="34" fill="#a58bff" opacity=".12" class="pulse"/><circle cx="64" cy="48" r="24" fill="url(#${id})"/><circle cx="76" cy="44" r="24" fill="#0b1124" opacity=".35"/>`,
        eclipse_solar: `<circle cx="64" cy="48" r="34" fill="#ffb020" opacity=".14" class="pulse"/><circle cx="64" cy="48" r="24" fill="#ffd27a"/><circle cx="72" cy="46" r="22" fill="#0b1124"/><circle cx="72" cy="46" r="22" fill="none" stroke="#ffe2a0" stroke-width="1.2" opacity=".7"/>`,
        planet: `<defs><radialGradient id="${id}" cx=".35" cy=".3"><stop offset="0" stop-color="#fff3d6"/><stop offset="1" stop-color="#c39a4d"/></radialGradient></defs><ellipse cx="64" cy="48" rx="54" ry="16" fill="none" stroke="#f2b84b" stroke-dasharray="2 4" opacity=".5" class="spin"/><circle cx="64" cy="48" r="18" fill="url(#${id})"/><ellipse cx="64" cy="48" rx="30" ry="8" fill="none" stroke="#f3dfa8" stroke-width="2.4" transform="rotate(-16 64 48)"/>`,
        season: `<path d="M8 72H120" stroke="#22c7b5" stroke-width="1.5" opacity=".6"/><path d="M18 72A46 46 0 0 1 110 72" fill="none" stroke="#22c7b5" stroke-dasharray="3 4" opacity=".6"/><circle class="sunarc" cx="64" cy="26" r="9" fill="#ffd27a"/><g stroke="#ffd27a" stroke-width="1.6" opacity=".6"><path d="M64 10v-5M64 47v-5M80 26h5M43 26h5"/></g>`
      };
      return `<svg class="evart${big ? ' big' : ''}" viewBox="0 0 128 96" aria-hidden="true">${A[type] || A.planet}</svg>`;
    }
    function cdParts(t: number) {
      let s = Math.max(0, ((t - NOW()) / 1000) | 0);
      const d = (s / 86400) | 0;
      s %= 86400;
      const h = (s / 3600) | 0;
      s %= 3600;
      return [d, h, (s / 60) | 0];
    }
    function renderEvents() {
      const el = $('#evlist');
      if (!el || !EVENTS) return;
      const today = localToday();
      const up = EVENTS.map((e) => Object.assign({}, e, { ld: evLD(e) }))
        .filter((e) => ldStr(e.ld!) >= today)
        .sort((a, b) => evInst(a) - evInst(b))
        .slice(0, 4);
      if (!up.length) {
        el.innerHTML = "<p class=\"muted\">Next year's sky calendar is on its way.</p>";
        return;
      }
      const chips = (e: SkyEventItem) => {
        const mq = e.moon ? MOONQ[e.moon] : null;
        return `${mq ? `<span class="pill2 ${mq[1]}">${mq[0]}</span>` : ''}${e.rate ? `<span class="pill2">Up to ${e.rate}/hr</span>` : ''}${e.india === 'partial'
            ? `<span class="pill2">${isIN() ? 'Partial from India' : 'Visibility varies by region'}</span>`
            : e.india === 'north'
              ? '<span class="pill2">Best from northern latitudes</span>'
              : ''
          }`;
      };
      const f = up[0];
      const [ft, fc] = EVT[f.type] || EVT.other;
      const fd = f.ld!;
      const tgt = Date.parse(`${f.date}T${f.time || '00:00'}:00+05:30`);
      const [D, H, M] = cdParts(tgt);
      const head = `<article class="evf" style="--c:${fc}">${evArt(f.type, true)}
        <span class="evk"><i></i>Next up · ${ft}</span>
        <div class="evh"><span class="dtile"><b>${fd.d}</b><small>${MON[fd.m - 1]}</small></span><div><h4>${esc(f.title)}</h4><p>${esc(f.detail)}</p></div></div>
        <div class="cdn" data-t="${tgt}" aria-label="Countdown"><div><b>${D}</b><span>day${D === 1 ? '' : 's'}</span></div><div><b>${String(H).padStart(
        2,
        '0'
      )}</b><span>hrs</span></div><div><b>${String(M).padStart(2, '0')}</b><span>min</span></div></div>
        ${f.best
          ? `<p class="evbest"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>${esc(
            f.best
          )}${f.time ? ` · peak ${evTime(f)}` : ''}</p>`
          : ''
        }
        <div class="ft">${chips(f)}</div></article>`;
      const rest = up
        .slice(1)
        .map((e) => {
          const [tn, c] = EVT[e.type] || EVT.other;
          const d = e.ld!;
          const days = Math.round((Date.parse(ldStr(d) + 'T00:00:00Z') - Date.parse(today + 'T00:00:00Z')) / 864e5);
          return `<li class="evi" style="--c:${c}"><span class="node" aria-hidden="true"></span><span class="dtile sm"><b>${d.d}</b><small>${MON[d.m - 1]}</small></span>
           <div class="evb"><span class="evt">${tn} · ${days <= 0 ? 'today' : days === 1 ? 'tomorrow' : 'in ' + days + ' days'}</span><b>${esc(
            e.title
          )}</b><span class="evs">${esc(e.best || e.detail)}</span><div class="ft">${chips(e)}</div></div>${evArt(e.type, false)}</li>`;
        })
        .join('');
      el.innerHTML = `<div class="evwrap">${head}<ol class="evtl">${rest}</ol></div>${isIN() ? '' : `<p class="tznote">Dates and times shown for ${esc(LOC.name)} (${tzAbbr()}). Some visibility notes refer to India.</p>`
        }`;
    }
    const cdInt = window.setInterval(() => {
      const c = $('.cdn') as HTMLElement | null;
      if (!c) return;
      const [D, H, M] = cdParts(+(c.dataset.t || 0));
      const b = c.querySelectorAll('b');
      if (b.length >= 3) {
        b[0].textContent = String(D);
        b[1].textContent = String(H).padStart(2, '0');
        b[2].textContent = String(M).padStart(2, '0');
      }
    }, 30000);
    cleanups.push(() => clearInterval(cdInt));

    let CT = 'all';
    function renderCalendar() {
      const el = $('#cal');
      if (!el || !EVENTS) return;
      const today = localToday();
      const tn = $('#caltz');
      if (tn) tn.textContent = isIN() ? '' : `Dates and times shown for ${LOC.name} (${tzAbbr()}).`;
      const list = EVENTS.filter((e) => CT === 'all' || e.type.startsWith(CT))
        .map((e) => Object.assign({}, e, { ld: evLD(e) }))
        .sort((a, b) => evInst(a) - evInst(b));
      const by: Record<string, typeof list> = {};
      list.forEach((e) => {
        const k = ldStr(e.ld!).slice(0, 7);
        (by[k] = by[k] || []).push(e);
      });
      el.innerHTML =
        Object.keys(by)
          .sort()
          .map((k) => {
            const [y, m] = k.split('-');
            const mFull = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][+m - 1];
            return `<div class="mon"><h3>${mFull} ${y}</h3><ul>${by[k]
              .map((e) => {
                const [, c] = EVT[e.type] || EVT.other;
                const d = e.ld!;
                const dw = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][new Date(Date.UTC(d.y, d.m - 1, d.d)).getUTCDay()];
                return `<li class="${ldStr(e.ld!) < today ? 'past' : ''}" style="--c:${c}"><div class="d">${d.d}<small>${dw}</small></div><div><b>${esc(
                  e.title
                )}</b><span>${esc(e.detail)}${e.time ? ` Peak/instant ${evTime(e)}.` : ''}${e.best ? ` Best: ${esc(e.best)}.` : ''}</span></div></li>`;
              })
              .join('')}</ul></div>`;
          })
          .join('') || '<p class="muted">No events in this category.</p>';
    }

    /* ---------- simulations ---------- */
    const SIMART: Record<string, string> = {
      ecl: '<circle cx="80" cy="50" r="22" fill="#ffd27a"/><circle cx="92" cy="47" r="21" fill="#070b1d"/><circle cx="92" cy="47" r="21" fill="none" stroke="#ffb35c" stroke-width="1" opacity=".6"/>',
      mars: '<path d="M20 70 C60 20 90 20 100 45 C108 62 90 66 84 52 C78 38 110 28 150 40" fill="none" stroke="#ff8a5c" stroke-width="2" stroke-dasharray="4 4"/><circle cx="150" cy="40" r="8" fill="#ff8a5c"/>',
      moon: '<circle cx="60" cy="52" r="20" fill="#3b7fd9"/><path d="M44 50c8-4 14 4 26 0" stroke="#7fd28f" stroke-width="3" fill="none"/><ellipse cx="60" cy="52" rx="62" ry="18" fill="none" stroke="#9ef3e8" stroke-dasharray="3 4" opacity=".7"/><circle cx="122" cy="52" r="8" fill="#e8dfcc"/>',
      frames: '<circle cx="80" cy="50" r="12" fill="#ffd27a"/><ellipse cx="80" cy="50" rx="50" ry="22" fill="none" stroke="#22c7b5"/><ellipse cx="80" cy="50" rx="30" ry="12" fill="none" stroke="#ff8a3d"/><circle cx="130" cy="50" r="4" fill="#9ef3e8"/>',
      jump: '<path d="M0 82 Q80 70 160 82 V100 H0Z" fill="#3a2c4e"/><path d="M40 78 Q80 10 120 78" fill="none" stroke="#ff8a3d" stroke-width="2" stroke-dasharray="3 4"/><circle cx="80" cy="34" r="6" fill="#9ef3e8"/>'
    };
    function renderSims() {
      const el = $('#sims');
      if (!el) return;
      el.innerHTML = SIM_LINKS.map(
        (s) =>
          `<a class="sim" href="${esc(s.href)}"><span class="art"><svg viewBox="0 0 160 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="160" height="100" fill="#070b1d"/><g fill="#fff" opacity=".5"><circle cx="14" cy="12" r=".8"/><circle cx="140" cy="18" r=".7"/><circle cx="30" cy="80" r=".6"/><circle cx="120" cy="88" r=".8"/><circle cx="70" cy="10" r=".6"/></g>${SIMART[s.art] || ''
          }</svg></span><div><b>${esc(s.t)}</b><p>${esc(s.d)}</p></div></a>`
      ).join('');
    }

    /* ---------- subscribe ---------- */
    function initSubscribe() {
      const f = $<HTMLFormElement>('#subform');
      if (!f) return;
      const msg = $('#submsg')!;
      const wa = $<HTMLAnchorElement>('#walink')!;
      if (WHATSAPP_URL) {
        wa.href = WHATSAPP_URL;
        wa.target = '_blank';
        wa.rel = 'noopener';
      } else {
        wa.addEventListener('click', (e) => {
          e.preventDefault();
          msg.textContent = 'WhatsApp updates are not connected yet in this preview.';
        });
      }
      f.addEventListener('submit', async (e) => {
        e.preventDefault();
        const v = ($<HTMLInputElement>('#subemail')?.value || '').trim();
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)) {
          msg.textContent = 'Please enter a valid email address.';
          return;
        }
        if (!SUBSCRIBE_URL) {
          msg.textContent = 'Signup is not connected yet in this preview, so nothing was sent.';
          return;
        }
        try {
          const r = await fetch(SUBSCRIBE_URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: v }) });
          msg.textContent = r.ok ? 'Thanks! Check your inbox to confirm.' : 'Something went wrong. Please try again.';
        } catch {
          msg.textContent = 'Something went wrong. Please try again.';
        }
      });
    }

    /* ---------- glue ---------- */
    function renderGlance() {
      try {
        renderTonight();
      } catch (e) {
        console.error(e);
      }
      try {
        renderPlanets();
      } catch (e) {
        console.error(e);
      }
      try {
        renderSeason();
      } catch (e) {
        console.error(e);
      }
      renderEvents();
    }
    on(root, 'click', (ev) => {
      const target = ev.target as HTMLElement;
      const b = target.closest('[data-pt]') as HTMLElement | null;
      if (b) {
        PT = b.dataset.pt || 'ev';
        root.querySelectorAll('[data-pt]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
        renderPlanets();
        return;
      }
      const c = target.closest('[data-ct]') as HTMLElement | null;
      if (c) {
        CT = c.dataset.ct || 'all';
        root.querySelectorAll('[data-ct]').forEach((x) => x.setAttribute('aria-pressed', String(x === c)));
        renderCalendar();
      }
    });
    let rzT: number;
    on(window, 'resize', () => {
      clearTimeout(rzT);
      rzT = window.setTimeout(() => {
        try {
          renderPlanets();
        } catch { }
      }, 200);
    });
    const glInt = window.setInterval(renderGlance, 5 * 60000);
    cleanups.push(() => clearInterval(glInt));

    /* ---------- dark-sky postcard scenes ---------- */
    function pcScene(kind: string, c: string, seedNum: number) {
      let s = seedNum * 9301 + 49297;
      const r = () => (s = (s * 9301 + 49297) % 233280) / 233280;
      const ridge = (base: number, amp: number, n: number, jag?: boolean) => {
        let d = `M0 250L0 ${base}`;
        for (let i = 0; i <= n; i++) {
          const x = (i * 400) / n;
          d += `L${x.toFixed(1)} ${(base - (jag ? (i % 2 ? amp * (0.6 + r() * 0.4) : amp * r() * 0.35) : amp * r())).toFixed(1)}`;
        }
        return d + 'L400 250Z';
      };
      const smooth = (base: number, amp: number, k: number, ph: number) => {
        let d = `M0 250L0 ${base}`;
        for (let x = 0; x <= 400; x += 10) d += `L${x} ${(base - amp * Math.sin((x / 400) * Math.PI * k + ph)).toFixed(1)}`;
        return d + 'L400 250Z';
      };
      let st = '';
      for (let i = 0; i < 70; i++)
        st += `<circle class="${i % 4 ? '' : 'tw'}" cx="${(r() * 400).toFixed(1)}" cy="${(r() * 150).toFixed(1)}" r="${(r() * 1 + 0.3).toFixed(2)}" fill="#fff" opacity="${(
          0.35 +
          r() * 0.65
        ).toFixed(2)}"/>`;
      const id = 'pc' + seedNum;
      const mw = `<ellipse cx="200" cy="70" rx="260" ry="26" fill="url(#${id}m)" transform="rotate(-24 200 90)" opacity=".75"/>`;
      let far = '',
        near = '';
      if (kind === 'hanle') {
        far = `<path d="${ridge(150, 70, 8, true)}" fill="#25335e"/>`;
        near = `<path d="${ridge(
          195,
          26,
          6
        )}" fill="#0b1124"/><g transform="translate(262 168)" fill="#0b1124"><rect x="-12" y="0" width="24" height="14"/><path d="M-13 1A13 13 0 0 1 13 1Z"/></g><rect x="268" y="152" width="3" height="11" fill="${c}" opacity=".9" transform="rotate(-30 269 160)"/>`;
      } else if (kind === 'pench') {
        far = `<path d="${smooth(175, 18, 2.2, 1)}" fill="#1d2b4d"/>`;
        let t = '';
        for (let x = 0; x <= 400; x += 9) {
          const h = 18 + r() * 22;
          t += `<path d="M${x - 7} 210L${x} ${210 - h}L${x + 7} 210Z"/>`;
        }
        near = `<g fill="#0a1020">${t}</g><rect x="0" y="206" width="400" height="44" fill="#0a1020"/><g fill="#0a1020"><rect x="300" y="150" width="3" height="58"/><rect x="316" y="150" width="3" height="58"/><rect x="296" y="142" width="28" height="9"/><path d="M294 142L310 130L326 142Z"/></g>`;
      } else if (kind === 'spiti') {
        far = `<path d="${ridge(160, 95, 10, true)}" fill="#2a3a66"/><path d="${ridge(160, 95, 10, true).replace(/fill.*$/, '')}" fill="none"/>`;
        near = `<path d="${ridge(
          205,
          22,
          7
        )}" fill="#0b1124"/><g fill="#0b1124"><rect x="90" y="176" width="18" height="14"/><rect x="104" y="170" width="14" height="20"/><rect x="118" y="178" width="12" height="12"/></g><g fill="${c}" opacity=".85"><rect x="95" y="181" width="2" height="2"/><rect x="109" y="175" width="2" height="2"/></g>`;
      } else if (kind === 'kutch') {
        far = `<rect x="0" y="182" width="400" height="68" fill="url(#${id}w)"/>`;
        near = `<line x1="0" y1="182" x2="400" y2="182" stroke="#9fb4e6" stroke-opacity=".35"/><g fill="#0b1124"><circle cx="140" cy="171" r="2.4"/><rect x="138.4" y="173" width="3.2" height="9" rx="1.2"/></g><ellipse cx="200" cy="215" rx="140" ry="6" fill="#fff" opacity=".05"/>`;
      } else if (kind === 'thar') {
        far = `<path d="${smooth(190, 20, 1.6, 0.4)}" fill="#3a2a3a"/>`;
        near = `<path d="${smooth(225, 26, 2.4, 2)}" fill="#120c14"/><path d="M250 205L268 182L286 205Z" fill="#120c14"/><path d="M262 205L268 192L274 205Z" fill="${c}" opacity=".8"/>`;
      } else {
        far = `<path d="${smooth(180, 22, 1.3, 0.8)}" fill="#22305a"/><path d="${smooth(198, 14, 2.1, 2.4)}" fill="#141e3c"/>`;
        near = `<path d="${smooth(222, 10, 1.8, 0.2)}" fill="#090e1e"/><g fill="#090e1e"><rect x="96" y="176" width="3" height="40"/><circle cx="97" cy="170" r="14"/><circle cx="88" cy="178" r="9"/><circle cx="107" cy="177" r="10"/></g>`;
      }
      return `<svg viewBox="0 0 400 250" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><linearGradient id="${id}s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#03050e"/><stop offset=".62" stop-color="#121d44"/><stop offset="1" stop-color="${c}" stop-opacity=".55"/></linearGradient>
       <radialGradient id="${id}m"><stop offset="0" stop-color="#e8e2ff" stop-opacity=".45"/><stop offset=".5" stop-color="#9ef3e8" stop-opacity=".12"/><stop offset="1" stop-color="#9ef3e8" stop-opacity="0"/></radialGradient>
       <linearGradient id="${id}w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8fa3d6" stop-opacity=".55"/><stop offset="1" stop-color="#1a2348"/></linearGradient></defs>
       <rect width="400" height="250" fill="url(#${id}s)"/>${mw}<g>${st}</g><g class="far">${far}</g>${near}</svg>`;
    }
    function renderPlaces() {
      root!.querySelectorAll('.pc-art[data-scene]').forEach((el, i) => {
        if (el.querySelector('svg')) return;
        const place = el.closest('.place');
        const c = place ? getComputedStyle(place).getPropertyValue('--c').trim() || '#22c7b5' : '#22c7b5';
        const cc = c.startsWith('var') ? '#22c7b5' : c;
        el.insertAdjacentHTML('afterbegin', pcScene((el as HTMLElement).dataset.scene || '', cc, i + 3));
      });
    }

    /* ---------- editions grid ---------- */
    interface EditionRow {
      edition_id: string;
      slug: string;
      week_start: string;
      week_end: string;
      status: string;
    }
    const S: { rows: EditionRow[]; page: number } = { rows: [], page: 1 };
    function phSvg(r: EditionRow, i: number) {
      const k = r.edition_id;
      const h = [...k].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
      const R = ((n: number) => () => ((n = (n * 1103515245 + 12345) >>> 0) / 4294967296))(h);
      const P = [
        ['#070b1d', '#1b2b63', '#ff8a3d'],
        ['#06101c', '#123e4f', '#22c7b5'],
        ['#0b0816', '#3a2251', '#ff9a6a'],
        ['#050a17', '#1d3a6e', '#9ef3e8']
      ][h % 4];
      const m = moonAt(Date.parse(r.week_start + 'T21:00:00+05:30') + 3 * 864e5);
      const mx = 90 + R() * 220;
      const my = 55 + R() * 50;
      let st = '';
      for (let j = 0; j < 46; j++)
        st += `<circle cx="${(R() * 400).toFixed(1)}" cy="${(R() * 190).toFixed(1)}" r="${(R() * 1.1 + 0.3).toFixed(2)}" opacity="${(0.35 + R() * 0.65).toFixed(2)}"/>`;
      const ridge = (base: number, amp: number, n: number) => {
        let d = `M0 300L0 ${base}`;
        for (let j = 0; j <= n; j++) d += `L${((j * 400) / n).toFixed(1)} ${(base - R() * amp).toFixed(1)}`;
        return d + 'L400 300Z';
      };
      const id = 'p' + i;
      return `<svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><linearGradient id="${id}s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${P[0]}"/><stop offset=".72" stop-color="${P[1]}"/><stop offset="1" stop-color="${P[2]}" stop-opacity=".9"/></linearGradient>
       <radialGradient id="${id}g"><stop offset="0" stop-color="#ffe9cf" stop-opacity=".55"/><stop offset="1" stop-color="#ffe9cf" stop-opacity="0"/></radialGradient><radialGradient id="${id}m" cx=".4" cy=".35"><stop offset="0" stop-color="#fffaf0"/><stop offset="1" stop-color="#d9cdb3"/></radialGradient></defs>
       <rect width="400" height="300" fill="url(#${id}s)"/><g fill="#fff">${st}</g>
       <circle cx="${mx}" cy="${my}" r="46" fill="url(#${id}g)"/><circle cx="${mx}" cy="${my}" r="15" fill="#3a4262" opacity=".7"/><path d="${moonPath(
        m.f,
        m.wax,
        +mx.toFixed(1),
        +my.toFixed(1),
        15
      )}" fill="url(#${id}m)"/>
       <path d="${ridge(222, 40, 9)}" fill="${P[1]}" opacity=".55"/><path d="${ridge(250, 34, 7)}" fill="#0a1022" opacity=".85"/><path d="${ridge(282, 30, 6)}" fill="#04060e"/></svg>`;
    }
    function card(r: EditionRow, i: number, T: string) {
      const cur = r.week_start <= T && T <= r.week_end;
      const rg = range(r.week_start, r.week_end);
      return `<a class="wk" href="${WEEK_URL(r.slug)}" style="animation-delay:${i * 45}ms" aria-label="Skywatch ${rg}">
       <figure>${phSvg(r, i)}<img src="${IMG_URL(esc(r.edition_id))}" alt="Night sky highlights, ${rg}" loading="lazy" onerror="this.remove()">${cur ? '<span class="badge">This week</span>' : ''
        }</figure>
       <div class="cap"><h3>${rg}</h3><span class="go" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M5 12h14M13 6l6 6-6 6"/></svg></span></div></a>`;
    }
    function renderGrid(scroll: boolean) {
      const n = S.rows.length;
      const pages = Math.max(1, Math.ceil(n / PAGE_SIZE));
      S.page = Math.min(Math.max(1, S.page), pages);
      const T = todayIST();
      const list = S.rows.slice((S.page - 1) * PAGE_SIZE, S.page * PAGE_SIZE);
      const countEl = $('#count');
      if (countEl) countEl.innerHTML = `<b>${n}</b> edition${n === 1 ? '' : 's'}`;
      const gridEl = $('#grid');
      if (gridEl) gridEl.innerHTML = list.length ? list.map((r, i) => card(r, i, T)).join('') : '<div class="none">The first weekly edition is on its way.</div>';
      const b = (p: number, html: string, lab: string, dis: boolean) => `<button data-pg="${p}" aria-label="${lab}" ${dis ? 'disabled' : ''}>${html}</button>`;
      const nums: Array<number | string> = [];
      for (let p = 1; p <= pages; p++) {
        if (p === 1 || p === pages || Math.abs(p - S.page) <= 1) nums.push(p);
        else if (nums[nums.length - 1] !== '…') nums.push('…');
      }
      const pagerEl = $('#pager');
      if (pagerEl)
        pagerEl.innerHTML =
          pages > 1
            ? b(S.page - 1, '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M15 6l-6 6 6 6"/></svg>', 'Previous page', S.page === 1) +
            nums
              .map((p) =>
                p === '…'
                  ? '<span class="gap">…</span>'
                  : `<button class="pn${Math.abs(+p - S.page) <= 1 || p === 1 || p === pages ? ' near' : ''}" data-pg="${p}" ${p === S.page ? 'aria-current="page"' : ''
                  } aria-label="Page ${p}">${p}</button>`
              )
              .join('') +
            b(S.page + 1, '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M9 6l6 6-6 6"/></svg>', 'Next page', S.page === pages)
            : '';
      const pinfoEl = $('#pinfo');
      if (pinfoEl) pinfoEl.textContent = pages > 1 ? `Page ${S.page} of ${pages}` : '';
      if (scroll) {
        const edEl = $('#editions');
        if (edEl) {
          edEl.scrollIntoView({ behavior: RM ? 'auto' : 'smooth', block: 'start' });
        }
      }
    }
    async function boot() {
      const m = location.hash.match(/^#page-(\d+)$/);
      if (m) S.page = +m[1];
      try {
        const idx = await getSkywatchIndex();
        S.rows = idx
          .filter((x) => PREVIEW || (x.status || 'published').toLowerCase() === 'published')
          .sort((a, b) => (b.week_start || '').localeCompare(a.week_start || ''));
      } catch {
        const g = $('#grid');
        if (g) g.innerHTML = '<div class="none">Could not load the editions list.</div>';
        return;
      }
      if (!destroyed) {
        renderGrid(false);
        if (m) setTimeout(() => renderGrid(true), 80);
      }
    }
    on(root, 'click', (e) => {
      const target = e.target as HTMLElement;
      const pg = target.closest('[data-pg]') as HTMLElement | null;
      if (pg && pg.dataset.pg) {
        S.page = +pg.dataset.pg;
        renderGrid(true);
        return;
      }
      const a = target.closest('a[href^="#"]') as HTMLAnchorElement | null;
      if (a) {
        const hash = a.getAttribute('href');
        if (hash && hash.length > 1) {
          const targetEl = $(hash);
          if (targetEl) {
            e.preventDefault();
            targetEl.scrollIntoView({ behavior: RM ? 'auto' : 'smooth', block: 'start' });
          }
        }
      }
    });

    /* ---------- logo: random colour drift ---------- */
    {
      const lg = $<HTMLElement>('#ht .logo');
      if (lg) {
        let x = 0;
        const step = () => {
          let n: number;
          do {
            n = Math.random() * 100;
          } while (Math.abs(n - x) < 28);
          x = n;
          lg.style.backgroundPosition = n.toFixed(1) + '% 50%';
        };
        const t1 = window.setTimeout(step, 1600);
        const t2 = window.setInterval(() => {
          if (!document.hidden) step();
        }, RM ? 6000 : 2300);
        cleanups.push(() => {
          clearTimeout(t1);
          clearInterval(t2);
        });
      }
    }

    initCity();
    try {
      initHorizon();
    } catch (err) {
      console.error(err);
      $('#hz')?.classList.add('nogl');
    }
    const locSync = () => {
      if (EVENTS) renderCalendar();
    };
    on(window, 'skyloc', locSync);
    locSync();
    renderSims();
    renderPlaces();
    initSubscribe();
    renderGlance();
    loadEvents();
    boot();
    on(window, 'storage', (ev) => {
      const e = ev as StorageEvent;
      if (!e.key || e.key.startsWith('zw_skywatch_')) boot();
    });
    on(window, 'focus', () => {
      boot();
    });

    return () => {
      destroyed = true;
      cleanups.forEach((fn) => fn());
      delete document.documentElement.dataset.mode;
    };
  }, []);

  return (
    <div className="skywatch-page" data-mode={theme} ref={rootRef}>
      <div className="sw-header-overlay">
        <Header />
      </div>
      <canvas id="sky" aria-hidden="true"></canvas>

      <main>
        <section className="hz" id="hz" aria-labelledby="ht">
          <div className="htxt" id="htxt">
            <span className="kick">
              <i></i>Weekly night sky guide for India · IST
            </span>
            <h1 id="ht">
              <span className="sr">Zwosmos Skywatch</span>
              <span className="lw" aria-hidden="true">
                <span className="logo"></span>
              </span>
            </h1>
            <p className="lede">
              Your weekly guide to <strong>what's in India's night sky</strong>: meteor showers, planets, Moon phases, comets and deep-sky targets, with viewing times in IST and where in the country to look.
            </p>
            <p className="lede">
              A new edition every week, checked against trusted sources, for stargazers, students, astrophotographers and anyone who loves looking up.
            </p>
            <div className="cta">
              <a className="btn pri" href="#editions">
                Browse weekly editions
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <path d="M12 5v14M6 13l6 6 6-6" />
                </svg>
              </a>
              <a className="btn" href="#glance">
                This week's sky
              </a>
            </div>
          </div>
          <div className="skyread" id="skyRead" hidden aria-live="polite"></div>
          <a className="cue" href="#editions" aria-label="Scroll to weekly editions">
            <b></b>SCROLL
          </a>
        </section>

        <section className="bento-sec" id="glance" aria-labelledby="gh">
          <div className="wrap">
            <div className="head">
              <div>
                <h2 id="gh">Tonight's sky at a glance</h2>
                <p>Calculated live for any city in the world, in its local time. Nothing here needs a weekly update.</p>
              </div>
              <div className="cpick" id="cpick">
                <span className="cplabel" id="cpl">
                  Your location
                </span>
                <button className="cpbtn" id="cpbtn" type="button" aria-haspopup="listbox" aria-expanded="false" aria-labelledby="cpl cpn">
                  <span className="pin">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z" />
                      <circle cx="12" cy="9.5" r="2.5" />
                    </svg>
                  </span>
                  <span className="cpname">
                    <b id="cpn">Nagpur</b>
                    <small id="cpc">India · IST</small>
                  </span>
                  <svg className="chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                    <path d="M6 9l6 6 6-6" />
                  </svg>
                </button>
                <div className="cppop" id="cppop" hidden>
                  <div className="cpsearch">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <circle cx="11" cy="11" r="7" />
                      <path d="M20 20l-4-4" />
                    </svg>
                    <input id="cpq" type="text" placeholder="Search a city or country" autoComplete="off" aria-label="Search a city or country" aria-controls="cplist" />
                  </div>
                  <button className="cpgeo" id="cpgeo" type="button">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <circle cx="12" cy="12" r="3" />
                      <path d="M12 2v3M12 19v3M2 12h3M19 12h3" />
                      <circle cx="12" cy="12" r="8" />
                    </svg>
                    Use my current location
                  </button>
                  <p className="cpmsg" id="cpmsg" role="status"></p>
                  <ul className="cplist" id="cplist" role="listbox" aria-label="Cities"></ul>
                </div>
              </div>
            </div>
            <div className="bento">
              <article className="bx bx-tn" aria-labelledby="tnh">
                <header className="bh">
                  <span className="bi" style={{ ['--c' as any]: 'var(--te)' }}>
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                      <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
                    </svg>
                  </span>
                  <h3 id="tnh">
                    Tonight from <span className="cityname"></span>
                  </h3>
                </header>
                <div className="tnrow">
                  <div className="tmoon" id="tmoon"></div>
                  <div className="tdata">
                    <div className="ttl" id="ttl"></div>
                    <dl className="tfacts" id="tfacts"></dl>
                  </div>
                </div>
                <div className="tleg">
                  <span>
                    <i className="lg-tw"></i>Twilight
                  </span>
                  <span>
                    <i className="lg-dk"></i>Full darkness
                  </span>
                  <span>
                    <i className="lg-ml"></i>Moon up
                  </span>
                </div>
                <p className="tverdict" id="tverdict"></p>
              </article>
              <article className="bx bx-pl" aria-labelledby="plh">
                <header className="bh">
                  <span className="bi" style={{ ['--c' as any]: '#f2b84b' }}>
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                      <circle cx="12" cy="12" r="5" />
                      <ellipse cx="12" cy="12" rx="10" ry="3.4" transform="rotate(-20 12 12)" />
                    </svg>
                  </span>
                  <h3 id="plh">Planets tonight</h3>
                  <div className="seg2" role="group" aria-label="Time of night">
                    <button data-pt="ev" aria-pressed="true">
                      Evening
                    </button>
                    <button data-pt="mid" aria-pressed="false">
                      Midnight
                    </button>
                    <button data-pt="dawn" aria-pressed="false">
                      Before dawn
                    </button>
                  </div>
                </header>
                <div className="pstrip" id="pstrip" role="img" aria-label="Where the planets are in the sky"></div>
                <ul className="plist" id="plist"></ul>
                <p className="note">Positions from NASA JPL orbital elements, accurate to a fraction of a degree through 2050.</p>
              </article>
              <article className="bx bx-se" aria-labelledby="seh">
                <header className="bh">
                  <span className="bi" style={{ ['--c' as any]: 'var(--or)' }}>
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                      <circle cx="12" cy="12" r="4" />
                      <path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1" />
                    </svg>
                  </span>
                  <h3 id="seh">Season tracker</h3>
                </header>
                <div id="season"></div>
              </article>
              <article className="bx bx-ev" aria-labelledby="evh">
                <header className="bh">
                  <span className="bi" style={{ ['--c' as any]: '#ff6b6b' }}>
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                      <path d="M20 4L9 15M16 4l-9 9M20 8l-7 7" />
                      <circle cx="6" cy="18" r="2.2" />
                    </svg>
                  </span>
                  <h3 id="evh">Coming up in the sky</h3>
                  <a className="more" href="#calendar">
                    Full calendar
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                      <path d="M5 12h14M13 6l6 6-6 6" />
                    </svg>
                  </a>
                </header>
                <div className="evlist" id="evlist"></div>
              </article>
            </div>
          </div>
        </section>

        <section className="ed" id="editions" aria-labelledby="eh">
          <div className="wrap">
            <div className="head">
              <div>
                <h2 id="eh">Weekly editions</h2>
                <p>Pick a week to see its events, viewing windows and seven-night planner.</p>
              </div>
              <span className="count" id="count"></span>
            </div>
            <div className="grid" id="grid">
              <div className="skel"></div>
              <div className="skel"></div>
              <div className="skel"></div>
              <div className="skel"></div>
              <div className="skel"></div>
              <div className="skel"></div>
              <div className="skel"></div>
              <div className="skel"></div>
              <div className="skel"></div>
              <div className="skel"></div>
              <div className="skel"></div>
              <div className="skel"></div>
            </div>
            <nav className="pager" id="pager" aria-label="Edition pages"></nav>
            <p className="pinfo" id="pinfo"></p>
          </div>
        </section>

        <section className="sec" id="calendar" aria-labelledby="calh">
          <div className="wrap">
            <div className="head">
              <div>
                <h2 id="calh">Sky events calendar for India, 2026–27</h2>
                <p>Meteor shower peaks, eclipses, planet highlights and the seasons, with times in IST.</p>
              </div>
            </div>
            <div className="chips" id="calchips" role="group" aria-label="Filter events">
              <button data-ct="all" aria-pressed="true">
                All
              </button>
              <button data-ct="meteor" aria-pressed="false" style={{ ['--c' as any]: '#ff6b6b' }}>
                Meteor showers
              </button>
              <button data-ct="eclipse" aria-pressed="false" style={{ ['--c' as any]: '#a58bff' }}>
                Eclipses
              </button>
              <button data-ct="planet" aria-pressed="false" style={{ ['--c' as any]: '#f2b84b' }}>
                Planets
              </button>
              <button data-ct="season" aria-pressed="false" style={{ ['--c' as any]: 'var(--te)' }}>
                Seasons
              </button>
            </div>
            <p className="tznote" id="caltz" aria-live="polite"></p>
            <div className="cal" id="cal">
              <p className="muted">Loading the calendar…</p>
            </div>
            <p className="note">
              Sources: International Meteor Organization, National Astronomical Observatory of Japan, NASA eclipse predictions. Meteor rates are for an ideal dark sky; expect fewer from towns.
            </p>
          </div>
        </section>

        <section className="sec" id="dark-sky" aria-labelledby="dsh">
          <div className="wrap">
            <div className="head">
              <div>
                <h2 id="dsh">Best dark-sky places in India</h2>
                <p>Where the Milky Way still shows up clearly. Check access rules, permits and the weather before you go.</p>
              </div>
            </div>
            <div className="places">
              <article className="place" style={{ ['--c' as any]: 'var(--te)' }}>
                <div className="pc-art" data-scene="hanle">
                  <span className="pc-no" aria-hidden="true">
                    01
                  </span>
                  <div className="pc-cap">
                    <span className="tag">Ladakh · India's first dark sky reserve</span>
                    <h3>Hanle</h3>
                  </div>
                </div>
                <div className="pc-body">
                  <p>
                    Notified in December 2022, the reserve covers roughly a 22 km radius around Hanle inside the Changthang Wildlife Sanctuary, at about 4,500 m. It is home to the Indian Astronomical Observatory and local homestays offer community telescopes.
                  </p>
                </div>
                <dl className="stub">
                  <div>
                    <dt>Best months</dt>
                    <dd>Sep – Nov</dd>
                  </div>
                  <div>
                    <dt>Good to know</dt>
                    <dd>High altitude; check permit rules</dd>
                  </div>
                </dl>
              </article>
              <article className="place" style={{ ['--c' as any]: 'var(--or)' }}>
                <div className="pc-art" data-scene="pench">
                  <span className="pc-no" aria-hidden="true">
                    02
                  </span>
                  <div className="pc-cap">
                    <span className="tag">Maharashtra · India's first Dark Sky Park</span>
                    <h3>Pench Tiger Reserve</h3>
                  </div>
                </div>
                <div className="pc-body">
                  <p>
                    Certified in January 2024 by the International Dark-Sky Association (now DarkSky International), Pench became India's first Dark Sky Park and the fifth in Asia. It sits near Nagpur and pairs tiger safaris with night-sky sessions.
                  </p>
                </div>
                <dl className="stub">
                  <div>
                    <dt>Best months</dt>
                    <dd>Nov – Mar</dd>
                  </div>
                  <div>
                    <dt>Good to know</dt>
                    <dd>Follow park rules for night access</dd>
                  </div>
                </dl>
              </article>
              <article className="place" style={{ ['--c' as any]: '#5aa9ff' }}>
                <div className="pc-art" data-scene="spiti">
                  <span className="pc-no" aria-hidden="true">
                    03
                  </span>
                  <div className="pc-cap">
                    <span className="tag">Himachal Pradesh</span>
                    <h3>Spiti Valley</h3>
                  </div>
                </div>
                <div className="pc-body">
                  <p>
                    High, dry and sparsely lit, with villages like Kaza, Langza and Komic sitting under some of the clearest skies in the Himalaya. The summer Milky Way rises high overhead.
                  </p>
                </div>
                <dl className="stub">
                  <div>
                    <dt>Best months</dt>
                    <dd>May – Oct</dd>
                  </div>
                  <div>
                    <dt>Good to know</dt>
                    <dd>Roads can close in winter</dd>
                  </div>
                </dl>
              </article>
              <article className="place" style={{ ['--c' as any]: '#f2b84b' }}>
                <div className="pc-art" data-scene="kutch">
                  <span className="pc-no" aria-hidden="true">
                    04
                  </span>
                  <div className="pc-cap">
                    <span className="tag">Gujarat</span>
                    <h3>Rann of Kutch</h3>
                  </div>
                </div>
                <div className="pc-body">
                  <p>
                    A vast, flat salt desert with an unbroken horizon in every direction, ideal for watching constellations rise and set and for meteor showers.
                  </p>
                </div>
                <dl className="stub">
                  <div>
                    <dt>Best months</dt>
                    <dd>Nov – Feb</dd>
                  </div>
                  <div>
                    <dt>Good to know</dt>
                    <dd>Nights get cold; carry layers</dd>
                  </div>
                </dl>
              </article>
              <article className="place" style={{ ['--c' as any]: '#ff8a8a' }}>
                <div className="pc-art" data-scene="thar">
                  <span className="pc-no" aria-hidden="true">
                    05
                  </span>
                  <div className="pc-cap">
                    <span className="tag">Rajasthan</span>
                    <h3>Thar Desert near Jaisalmer</h3>
                  </div>
                </div>
                <div className="pc-body">
                  <p>
                    Dune camps away from town lights give wide, dry skies. Winter nights bring Orion, the Pleiades and bright planets high overhead.
                  </p>
                </div>
                <dl className="stub">
                  <div>
                    <dt>Best months</dt>
                    <dd>Oct – Mar</dd>
                  </div>
                  <div>
                    <dt>Good to know</dt>
                    <dd>Pick a camp far from the main dunes</dd>
                  </div>
                </dl>
              </article>
              <article className="place" style={{ ['--c' as any]: '#3ccf91' }}>
                <div className="pc-art" data-scene="netarhat">
                  <span className="pc-no" aria-hidden="true">
                    06
                  </span>
                  <div className="pc-cap">
                    <span className="tag">Jharkhand</span>
                    <h3>Netarhat</h3>
                  </div>
                </div>
                <div className="pc-body">
                  <p>
                    A quiet plateau hill station about 150 km from Ranchi, known for its sunrises and sunsets. Away from city glow, its post-monsoon and winter nights are worth a telescope.
                  </p>
                </div>
                <dl className="stub">
                  <div>
                    <dt>Best months</dt>
                    <dd>Oct – Feb</dd>
                  </div>
                  <div>
                    <dt>Good to know</dt>
                    <dd>Stay overnight; avoid Full Moon weeks</dd>
                  </div>
                </dl>
              </article>
            </div>
          </div>
        </section>

        <section className="sec" id="beginners" aria-labelledby="bgh">
          <div className="wrap">
            <div className="head">
              <div>
                <h2 id="bgh">Skywatching for beginners</h2>
                <p>No telescope needed. Most of what is in our weekly editions can be seen with your eyes or a pair of binoculars.</p>
              </div>
            </div>
            <div className="guide">
              <ol className="steps">
                <li>
                  <b>Pick your night.</b> The week around New Moon gives the darkest skies. Clear, dry nights after rain are often the sharpest.
                </li>
                <li>
                  <b>Get away from lights.</b> Even a rooftop with no lamps nearby helps. A village or hill station an hour outside town is far better.
                </li>
                <li>
                  <b>Let your eyes adjust.</b> Give them 20 minutes in the dark. Use a red light, and keep your phone screen dim.
                </li>
                <li>
                  <b>Start with the bright things.</b> The Moon, Venus, Jupiter and the brightest stars. Planets shine steadily while stars twinkle.
                </li>
                <li>
                  <b>Learn a few patterns.</b> Orion in winter, Scorpius in summer and the Big Dipper in spring lead you to everything else.
                </li>
                <li>
                  <b>Add binoculars.</b> A 7×50 or 10×50 pair shows craters on the Moon, Jupiter's four big moons and star clusters like the Pleiades.
                </li>
              </ol>
              <div className="gloss" aria-labelledby="glh">
                <h3 id="glh">Glossary</h3>
                <dl>
                  <div>
                    <dt>Magnitude</dt>
                    <dd>Brightness on a reversed scale: lower is brighter. Venus is about −4; the faintest stars you can see from a dark site are about +6.</dd>
                  </div>
                  <div>
                    <dt>ZHR</dt>
                    <dd>Zenithal hourly rate: the meteors an observer would see in an hour under a perfect, dark sky with the radiant overhead. Real counts are lower.</dd>
                  </div>
                  <div>
                    <dt>Radiant</dt>
                    <dd>The point in the sky that a shower's meteors appear to come from. The shower is named after its constellation.</dd>
                  </div>
                  <div>
                    <dt>Opposition</dt>
                    <dd>When an outer planet sits opposite the Sun: up all night and at its brightest.</dd>
                  </div>
                  <div>
                    <dt>Conjunction</dt>
                    <dd>When two objects appear close together in the sky, such as the Moon passing a planet.</dd>
                  </div>
                  <div>
                    <dt>Elongation</dt>
                    <dd>How far a planet appears from the Sun. Mercury and Venus are easiest to see near greatest elongation.</dd>
                  </div>
                  <div>
                    <dt>Penumbral eclipse</dt>
                    <dd>A lunar eclipse in which the Moon passes only through Earth's faint outer shadow, so the dimming is subtle.</dd>
                  </div>
                  <div>
                    <dt>Bortle scale</dt>
                    <dd>A 1–9 rating of sky darkness: 1 is a pristine site, 9 is an inner city.</dd>
                  </div>
                </dl>
              </div>
            </div>
          </div>
        </section>

        <section className="sec" id="phone-astro" aria-labelledby="pah">
          <div className="wrap">
            <div className="head">
              <div>
                <h2 id="pah">Photograph the night sky with your phone</h2>
                <p>Modern phones can capture stars, the Moon and even the Milky Way. Here is what makes the difference.</p>
              </div>
            </div>
            <div className="tips">
              <div className="tip">
                <b>Keep it still</b>
                <p>Use a small tripod or prop the phone on a bag. Set a 3–10 second timer so tapping doesn't shake it.</p>
              </div>
              <div className="tip">
                <b>Use night or pro mode</b>
                <p>Night mode stacks exposures for you. In pro mode, try 10–30 seconds at ISO 800–3200.</p>
              </div>
              <div className="tip">
                <b>Focus at infinity</b>
                <p>Tap to focus on a bright star or distant light, then lock focus. Never use digital zoom.</p>
              </div>
              <div className="tip">
                <b>Shoot RAW if you can</b>
                <p>RAW files keep more detail in the shadows, which helps when you brighten the stars later.</p>
              </div>
              <div className="tip">
                <b>Photographing the Moon</b>
                <p>The Moon is bright, so lower the exposure until the craters show, and use your phone's telephoto lens.</p>
              </div>
              <div className="tip">
                <b>Add the landscape</b>
                <p>A tree, temple or hill on the horizon turns a star photo into a scene. Twilight gives the best balance of land and sky.</p>
              </div>
            </div>
          </div>
        </section>

        <section className="sec" id="simulations" aria-labelledby="smh">
          <div className="wrap">
            <div className="head">
              <div>
                <h2 id="smh">Explore Zwosmos simulations</h2>
                <p>Hands-on 3D explainers that show why the sky behaves the way it does.</p>
              </div>
            </div>
            <div className="sims" id="sims"></div>
          </div>
        </section>

        <section className="sec" id="faq" aria-labelledby="fqh">
          <div className="wrap narrow">
            <div className="head">
              <div>
                <h2 id="fqh">Frequently asked questions</h2>
              </div>
            </div>
            <div className="faq">
              <details>
                <summary>Which planet is visible tonight in India?</summary>
                <p>
                  Open the Planets tonight panel above and pick your city. It shows which planets are up in the evening, at midnight and before dawn, with their direction and height. Venus and Jupiter are usually the brightest; planets shine steadily while stars twinkle.
                </p>
              </details>
              <details>
                <summary>When is the next full Moon?</summary>
                <p>
                  The Moon goes through its phases about every 29.5 days, so a full Moon comes roughly once a month. The hero at the top of this page shows tonight's real Moon phase, and each weekly edition lists the week's phases with dates in IST.
                </p>
              </details>
              <details>
                <summary>What is the best time to see a meteor shower in India?</summary>
                <p>
                  Usually from midnight until dawn on the peak night, when the radiant is high. Go somewhere dark, let your eyes adjust for 20 minutes and look at a wide area of sky. A shower peak near New Moon is far better than one near Full Moon.
                </p>
              </details>
              <details>
                <summary>Do I need a telescope to start skywatching?</summary>
                <p>No. The Moon, the bright planets, meteor showers, constellations and many star clusters are visible to the naked eye. Binoculars are the best first upgrade.</p>
              </details>
              <details>
                <summary>Can I see the Milky Way from a city?</summary>
                <p>
                  Rarely. City lights hide it. You need a dark site, a moonless night and clear air. In India, the bright core of the Milky Way is best seen from about March to October, with the clearest skies usually before the monsoon and just after it.
                </p>
              </details>
              <details>
                <summary>Are eclipse times the same across India?</summary>
                <p>
                  For a lunar eclipse, yes: everyone who can see the Moon sees it at the same moment. For a solar eclipse, the start, end and how much of the Sun is covered change from city to city. Never look at the Sun without certified eclipse glasses.
                </p>
              </details>
              <details>
                <summary>How often is Zwosmos Skywatch updated?</summary>
                <p>A new weekly edition is published every week, covering Monday to Sunday with all times in IST. The live panels on this page update automatically.</p>
              </details>
            </div>
          </div>
        </section>

        <section className="sec" id="subscribe" aria-labelledby="sbh">
          <div className="wrap">
            <div className="subbox">
              <div>
                <h2 id="sbh">Get the weekly sky in your inbox</h2>
                <p>One short email every week with the events worth stepping outside for. No spam, unsubscribe anytime.</p>
              </div>
              <form id="subform" className="subform" noValidate>
                <label className="sr" htmlFor="subemail">
                  Email address
                </label>
                <input id="subemail" type="email" placeholder="you@example.com" autoComplete="email" required />
                <button type="submit" className="btn pri">
                  Subscribe
                </button>
                <a className="btn wa" id="walink" href="#">
                  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2c-1.5 0-3-.4-4.3-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5c-.2 0-.4.1-.6.3-.2.2-.8.8-.8 2s.8 2.3.9 2.5c.1.2 1.6 2.5 4 3.5 1.5.6 2.1.7 2.8.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3z" />
                  </svg>
                  WhatsApp updates
                </a>
                <p className="submsg" id="submsg" role="status"></p>
              </form>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
};

export default SkywatchingPage;
