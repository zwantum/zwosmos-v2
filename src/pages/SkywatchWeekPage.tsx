import React, { useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import Header from '../components/layout/Header';
import Footer from '../components/layout/Footer';
import { useTheme } from '../contexts/ThemeContext';
import { useSEO } from '../lib/seoService';
import {
  getSkywatchIndex,
  getSkywatchEdition,
  quickCheckWeekJson,
  normalizeWeekKey,
  SkywatchEditionData,
  SkywatchEditionIndexItem
} from '../lib/skywatchService';
import './SkywatchWeekPage.css';

export const SkywatchWeekPage: React.FC = () => {
  const { weekSlug } = useParams<{ weekSlug?: string }>();
  const navigate = useNavigate();
  const { theme } = useTheme();
  const rootRef = useRef<HTMLDivElement | null>(null);

  useSEO({
    title: 'Zwosmos Skywatch · Weekly Night Sky Planner',
    description:
      'Zwosmos Skywatch: weekly skywatching planner for India with a celestial calendar, meteors, comets, planets, deep sky and a seven-day observing guide in IST.',
    type: 'website'
  });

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

    const $ = <T extends Element = HTMLElement>(s: string) => root.querySelector(s) as T | null;

    /* ---------- registry ---------- */
    const SECTIONS: Array<[string, string, string, string]> = [
      ['celestial_calendar', 'Celestial calendar', 'var(--or)', 'cal'],
      ['meteor_watch', 'Meteor watch', '#ff6b6b', 'met'],
      ['comet_watch', 'Comet watch', 'var(--te)', 'com'],
      ['planet_moon_watch', 'Planets & Moon', '#f2b84b', 'pla'],
      ['asteroid_transient_watch', 'Asteroids & transients', '#a58bff', 'ast'],
      ['deep_sky', 'Deep sky', '#5aa9ff', 'dsk'],
      ['solar_aurora', 'Sun & aurora', '#ffb020', 'sun'],
      ['citizen_science', 'Citizen science', '#3ccf91', 'cit']
    ];
    const SEC: Record<string, { name: string; c: string; ic: string }> = Object.fromEntries(
      SECTIONS.map((s) => [s[0], { name: s[1], c: s[2], ic: s[3] }])
    );

    const LOGO = `<svg class="lg" viewBox="0 0 792.95 271.79" aria-hidden="true" focusable="false"><defs><linearGradient id="hg" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="1586" y2="0" spreadMethod="repeat"><stop offset="0" style="stop-color:var(--ga)"/><stop offset=".25" style="stop-color:var(--gb)"/><stop offset=".5" style="stop-color:var(--gc)"/><stop offset=".75" style="stop-color:var(--gd)"/><stop offset="1" style="stop-color:var(--ga)"/><animateTransform attributeName="gradientTransform" type="translate" from="0 0" to="1586 0" dur="10s" repeatCount="indefinite"/></linearGradient></defs><path d="M116.33,105.67q3.48,0,4.21,4.2,0,3.48-4.21,4.21-3.48-.15-4.2-3.48H40.79q-.87,3.48-4.5,3.48-3.62-.44-3.91-4.21.29-3.62,3.91-4.2,3.19-24.65,25.23-36.11l29.29-13.77q23.64-12.47,24.8-39.01-2.9-.58-3.48-3.48H40.79q-.73,3.34-4.06,3.63-3.63,0-4.35-4.35,0-3.48,4.35-4.21,3.33.29,4.06,3.63h71.34q.72-3.34,4.2-3.63,3.48,0,4.21,4.21-.29,3.48-3.63,4.2-1.16,27.41-25.52,40.17l-29.29,13.77q-21.46,11.17-24.5,35.09,2.61.73,3.19,3.34h71.34Q112.85,105.96,116.33,105.67Z"/><path d="M255.68,105.81q3.33.73,3.48,4.06t-4.21,4.21q-3.48,0-4.2-4.21,0-1.88,1.45-3.04l-60.03-90.34c-.39.1-.78.2-1.16.29v89.03q3.19.73,3.62,3.92,0,3.18-3.04,4.35-3.19.72-4.93-2.03-1.45-3.05.87-5.22L127.5,16.49c-.58.2-1.16.29-1.74.29q-3.48,0-4.21-4.2,0-3.48,4.21-4.21,3.48,0,4.2,4.21,0,1.88-1.3,3.19l59.88,90.33c.39-.19.78-.29,1.16-.29V16.78q-3.33-.72-3.62-4.2,0-3.48,4.35-4.21,3.48,0,4.2,4.21,0,1.88-1.45,3.19l60.03,90.33c.39-.19.78-.29,1.16-.29V16.78q-3.33-.72-3.62-4.2,0-3.48,4.2-4.21,3.48,0,4.21,4.21-.29,3.48-3.48,4.2V105.81Z"/><path d="M317.16,12q21.02.43,35.02,14.35t14.71,34.95q-.58,20.88-14.42,34.8-13.85,13.92-34.73,14.5-21.03-.58-34.95-14.43-13.92-13.85-14.5-34.73.44-20.88,14.21-34.87Q296.28,12.58,317.16,12ZM317.16,109.15q20.44-.44,34.07-13.92,13.63-13.49,14.36-33.93-.58-20.45-14.07-33.93-13.48-13.49-33.78-14.07-20.45.44-34,13.92-13.56,13.49-14.14,33.79.43,20.3,13.85,33.93Q296.86,108.57,317.16,109.15ZM317.16,46.94q.58,8.85,3.04,11.31,2.47,2.47,11.31,3.05-8.84.43-11.31,2.9-2.46,2.46-3.04,11.31-.44-8.85-2.9-11.31-2.47-2.47-11.31-2.9,8.84-.58,11.31-3.05Q316.72,55.79,317.16,46.94Z"/><path d="M450.56,105.67q3.48.72,3.62,4.35-.43,3.62-4.06,4.06-3.33-.3-4.06-3.63h-71.34q-.72,3.34-4.2,3.63-3.48,0-4.21-4.21,0-3.48,4.21-4.2,3.48.14,4.2,3.48h71.34q.58-2.61,3.2-3.34-3.05-23.92-24.51-35.09l-29.29-13.77q-24.36-12.76-25.52-40.31-3.34-.73-3.63-4.06,0-3.48,4.21-4.21,3.48.29,4.2,3.63h71.34q.73-3.34,4.06-3.63,3.48,0,4.21,4.21,0,3.62-4.21,4.35-3.33-.29-4.06-3.63h-71.34q-.72,2.76-3.48,3.48,1.16,26.54,24.8,39.01l29.29,13.77Q447.37,81.02,450.56,105.67Z"/><path d="M561.77,105.81q3.19.73,3.49,4.06,0,3.48-4.21,4.21-3.48,0-4.21-4.21.29-3.33,3.48-4.06V16.78c-.19-.09-.38-.14-.58-.14l-45.96,91.64c-.1.19-.29.29-.58.29-.19,0-.39-.1-.58-.29l-45.97-91.64c-.19,0-.38.05-.58.14v89.03q3.34.73,3.63,4.06,0,3.48-4.35,4.21-3.48,0-4.21-4.21.29-3.33,3.63-4.06V16.78q-3.34-.72-3.63-4.2,0-3.48,4.21-4.21,3.62,0,4.35,4.21-.15,2.17-1.89,3.48l45.39,90.48,45.39-90.48q-1.75-1.31-1.75-3.48,0-3.48,4.21-4.21,3.48,0,4.21,4.21-.3,3.48-3.49,4.2V105.81Z"/><path d="M623.26,12q21.02.43,35.01,14.35t14.72,34.95q-.58,20.88-14.43,34.8-13.85,13.92-34.73,14.5-21.02-.58-34.94-14.43-13.92-13.85-14.5-34.73.43-20.88,14.21-34.87Q602.37,12.58,623.26,12ZM623.26,109.15q20.44-.44,34.07-13.92,13.63-13.49,14.35-33.93-.58-20.45-14.06-33.93-13.49-13.49-33.79-14.07-20.44.44-34,13.92-13.56,13.49-14.14,33.79.44,20.3,13.85,33.93Q602.95,108.57,623.26,109.15ZM623.26,46.94q.57,8.85,3.04,11.31,2.46,2.47,11.31,3.05-8.85.43-11.31,2.9-2.47,2.46-3.04,11.31-.44-8.85-2.91-11.31-2.46-2.47-11.31-2.9,8.85-.58,11.31-3.05Q622.82,55.79,623.26,46.94Z"/><path d="M756.65,105.67q3.48.72,3.63,4.35-.44,3.62-4.06,4.06-3.34-.3-4.06-3.63h-71.34q-.73,3.34-4.21,3.63-3.47,0-4.2-4.21,0-3.48,4.2-4.2,3.48.14,4.21,3.48h71.34q.58-2.61,3.19-3.34-3.05-23.92-24.51-35.09l-29.29-13.77q-24.36-12.76-25.52-40.31-3.33-.73-3.62-4.06,0-3.48,4.2-4.21,3.48.29,4.21,3.63h71.34q.72-3.34,4.06-3.63,3.48,0,4.2,4.21,0,3.62-4.2,4.35-3.34-.29-4.06-3.63h-71.34q-.73,2.76-3.48,3.48,1.16,26.54,24.79,39.01l29.29,13.77Q753.46,81.02,756.65,105.67Z"/><path d="M89.51,255.67q3.48.72,3.62,4.35-.43,3.62-4.06,4.06-3.33-.29-4.06-3.63H13.67q-.72,3.34-4.2,3.63-3.48,0-4.21-4.21,0-3.48,4.21-4.2,3.48.14,4.2,3.48h71.34q.58-2.61,3.19-3.34-3.04-23.92-24.5-35.09l-29.29-13.77q-24.36-12.76-25.52-40.31-3.34-.73-3.63-4.06,0-3.48,4.21-4.21,3.48.29,4.2,3.63h71.34q.73-3.34,4.06-3.63,3.48,0,4.21,4.21,0,3.62-4.21,4.35-3.33-.29-4.06-3.63H13.67q-.72,2.76-3.48,3.48,1.16,26.54,24.8,39.01l29.29,13.77Q86.32,231.02,89.51,255.67Z"/><path d="M167.95,255.67q3.48,0,4.21,4.2,0,3.48-4.21,4.21-3.48,0-4.2-4.21c0-.87.29-1.69.87-2.46l-45.53-45.53h-14.07v43.93q3.34.73,3.63,4.06,0,3.48-4.35,4.21-3.48,0-4.21-4.21.29-3.33,3.63-4.06v-89.03q-3.34-.72-3.63-4.2,0-3.48,4.21-4.21,3.48,0,4.35,4.21-.29,3.48-3.63,4.2v43.79h14.36q19.14-.43,32.41-12.69t15.29-31.24q-3.04-.73-3.33-4.06,0-3.48,4.2-4.21,3.48,0,4.35,4.21-.43,3.62-3.91,4.2-2.03,19.14-15.15,31.61-13.13,12.47-32.41,13.49l44.66,44.66Q166.65,255.67,167.95,255.67Z"/><path d="M251.04,158.37q3.48,0,4.2,4.21,0,3.48-4.2,4.2-1.02,0-2.03-.43l-33.93,45.09v44.37q3.33.73,3.48,4.06t-4.21,4.21q-3.48,0-4.2-4.21.29-3.33,3.62-4.06v-44.37l-34.07-45.09q-.87.43-2.03.43-3.19-.14-4.06-3.33-.44-3.19,2.46-4.79,3.05-1.01,5.08,1.6,1.74,2.75-.44,5.22l33.64,44.66,33.64-44.66q-1.16-1.16-1.16-2.9Q246.83,159.1,251.04,158.37Z"/><path d="M387.92,255.81q3.33.73,3.48,4.06t-4.21,4.21q-3.48,0-4.2-4.21,0-1.88,1.45-3.04l-60.03-90.34c-.39.1-.78.2-1.16.29v89.03q3.19.73,3.62,3.92,0,3.18-3.04,4.35-3.19.72-4.93-2.03-1.45-3.05.87-5.22l-60.03-90.34c-.58.2-1.16.29-1.74.29q-3.48,0-4.21-4.2,0-3.48,4.21-4.21,3.48,0,4.2,4.21,0,1.88-1.3,3.19l59.88,90.33c.39-.19.78-.29,1.16-.29v-89.03q-3.33-.72-3.62-4.2,0-3.48,4.35-4.21,3.48,0,4.2,4.21,0,1.88-1.45,3.19l60.03,90.33c.39-.19.78-.29,1.16-.29v-89.03q-3.33-.72-3.62-4.2,0-3.48,4.2-4.21,3.48,0,4.21,4.21-.29,3.48-3.48,4.2V255.81Z"/><path d="M481.3,255.81q3.33.73,3.62,4.06,0,3.48-4.2,4.21-3.63,0-4.35-4.21.29-3.33,3.62-4.06v-89.03c-.48-.09-.96-.29-1.45-.58l-74.53,90.92q2.03,2.61.15,5.36-2.18,2.61-5.22,1.45-3.05-1.6-2.47-4.93,1.02-3.19,4.35-3.33c.78,0,1.45.19,2.03.58l74.68-90.77q-1.89-2.47-.44-5.08,1.75-2.46,4.79-1.88,2.9,1.01,3.04,4.06-.29,3.48-3.62,4.2V255.81ZM458.1,209.41q.58,8.85,3.04,11.31t11.31,2.9q-8.84.58-11.31,3.05-2.46,2.46-3.04,11.31-.44-8.85-2.9-11.31-2.47-2.47-11.31-3.05,8.84-.43,11.31-2.9Q457.66,218.26,458.1,209.41Z"/><path d="M593.53,158.37q3.62,0,4.35,4.21,0,3.62-4.35,4.35-3.34-.29-4.06-3.63h-45.68v92.51q3.34.73,3.63,4.06,0,3.48-4.21,4.21-3.62,0-4.35-4.21.29-3.33,3.63-4.06v-92.51h-44.66q-.73,3.34-4.21,3.48t-4.2-4.2q0-3.48,4.2-4.21,3.48.29,4.21,3.63h91.64Q590.19,158.66,593.53,158.37Z"/><path d="M685.02,255.67q3.48,0,4.21,4.2,0,3.48-4.21,4.21-3.48-.29-4.2-3.63h-26.97q-21.03-.43-34.87-14.35t-14.43-34.95v-44.51q-3.34-.73-3.63-4.06,0-3.48,4.21-4.21,3.33.29,4.06,3.63h71.63q.72-3.34,4.2-3.63,3.48,0,4.21,4.21,0,3.62-4.21,4.35-3.48-.29-4.2-3.63h-71.63q-.58,2.76-3.34,3.48v44.52q.44,20.3,14,33.85,13.55,13.56,33.85,14h27.12Q681.54,255.96,685.02,255.67Z"/><path d="M703.87,162.58q-.29,3.48-3.62,4.2v89.03q3.33.73,3.62,4.06,0,3.48-4.35,4.21-3.48,0-4.2-4.21.29-3.33,3.62-4.06v-89.03q-3.33-.72-3.62-4.2,0-3.48,4.2-4.21Q703.15,158.37,703.87,162.58ZM780,255.81q3.33.73,3.62,4.06,0,3.48-4.2,4.21-3.48,0-4.21-4.21.15-3.33,3.48-4.06v-40.31h-.14q-3.34-.29-4.06-3.62h-58.73c-.29,0-.48-.2-.58-.58,0-.39.2-.63.58-.73h58.73q.72-3.33,4.06-3.62c.09,0,.14.05.14.14v-40.31q-3.33-.72-3.48-4.2t4.21-4.21q3.48,0,4.2,4.21-.29,3.48-3.62,4.2v40.46q2.75,1.45,2.75,4.06,0,2.61-2.75,3.91V255.81Z"/></svg>`;
    const D = 'class="d" pathLength="1"';
    const SPIN = (cx: number, cy: number, dur: number, rev?: boolean) =>
      `<animateTransform attributeName="transform" type="rotate" from="0 ${cx} ${cy}" to="${rev ? -360 : 360} ${cx} ${cy}" dur="${dur}s" repeatCount="indefinite"/>`;

    function moonPath(f: number, wax: boolean, cx: number, cy: number, r: number) {
      if (f >= 0.995) return `M${cx},${cy - r}A${r},${r} 0 1 1 ${cx},${cy + r}A${r},${r} 0 1 1 ${cx},${cy - r}Z`;
      if (f <= 0.005) return '';
      const rx = Math.abs(1 - 2 * f) * r;
      const cres = f < 0.5;
      const s1 = wax ? 1 : 0;
      const s2 = wax ? (cres ? 0 : 1) : cres ? 1 : 0;
      return `M${cx},${cy - r}A${r},${r} 0 0 ${s1} ${cx},${cy + r}A${rx},${r} 0 0 ${s2} ${cx},${cy - r}Z`;
    }

    const ICON: Record<string, (...args: any[]) => string> = {
      wk: (id: string) => {
        const ph = [0.12, 0.3, 0.5, 0.68, 0.85, 1, 0.82];
        let m = '';
        ph.forEach((f, i) => {
          const a = ((168 - (i * 156) / 6) * Math.PI) / 180;
          const x = 24 + 17 * Math.cos(a);
          const y = 37 - 17 * Math.sin(a);
          m += `<g class="a-seq" style="animation-delay:${(i * 0.4).toFixed(1)}s"><circle cx="${x.toFixed(2)}" cy="${y.toFixed(
            2
          )}" r="2.5"/><path d="${moonPath(f, true, +x.toFixed(2), +y.toFixed(2), 2.5)}" fill="url(#${id})" stroke="none"/></g>`;
        });
        return `<defs><linearGradient id="${id}" x1="0" x2="1"><stop offset="0" stop-color="var(--te)"/><stop offset="1" stop-color="var(--or)"/></linearGradient></defs>
        <path ${D} d="M3 37h42"/><path class="dim" d="M8 40l-2 2.4M14 40l-2 2.4M20 40l-2 2.4M26 40l-2 2.4M32 40l-2 2.4M38 40l-2 2.4M44 40l-2 2.4"/>
        <path class="dim" d="M7 37a17 17 0 0 1 34 0" stroke-dasharray=".8 2.4"/>${m}
        <circle class="t a-tw" cx="24" cy="12.5" r=".9"/><circle class="o a-tw" cx="10" cy="11" r=".7" style="animation-delay:1.2s"/><circle cx="39" cy="9" r=".5" fill="currentColor" stroke="none"/>`;
      },
      cal: (_id: string) => {
        let g = '';
        for (let r = 0; r < 3; r++)
          for (let c = 0; c < 5; c++) {
            if (r === 1 && c === 2) continue;
            g += `<rect x="${11.5 + c * 5.6}" y="${23 + r * 5.4}" width="3.2" height="2.6" rx=".6" class="dim"/>`;
          }
        return `<rect class="t" x="7" y="10" width="34" height="8" rx="3" opacity=".16"/><rect ${D} x="7" y="10" width="34" height="32" rx="3.2"/><path ${D} d="M7 18h34"/>
        <path d="M16 7.5v5M32 7.5v5"/><circle cx="16" cy="7" r="1"/><circle cx="32" cy="7" r="1"/>${g}
        <circle class="so a-glow" cx="24.3" cy="29.7" r="3.6"/><circle cx="24.3" cy="29.7" r="3.6" class="so"/><path class="o" d="${moonPath(0.32, true, 24.3, 29.7, 2.2)}"/>
        <path class="dim" d="M12 14h6M21 14h2"/>`;
      },
      met: (id: string) => `<defs><linearGradient id="${id}" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--or)" stop-opacity="0"/><stop offset="1" stop-color="var(--or)"/></linearGradient></defs>
        <circle class="dim" cx="37" cy="11" r="5.5" stroke-dasharray="1 1.8"/><circle class="t" cx="37" cy="11" r="1.6"/>
        ${[
          ['M33.5 14.5L15 33', 0],
          ['M32 11.5L9 20', 0.7],
          ['M36 15.5L29 39', 1.3],
          ['M34 13L6 34', 1.9],
          ['M38.5 15L37 30', 2.4]
        ]
          .map(([d, dl], i) => `<path d="${d}" stroke="url(#${id})" stroke-width="${i === 3 ? 1.4 : 1}"/><path class="a-streak so" pathLength="1" d="${d}" style="animation-delay:${dl}s" stroke-width="1.2"/>`)
          .join('')}
        <circle class="o" cx="15" cy="33" r="1"/><circle class="o" cx="6" cy="34" r="1.2"/>
        <g fill="currentColor" stroke="none" opacity=".55"><circle cx="9" cy="9" r=".5"/><circle cx="20" cy="6" r=".4"/><circle cx="44" cy="25" r=".45"/><circle cx="22" cy="42" r=".5"/></g>`,
      com: (id: string) => `<defs><linearGradient id="${id}" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--te)" stop-opacity=".55"/><stop offset="1" stop-color="var(--te)" stop-opacity="0"/></linearGradient></defs>
        <g><animateTransform attributeName="transform" type="rotate" values="-3 34 14;3 34 14;-3 34 14" dur="7s" repeatCount="indefinite"/>
         <path d="M31 17.5C24 25 15.5 33 5 41C13 31 20.5 22.5 28.5 13.5Z" fill="url(#${id})" stroke="none"/>
         <path ${D} d="M31.5 17.8C24 25.5 15 33.5 5 41"/><path ${D} d="M28.4 13.4C21 21.5 14.5 28.5 8 35.5"/>
         <path class="st dim" d="M33.6 17.4L17 44M35.8 17L23.5 44.5" stroke-dasharray="2 1.6"/></g>
        <circle class="dim" cx="34" cy="14" r="8" stroke-dasharray="1 1.6"/><circle cx="34" cy="14" r="4.6"/><circle class="o" cx="34" cy="14" r="2.1"/>
        <g fill="currentColor" stroke="none" opacity=".55"><circle cx="43" cy="30" r=".5"/><circle cx="11" cy="9" r=".45"/><circle cx="40" cy="41" r=".4"/></g>`,
      pla: (id: string) => `<defs><clipPath id="${id}c"><circle cx="22" cy="26" r="9"/></clipPath><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="var(--te)" stop-opacity=".35"/><stop offset="1" stop-color="var(--te)" stop-opacity=".05"/></linearGradient></defs>
        <g transform="rotate(-18 22 26)"><path class="dim" d="M5 26A17 4.8 0 0 1 39 26"/><path class="dim" d="M8.5 26A13.5 3.6 0 0 1 35.5 26"/></g>
        <circle cx="22" cy="26" r="9" fill="var(--bg)" stroke="none"/><circle cx="22" cy="26" r="9" fill="url(#${id})" stroke="none"/>
        <g clip-path="url(#${id}c)" class="dim"><path d="M12 21.5c6 1.5 14 1.5 20 0M12 25.5c6 1.6 14 1.6 20 0M12 29.5c6 1.4 14 1.4 20 0"/></g>
        <circle ${D} cx="22" cy="26" r="9"/>
        <g transform="rotate(-18 22 26)"><path d="M5 26A17 4.8 0 0 0 39 26" class="so"/><path class="dim" d="M8.5 26A13.5 3.6 0 0 0 35.5 26"/></g>
        <path class="dim" d="M44 26a22 12 0 1 1 -44 0a22 12 0 1 1 44 0" stroke-dasharray=".7 2.2" transform="translate(2 0)"/>
        <circle class="o" r="1.7"><animateMotion dur="12s" repeatCount="indefinite" path="M46 26a22 12 0 1 1 -44 0a22 12 0 1 1 44 0"/></circle>`,
      ast: () => `<g>${SPIN(21, 21, 40)}<path class="t" d="M12 18c1-5 6-8 11-7.2s9 4 9 9-3 9-8 10.2-10-1-11.5-5S11 21 12 18z" opacity=".14"/>
         <path ${D} d="M12 18c1-5 6-8 11-7.2s9 4 9 9-3 9-8 10.2-10-1-11.5-5S11 21 12 18z"/>
         <circle cx="18" cy="17" r="2.2"/><circle cx="25" cy="23" r="3"/><circle cx="17.5" cy="25" r="1.2"/><circle cx="26.5" cy="15" r="1"/><path class="dim" d="M14 21c2 .5 3 2 3 3.5"/></g>
        <path class="dim" d="M4 31l6-2.6M3 25.5l6-1.6M6 36l5-3"/>
        <path class="so" d="M30 31Q35.5 36 41 37.4" stroke-dasharray="1.6 1.6"/><path class="so" d="M38.6 34.8l2.6 2.6-3.4 1.2"/>
        <path class="t" d="M33 47a13 13 0 0 1 13-13V47z" opacity=".22"/><path ${D} d="M33 47a13 13 0 0 1 13-13"/><path class="dim st" d="M30 47a16 16 0 0 1 16-16"/>`,
      dsk: (id: string) => `<defs><radialGradient id="${id}"><stop offset="0" stop-color="var(--or)" stop-opacity=".9"/><stop offset="1" stop-color="var(--or)" stop-opacity="0"/></radialGradient></defs>
        <g transform="translate(24 24) rotate(-28) scale(1 .52)">
         <circle r="19" class="dim" stroke-dasharray=".8 2.4" vector-effect="non-scaling-stroke"/>
         <g>${SPIN(0, 0, 60)}
          <path vector-effect="non-scaling-stroke" ${D} d="M0 0c4-3.5 10.5-1.5 11.5 3.5s-4 10.5-11.5 10.5S-15 9-15 1.5"/>
          <path vector-effect="non-scaling-stroke" ${D} d="M0 0c-4 3.5-10.5 1.5-11.5-3.5s4-10.5 11.5-10.5S15-9 15-1.5"/>
          <path vector-effect="non-scaling-stroke" class="st" d="M5 5c3 3 2 6-1 7.5M-5-5c-3-3-2-6 1-7.5" opacity=".8"/>
         </g>
         <circle r="7" fill="url(#${id})" stroke="none"/><circle r="1.6" class="o"/>
        </g>
        <g fill="currentColor" stroke="none" opacity=".6"><circle cx="7" cy="9" r=".55"/><circle cx="41" cy="8" r=".45"/><circle cx="43" cy="37" r=".5"/><circle cx="9" cy="40" r=".4"/></g>
        <circle class="t a-tw" cx="40" cy="15" r=".8"/>`,
      sun: (id: string) => `<defs><radialGradient id="${id}"><stop offset="0" stop-color="var(--or)" stop-opacity=".55"/><stop offset="1" stop-color="var(--or)" stop-opacity=".08"/></radialGradient><linearGradient id="${id}a" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="var(--te)"/><stop offset="1" stop-color="var(--te)" stop-opacity="0"/></linearGradient></defs>
        <g>${SPIN(16, 18, 70)}${Array.from({ length: 12 }, (_, i) => {
          const a = (i * 30 * Math.PI) / 180;
          const r1 = 9.6;
          const r2 = i % 2 ? 12 : 13.8;
          return `<path d="M${(16 + r1 * Math.cos(a)).toFixed(2)} ${(18 + r1 * Math.sin(a)).toFixed(2)}L${(16 + r2 * Math.cos(a)).toFixed(2)} ${(
            18 +
            r2 * Math.sin(a)
          ).toFixed(2)}" class="${i % 2 ? 'dim' : 'so'}"/>`;
        }).join('')}</g>
        <circle cx="16" cy="18" r="7" fill="url(#${id})" stroke="none"/><circle ${D} cx="16" cy="18" r="7"/>
        <path class="dim" d="M12.5 16.5c1-.8 2-.8 3 0M15.5 20.5c1-.8 2-.8 3 0M17 14.8c.8-.5 1.6-.5 2.3 0"/>
        <g><animateTransform attributeName="transform" type="skewX" values="0;5;-3;0" dur="8s" repeatCount="indefinite"/>
         ${[29, 33, 37, 41].map((x, i) => `<path d="M${x} ${38 - (i % 2) * 2}c-1.5-4 1.5-7 0-11s1.5-6 0-${8 + i}" stroke="url(#${id}a)" stroke-width="1.3"/>`).join('')}</g>
        <path ${D} d="M3 40h42"/><path class="dim" d="M24 40l4-3.5 3.5 2.5 4.5-4.5 4 3.8 3.5-2 1.5 1.2"/>`,
      cit: () => `<path class="t" d="M30 43V37h3.4v6zM35.6 43v-9.5H39V43zM41.2 43V29.5h3.4V43z" opacity=".3"/><path d="M30 43V37h3.4v6M35.6 43v-9.5H39V43M41.2 43V29.5h3.4V43"/><path ${D} d="M28 43h18"/>
        <path class="so" d="M31.7 33.5l5.6-4.2 5.6-3.8" stroke-dasharray="1.4 1.4"/>
        <path ${D} d="M8 23.5l21-9.2 2.3 5.2-21 9.2z"/><path d="M5.6 25l2.6-1.2 2.3 5.2-2.6 1.2zM29.4 14.4l3-1.3 2.3 5.2-3 1.3z"/>
        <path d="M19 25.8L13 43M19.6 26l.4 17.5M20.4 25.6l6 16.6"/><circle cx="19.8" cy="25.6" r="1.3"/>
        <path class="o a-tw" d="M40 4.5l1.3 4.2 4.2 1.3-4.2 1.3L40 15.5l-1.3-4.2-4.2-1.3 4.2-1.3z"/>
        <path class="dim st" d="M35 13.5l-1.6.7" stroke-dasharray="1 1.2"/>`,
      moon: (id: string, f = 1, wax = true) => `<defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="var(--te)" stop-opacity=".5"/><stop offset="1" stop-color="var(--or)" stop-opacity=".5"/></linearGradient></defs>
        <g>${SPIN(24, 24, 90)}<circle class="dim" cx="24" cy="24" r="19" stroke-dasharray=".8 2.4"/><circle class="o" cx="24" cy="5" r=".9"/></g>
        <path d="${moonPath(f, wax, 24, 24, 13)}" fill="url(#${id})" stroke="none"/><circle ${D} cx="24" cy="24" r="13"/>
        <g class="dim"><circle cx="19" cy="19.5" r="2.6"/><circle cx="28.5" cy="27" r="3.4"/><circle cx="21.5" cy="30.5" r="1.4"/><circle cx="29" cy="17.5" r="1.2"/><path d="M13.5 24.5c1.5 1 3 1 4.5 0"/></g>
        <circle class="t a-tw" cx="42" cy="38" r=".9"/><circle cx="7" cy="40" r=".5" fill="currentColor" stroke="none"/>`,
      lorb: () => `<path class="t" d="M11.8 19.5a4.5 4.5 0 1 1 0 9a4.5 4.5 0 1 1 0-9z" opacity=".25"/><circle ${D} cx="11.8" cy="24" r="4.5"/><path class="dim" d="M8.4 22c2 .8 4.6.8 6.8 0"/>
        <ellipse ${D} cx="26" cy="24" rx="18" ry="11"/><path class="dim" d="M11.8 24H44" stroke-dasharray="1 2"/>
        <path class="so" d="M6 21.5v5M46 21.5v5"/>
        <circle class="o" r="2.3"><animateMotion dur="14s" repeatCount="indefinite" path="M44 24a18 11 0 1 1 -36 0a18 11 0 1 1 36 0"/></circle>`,
      occ: () => `<path class="t" d="M3 31L31 3L41 13L13 41Z" opacity=".1"/><path class="st dim" d="M3 31L31 3M13 41L41 13" stroke-dasharray="1.6 1.6"/>
        <circle class="so a-glow" cx="22" cy="22" r="3.2"/><path class="o" d="M22 17.5l1.1 3.4 3.4 1.1-3.4 1.1-1.1 3.4-1.1-3.4-3.4-1.1 3.4-1.1z"/>
        <path class="t" d="M-2.6-1.2l2-1.8 2.8.6 1 2.2-1.4 2.2-2.8.2z" opacity=".5"><animateMotion dur="7s" repeatCount="indefinite" path="M6 38L38 6"/></path>
        <path ${D} d="M4 40h13l1.6 4.2h5.8l1.6-4.2H44"/>`,
      trn: () => `<g>${SPIN(24, 24, 50)}<circle class="dim" cx="24" cy="24" r="17" stroke-dasharray="1 2.6"/></g><circle class="dim" cx="24" cy="24" r="11.5" stroke-dasharray=".6 2"/>
        <circle class="st a-glow" cx="24" cy="24" r="6.5"/><circle ${D} cx="24" cy="24" r="6.5"/>
        ${[0, 45, 90, 135, 180, 225, 270, 315]
          .map((a) => {
            const r = (a * Math.PI) / 180;
            return `<path class="${a % 90 ? 'dim' : 'so'}" d="M${(24 + 8.6 * Math.cos(r)).toFixed(1)} ${(24 + 8.6 * Math.sin(r)).toFixed(1)}L${(
              24 +
              (a % 90 ? 10.4 : 12.4) * Math.cos(r)
            ).toFixed(1)} ${(24 + (a % 90 ? 10.4 : 12.4) * Math.sin(r)).toFixed(1)}"/>`;
          })
          .join('')}
        <path class="o" d="M24 19.6l1 3.4 3.4 1-3.4 1-1 3.4-1-3.4-3.4-1 3.4-1z"/>`,
      oth: () => `<path class="dim" d="M3 44A41 41 0 0 1 44 3" stroke-dasharray=".8 2.4"/><path ${D} d="M7 35L15 23L25.5 27L33 13L41.5 20"/><path class="dim" d="M25.5 27L29 38"/>
        <g fill="currentColor" stroke="none"><circle cx="7" cy="35" r="1.3"/><circle cx="15" cy="23" r="1.5"/><circle cx="33" cy="13" r="1.4"/><circle cx="41.5" cy="20" r="1.2"/><circle cx="29" cy="38" r="1"/></g>
        <circle class="so a-glow" cx="25.5" cy="27" r="3.4"/><circle class="o" cx="25.5" cy="27" r="2.1"/><circle class="t a-tw" cx="40" cy="36" r=".9"/>`
    };

    let sid = 0;
    const EVI: Record<string, string> = {
      lunar_phase: 'moon',
      lunar_orbit: 'lorb',
      meteor_shower: 'met',
      comet: 'com',
      planetary_event: 'pla',
      occultation: 'occ',
      asteroid_approach: 'ast',
      transient: 'trn',
      deep_sky_target: 'dsk',
      space_weather: 'sun',
      other_calendar: 'oth'
    };
    function evIcon(e: any, cls: string) {
      const k = EVI[e.event_type] || 'oth';
      const id = 'si' + ++sid;
      const d = e.details || {};
      let body: string;
      if (k === 'moon') {
        const ph = String(d.phase || 'full');
        const f = typeof d.illumination_fraction === 'number' ? d.illumination_fraction : ({ full: 1, new: 0, first_quarter: 0.5, last_quarter: 0.5 }[ph] ?? 1);
        body = ICON.moon(id, f, !/last|waning/.test(ph));
      } else body = ICON[k](id);
      return `<svg class="sic ${cls}" viewBox="0 0 48 48" aria-hidden="true">${body}</svg>`;
    }
    const svgI = (k: string) => `<svg class="sic" viewBox="0 0 48 48" aria-hidden="true">${ICON[k] ? ICON[k]('si' + ++sid) : ''}</svg>`;
    const STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1l2.6 8.4L23 12l-8.4 2.6L12 23l-2.6-8.4L1 12l8.4-2.6z" fill="currentColor"/></svg>';
    const secHead = (c: string, ic: string, title: string, sub: string, count: string) =>
      `<div class="divider" style="--c:${c}" aria-hidden="true"><span></span>${STAR}<span></span></div>
       <div class="sh rv" style="--c:${c}">${svgI(ic)}<div><h2>${title}</h2>${sub ? `<p>${sub}</p>` : ''}</div>${count ? `<span class="n pill">${count}</span>` : ''}</div>`;

    const EQ: Record<string, [string, string]> = {
      naked_eye: ['Naked eye', '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'],
      binoculars: ['Binoculars', '<circle cx="6.5" cy="15" r="4"/><circle cx="17.5" cy="15" r="4"/><path d="M10.5 15h3M5 11l2-6h3l1 6M19 11l-2-6h-3l-1 6"/>'],
      small_telescope: ['Small telescope', '<path d="M3 11l13-5 1.5 4-13 5zM10 13l-3 8M11 13l4 8"/>'],
      large_telescope: ['Large telescope', '<path d="M2 10l15-6 2.5 6-15 6zM10 14l-3 7M12 13l5 8"/><circle cx="19" cy="6" r="1"/>'],
      tracked_camera: ['Tracked camera', '<rect x="3" y="7" width="18" height="13" rx="3"/><circle cx="12" cy="13.5" r="3.5"/><path d="M8 7l1.5-3h5L16 7"/>'],
      solar_filter: ['Solar filter', '<circle cx="12" cy="12" r="8"/><path d="M5 5l14 14"/>']
    };
    const VIS: Record<string, string> = {
      nationwide: 'All India',
      regional: 'Regional',
      not_visible: 'Not visible from India',
      not_directly_observable: 'Not directly observable',
      unverified: 'Visibility unverified'
    };
    const MOON: Record<string, number> = { none: 0, low: 1, moderate: 2, high: 3, severe: 4 };
    const LP: Record<string, string> = {
      urban_ok: 'City OK',
      suburban: 'Suburban sky',
      dark_site: 'Dark site',
      very_dark_site: 'Very dark site',
      not_applicable: 'Not applicable'
    };
    const DIFF: Record<string, string> = { beginner: 'Beginner', intermediate: 'Intermediate', advanced: 'Advanced', not_observable: 'Not observable' };
    const VER: Record<string, string> = { verified: 'Verified', forecast: 'Forecast', provisional: 'Provisional', not_recommended: 'Not recommended' };
    const TYPE: Record<string, string> = {
      lunar_phase: 'Lunar phase',
      lunar_orbit: 'Lunar orbit',
      meteor_shower: 'Meteor shower',
      comet: 'Comet',
      planetary_event: 'Planetary event',
      occultation: 'Occultation',
      asteroid_approach: 'Asteroid approach',
      transient: 'Transient',
      deep_sky_target: 'Deep-sky target',
      space_weather: 'Space weather',
      other_calendar: 'Sky event'
    };
    const DOWF = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

    const esc = (s: unknown) =>
      String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] || c));
    const inl = (s: string) =>
      esc(s)
        .replace(/`([^`]+)`/g, '<code>$1</code>')
        .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
        .replace(/\*([^*]+)\*/g, '<em>$1</em>')
        .replace(/\[([^\]]+)\]\((https:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
    const md = (s?: string) =>
      !s
        ? ''
        : String(s)
            .trim()
            .split(/\n{2,}/)
            .map((b) => {
              const L = b.split('\n');
              return L.every((l) => /^\s*[-*]\s+/.test(l))
                ? '<ul>' + L.map((l) => '<li>' + inl(l.replace(/^\s*[-*]\s+/, '')) + '</li>').join('') + '</ul>'
                : '<p>' + inl(L.join(' ')) + '</p>';
            })
            .join('');
    const pd = (d: string) => {
      const [y, m, dd] = d.split('-').map(Number);
      const w = new Date(Date.UTC(y, m - 1, dd)).getUTCDay();
      return { y, m, d: dd, w };
    };
    const fD = (d: string) => {
      const p = pd(d);
      return `${DOW[p.w]} ${p.d} ${MON[p.m - 1]}`;
    };
    const hm = (s: string) => s.slice(11, 16);
    const fInstant = (s: string, prec: string) => (prec === 'approximate' ? '~' : '') + hm(s) + ' IST';
    const fWin = (w: any) => {
      const a = w.start_ist;
      const b = w.end_ist;
      const ap = w.precision === 'approximate' ? '~' : '';
      return a.slice(0, 10) === b.slice(0, 10)
        ? `${fD(a.slice(0, 10))} · ${ap}${hm(a)}–${hm(b)}`
        : `${fD(a.slice(0, 10))} ${ap}${hm(a)} → ${fD(b.slice(0, 10)).slice(0, 6)} ${hm(b)}`;
    };
    const todayIST = () => new Date(Date.now() + 19800000).toISOString().slice(0, 10);
    const visible = (e: any) => e && e.public && e.verification && e.verification.publishable && e.verification.state !== 'not_recommended';

    let gid = 0;
    function glyph(e: any, cls = 'gl') {
      const id = 'g' + ++gid;
      const t = e.event_type;
      const d = e.details || {};
      const c = (SEC[e.section_id] || {}).c || 'var(--or)';
      let body = '';
      if (t === 'lunar_phase' || t === 'lunar_orbit') {
        const ph = String(d.phase || 'full');
        const f = typeof d.illumination_fraction === 'number' ? d.illumination_fraction : ({ full: 1, new: 0, first_quarter: 0.5, last_quarter: 0.5 }[ph] ?? 1);
        const wax = !/last|waning/.test(ph);
        body = `<defs><radialGradient id="${id}" cx=".4" cy=".35"><stop offset="0" stop-color="#fffaf0"/><stop offset="1" stop-color="#d9cdb3"/></radialGradient></defs>
        <circle cx="32" cy="32" r="22" fill="#2a2f45" opacity=".55"/><path d="${moonPath(f, wax, 32, 32, 22)}" fill="url(#${id})"/>
        <g fill="#000" opacity=".09"><circle cx="25" cy="26" r="4"/><circle cx="38" cy="36" r="5"/><circle cx="30" cy="42" r="2.5"/><circle cx="40" cy="23" r="2"/></g>
        ${t === 'lunar_orbit' ? '<ellipse cx="32" cy="32" rx="30" ry="9" fill="none" stroke="' + c + '" stroke-width="1.5" stroke-dasharray="3 3"/>' : ''}`;
      } else if (t === 'meteor_shower') {
        body = `<defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c}" stop-opacity="0"/><stop offset="1" stop-color="#fff"/></linearGradient></defs>
        ${[
          [6, 8, 30, 32],
          [20, 4, 42, 26],
          [4, 26, 24, 46],
          [30, 14, 50, 34],
          [16, 36, 34, 54]
        ]
          .map(
            ([a, b, x, y], i) =>
              `<path d="M${a} ${b}L${x} ${y}" stroke="url(#${id})" stroke-width="${i === 1 ? 3 : 2}" stroke-linecap="round"/><circle cx="${x}" cy="${y}" r="${
                i === 1 ? 2.6 : 1.8
              }" fill="#fff"/>`
          )
          .join('')}
        <circle cx="54" cy="10" r="3" fill="${c}"/>`;
      } else if (t === 'comet') {
        body = `<defs><linearGradient id="${id}" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e8fffb"/><stop offset=".3" stop-color="${c}" stop-opacity=".8"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></linearGradient></defs>
        <path d="M48 14 C38 22 18 40 4 60 C22 44 40 30 52 20Z" fill="url(#${id})"/><path d="M47 13C40 24 30 36 18 50" stroke="#fff" stroke-opacity=".5" stroke-width="1"/>
        <circle cx="49" cy="15" r="7" fill="${c}" opacity=".35"/><circle cx="49" cy="15" r="4" fill="#f4fffd"/>`;
      } else if (t === 'planetary_event') {
        const pl = String(d.planet || '').toLowerCase();
        const P =
          (
            {
              uranus: ['#b8f0ec', '#6cc9c2'],
              neptune: ['#8fb3ff', '#3f63d8'],
              jupiter: ['#f0d4a8', '#b9814a'],
              saturn: ['#f3dfa8', '#c39a4d'],
              mars: ['#ff9b6b', '#b5432a'],
              venus: ['#fff3cc', '#d9b860'],
              mercury: ['#d8d2cc', '#8d857e']
            } as Record<string, [string, string]>
          )[pl] || ['#ffd2a6', 'var(--or)'];
        body = `<defs><radialGradient id="${id}" cx=".35" cy=".3"><stop offset="0" stop-color="${P[0]}"/><stop offset="1" stop-color="${P[1]}"/></radialGradient></defs>
        ${pl === 'saturn' ? `<ellipse cx="32" cy="32" rx="28" ry="8" fill="none" stroke="${P[0]}" stroke-width="3" transform="rotate(-18 32 32)" opacity=".8"/>` : ''}
        <circle cx="32" cy="32" r="${pl === 'jupiter' ? 20 : 17}" fill="url(#${id})"/>
        ${
          pl === 'jupiter'
            ? '<g stroke="#8a5a32" stroke-opacity=".45" stroke-width="2.2"><path d="M14 26h36M13 34h38M16 41h32"/></g><ellipse cx="38" cy="38" rx="3.5" ry="2" fill="#b0503a" opacity=".7"/>'
            : ''
        }
        ${pl === 'uranus' ? `<ellipse cx="32" cy="32" rx="9" ry="25" fill="none" stroke="${P[0]}" stroke-width="1.2" opacity=".6" transform="rotate(10 32 32)"/>` : ''}
        <circle cx="10" cy="14" r="1.6" fill="currentColor" opacity=".6"/><circle cx="54" cy="50" r="1.2" fill="currentColor" opacity=".5"/>`;
      } else if (t === 'occultation') {
        body = `<circle cx="44" cy="22" r="4" fill="#fff"/><path d="M44 12v20M34 22h20" stroke="#fff" stroke-opacity=".5"/>
        <path d="M6 58L50 14" stroke="${c}" stroke-width="10" stroke-opacity=".15" stroke-linecap="round"/>
        <path d="M30 30l7-3 6 4-1 7-6 3-6-2-2-5z" fill="#8f8170" stroke="${c}" stroke-width="1.2"/>`;
      } else if (t === 'asteroid_approach') {
        body = `<circle cx="18" cy="46" r="11" fill="#3b7fd9"/><path d="M8 44c5-2 9 3 16 0" stroke="#7fd28f" stroke-width="3" fill="none"/>
        <path d="M40 14l9-3 7 6-1 9-8 5-8-3-2-8z" fill="#8f8170" stroke="${c}"/><path d="M38 28C30 34 26 38 24 40" stroke="${c}" stroke-dasharray="2 3"/>`;
      } else if (t === 'deep_sky_target') {
        const cl = String(d.object_class || '').toLowerCase();
        if (cl.includes('cluster'))
          body = [
            [32, 32, 3.4],
            [22, 26, 2.4],
            [40, 22, 2.6],
            [44, 36, 2.2],
            [26, 40, 2.4],
            [34, 46, 1.8],
            [18, 36, 1.5],
            [48, 28, 1.5]
          ]
            .map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r + 4}" fill="#9cc8ff" opacity=".15"/><circle cx="${x}" cy="${y}" r="${r}" fill="#eaf4ff"/>`)
            .join('');
        else if (cl.includes('nebula'))
          body = `<defs><radialGradient id="${id}"><stop offset="0" stop-color="#ffd6f0"/><stop offset=".45" stop-color="#ff6fa8" stop-opacity=".7"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient></defs><path d="M10 34C8 18 26 8 38 14s18 18 10 30-30 12-38-10z" fill="url(#${id})"/><g fill="#fff"><circle cx="30" cy="30" r="1.8"/><circle cx="34" cy="29" r="1.5"/><circle cx="32" cy="33" r="1.4"/><circle cx="35" cy="33" r="1.2"/></g>`;
        else
          body = `<defs><radialGradient id="${id}"><stop offset="0" stop-color="#fff6e0"/><stop offset=".25" stop-color="#ffd59a"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient></defs><ellipse cx="32" cy="32" rx="29" ry="11" fill="url(#${id})" transform="rotate(-32 32 32)"/><ellipse cx="32" cy="32" rx="18" ry="5" fill="none" stroke="#fff" stroke-opacity=".35" transform="rotate(-32 32 32)"/><circle cx="32" cy="32" r="3.2" fill="#fff"/>`;
      } else if (t === 'space_weather') {
        body = `<defs><radialGradient id="${id}"><stop offset="0" stop-color="#fff3b0"/><stop offset="1" stop-color="#ff8a3d"/></radialGradient></defs><circle cx="32" cy="32" r="14" fill="url(#${id})"/><g stroke="#ffb020" stroke-width="2.5" stroke-linecap="round">${[0, 45, 90, 135, 180, 225, 270, 315]
          .map((a) => `<path d="M32 10v-5" transform="rotate(${a} 32 32)"/>`)
          .join('')}</g>`;
      } else {
        body = `<path d="M32 8l5 17 17 7-17 7-5 17-5-17-17-7 17-7z" fill="${c}" opacity=".9"/><circle cx="32" cy="32" r="5" fill="#fff"/>`;
      }
      return `<svg class="${cls}" viewBox="0 0 64 64" aria-hidden="true">${body}</svg>`;
    }

    /* ---------- state ---------- */
    const S: { index: SkywatchEditionIndexItem[]; data: SkywatchEditionData | null; ev: Record<string, any>; day: string | null } = {
      index: [],
      data: null,
      ev: {},
      day: null
    };

    const eqHTML = (list: string[]) =>
      `<span class="eq">${(list || [])
        .map((k) => (EQ[k] ? `<span title="${EQ[k][0]}" aria-label="${EQ[k][0]}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${EQ[k][1]}</svg></span>` : ''))
        .join('')}</span>`;
    const moonHTML = (m: string) => {
      if (!(m in MOON)) return m === 'not_applicable' ? 'Not applicable' : 'Unknown';
      const n = MOON[m];
      return `<span class="mm" aria-label="Moon interference ${m}">${[1, 2, 3, 4].map((i) => `<i class="${i <= n ? 'on' : ''}"></i>`).join('')}<em>${m[0].toUpperCase() + m.slice(1)}</em></span>`;
    };
    const whenLine = (e: any) => {
      const t = e.timing;
      let s = fD(t.event_date_local);
      if (t.event_datetime_ist) s += ` · <b>${fInstant(t.event_datetime_ist, t.precision)}</b>`;
      else if (t.precision === 'broad_peak') s += ' · <b>Broad peak</b>';
      return s;
    };
    const visLine = (v: any) => (v.status === 'regional' && v.regions?.length ? esc(v.regions.slice(0, 3).join(', ')) + (v.regions.length > 3 ? ' +' : '') : VIS[v.status] || v.status);
    const rateLine = (o: any) => (o.rate_zhr != null ? 'ZHR ' + o.rate_zhr : o.brightness_mag != null ? 'Mag ' + o.brightness_mag : '—');

    function card(e: any, i: number, wide: boolean) {
      const c = SEC[e.section_id]?.c || 'var(--or)';
      const o = e.observing;
      const w = o.windows?.[0];
      return `<button class="card rv${wide ? ' wide' : ''}" style="--c:${c};transition-delay:${Math.min(i, 6) * 60}ms" data-ev="${esc(e.event_id)}" aria-label="${esc(e.title)}: open details">
        <div class="ctop">${glyph(e)}<div><div class="when">${whenLine(e)}</div><h3>${esc(e.title)}</h3></div></div>
        <div class="sum">${md(e.summary_md)}</div>
        <dl class="meta">
         <div class="full"><dt>Viewing window</dt><dd>${w ? fWin(w) + (o.windows.length > 1 ? ` <span style="color:var(--mut)">+${o.windows.length - 1} more</span>` : '') : 'No viewing window'}</dd></div>
         <div><dt>From India</dt><dd>${visLine(e.india_visibility)}</dd></div>
         <div><dt>${o.rate_zhr != null ? 'Rate' : 'Brightness'}</dt><dd>${rateLine(o)}</dd></div>
         <div><dt>Equipment</dt><dd>${eqHTML(o.equipment)}</dd></div>
         <div><dt>Moonlight</dt><dd>${moonHTML(o.moon_interference)}</dd></div>
        </dl>
        <div class="cfoot"><span class="vb ${e.verification.state}">${VER[e.verification.state] || e.verification.state}</span><span class="pill">${DIFF[o.difficulty] || o.difficulty}</span><span class="more">Details<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M5 12h14M13 6l6 6-6 6"/></svg></span></div>
       </button>`;
    }

    function pickDay(date: string, focus: boolean) {
      S.day = date;
      root!.querySelectorAll('.day').forEach((b) => b.setAttribute('aria-selected', String((b as HTMLElement).dataset.day === date)));
      root!.querySelectorAll('.dind button').forEach((b) => b.classList.toggle('on', (b as HTMLElement).dataset.day === date));
      {
        const ds = $('#days');
        const el = ds?.querySelector(`[data-day="${date}"]`) as HTMLElement | null;
        if (ds && el && ds.scrollWidth > ds.clientWidth + 2) {
          const i = [...ds.children].indexOf(el);
          const L = Math.max(0, el.offsetLeft - (ds as HTMLElement).offsetLeft - (i > 0 ? (ds.children[0] as HTMLElement).offsetWidth * 0.35 : 0));
          ds.scrollTo({ left: L, behavior: focus ? 'smooth' : 'auto' });
        }
      }
      const x = S.data?.daily_calendar.find((y) => y.date === date);
      if (!x) return;
      const evs = x.event_ids.map((id) => S.ev[id]).filter(visible).sort((a, b) => b.priority - a.priority);
      const p = pd(date);
      const dpanel = $('#dpanel');
      if (dpanel) {
        dpanel.innerHTML = `<div class="dpanel"><div><h3>${DOW[p.w]}, ${p.d} ${MON[p.m - 1]}</h3>${md(x.observing_summary_md)}
        <div class="nt"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg><span>${esc(x.window_note)}</span></div>
        <div class="nt"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg><span>${esc(x.moon_note)}</span></div></div>
        <div class="dlist">${
          evs.length
            ? evs
                .map((e) => {
                  const w = e.observing.windows.find((w0: any) => w0.start_ist.slice(0, 10) === date || w0.end_ist.slice(0, 10) === date);
                  return `<button class="dli" data-ev="${esc(e.event_id)}">${glyph(e, '')}<div><b>${esc(e.title)}</b><span>${
                    w ? fWin(w) : e.timing.event_datetime_ist ? fInstant(e.timing.event_datetime_ist, e.timing.precision) : TYPE[e.event_type] || e.event_type
                  }</span></div></button>`;
                })
                .join('')
            : '<p class="empty">No featured events tonight. A good night for casual stargazing.</p>'
        }</div></div>`;
      }
    }

    function edgeFade() {
      const ds = $('#days') as HTMLElement | null;
      if (!ds) return;
      const f = () => {
        const sl = ds.scrollLeft;
        const m = ds.scrollWidth - ds.clientWidth;
        ds.style.setProperty('--ml', sl > 4 ? '40px' : '0px');
        ds.style.setProperty('--mr', sl < m - 4 ? '56px' : '0px');
      };
      on(ds, 'scroll', f, { passive: true });
      f();
      on(window, 'resize', f);
    }

    let flT: number[] = [];
    function flap() {
      flT.forEach(clearTimeout);
      flT = [];
      const els = [...root!.querySelectorAll('.fl')] as HTMLElement[];
      els.forEach((el, i) => {
        if (el.firstChild) (el.firstChild as HTMLElement).style.animationDelay = -i * 1.6 + 's';
      });
      const pool: Record<string, () => string> = {
        d: () => String((1 + Math.random() * 31) | 0).padStart(2, '0'),
        m: () => MON[(Math.random() * 12) | 0].toUpperCase(),
        y: () => String((2020 + Math.random() * 12) | 0)
      };
      els.forEach((el, i) => {
        const fin = el.dataset.v || '';
        const k = el.dataset.k || 'd';
        const steps = 7 + i * 2;
        for (let j = 0; j < steps; j++)
          flT.push(
            window.setTimeout(() => {
              if (destroyed || !el.firstChild) return;
              el.firstChild.textContent = pool[k]();
              el.classList.remove('tick');
              void el.offsetWidth;
              el.classList.add('tick');
            }, 220 + i * 90 + j * 75)
          );
        flT.push(
          window.setTimeout(() => {
            if (destroyed || !el.firstChild) return;
            el.firstChild.textContent = fin;
            el.classList.remove('tick');
            void el.offsetWidth;
            el.classList.add('land');
          }, 220 + i * 90 + steps * 75)
        );
      });
    }
    cleanups.push(() => flT.forEach(clearTimeout));

    let cdT = 0;
    function countdown() {
      clearInterval(cdT);
      const el = $('#cd');
      if (!el) return;
      const up = Object.values(S.ev)
        .filter(visible)
        .filter((e) => e.timing?.event_datetime_ist)
        .map((e) => [e, Date.parse(e.timing.event_datetime_ist)] as [any, number])
        .filter(([, t]) => t > Date.now())
        .sort((a, b) => a[1] - b[1])[0];
      if (!up) {
        el.innerHTML = '';
        return;
      }
      const tick = () => {
        let s = Math.max(0, ((up[1] - Date.now()) / 1000) | 0);
        const dd = (s / 86400) | 0;
        s %= 86400;
        const h = (s / 3600) | 0;
        s %= 3600;
        const m = (s / 60) | 0;
        el.innerHTML = `<div class="cd"><div><small>Next timed event</small><b style="font-size:15px">${esc(up[0].title)}</b></div><span class="t">${dd}d ${String(h).padStart(
          2,
          '0'
        )}h ${String(m).padStart(2, '0')}m</span></div>`;
      };
      tick();
      cdT = window.setInterval(tick, 30000);
    }
    cleanups.push(() => clearInterval(cdT));

    let ro: IntersectionObserver | null = null;
    function reveal() {
      ro?.disconnect();
      ro = new IntersectionObserver(
        (es) =>
          es.forEach((x) => {
            if (x.isIntersecting) {
              x.target.classList.add('in');
              ro?.unobserve(x.target);
            }
          }),
        { rootMargin: '0px 0px -8% 0px' }
      );
      root!.querySelectorAll('.rv').forEach((n) => ro?.observe(n));
    }
    cleanups.push(() => ro?.disconnect());

    let so: IntersectionObserver | null = null;
    function jfade() {
      const t = $('#jt') as HTMLElement | null;
      if (!t) return;
      const sl = t.scrollLeft;
      const m = t.scrollWidth - t.clientWidth;
      t.style.setProperty('--ml', sl > 4 ? '36px' : '0px');
      t.style.setProperty('--mr', sl < m - 4 ? '64px' : '0px');
    }
    function jmove(a: HTMLElement | null) {
      const t = $('#jt') as HTMLElement | null;
      const ind = t?.querySelector('.jind') as HTMLElement | null;
      if (!t || !ind) return;
      if (!a) {
        ind.style.opacity = '0';
        return;
      }
      ind.style.opacity = '1';
      ind.style.width = a.offsetWidth + 'px';
      ind.style.transform = `translateX(${a.offsetLeft}px)`;
      if (t.scrollWidth > t.clientWidth + 2) {
        const L = a.offsetLeft - (t.clientWidth - a.offsetWidth) / 2;
        t.scrollTo({ left: Math.max(0, L), behavior: 'smooth' });
      }
    }
    function spy() {
      so?.disconnect();
      const t = $('#jt');
      if (!t) return;
      const links = [...t.querySelectorAll('a')] as HTMLAnchorElement[];
      let cur: HTMLAnchorElement | null = null;
      so = new IntersectionObserver(
        (es) =>
          es.forEach((x) => {
            if (x.isIntersecting) {
              cur = links.find((a) => a.getAttribute('href') === '#' + x.target.id) || null;
              links.forEach((a) => a.classList.toggle('on', a === cur));
              jmove(cur);
            }
          }),
        { rootMargin: '-45% 0px -50% 0px' }
      );
      root!.querySelectorAll('main .band[id]').forEach((n) => so?.observe(n));
      on(t, 'scroll', jfade, { passive: true });
      jfade();
      const prog = () => {
        const rootEl = document.getElementById('root');
        const curScroll = Math.max(window.scrollY || 0, document.documentElement.scrollTop || 0, document.body.scrollTop || 0, rootEl?.scrollTop || 0);
        const maxScroll = Math.max(
          document.documentElement.scrollHeight - innerHeight,
          (rootEl?.scrollHeight || 0) - (rootEl?.clientHeight || innerHeight)
        );
        const jbox = $('.jbox') as HTMLElement | null;
        if (jbox) jbox.style.setProperty('--p', maxScroll > 0 ? Math.min(1, curScroll / maxScroll).toFixed(4) : '0');
        const wk = $('#week');
        if (wk && wk.getBoundingClientRect().top > innerHeight * 0.5 && cur) {
          cur = null;
          links.forEach((a) => a.classList.remove('on'));
          jmove(null);
        }
      };
      on(window, 'scroll', prog, true);
      on(document, 'scroll', prog, true);
      prog();
      on(window, 'resize', () => {
        jfade();
        jmove(cur);
      });
    }
    cleanups.push(() => so?.disconnect());

    function render(d: SkywatchEditionData, warn: string[]) {
      S.data = d;
      S.ev = Object.fromEntries((d.events || []).map((e) => [e.event_id, e]));
      gid = 0;
      const ed = d.edition;
      const V = (id: string) => (visible(S.ev[id]) ? S.ev[id] : null);
      const feat = (ed.featured_event_ids || [])
        .map(V)
        .filter(Boolean)
        .sort((a, b) => b.priority - a.priority || a.timing.event_date_local.localeCompare(b.timing.event_date_local))
        .slice(0, 5);
      const ws = pd(ed.week_start);
      const we = pd(ed.week_end);
      const cov = `${DOW[ws.w]} ${ws.d} ${MON[ws.m - 1]} – ${DOW[we.w]} ${we.d} ${MON[we.m - 1]} ${we.y}`;
      const g = ed.generated_at_ist || `${ed.week_start}T12:00:00+05:30`;
      const gp = pd(g.slice(0, 10));
      const list = S.index;
      const pos = list.findIndex((x) => normalizeWeekKey(x.edition_id) === normalizeWeekKey(ed.edition_id));
      const prev = pos > 0 ? list[pos - 1] : null;
      const next = pos >= 0 && pos < list.length - 1 ? list[pos + 1] : null;
      const rng = (r: SkywatchEditionIndexItem) => {
        const a = pd(r.week_start);
        const b = pd(r.week_end);
        return `${a.d} ${MON[a.m - 1]} to ${b.d} ${MON[b.m - 1]} ${b.y}`;
      };
      const secs = SECTIONS.map(([k]) => [k, d.sections[k]] as const).filter(([, s]) => s && s.public);
      const act = secs.filter(([, s]) => s.status === 'active' && s.event_ids.some((id) => V(id)));
      const quiet = secs.filter(([k]) => !act.find((a) => a[0] === k));
      const BRAND = 'Zwosmos Skywatch';
      const desc = String(ed.title || '').replace(/^zwosmos\s*/i, '').trim() || 'Weekly Skywatching Planner';
      const span = ws.m === we.m ? `${ws.d}–${we.d} ${MON[we.m - 1]} ${we.y}` : `${ws.d} ${MON[ws.m - 1]} – ${we.d} ${MON[we.m - 1]} ${we.y}`;
      document.title = `${BRAND} · ${desc} · ${span}`;

      const appEl = $('#app');
      if (!appEl) return;
      appEl.innerHTML = `
       <section class="hero"><div class="neb" aria-hidden="true"><b class="o1"><i></i><i></i><i></i></b><b class="o2"><i></i><i></i><i></i></b></div>
        <div class="wrap" style="position:relative">
         <div class="kick"><span>${esc(desc)} for India · IST</span>${
           ed.status === 'published'
             ? ''
             : `<span class="pill draft">${ed.status === 'in_review' ? 'In review' : ed.status[0].toUpperCase() + ed.status.slice(1)} preview</span>`
         }</div>
         <div class="stage">
          <h1><span class="sr">${BRAND}: ${esc(desc)} for India, ${span}</span>${LOGO}</h1>
         </div>
         <div class="covw">
          <div class="covl">Coverage</div>
          <div class="cov">
           <button class="cvn" data-wk="${prev ? esc(prev.slug || prev.edition_id) : ''}" ${prev ? '' : 'disabled'} aria-label="Newer week${prev ? ': ' + rng(prev) : ''}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M15 6l-6 6 6 6"/></svg></button>
           <div class="covd" role="text" aria-label="Coverage ${cov}">
            <div class="cg"><small>${DOWF[ws.w]}</small><div class="tiles"><span class="fl" data-k="d" data-v="${String(ws.d).padStart(2, '0')}"><b>${String(ws.d).padStart(2, '0')}</b></span><span class="fl" data-k="m" data-v="${MON[ws.m - 1].toUpperCase()}"><b>${MON[ws.m - 1].toUpperCase()}</b></span>${
        ws.y !== we.y ? `<span class="fl yr" data-k="y" data-v="${ws.y}"><b>${ws.y}</b></span>` : ''
      }</div></div>
            <span class="to" aria-hidden="true"></span>
            <div class="cg"><small>${DOWF[we.w]}</small><div class="tiles"><span class="fl" data-k="d" data-v="${String(we.d).padStart(2, '0')}"><b>${String(we.d).padStart(2, '0')}</b></span><span class="fl" data-k="m" data-v="${MON[we.m - 1].toUpperCase()}"><b>${MON[we.m - 1].toUpperCase()}</b></span></div></div>
            <div class="cg cy"><small aria-hidden="true">&nbsp;</small><div class="tiles"><span class="fl yr" data-k="y" data-v="${we.y}"><b>${we.y}</b></span></div></div>
           </div>
           <button class="cvn" data-wk="${next ? esc(next.slug || next.edition_id) : ''}" ${next ? '' : 'disabled'} aria-label="Older week${next ? ': ' + rng(next) : ''}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 6l6 6-6 6"/></svg></button>
          </div>
          <div class="gen"><b>Generated</b> ${DOW[gp.w]} ${gp.d} ${MON[gp.m - 1]} ${gp.y}, ${hm(g)} IST</div>
         </div>
         ${warn.length ? `<div class="banner"><b>Data check found ${warn.length} issue${warn.length > 1 ? 's' : ''}.</b><ul>${warn.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}
         <div class="intro">${md(ed.intro_md)}</div>
         <div id="cd"></div>
         ${
           feat.length
             ? `<div class="feat">${feat
                 .map((e, i) => {
                   const n = feat.length;
                   const L = [['lead c4'], ['lead c2', 'c2'], ['lead c2 r2', 'c2', 'c2'], ['lead c2 r2', 'c2', '', ''], ['lead c2 r2', '', '', '', '']][n - 1][i];
                   const lead = i === 0;
                   const t = e.timing;
                   const w = e.observing.windows?.[0];
                   return `<button class="fc rv ${L}" style="--c:${SEC[e.section_id]?.c || 'var(--or)'};transition-delay:${i * 70}ms" data-ev="${esc(e.event_id)}" aria-label="${esc(
                     e.title
                   )}: open details">${evIcon(e, 'fg')}<div class="ft"><span class="fs">${SEC[e.section_id]?.name || ''}</span><b>${esc(e.title)}</b><span class="fw">${fD(
                     t.event_date_local
                   )}${t.event_datetime_ist ? ' · ' + fInstant(t.event_datetime_ist, t.precision) : t.precision === 'broad_peak' ? ' · Broad peak' : ''}</span>${
                     lead
                       ? `<div class="fsum">${md(e.summary_md)}</div><div class="fchips"><span class="vb ${e.verification.state}">${VER[e.verification.state] || e.verification.state}</span><span class="pill">${visLine(
                           e.india_visibility
                         )}</span>${w ? `<span class="pill">${fWin(w)}</span>` : ''}</div>`
                       : ''
                   }</div></button>`;
                 })
                 .join('')}</div>`
             : ''
         }
        </div>
       </section>
       <nav class="jump" aria-label="Sections"><div class="jbox"><div class="jtrack" id="jt"><span class="jind" aria-hidden="true"></span><a href="#week">7-day planner</a>${act
        .map(([k]) => `<a href="#${k}">${SEC[k].name}</a>`)
        .join('')}</div><span class="jprog" aria-hidden="true"></span></div></nav>
       <section class="band sec" id="week"><div class="wrap">
        ${secHead('var(--te)', 'wk', 'Your seven nights', "Tap a day to see what's up and when to look.", '')}
        <div class="dsl"><div class="days" id="days" role="tablist" aria-label="Days of the week">${d.daily_calendar
          .map((x) => {
            const p = pd(x.date);
            const evs = x.event_ids.map(V).filter(Boolean);
            const n = evs.length;
            return `<button class="day" role="tab" data-day="${x.date}" aria-selected="false" aria-label="${DOWF[p.w]} ${p.d} ${MON[p.m - 1]}, ${
              n ? n + (n > 1 ? ' events' : ' event') : 'no listed events'
            }"><span class="dtop"><span class="dw">${DOW[p.w]}</span>${x.date === todayIST() ? '<span class="today">Today</span>' : ''}</span><span class="dn">${
              p.d
            }</span><span class="mo">${MON[p.m - 1]}</span><span class="dfoot"><span class="dots">${evs
              .slice(0, 4)
              .map((e) => `<i style="--c:${SEC[e.section_id]?.c || 'var(--or)'}"></i>`)
              .join('')}</span><span class="dc">${n ? n + (n > 1 ? ' events' : ' event') : 'Open sky'}</span></span></button>`;
          })
          .join('')}</div>
        <div class="dind" aria-hidden="true">${d.daily_calendar.map((x) => `<button tabindex="-1" data-day="${x.date}"></button>`).join('')}</div></div>
        <div id="dpanel"></div>
       </div></section>
       ${act
         .map(([k, s]) => {
           const evs = s.event_ids.map(V).filter(Boolean);
           return `<section class="band sec" id="${k}"><div class="wrap">
            ${secHead(SEC[k].c, SEC[k].ic, SEC[k].name, s.summary_md ? inl(s.summary_md) : '', `${evs.length} ${evs.length > 1 ? 'events' : 'event'}`)}
            <div class="grid">${evs.map((e, i) => card(e, i, evs.length === 1)).join('')}</div></div></section>`;
         })
         .join('')}
       ${
         quiet.length
           ? `<section class="band"><div class="wrap"><div class="quiet rv"><span>Quiet this week:</span>${quiet
               .map(([k]) => `<span class="pill">${SEC[k].name}</span>`)
               .join('')}<span>We list only events we can stand behind.</span></div></div></section>`
           : ''
       }`;

      const days = d.daily_calendar.map((x) => x.date);
      const t = todayIST();
      pickDay(days.includes(t) ? t : (d.daily_calendar.find((x) => x.event_ids.some((id) => V(id))) || d.daily_calendar[0]).date, false);
      countdown();
      reveal();
      spy();
      flap();
      edgeFade();
    }

    /* ---------- drawer ---------- */
    let lastFocus: Element | null = null;
    function openEvent(id: string) {
      const e = S.ev[id];
      if (!e) return;
      lastFocus = document.activeElement;
      const t = e.timing;
      const o = e.observing;
      const v = e.india_visibility;
      const vr = e.verification;
      const c = SEC[e.section_id]?.c || 'var(--or)';
      const det = Object.entries(e.details || {})
        .filter(([, x]) => x != null && typeof x !== 'object')
        .map(([k, x]) => {
          let val = k === 'illumination_fraction' ? Math.round(Number(x) * 100) + '%' : k === 'meteor_speed_km_s' ? x + ' km/s' : String(x);
          if (/^https:\/\//.test(val)) val = `<a href="${esc(val)}" target="_blank" rel="noopener">${esc(val.replace(/^https:\/\//, ''))}</a>`;
          else val = esc(val.replace(/_/g, ' '));
          return `<div><dt>${esc(k.replace(/_/g, ' ').replace(/^./, (m) => m.toUpperCase()))}</dt><dd>${val}</dd></div>`;
        })
        .join('');
      const dKind = $('#dKind');
      if (dKind) dKind.innerHTML = `<span style="color:${c}">${SEC[e.section_id]?.name || ''}</span>`;
      const dBody = $('#dBody');
      if (dBody) {
        dBody.innerHTML = `
          <div class="dhero" style="--c:${c}">${glyph(e, '')}<div><h2 id="dTitle">${esc(e.title)}</h2><div class="tags"><span class="vb ${vr.state}">${
          VER[vr.state] || vr.state
        }</span><span class="pill">${TYPE[e.event_type] || e.event_type}</span><span class="pill">${DIFF[o.difficulty] || o.difficulty}</span><span class="pill">${esc(
          e.category
        )}</span></div></div></div>
          <div class="blk">${md(e.summary_md)}</div>
          <div class="blk"><h4>When</h4><div class="tl">
           <div><b>${fD(t.event_date_local)}${t.event_datetime_ist ? ' · ' + fInstant(t.event_datetime_ist, t.precision) : ''}</b><span>${
          t.event_datetime_ist
            ? t.precision === 'exact'
              ? 'Exact instant'
              : 'Approximate instant'
            : { date_only: 'Date only', broad_peak: 'Broad peak, no single instant', not_applicable: 'No single instant' }[t.precision as string] || ''
        }</span></div>
           ${(o.windows || []).map((w: any) => `<div><b>${fWin(w)}</b><span>${esc(w.region)}</span></div>`).join('') || '<div><span>No practical viewing window for this event.</span></div>'}
          </div>${t.best_window_note ? `<p style="margin-top:10px;color:var(--mut);font-size:14.5px">${esc(t.best_window_note)}</p>` : ''}</div>
          <div class="blk"><h4>Seeing it from India</h4><dl class="kv">
           <div><dt>Visibility</dt><dd>${VIS[v.status] || v.status}${v.verified_for_india ? ' ✓' : ''}</dd></div>
           <div><dt>Regions</dt><dd>${esc((v.regions || []).join(', ') || '—')}</dd></div>
           ${o.direction ? `<div><dt>Direction</dt><dd>${esc(o.direction)}</dd></div>` : ''}
           ${o.altitude_note ? `<div><dt>Altitude</dt><dd>${esc(o.altitude_note)}</dd></div>` : ''}
           <div><dt>Equipment</dt><dd>${(o.equipment || []).map((k: string) => (EQ[k] ? EQ[k][0] : k)).join(', ') || '—'}</dd></div>
           <div><dt>Moonlight</dt><dd>${moonHTML(o.moon_interference)}</dd></div>
           <div><dt>Sky needed</dt><dd>${LP[o.light_pollution] || o.light_pollution}</dd></div>
           <div><dt>${o.rate_zhr != null ? 'Zenithal hourly rate' : 'Apparent magnitude'}</dt><dd>${
          o.rate_zhr != null ? o.rate_zhr + ' (ideal sky)' : o.brightness_mag != null ? o.brightness_mag : 'Not known'
        }</dd></div>
          </dl>${v.geography_note ? `<p style="margin-top:10px;color:var(--mut);font-size:14.5px">${esc(v.geography_note)}</p>` : ''}</div>
          ${det ? `<div class="blk"><h4>${TYPE[e.event_type] || e.event_type} details</h4><dl class="kv">${det}</dl></div>` : ''}
          <div class="blk"><h4>The science</h4>${md(e.science_md)}</div>
          ${e.photography_md ? `<div class="blk"><h4>Photography</h4>${md(e.photography_md)}</div>` : ''}
          <div class="blk"><h4>Uncertainty</h4><div class="note">${esc(vr.uncertainty_note || '—')}${e.claim_note_md ? `<div style="margin-top:6px">${inl(e.claim_note_md)}</div>` : ''}</div>
           <p style="margin-top:10px;color:var(--mut);font-size:13.5px">Last verified ${fD(vr.last_verified_ist.slice(0, 10))}, ${hm(vr.last_verified_ist)} IST · Confidence ${
          vr.confidence
        }</p></div>
          <div class="blk"><h4>Sources</h4><ul class="src">${
            (e.sources || [])
              .map(
                (s: any) =>
                  `<li><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.publisher)}</a><span>${esc(s.supports)}</span><span>Accessed ${esc(s.accessed_on)}${
                    s.published_on ? ' · Published ' + esc(s.published_on) : ''
                  }</span></li>`
              )
              .join('') || '<li>No sources listed.</li>'
          }</ul></div>`;
        dBody.scrollTop = 0;
      }
      $('#drawer')?.classList.add('on');
      $('#scrim')?.classList.add('on');
      $('#drawer')?.setAttribute('aria-hidden', 'false');
      document.body.style.overflow = 'hidden';
      setTimeout(() => $<HTMLElement>('#dClose')?.focus(), 60);
    }
    function closeEvent() {
      $('#drawer')?.classList.remove('on');
      $('#scrim')?.classList.remove('on');
      $('#drawer')?.setAttribute('aria-hidden', 'true');
      document.body.style.overflow = '';
      if (lastFocus && (lastFocus as HTMLElement).focus) (lastFocus as HTMLElement).focus();
    }

    on(root, 'click', (e) => {
      const target = e.target as HTMLElement;
      const ja = target.closest('.jtrack a[href^="#"]') as HTMLAnchorElement | null;
      if (ja) {
        const t = root.querySelector(ja.getAttribute('href') || '') as HTMLElement | null;
        if (t) {
          e.preventDefault();
          t.scrollIntoView({ behavior: 'smooth', block: 'start' });
          t.setAttribute('tabindex', '-1');
          setTimeout(() => t.focus({ preventScroll: true }), 50);
        }
        return;
      }
      const ev = target.closest('[data-ev]') as HTMLElement | null;
      if (ev && ev.dataset.ev) {
        openEvent(ev.dataset.ev);
        return;
      }
      const dy = target.closest('[data-day]') as HTMLElement | null;
      if (dy && dy.dataset.day) {
        pickDay(dy.dataset.day, true);
        return;
      }
      const wk = target.closest('[data-wk]') as HTMLElement | null;
      if (wk && wk.dataset.wk) {
        navigate(`/skywatching/${encodeURIComponent(normalizeWeekKey(wk.dataset.wk))}`);
      }
    });

    const scrim = $('#scrim');
    const dClose = $('#dClose');
    if (scrim) on(scrim, 'click', closeEvent);
    if (dClose) on(dClose, 'click', closeEvent);
    on(document, 'keydown', (ev) => {
      const e = ev as KeyboardEvent;
      if (e.key === 'Escape' && $('#drawer')?.classList.contains('on')) closeEvent();
      if ((e.key === 'ArrowRight' || e.key === 'ArrowLeft') && (e.target as HTMLElement)?.classList?.contains('day')) {
        const all = [...root.querySelectorAll('.day')] as HTMLElement[];
        const i = all.indexOf(e.target as HTMLElement);
        const n = all[i + (e.key === 'ArrowRight' ? 1 : -1)];
        if (n && n.dataset.day) {
          n.focus();
          pickDay(n.dataset.day, false);
        }
      }
    });

    /* ---------- starfield ---------- */
    const cv = $<HTMLCanvasElement>('#sky');
    const cx = cv ? cv.getContext('2d') : null;
    let stars: Array<{ x: number; y: number; r: number; b: number; p: number; s: number; big: boolean }> = [];
    let SC = '255,255,255';
    let SA = 1;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    function starCol() {
      const cs = getComputedStyle(document.documentElement);
      SC = cs.getPropertyValue('--star').trim() || '255,255,255';
      SA = parseFloat(cs.getPropertyValue('--stara')) || 1;
      if (still) draw(0);
    }
    function size() {
      if (!cv || !cx) return;
      const dpr = Math.min(devicePixelRatio || 1, 2);
      cv.width = innerWidth * dpr;
      cv.height = innerHeight * dpr;
      cx.setTransform(dpr, 0, 0, dpr, 0, 0);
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
      if (still) draw(0);
    }
    function draw(t: number) {
      if (!cx) return;
      cx.clearRect(0, 0, innerWidth, innerHeight);
      for (const s of stars) {
        const w = 0.5 + 0.5 * Math.sin(s.p + t * 0.001 * s.s);
        const k = Math.pow(w, 2.2);
        const a = s.b * (0.08 + 0.92 * k) * SA;
        if (s.big) {
          const R = s.r * 5;
          const g = cx.createRadialGradient(s.x, s.y, 0, s.x, s.y, R);
          g.addColorStop(0, `rgba(${SC},${(a * 0.35).toFixed(3)})`);
          g.addColorStop(1, `rgba(${SC},0)`);
          cx.fillStyle = g;
          cx.beginPath();
          cx.arc(s.x, s.y, R, 0, 6.283);
          cx.fill();
        }
        cx.fillStyle = `rgba(${SC},${a.toFixed(3)})`;
        cx.beginPath();
        cx.arc(s.x, s.y, s.r * (0.75 + 0.4 * k), 0, 6.283);
        cx.fill();
      }
    }
    let raf = 0;
    function loop(t: number) {
      if (destroyed) return;
      if (!document.hidden) draw(t);
      raf = requestAnimationFrame(loop);
    }
    on(window, 'resize', size);
    const mo = new MutationObserver(starCol);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-mode'] });
    cleanups.push(() => mo.disconnect());
    starCol();
    size();
    raf = requestAnimationFrame(loop);
    cleanups.push(() => cancelAnimationFrame(raf));

    /* ---------- boot data ---------- */
    (async () => {
      const idx = await getSkywatchIndex();
      if (destroyed) return;
      S.index = idx;
      const targetKey = weekSlug || idx[0]?.slug || idx[0]?.edition_id || '';
      const data = targetKey ? await getSkywatchEdition(targetKey) : null;
      if (destroyed) return;
      if (!data) {
        const appEl = $('#app');
        if (appEl) {
          appEl.innerHTML = `<div class="loader"><div class="empty-state"><h2>Weekly edition not uploaded yet</h2><p>This week's Skywatch JSON data hasn't been uploaded from the Admin Dashboard yet.</p><a class="back-btn" href="/skywatching">Back to Skywatching</a></div></div>`;
        }
        return;
      }
      render(data, quickCheckWeekJson(data));
    })();

    return () => {
      destroyed = true;
      cleanups.forEach((fn) => fn());
      document.body.style.overflow = '';
      delete document.documentElement.dataset.mode;
    };
  }, [weekSlug, navigate]);

  return (
    <div className="skyweek-page" data-mode={theme} ref={rootRef}>
      <Header />
      <canvas id="sky" aria-hidden="true"></canvas>

      <main id="app">
        <div className="loader">
          <p>Loading this week's sky…</p>
        </div>
      </main>

      <div className="scrim" id="scrim"></div>
      <aside className="drawer" id="drawer" role="dialog" aria-modal="true" aria-labelledby="dTitle" aria-hidden="true">
        <div className="dhead">
          <span className="grab"></span>
          <span className="pill" id="dKind"></span>
          <button className="x" id="dClose" aria-label="Close details">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>
        <div className="dbody" id="dBody"></div>
      </aside>

      <Footer />
    </div>
  );
};

export default SkywatchWeekPage;
