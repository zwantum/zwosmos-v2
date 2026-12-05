import React, { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import Header from '../components/layout/Header';
import Footer from '../components/layout/Footer';
import { useTheme } from '../contexts/ThemeContext';
import { LOCAL_SIMULATIONS } from './SimulationDetailPage';
import './SimulationsLandingPage.css';

/* ====== DATA ====== */
const SIM_BASE = 'https://zwosmos.com/zwosmos/';

interface SimDef {
  slug: string; title: string; cat: string; desc: string;
  three?: boolean; soon?: boolean;
}

const ICONS: Record<string, string> = {
  planets: 'M12 7a5 5 0 1 0 0 10a5 5 0 1 0 0-10M3.5 14.5c1.8-1.2 5-2.6 8.5-3.4s6.7-1 8.5-.6',
  orbits: 'M12 10a2 2 0 1 0 0 4a2 2 0 1 0 0-4M3 12a9 4 0 1 0 18 0a9 4 0 1 0-18 0M17.5 8.5h.01',
  light: 'M2 12c1.7-4 3.3-4 5 0s3.3 4 5 0s3.3-4 5 0s3.3 4 5 0',
  weather: 'M12 3l7 3v5c0 5-3.5 8-7 10c-3.5-2-7-5-7-10V6zM9 12l2 2l4-4',
  stars: 'M12 3l2.6 5.6l6 .7l-4.5 4.1l1.2 6L12 16.4l-5.3 3l1.2-6L3.4 9.3l6-.7z',
  time: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M12 7v5l3 2',
  matter: 'M12 11a1 1 0 1 0 0 2a1 1 0 1 0 0-2M12 3c-2.5 0-3.5 4-3.5 9s1 9 3.5 9s3.5-4 3.5-9s-1-9-3.5-9M3 12c0-2.5 4-3.5 9-3.5s9 1 9 3.5s-4 3.5-9 3.5s-9-1-9-3.5',
};

const CATS = [
  { id: 'planets', name: 'Planets & Moons' },
  { id: 'orbits', name: 'Gravity & Orbits' },
  { id: 'light', name: 'Light & Waves' },
  { id: 'weather', name: 'Space Weather' },
  { id: 'stars', name: 'Stars & Scale' },
  { id: 'time', name: 'Cosmic Time' },
  { id: 'matter', name: 'Matter & Chaos' },
];

const SIMS: SimDef[] = [
  { slug: 'jump-anywhere', title: 'Jump Anywhere', cat: 'planets', desc: 'Jump on every world in the Solar System and feel how surface gravity changes your leap.' },
  { slug: 'solar-system-explorer', title: 'Solar System Explorer', cat: 'planets', three: true, desc: 'Explore the Sun, planets, moons, belts and heliosphere in 3D with true-scale distances, sizes, speeds and ride-along views.' },
  { slug: 'tilted-worlds', title: 'Tilted Worlds', cat: 'planets', three: true, desc: 'Every planet and Pluto side by side, spinning at their real axial tilts and in their real directions.' },
  { slug: 'moon-families', title: 'Moon Families', cat: 'planets', three: true, desc: 'Each planet with all of its moons, so whole moon families can be compared at a glance.' },
  { slug: 'inside-the-worlds', title: 'Inside the Worlds', cat: 'planets', three: true, desc: 'Cut open the Sun, the planets and the Moon and watch their inner layers separate.' },
  { slug: 'planet-fit', title: 'How Many Planets in a Planet?', cat: 'planets', desc: 'Pick a jar planet, pour in another and count how many fit inside to feel planet sizes.' },
  { slug: 'sink-or-float', title: 'Sink or Float', cat: 'planets', desc: 'Drop planets into a jar of layered liquids and let density decide where each one settles.' },
  { slug: 'same-sun-different-skies', title: 'Same Sun, Different Skies', cat: 'planets', three: true, desc: 'Stand on each world and see how big the Sun looks in its sky.' },
  { slug: 'moon-celestial-anchor', title: 'Moon – The Celestial Anchor', cat: 'planets', three: true, desc: 'Tides, a steady axial tilt, day length and eclipses: why the Moon matters to Earth.' },
  { slug: 'eclipse', title: 'Zwosmos Eclipse Lab', cat: 'planets', three: true, desc: 'Explore solar and lunar eclipses in 3D with umbra & penumbra shadow cones, orbital tilt, and an Earth eyepiece view.' },
  { slug: 'analemma', title: 'Analemma', cat: 'planets', three: true, desc: "Track the Sun's figure-8 path through the year, on Earth and on other planets." },
  { slug: 'newtons-cannon', title: "Newton's Cannon", cat: 'orbits', desc: 'Fire from a mountaintop to see how orbits work: fall short, circle the Earth or escape for good.' },
  { slug: 'lagrange-points', title: 'Lagrange Points', cat: 'orbits', three: true, desc: 'Find the five gravitational balance points of the Earth–Moon system.' },
  { slug: 'fabric-of-spacetime', title: 'The Fabric of Spacetime', cat: 'orbits', three: true, desc: "Drop planets and stars onto a stretchy grid to see Einstein's general relativity at work." },
  { slug: 'gravity-lattice', title: 'The Gravity Lattice', cat: 'orbits', three: true, desc: 'Masses bend a 3D lattice of space, with clocks that tick slower near them.' },
  { slug: 'black-hole', title: 'Black Hole', cat: 'orbits', three: true, desc: 'Mass, density, the accretion disc, the event horizon and gravitational lensing, one layer at a time.' },
  { slug: 'retrograde-mars', title: 'Retrograde Mars', cat: 'orbits', three: true, desc: "Why Mars seems to loop backwards: Earth's view compared with the view from above the Sun." },
  { slug: 'frames-of-motion', title: 'Frames of Motion', cat: 'orbits', desc: 'Watch how the motion of the Moon, Earth, Sun and galaxies transforms across 8 cosmic reference frames.' },
  { slug: 'launch-window', title: 'Launch Window', cat: 'orbits', desc: 'Send a spacecraft to Mars and learn why launch windows open only every 26 months.' },
  { slug: 'robotic-explorers', title: 'Robotic Explorers', cat: 'orbits', desc: "Where humanity's working spacecraft are today (1977–2026): probes, rovers, orbiters and observatories across the Solar System." },
  { slug: 'electromagnetic-spectrum', title: 'Electromagnetic Spectrum', cat: 'light', three: true, desc: 'From radio waves to gamma rays: the whole electromagnetic spectrum, seen through space.' },
  { slug: 'invisible-sky', title: 'The Invisible Sky', cat: 'light', three: true, desc: "Slide through wavelengths and reveal galaxies and objects your eyes can't see." },
  { slug: 'chasing-light', title: 'Chasing Light', cat: 'light', three: true, desc: 'Watch light circle Earth and cross to the Sun at its real speed.' },
  { slug: 'redshift', title: 'Redshift & Blueshift', cat: 'light', three: true, desc: 'The Doppler effect, and how redshift reveals an expanding universe.' },
  { slug: 'lenses-and-light', title: 'Lenses & Light', cat: 'light', soon: true, desc: 'Trace the path of light through different kinds of lenses.' },
  { slug: 'earths-invisible-shield', title: "Earth's Invisible Shield", cat: 'weather', three: true, desc: "Steer the solar wind into Earth's magnetic field, then switch the field off and see what changes." },
  { slug: 'aurora-lab', title: 'Aurora Lab', cat: 'weather', desc: 'Turn up a solar storm and watch the Northern Lights spread across the sky.' },
  { slug: 'scale-of-universe', title: 'The Scale of Universe', cat: 'stars', desc: 'From the Planck length to the observable universe, compared two objects at a time.' },
  { slug: 'star-comparison', title: 'Star Comparison', cat: 'stars', desc: 'From the smallest stars to the biggest ever found, starting with our Sun.' },
  { slug: 'inside-the-stars', title: 'Inside the Stars', cat: 'stars', three: true, desc: 'Open up every type of star and explore the layers inside.' },
  { slug: 'constellations-gazer', title: 'Constellations Gazer', cat: 'stars', three: true, desc: 'Turn Orion around and watch it fall apart into stars at their real distances.' },
  { slug: 'celestial-bodies', title: 'Celestial Bodies', cat: 'stars', three: true, desc: 'A visual encyclopedia of every kind of object in the universe.' },
  { slug: 'how-long-to-get-there', title: 'How Long to Get There', cat: 'stars', three: true, desc: 'Race a walker, a jet, Voyager and light to the Moon, the Sun and the nearest star.' },
  { slug: 'comet-map', title: 'Comet Map', cat: 'stars', desc: 'The known comets of the Solar System on their orbits, filtered by how they are named.' },
  { slug: 'cosmic-calendar', title: 'Cosmic Calendar', cat: 'time', three: true, desc: 'The whole history of the universe squeezed into a single calendar year.' },
  { slug: 'cosmic-calendar-sequel', title: 'Cosmic Calendar Sequel', cat: 'time', three: true, desc: "What may happen next year and thereafter, from the Sun's old age to Andromeda." },
  { slug: 'timelines', title: 'Zwosmos Timelines', cat: 'time', desc: 'A new subject every day: a person, an event or a history, step by step.' },
  { slug: 'voyager', title: 'Voyager 1 & 2', cat: 'time', soon: true, desc: 'From launch to today, and where the twin probes are heading next.' },
  { slug: 'you-are-stardust', title: 'You Are Stardust', cat: 'matter', desc: 'Tap any element on the periodic table to see where in the cosmos it was made.' },
  { slug: 'butterfly-pendulum', title: 'Butterfly Pendulum', cat: 'matter', desc: 'A chaotic double pendulum where the tiniest nudge leads to a completely different path.' },
  { slug: 'neutrinos', title: 'Ghost Particles', cat: 'matter', soon: true, desc: 'Neutrinos, IceCube and the faint blue light they leave behind.' },
  { slug: 'particle-family', title: 'Particle Family', cat: 'matter', soon: true, desc: 'Break an atom into its particles, then meet the whole particle family.' },
];

const FEATURED = ['cosmic-calendar', 'scale-of-universe', 'earths-invisible-shield', 'constellations-gazer', 'butterfly-pendulum'];

const FAQS = [
  { q: 'What is Zwosmos?', a: 'Zwosmos is the interactive science studio of Zwantum, a creative and digital agency in Ranchi, India. It builds browser-based simulations that explain astronomy, physics and the universe through things you can touch, drag and change.' },
  { q: 'Who are the simulations for?', a: 'Students, teachers and anyone curious about space and science. Many are designed with classrooms in mind, and they are made to be enjoyed by adults just as much as by younger learners.' },
  { q: 'Do I need to download or install anything?', a: 'No. Every simulation runs in a modern web browser on a computer, tablet or phone. Open the page and start exploring.' },
  { q: 'Can teachers use Zwosmos in class?', a: 'Yes. Each simulation opens in its own page with a full-screen button, so it works well on a projector or smartboard, and guided steps help you walk a class through the idea.' },
  { q: 'How accurate are the simulations?', a: 'They are built to be scientifically accurate. When a model has to exaggerate sizes or distances so you can see them, the simulation tells you so.' },
  { q: 'How often are new simulations added?', a: 'New simulations are added regularly, and Zwosmos Timelines features a new subject every day. Simulations marked Soon are being built now.' },
];

const FEATURES = [
  { id: 'tools', title: 'Full screen, zoom and reset', desc: 'The same row of glass buttons in every simulation: full screen for projectors, zoom in and out, fit to screen and reset to start over.' },
  { id: 'live', title: 'Live readings', desc: 'Numbers update the moment you change something, so you can measure cause and effect instead of guessing.' },
  { id: 'ctrl', title: 'Hands-on controls', desc: 'Sliders, switches and presets in a frosted side panel. Change one thing at a time and watch the scene respond.' },
  { id: 'tour', title: 'Guided steps', desc: 'Short tour cards say what to try next and what to notice, so every simulation doubles as a ready-made lesson.' },
  { id: 'views', title: 'Switchable views', desc: 'Jump between an overview, a close-up and a follow camera to see the same idea from different angles.' },
  { id: 'hide', title: 'Clean view for teaching', desc: 'One tap hides every panel so only the scene remains, ideal for projectors, presentations and screenshots.' },
];

/* ====== helpers ====== */
const catNameMap: Record<string, string> = {};
CATS.forEach(c => { catNameMap[c.id] = c.name; });

const bySlug: Record<string, SimDef> = {};
SIMS.forEach(s => { bySlug[s.slug] = s; });

const liveSims = SIMS.filter(s => !s.soon);

function enrichSim(s: SimDef) {
  const isLocal = Boolean(LOCAL_SIMULATIONS[s.slug]);
  return {
    ...s,
    isLocal,
    url: isLocal ? `/interactive/${s.slug}` : `${SIM_BASE}${s.slug}/`,
    catName: catNameMap[s.cat],
    icon: ICONS[s.cat],
    c: 'sl-c-' + s.cat,
  };
}

function generateStars() {
  let seed = 11;
  const rnd = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
  const out: { x: number; y: number; r: string; k: string }[] = [];
  for (let i = 0; i < 340; i++) {
    const y = i < 120 ? rnd() * 1100 : 1100 + rnd() * 6100;
    out.push({ x: Math.round(rnd() * 1440), y: Math.round(y), r: (rnd() < 0.12 ? 1.6 : 0.5 + rnd() * 0.8).toFixed(2), k: 'sl-tw' + Math.floor(rnd() * 4) });
  }
  return out;
}
const STARS = generateStars();
const PER_PAGE = 12;

/* ====== Orrery Component ====== */
const Orrery: React.FC<{ onCatPick: (id: string) => void }> = ({ onCatPick }) => {
  const orrRef = useRef<HTMLDivElement>(null);
  const holdRef = useRef(false);
  const [hover, setHover] = useState<string | null>(null);

  useEffect(() => {
    let last = 0, tOrb = 0, tAmb = 0, raf = 0;
    const loop = (now: number) => {
      const dt = last ? Math.min(64, now - last) : 0;
      last = now;
      tAmb += dt;
      if (!holdRef.current) tOrb += dt;
      const el = orrRef.current;
      if (el) {
        const so = tOrb / 1000, sa = tAmb / 1000;
        el.style.setProperty('--a1', ((so * 360 / 70) % 360).toFixed(2) + 'deg');
        el.style.setProperty('--a2', (-(so * 360 / 110) % 360).toFixed(2) + 'deg');
        el.style.setProperty('--a3', ((sa * 360 / 16) % 360).toFixed(2) + 'deg');
        el.style.setProperty('--a4', (-(sa * 360 / 26) % 360).toFixed(2) + 'deg');
        el.style.setProperty('--a5', ((sa * 360 / 40) % 360).toFixed(2) + 'deg');
        [0, 3].forEach((off, i) => {
          const p = ((sa + off) % 6) / 6, e = 1 - (1 - p) * (1 - p);
          el.style.setProperty('--rs' + (i + 1), (1 + 2.1 * e).toFixed(3));
          el.style.setProperty('--ro' + (i + 1), (0.55 * (1 - p)).toFixed(3));
        });
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  const orbs = useMemo(() => CATS.map((c, i) => {
    const ang = (-90 + i * (360 / CATS.length)) * Math.PI / 180;
    const r = i % 2 === 0 ? 39 : 29;
    return { ...c, x: (50 + r * Math.cos(ang)).toFixed(2), y: (50 + r * Math.sin(ang)).toFixed(2), ring: i % 2 === 0 ? 'out' : 'in' };
  }), []);

  const coreLabel = hover ? catNameMap[hover] : 'simulations';
  const coreNum = hover ? String(SIMS.filter(s => s.cat === hover && !s.soon).length) : String(liveSims.length);
  const coreEyebrow = hover ? 'TOPIC' : 'ZWOSMOS';

  return (
    <div className="sl-orrery" ref={orrRef}
      onMouseEnter={() => { holdRef.current = true; }}
      onMouseLeave={() => { holdRef.current = false; }}
      style={{ position: 'relative', width: '100%', maxWidth: 560, aspectRatio: '1 / 1' }}>
      <span className="sl-ripple sl-rp1" aria-hidden="true" />
      <span className="sl-ripple sl-rp2" aria-hidden="true" />
      <svg aria-hidden="true" viewBox="0 0 100 100" style={{ position: 'absolute', left: 0, top: 0, width: '100%', height: '100%', overflow: 'visible', color: 'var(--muted)' }}>
        <defs>
          <linearGradient id="og" x1={0} y1={0} x2={1} y2={1}><stop offset={0} stopColor="#42e2ff" /><stop offset={.5} stopColor="#a2afff" /><stop offset={1} stopColor="#f466b6" /></linearGradient>
          <radialGradient id="halo"><stop offset={0} stopColor="#a2afff" stopOpacity=".22" /><stop offset={1} stopColor="#a2afff" stopOpacity="0" /></radialGradient>
        </defs>
        <circle cx={50} cy={50} r={48} fill="url(#halo)" />
        <g className="sl-ring-a"><circle cx={50} cy={50} r={29} fill="none" stroke="url(#og)" strokeOpacity=".6" strokeWidth=".35" strokeDasharray="1.2 1.6" /></g>
        <g className="sl-ring-b"><circle cx={50} cy={50} r={39} fill="none" stroke="url(#og)" strokeOpacity=".5" strokeWidth=".35" strokeDasharray=".6 2.2" /></g>
        <circle cx={50} cy={50} r={46} fill="none" stroke="currentColor" strokeOpacity=".25" strokeWidth=".3" />
        <g className="sl-comet-a"><circle cx={79} cy={50} r=".9" fill="#42e2ff" /><circle cx={78.6} cy={46.6} r=".5" fill="#42e2ff" opacity=".5" /><circle cx={77.9} cy={43.6} r=".3" fill="#42e2ff" opacity=".25" /></g>
        <g className="sl-comet-b"><circle cx={11} cy={50} r=".9" fill="#f466b6" /><circle cx={11.4} cy={53.6} r=".5" fill="#f466b6" opacity=".5" /><circle cx={12.1} cy={56.9} r=".3" fill="#f466b6" opacity=".25" /></g>
        <g className="sl-comet-c"><circle cx={50} cy={4} r=".6" fill="#ffb35c" /></g>
      </svg>
      <div className="sl-core">
        <span className="sl-mono" style={{ fontSize: 10, fontWeight: 700, letterSpacing: '.16em', color: 'var(--muted)' }}>{coreEyebrow}</span>
        <span className="sl-mono sl-gt" style={{ fontSize: 34, fontWeight: 700, lineHeight: 1.1 }}>{coreNum}</span>
        <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--ink2)', lineHeight: 1.3 }}>{coreLabel}</span>
      </div>
      {/* inner ring orbs */}
      <div className="sl-ol sl-ol-in">
        {orbs.filter(o => o.ring === 'in').map(o => (
          <a key={o.id} className="sl-orb" href="#sims" style={{ left: o.x + '%', top: o.y + '%' }}
            onClick={e => { e.preventDefault(); onCatPick(o.id); }}
            onMouseEnter={() => setHover(o.id)} onMouseLeave={() => setHover(null)} aria-label={`Show ${o.name} simulations`}>
            <span className="sl-orb-up"><span className={`sl-orb-ball sl-c-${o.id}`}>
              <svg width={24} height={24} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round"><path d={ICONS[o.id]} /></svg>
            </span><span className="sl-orb-label">{o.name}</span></span>
          </a>
        ))}
      </div>
      {/* outer ring orbs */}
      <div className="sl-ol sl-ol-out">
        {orbs.filter(o => o.ring === 'out').map(o => (
          <a key={o.id} className="sl-orb" href="#sims" style={{ left: o.x + '%', top: o.y + '%' }}
            onClick={e => { e.preventDefault(); onCatPick(o.id); }}
            onMouseEnter={() => setHover(o.id)} onMouseLeave={() => setHover(null)} aria-label={`Show ${o.name} simulations`}>
            <span className="sl-orb-up"><span className={`sl-orb-ball sl-c-${o.id}`}>
              <svg width={24} height={24} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round"><path d={ICONS[o.id]} /></svg>
            </span><span className="sl-orb-label">{o.name}</span></span>
          </a>
        ))}
      </div>
    </div>
  );
};

/* ====== sub-components ====== */
const CardEmblem: React.FC<{ icon: string; catClass: string }> = ({ icon, catClass }) => (
  <div className={`sl-emb ${catClass}`}>
    <svg className="sl-emb-svg" viewBox="0 0 200 120" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
      <g className="sl-wob"><ellipse cx={100} cy={60} rx={74} ry={22} fill="none" stroke="currentColor" strokeOpacity=".42" strokeWidth=".7" strokeDasharray="2 3" /></g>
      <g transform="translate(100 60) scale(1 .3)"><g className="sl-orbit"><circle cx={74} cy={0} r={3.4} fill="currentColor" /></g></g>
      <g className="sl-emb-icon">
        <circle className="sl-emb-core" cx={100} cy={60} r={24} stroke="currentColor" strokeOpacity=".5" strokeWidth=".7" />
        <svg x={82} y={42} width={36} height={36} viewBox="0 0 24 24"><path d={icon} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </g>
    </svg>
  </div>
);

const SimCard: React.FC<{ sim: ReturnType<typeof enrichSim> }> = ({ sim }) => (
  <a className="sl-card" href={sim.url} target="_blank" rel="noopener noreferrer" title={`Open ${sim.title}`}>
    <CardEmblem icon={sim.icon} catClass={sim.c} />
    <span className="sl-tag sl-tag-cat" style={{ left: 12 }}>{sim.catName}</span>
    {sim.three && <span className="sl-tag sl-mono" style={{ right: 12 }}>3D</span>}
    <div className="sl-card-body">
      <h3>{sim.title}</h3>
      <p>{sim.desc}</p>
      <span className="sl-launch">Launch
        <svg width={15} height={15} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M7 17L17 7M8 7h9v9" /></svg>
      </span>
    </div>
  </a>
);

const SoonCard: React.FC<{ sim: ReturnType<typeof enrichSim> }> = ({ sim }) => (
  <div className="sl-card sl-soon">
    <div className={`sl-emb ${sim.c}`}>
      <svg className="sl-emb-svg" viewBox="0 0 200 120" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
        <ellipse cx={100} cy={60} rx={74} ry={22} fill="none" stroke="currentColor" strokeOpacity=".28" strokeWidth=".7" strokeDasharray="2 3" />
        <circle className="sl-emb-core" cx={100} cy={60} r={24} stroke="currentColor" strokeOpacity=".35" strokeWidth=".7" />
        <svg x={82} y={42} width={36} height={36} viewBox="0 0 24 24"><path d={sim.icon} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </svg>
      <span className="sl-tag sl-tag-cat" style={{ left: 12 }}>{sim.catName}</span>
      <span className="sl-tag sl-mono" style={{ right: 12, color: 'var(--warn)' }}>SOON</span>
    </div>
    <div className="sl-card-body">
      <h3>{sim.title}</h3>
      <p>{sim.desc}</p>
      <span className="sl-launch" style={{ color: 'var(--muted)' }}>In the lab</span>
    </div>
  </div>
);

/* ====== Inside Every Simulation (pinned scroll section) ====== */
const InsideSection: React.FC = () => {
  const [featIdx, setFeatIdx] = useState(0);
  const outerRef = useRef<HTMLElement>(null);

  useEffect(() => {
    let raf = 0;
    const loop = () => {
      const po = outerRef.current;
      if (po && po.firstElementChild) {
        const travel = po.offsetHeight - (po.firstElementChild as HTMLElement).offsetHeight;
        const pr = travel > 0 ? Math.min(1, Math.max(0, -po.getBoundingClientRect().top / travel)) : 0;
        const fprog = po.querySelector('.sl-fprog-bar') as HTMLElement | null;
        if (fprog) fprog.style.transform = `scaleX(${pr.toFixed(4)})`;
        const strip = po.querySelector('.sl-fstrip') as HTMLElement | null;
        const trk = po.querySelector('.sl-ftrack') as HTMLElement | null;
        if (trk && strip) {
          const maxOff = Math.max(0, trk.scrollWidth - strip.clientWidth);
          trk.style.transform = `translate3d(${(-pr * maxOff).toFixed(1)}px,0,0)`;
        }
        const ai = Math.round(pr * (FEATURES.length - 1));
        setFeatIdx(prev => prev !== ai ? ai : prev);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  /* hotspot highlight helper: maps feature id -> ' on' or '' */
  const hl: Record<string, string> = {};
  FEATURES.forEach((f, i) => { hl[f.id] = i === featIdx ? ' sl-hs-on' : ''; });

  return (
    <section id="inside" ref={outerRef} className="sl-pin-outer" style={{ position: 'relative', zIndex: 2 }}>
      <div className="sl-pin-stage">
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: '10px 32px' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <span className="sl-eyebrow">INSIDE EVERY SIMULATION</span>
            <h2 className="sl-h2">One familiar interface, in every simulation</h2>
          </div>
          <p className="sl-lead sl-pin-lead" style={{ maxWidth: '50ch', fontSize: 15 }}>Every Zwosmos simulation shares the same controls, on any screen from projector to phone, so once you have explored one, you can find your way around them all.</p>
        </div>
        {/* Mock sim UI */}
        <div className="sl-pin-mockarea">
          <div className="sl-mockwrap" aria-hidden="true">
            <div className={`sl-mock${FEATURES[featIdx]?.id === 'hide' ? ' sl-m-hide' : ''}`}>
              {/* Stars */}
              <svg className="sl-m-stars" viewBox="0 0 160 100" preserveAspectRatio="none">
                <circle cx={12} cy={18} r={.35} fill="#eef0f8" className="sl-tw0" /><circle cx={28} cy={62} r={.25} fill="#eef0f8" className="sl-tw1" />
                <circle cx={47} cy={34} r={.3} fill="#eef0f8" className="sl-tw2" /><circle cx={61} cy={84} r={.4} fill="#eef0f8" className="sl-tw3" />
                <circle cx={78} cy={12} r={.3} fill="#eef0f8" className="sl-tw1" /><circle cx={90} cy={72} r={.25} fill="#eef0f8" className="sl-tw0" />
                <circle cx={8} cy={88} r={.3} fill="#eef0f8" className="sl-tw2" /><circle cx={36} cy={8} r={.25} fill="#eef0f8" className="sl-tw3" />
                <circle cx={70} cy={46} r={.2} fill="#eef0f8" className="sl-tw0" /><circle cx={20} cy={44} r={.2} fill="#eef0f8" className="sl-tw1" />
                <circle cx={100} cy={94} r={.3} fill="#eef0f8" className="sl-tw2" /><circle cx={52} cy={58} r={.2} fill="#eef0f8" className="sl-tw3" />
              </svg>
              {/* Scene — planet + orbiting moon */}
              <svg className="sl-m-scene" viewBox="0 0 200 140">
                <defs>
                  <radialGradient id="mplanet2" cx=".35" cy=".3" r=".75"><stop offset={0} stopColor="#a6ecff" /><stop offset={.45} stopColor="#2f6fd6" /><stop offset={1} stopColor="#101c48" /></radialGradient>
                  <radialGradient id="mmoon2" cx=".35" cy=".3" r=".8"><stop offset={0} stopColor="#ffffff" /><stop offset={1} stopColor="#7d7f98" /></radialGradient>
                </defs>
                <circle cx={100} cy={70} r={48} fill="#42e2ff" opacity=".08" />
                <g transform="rotate(-12 100 70)"><ellipse cx={100} cy={70} rx={92} ry={30} fill="none" stroke="#a2afff" strokeOpacity=".55" strokeWidth=".8" strokeDasharray="2 3" /></g>
                <circle cx={100} cy={70} r={34} fill="url(#mplanet2)" />
                <g transform="rotate(-12 100 70)">
                  <circle r={6} fill="url(#mmoon2)"><animateMotion dur="14s" repeatCount="indefinite" path="M192,70 a92,30 0 1,1 -184,0 a92,30 0 1,1 184,0" /></circle>
                </g>
              </svg>
              {/* Head — title area */}
              <div className="sl-m-head sl-m-fade">
                <span className="sl-m-brand"><b>ZWOSMOS</b> · INTERACTIVES</span>
                <span className="sl-m-title">Orbit Lab</span>
                <span className="sl-m-intro">Watch the Moon circle the Earth.</span>
              </div>
              {/* Live reading */}
              <div className={`sl-m-live sl-mg sl-m-fade${hl.live}`}>
                <span className="sl-m-eye">LIVE READING</span>
                <span className="sl-m-big">1.02<small>km/s</small></span>
                <span className="sl-m-lb" style={{ fontSize: '1.05cqw' }}>Moon's orbital speed</span>
              </div>
              {/* Toolbar */}
              <div className={`sl-m-tools sl-mg${hl.tools}`}>
                <span className="sl-m-tb"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" /></svg></span>
                <span className="sl-m-tb"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round"><path d="M5 12h14" /></svg></span>
                <span className="sl-m-tb"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg></span>
                <span className="sl-m-tb"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round"><path d="M12 8a4 4 0 1 0 0 8a4 4 0 1 0 0-8M12 2v3M12 19v3M2 12h3M19 12h3" /></svg></span>
                <span className="sl-m-tb"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round"><path d="M4 12a8 8 0 1 0 2.3-5.7M4 4v5h5" /></svg></span>
                <span className="sl-m-sep" />
                <span className={`sl-m-tb${hl.hide}`}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round"><path d="M2 12s3.6-7 10-7s10 7 10 7s-3.6 7-10 7s-10-7-10-7zM12 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6" /></svg></span>
                <span className="sl-m-tb"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round"><path d="M3 4h18v16H3zM15 4v16" /></svg></span>
              </div>
              {/* Control panel */}
              <div className="sl-m-panel sl-mg sl-m-fade">
                <div className="sl-m-row"><span className="sl-m-eye">CONTROLS</span><span className="sl-m-cy">Hide</span></div>
                {/* Tour card */}
                <div className={`sl-m-tour${hl.tour}`}>
                  <span className="sl-m-eye" style={{ color: '#cdd2e0' }}>STEP 2 / 5</span>
                  <span className="sl-m-tt">Speed up time</span>
                  <span className="sl-m-tx">Drag Time speed to the right and watch the Moon race around the Earth.</span>
                  <span className="sl-m-dots"><span /><span className="a" /><span /><span /><span /></span>
                </div>
                {/* Parameters */}
                <div className={`sl-m-ctrl${hl.ctrl}`}>
                  <span className="sl-m-eye">PARAMETERS</span>
                  <div className="sl-m-row"><span className="sl-m-lb">Time speed</span><span className="sl-m-val">×50,000</span></div>
                  <span className="sl-m-track"><span className="sl-m-thumb" /></span>
                  <div className="sl-m-row" style={{ marginTop: '.4cqw' }}><span className="sl-m-lb">Show orbit path</span><span className="sl-m-sw"><span /></span></div>
                  <div className="sl-m-seg"><span className="a">True scale</span><span>Teaching</span></div>
                </div>
              </div>
              {/* Views bar */}
              <div className={`sl-m-views sl-mg sl-m-fade${hl.views}`}><span className="a">Overview</span><span>Close-up</span><span>Follow</span></div>
              {/* Hotspot numbered indicators */}
              <span className={`sl-hs${hl.tools}`} style={{ right: '32cqw', top: '2.2cqw' }}>1</span>
              <span className={`sl-hs${hl.live}`} style={{ left: '1.4cqw', top: '14cqw' }}>2</span>
              <span className={`sl-hs${hl.ctrl}`} style={{ right: '29.4cqw', top: '33cqw' }}>3</span>
              <span className={`sl-hs${hl.tour}`} style={{ right: '29.4cqw', top: '14cqw' }}>4</span>
              <span className={`sl-hs${hl.views}`} style={{ left: '18cqw', bottom: '3cqw' }}>5</span>
              <span className={`sl-hs${hl.hide}`} style={{ right: '6.8cqw', top: '6.8cqw' }}>6</span>
            </div>
          </div>
        </div>
        {/* Feature strip */}
        <div className="sl-pin-foot">
          <div className="sl-fstrip">
            <div className="sl-ftrack" style={{ display: 'flex', gap: 16, willChange: 'transform' }}>
              {FEATURES.map((f, i) => (
                <button
                  key={f.id}
                  type="button"
                  className={`sl-feat${i === featIdx ? ' sl-feat-on' : ''}`}
                  aria-pressed={i === featIdx}
                  onClick={() => setFeatIdx(i)}
                >
                  <span className="sl-fnum sl-mono">{i + 1}</span>
                  <span className="sl-ftext"><span className="sl-ft">{f.title}</span><span className="sl-fd">{f.desc}</span></span>
                </button>
              ))}
            </div>
          </div>
          <div className="sl-fprog-row">
            <span className="sl-mono sl-fcount">0{featIdx + 1} / 06</span>
            <span className="sl-fprog">
              <span className="sl-fprog-bar" />
            </span>
            <span className="sl-fhint">Scroll to explore</span>
          </div>
        </div>
      </div>
    </section>
  );
};

/* ====== MAIN PAGE ====== */
const SimulationsLandingPage: React.FC = () => {
  const { isLight, isSepia, isDark } = useTheme();

  const [cat, setCat] = useState('all');
  const [q, setQ] = useState('');
  const [sort, setSort] = useState<'topic' | 'az'>('topic');
  const [page, setPage] = useState(0);
  const [spotIdx, setSpotIdx] = useState(0);
  const [paused, setPaused] = useState(false);
  const [surprise, setSurprise] = useState<string | null>(null);

  const simsRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (paused) return;
    const id = setInterval(() => setSpotIdx(i => (i + 1) % FEATURED.length), 7000);
    return () => clearInterval(id);
  }, [paused]);

  const scrollToSims = useCallback(() => {
    simsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  const handleCatPick = useCallback((id: string) => {
    setCat(id); setQ(''); setPage(0);
    setTimeout(() => scrollToSims(), 100);
  }, [scrollToSims]);

  const ql = q.trim().toLowerCase();
  const filtered = cat !== 'all' || !!ql;

  const filteredList = useMemo(() => {
    let list = SIMS.filter(s => {
      if (cat !== 'all' && s.cat !== cat) return false;
      if (!ql) return true;
      return (s.title + ' ' + s.desc + ' ' + catNameMap[s.cat]).toLowerCase().includes(ql);
    });
    if (sort === 'az') list = [...list].sort((a, b) => a.title.localeCompare(b.title));
    return list;
  }, [cat, ql, sort]);

  const totalPages = Math.max(1, Math.ceil(filteredList.length / PER_PAGE));
  const safePage = Math.min(page, totalPages - 1);
  const pageItems = filteredList.slice(safePage * PER_PAGE, (safePage + 1) * PER_PAGE).map(enrichSim);

  const resultLabel = filtered
    ? `Found ${filteredList.length} of ${SIMS.length}${cat !== 'all' ? ' · ' + catNameMap[cat] : ''}${ql ? ` · "${q.trim()}"` : ''}`
    : `Showing all ${SIMS.length} · ${liveSims.length} live, ${SIMS.length - liveSims.length} in the lab`;

  const goPage = useCallback((p: number) => { setPage(p); scrollToSims(); }, [scrollToSims]);

  const spotSim = enrichSim(bySlug[FEATURED[spotIdx % FEATURED.length]]);

  const doSurprise = useCallback(() => {
    const pool = liveSims.filter(s => s.slug !== surprise);
    setSurprise(pool[Math.floor(Math.random() * pool.length)].slug);
  }, [surprise]);

  const pagerButtons = useMemo(() => {
    const shown: number[] = [];
    for (let i = 0; i < totalPages; i++) {
      if (totalPages <= 7 || i === 0 || i === totalPages - 1 || Math.abs(i - safePage) <= 1) shown.push(i);
      else if (shown[shown.length - 1] !== -1) shown.push(-1);
    }
    return shown;
  }, [totalPages, safePage]);

  const themeClass = isSepia ? 'sl-sepia' : isLight ? 'sl-light' : '';
  const paperClass = isDark ? '' : 'sl-paper';

  return (
    <>
      <div className={`sims-landing ${themeClass} ${paperClass}`}>
        <Header />
        {/* Sky nebulae */}
        <div className="sl-neb sl-nA" aria-hidden="true" style={{ width: 720, height: 560, left: -180, top: -120 }} />
        <div className="sl-neb sl-nB" aria-hidden="true" style={{ width: 760, height: 620, right: -220, top: 80 }} />
        <div className="sl-neb sl-nC" aria-hidden="true" style={{ width: 820, height: 520, left: '20%', top: 1180, opacity: .45 }} />
        <div className="sl-neb sl-nB" aria-hidden="true" style={{ width: 760, height: 600, left: -200, top: 2300, opacity: .5 }} />
        <div className="sl-neb sl-nA" aria-hidden="true" style={{ width: 780, height: 620, right: -180, top: 3500, opacity: .5 }} />
        <div className="sl-neb sl-nC" aria-hidden="true" style={{ width: 760, height: 560, left: '10%', top: 4700, opacity: .45 }} />
        <div className="sl-neb sl-nB" aria-hidden="true" style={{ width: 760, height: 560, right: '5%', top: 6000, opacity: .45 }} />

        {/* Decorative floating planets */}
        <div className="sl-deco sl-deco-a" aria-hidden="true" style={{ width: 220, height: 220, left: '4%', top: 1260, opacity: .55 }} />
        <div className="sl-deco sl-deco-b" aria-hidden="true" style={{ width: 260, height: 260, right: '3%', top: 3820, opacity: .55, animationDelay: '-5s' }} />
        <div className="sl-deco sl-deco-c" aria-hidden="true" style={{ width: 180, height: 180, left: '6%', top: 5350, opacity: .55, animationDelay: '-9s' }} />

        {/* Stars */}
        <svg aria-hidden="true" viewBox="0 0 1440 7200" preserveAspectRatio="xMidYMin slice" style={{ position: 'absolute', left: 0, top: 0, width: '100%', height: 7200, pointerEvents: 'none' }}>
          {STARS.map((st, i) => (
            <circle key={i} cx={st.x} cy={st.y} r={parseFloat(st.r)} className={`sl-star ${st.k}`} />
          ))}
        </svg>

        <main>
          {/* ====== HERO ====== */}
          <section id="top" className="sl-hero" style={{ position: 'relative', zIndex: 2, maxWidth: 1240, margin: '0 auto', padding: '32px 24px 56px', display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 40 }}>
            <div style={{ flex: '1 1 460px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 22 }}>
              <span className="sl-eyebrow">INTERACTIVE SCIENCE &amp; ASTRONOMY SIMULATIONS</span>
              <h1 style={{ margin: 0, display: 'flex', flexDirection: 'column', gap: 16 }}>
                <span className="sl-hero-h1" style={{ fontSize: 66, lineHeight: 1.02, fontWeight: 800, letterSpacing: -1.5, color: 'var(--ink)' }}>Play with the <span className="sl-gt">universe.</span></span>
                <span style={{ fontSize: 21, lineHeight: 1.35, fontWeight: 600, letterSpacing: '-.2px', color: 'var(--ink2)' }}>Hands-on space and physics simulations for students, teachers and curious minds</span>
              </h1>
              <p className="sl-lead" style={{ maxWidth: '58ch' }}>
                Zwosmos is a growing library of interactive science simulations that make astronomy and physics easy to see and hard to forget. Jump on other planets, bend spacetime, race a beam of light and trace the stardust you are made of, right in your browser.
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
                <a className="sl-btn sl-btn-p" href="#sims">
                  Explore all {liveSims.length} simulations
                  <svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 5v14M5 12l7 7l7-7" /></svg>
                </a>
                <button type="button" className="sl-btn sl-btn-g" onClick={doSurprise}>
                  <svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M16 3h5v5M4 20L21 3M21 16v5h-5M15 15l6 6M4 4l5 5" /></svg>
                  Surprise me
                </button>
              </div>
              <div className="sl-glass sl-hero-stats">
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <span className="sl-mono sl-gt" style={{ fontSize: 28, fontWeight: 700 }}>{liveSims.length}</span>
                  <span style={{ fontSize: 12.5, color: 'var(--muted)' }}>interactive simulations</span>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <span className="sl-mono sl-gt" style={{ fontSize: 28, fontWeight: 700 }}>{CATS.length}</span>
                  <span style={{ fontSize: 12.5, color: 'var(--muted)' }}>science topics</span>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <span className="sl-mono sl-gt" style={{ fontSize: 28, fontWeight: 700 }}>{liveSims.filter(s => s.three).length}</span>
                  <span style={{ fontSize: 12.5, color: 'var(--muted)' }}>in full 3D</span>
                </div>
              </div>
            </div>
            {/* Orrery */}
            <div className="sl-hero-orrery" style={{ flex: '1 1 420px', minWidth: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14 }}>
              <Orrery onCatPick={handleCatPick} />
              <span style={{ fontSize: 12.5, color: 'var(--muted)' }}>Tap a world to browse that topic</span>
            </div>
          </section>

          {/* ====== SPOTLIGHT ====== */}
          <section id="spotlight" className="sl-spotlight" style={{ position: 'relative', zIndex: 2, maxWidth: 1240, margin: '0 auto', padding: '24px 24px 64px' }}>
            <div className="sl-spot-head" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: 16, marginBottom: 20 }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <span className="sl-eyebrow">SPOTLIGHT · {spotIdx + 1} / {FEATURED.length}</span>
                <h2 className="sl-h2">Popular astronomy simulations to start with</h2>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <button type="button" className="sl-icon-btn" onClick={() => setSpotIdx(i => (i + FEATURED.length - 1) % FEATURED.length)} aria-label="Previous simulation">
                  <svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M15 18l-6-6l6-6" /></svg>
                </button>
                <button type="button" className="sl-icon-btn" onClick={() => setSpotIdx(i => (i + 1) % FEATURED.length)} aria-label="Next simulation">
                  <svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M9 6l6 6l-6 6" /></svg>
                </button>
              </div>
            </div>
            <div className="sl-glass sl-spot-card" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} style={{ borderRadius: 22, padding: 18, display: 'flex', flexWrap: 'wrap', gap: 28, alignItems: 'stretch' }}>
              <div className={`sl-big-emb ${spotSim.c}`}>
                <svg className="sl-emb-svg" viewBox="0 0 200 120" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
                  <g className="sl-wob"><ellipse cx={100} cy={60} rx={78} ry={24} fill="none" stroke="currentColor" strokeOpacity=".4" strokeWidth=".6" strokeDasharray="2 3" /></g>
                  <ellipse cx={100} cy={60} rx={56} ry={17} fill="none" stroke="currentColor" strokeOpacity=".25" strokeWidth=".5" />
                  <g transform="translate(100 60) scale(1 .3)"><g className="sl-orbit"><circle cx={78} cy={0} r={3.2} fill="currentColor" /></g><g className="sl-orbit2"><circle cx={-56} cy={0} r={2} fill="currentColor" opacity=".6" /></g></g>
                  <circle className="sl-emb-core" cx={100} cy={60} r={20} stroke="currentColor" strokeOpacity=".5" strokeWidth=".6" />
                  <svg x={84} y={44} width={32} height={32} viewBox="0 0 24 24"><path d={spotSim.icon} fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" /></svg>
                </svg>
                <span className="sl-tag" style={{ left: 14 }}>{spotSim.catName}</span>
              </div>
              <div className="sl-fade sl-spot-body" key={spotSim.slug} style={{ flex: '1 1 380px', minWidth: 0, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 16, padding: '12px 8px' }}>
                <h3 className="sl-gt sl-spot-title">{spotSim.title}</h3>
                <p className="sl-lead" style={{ fontSize: 17, maxWidth: '52ch' }}>{spotSim.desc}</p>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  <span className="sl-chip" style={{ cursor: 'default', pointerEvents: 'none' }}><span className={`sl-cdot ${spotSim.c}`} />{spotSim.catName}</span>

                </div>
                <div className="sl-spot-btns" style={{ display: 'flex', flexWrap: 'wrap', gap: 12, paddingTop: 4 }}>
                  <a className="sl-btn sl-btn-p" href={spotSim.url} target="_blank" rel="noopener noreferrer">
                    Launch simulation
                    <svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M7 17L17 7M8 7h9v9" /></svg>
                  </a>
                  <button type="button" className="sl-btn sl-btn-g" onClick={() => { handleCatPick(spotSim.cat); }}>More {spotSim.catName} simulations</button>
                </div>
                <div style={{ display: 'flex', gap: 2, paddingTop: 4 }}>
                  {FEATURED.map((slug, i) => (
                    <button key={slug} type="button" className={`sl-sdot${i === spotIdx ? ' sl-sdot-on' : ''}`} onClick={() => setSpotIdx(i)} aria-label={`Show ${bySlug[slug].title}`}><span /></button>
                  ))}
                </div>
              </div>
            </div>
          </section>

          {/* ====== COLLECTION ====== */}
          <section id="sims" ref={simsRef} style={{ position: 'relative', zIndex: 2, maxWidth: 1240, margin: '0 auto', padding: '32px 24px 72px' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 24 }}>
              <span className="sl-eyebrow">THE COLLECTION</span>
              <h2 className="sl-h2">Browse every interactive science simulation</h2>
              <p className="sl-lead" style={{ maxWidth: '64ch' }}>Explore space, gravity, light and matter through models you can drag, change and launch. Filter by topic or search for a concept, then open any simulation in its own full-screen page.</p>
            </div>
            <div className="sl-glass" style={{ borderRadius: 18, padding: 16, display: 'flex', flexDirection: 'column', gap: 14, marginBottom: 28 }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center' }}>
                <div style={{ position: 'relative', flex: '1 1 320px', minWidth: 0 }}>
                  <label htmlFor="zw-search2" className="sl-sr">Search simulations</label>
                  <svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ position: 'absolute', left: 15, top: 14, color: 'var(--muted)' }}><path d="M11 4a7 7 0 1 0 0 14a7 7 0 1 0 0-14M20 20l-4-4" /></svg>
                  <input id="zw-search2" className="sl-search" type="search" placeholder="Search: gravity, light, Mars, black hole…" value={q} onChange={e => { setQ(e.target.value); setPage(0); }} />
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--muted)' }}>Sort</span>
                  <div role="group" aria-label="Sort" style={{ display: 'flex', gap: 4, padding: 4, borderRadius: 12, background: 'var(--fill)', border: '1px solid var(--line)' }}>
                    <button type="button" className={`sl-seg${sort === 'topic' ? ' sl-seg-on' : ''}`} onClick={() => { setSort('topic'); setPage(0); }}>By topic</button>
                    <button type="button" className={`sl-seg${sort === 'az' ? ' sl-seg-on' : ''}`} onClick={() => { setSort('az'); setPage(0); }}>A–Z</button>
                  </div>
                </div>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {[{ id: 'all', name: 'All topics' }, ...CATS].map(c => {
                  const n = c.id === 'all' ? SIMS.length : SIMS.filter(s => s.cat === c.id).length;
                  const on = cat === c.id;
                  return (
                    <button key={c.id} type="button" className={`sl-chip${on ? ' sl-chip-on' : ''}`} onClick={() => { setCat(c.id); setPage(0); }} aria-pressed={on}>
                      <span className={`sl-cdot${c.id === 'all' ? '' : ' sl-c-' + c.id}`} />{c.name}<span className="sl-n">{n}</span>
                    </button>
                  );
                })}
              </div>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 16 }}>
              <span style={{ fontSize: 13, color: 'var(--muted)' }} aria-live="polite">{resultLabel}</span>
              {filtered && <button type="button" className="sl-seg" style={{ color: 'var(--accent)' }} onClick={() => { setCat('all'); setQ(''); setPage(0); }}>Clear filters</button>}
            </div>
            {pageItems.length > 0 ? (
              <div className="sl-simgrid" style={{ gap: 20 }}>
                {pageItems.map(s => s.soon ? <SoonCard key={s.slug} sim={s} /> : <SimCard key={s.slug} sim={s} />)}
              </div>
            ) : (
              <div className="sl-glass" style={{ borderRadius: 18, padding: '40px 24px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14, textAlign: 'center' }}>
                <svg width={40} height={40} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" style={{ color: 'var(--brand)' }}><path d="M11 4a7 7 0 1 0 0 14a7 7 0 1 0 0-14M20 20l-4-4" /></svg>
                <h3 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: 'var(--ink)' }}>Nothing in this corner of the cosmos</h3>
                <p style={{ margin: 0, fontSize: 14, color: 'var(--ink2)' }}>Try another word, or look across every topic.</p>
                <button type="button" className="sl-btn sl-btn-g" onClick={() => { setCat('all'); setQ(''); setPage(0); }}>Show all simulations</button>
              </div>
            )}
            {totalPages > 1 && (
              <nav className="sl-pager sl-glass" aria-label="Simulation pages">
                <span className="sl-pg-info">{filteredList.length ? `Showing ${safePage * PER_PAGE + 1}–${Math.min(filteredList.length, (safePage + 1) * PER_PAGE)} of ${filteredList.length} simulations` : ''}</span>
                <div className="sl-pg-btns">
                  <button type="button" className="sl-pg sl-pg-nav" onClick={() => goPage(safePage - 1)} disabled={safePage === 0} aria-label="Previous page">
                    <svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M15 18l-6-6l6-6" /></svg>
                    <span>Previous</span>
                  </button>
                  {pagerButtons.map((p, i) => p === -1 ? (
                    <span key={`gap-${i}`} className="sl-pg-gap" aria-hidden="true">…</span>
                  ) : (
                    <button key={p} type="button" className={`sl-pg${p === safePage ? ' sl-pg-on' : ''}`} onClick={() => goPage(p)} aria-label={`Page ${p + 1}`} aria-current={p === safePage ? 'page' : undefined}>{p + 1}</button>
                  ))}
                  <button type="button" className="sl-pg sl-pg-nav" onClick={() => goPage(safePage + 1)} disabled={safePage >= totalPages - 1} aria-label="Next page">
                    <span>Next</span>
                    <svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M9 6l6 6l-6 6" /></svg>
                  </button>
                </div>
              </nav>
            )}
          </section>

          {/* ====== WHY ZWOSMOS ====== */}
          <section id="about" style={{ position: 'relative', zIndex: 2, maxWidth: 1240, margin: '0 auto', padding: '40px 24px 72px', display: 'flex', flexWrap: 'wrap', gap: 40, alignItems: 'flex-start' }}>
            <div style={{ flex: '1 1 400px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 16 }}>
              <span className="sl-eyebrow">WHY ZWOSMOS</span>
              <h2 className="sl-h2">Learn science by playing with it</h2>
              <p className="sl-lead">Textbook diagrams show you the answer. A simulation lets you find it. Every Zwosmos interactive turns a big idea from astronomy or physics into something you can push, pull, speed up and slow down, so you see cause and effect for yourself.</p>
              <p className="sl-lead">Use them to understand how gravity holds the Solar System together, why the seasons and eclipses happen, how big the universe really is, and where the atoms in your body were made.</p>
            </div>
            <div style={{ flex: '1 1 520px', minWidth: 0, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 16 }}>
              {[
                { icon: 'M8 13V5.5a1.5 1.5 0 0 1 3 0V12M11 11.5v-1a1.5 1.5 0 0 1 3 0V12M14 11.5a1.5 1.5 0 0 1 3 0V12M17 12a1.5 1.5 0 0 1 3 0v3a6 6 0 0 1-6 6h-2a6 6 0 0 1-5.2-3l-2.3-4a1.5 1.5 0 0 1 2.6-1.5L8 14', title: 'Hands-on, not hands-off', desc: 'Drag, drop, slide and launch. Every idea is something you can change and watch respond, which is what makes it stick.', c: 'sl-c-planets' },
                { icon: 'M3 21h18M6 21V10M18 21V10M3 10l9-6l9 6M10 21v-5h4v5', title: 'Accurate, and honest about scale', desc: 'Built to be scientifically accurate, and clear about it whenever sizes or distances are exaggerated so you can see them.', c: 'sl-c-orbits' },
                { icon: 'M3 5h18v11H3zM8 20h8M12 16v4', title: 'Made for every screen', desc: 'They run in the browser on laptops, tablets, phones, projectors and smartboards, with full-screen mode in every simulation.', c: 'sl-c-light' },
                { icon: 'M9 7a3 3 0 1 0 0 6a3 3 0 1 0 0-6M3 21v-1a6 6 0 0 1 12 0v1M17 8a2.5 2.5 0 1 0 0 5M21 21v-1a5 5 0 0 0-3-4.6', title: 'For every age', desc: 'Clear enough for school students, deep enough for adults who love space. Some simulations offer more than one level of explanation.', c: 'sl-c-time' },
              ].map((card, i) => (
                <div key={i} className="sl-glass" style={{ borderRadius: 18, padding: 22, display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <span className={`sl-ico ${card.c}`}><svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={card.icon} /></svg></span>
                  <h3 style={{ margin: 0, fontSize: 17, fontWeight: 700, color: 'var(--ink)' }}>{card.title}</h3>
                  <p style={{ margin: 0, fontSize: 14, lineHeight: 1.6, color: 'var(--ink2)' }}>{card.desc}</p>
                </div>
              ))}
            </div>
          </section>

          {/* ====== INSIDE EVERY SIMULATION (pinned scroll) ====== */}
          <InsideSection />

          {/* ====== FOR TEACHERS ====== */}
          <section id="classrooms" style={{ position: 'relative', zIndex: 2, maxWidth: 1240, margin: '0 auto', padding: '32px 24px 64px' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 28, maxWidth: 760 }}>
              <span className="sl-eyebrow">FOR TEACHERS</span>
              <h2 className="sl-h2">Science simulations made for the classroom</h2>
              <p className="sl-lead">Put a simulation on the projector and let the class steer it. There is nothing to install and nothing to set up, so you can go from question to demonstration in seconds.</p>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 20 }}>
              {[
                { n: '1', title: 'Pick a simulation', desc: 'Filter by topic or search for the concept your class is studying today.' },
                { n: '2', title: 'Launch full screen', desc: 'Each simulation opens on its own page with a full-screen button, ready for a projector or smartboard.' },
                { n: '3', title: 'Explore together', desc: 'Guided steps, live readings and a hide-interface mode keep everyone\'s eyes on the science.' },
              ].map((step, i) => (
                <div key={i} className="sl-glass" style={{ borderRadius: 18, padding: 24, display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <span className="sl-step-n sl-mono">{step.n}</span>
                  <h3 style={{ margin: 0, fontSize: 18, fontWeight: 700, color: 'var(--ink)' }}>{step.title}</h3>
                  <p style={{ margin: 0, fontSize: 14, lineHeight: 1.6, color: 'var(--ink2)' }}>{step.desc}</p>
                </div>
              ))}
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginTop: 24 }}>
              <a className="sl-btn sl-btn-p" href="mailto:hello@zwantum.com?subject=Zwosmos%20classroom%20demo">Request a classroom demo</a>
              <a className="sl-btn sl-btn-g" href="#sims">Browse simulations</a>
            </div>
          </section>

          {/* ====== TIMELINE BANNER ====== */}
          <section className="sl-timeline-section" style={{ position: 'relative', zIndex: 2, maxWidth: 1240, margin: '0 auto', padding: '8px 24px 72px' }}>
            <div className="sl-glass sl-timeline-banner" style={{ borderRadius: 22, padding: 32, display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 24, background: 'var(--band)' }}>
              <div className="sl-timeline-content" style={{ display: 'flex', alignItems: 'center', gap: 20, flex: '1 1 420px', minWidth: 0 }}>
                <div className="sl-c-time sl-timeline-icon" style={{ width: 64, height: 64, flex: '0 0 64px', borderRadius: 16, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--emb)', border: '1px solid var(--line)', boxShadow: '0 0 26px rgba(197,139,255,.3)' }}>
                  <svg width={30} height={30} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ICONS.time} /></svg>
                </div>
                <div className="sl-timeline-text" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <h2 style={{ margin: 0, fontSize: 26, fontWeight: 800, color: 'var(--ink)' }}>A new science timeline, every day</h2>
                  <p style={{ margin: 0, fontSize: 15, lineHeight: 1.55, color: 'var(--ink2)' }}>One subject a day, from great scientists to landmark discoveries and the history of big ideas, told step by step.</p>
                </div>
              </div>
              <a className="sl-btn sl-btn-p sl-timeline-btn" href={SIM_BASE + 'timelines/'}>
                Open today's timeline
                <svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M7 17L17 7M8 7h9v9" /></svg>
              </a>
            </div>
          </section>

          {/* ====== FAQ ====== */}
          <section id="faq" style={{ position: 'relative', zIndex: 2, maxWidth: 1240, margin: '0 auto', padding: '32px 24px 80px', display: 'flex', flexWrap: 'wrap', gap: 40, alignItems: 'flex-start' }}>
            <div style={{ flex: '1 1 320px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 12 }}>
              <span className="sl-eyebrow">FAQ</span>
              <h2 className="sl-h2">Questions about Zwosmos simulations</h2>
              <p className="sl-lead">Everything you need to know before you launch your first simulation.</p>
            </div>
            <div style={{ flex: '2 1 560px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 12 }}>
              {FAQS.map((f, i) => (
                <details key={i} className="sl-faq sl-glass">
                  <summary>{f.q}
                    <svg className="sl-pm" width={20} height={20} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
                  </summary>
                  <p>{f.a}</p>
                </details>
              ))}
            </div>
          </section>
        </main>

        {/* ====== SURPRISE DOCK ====== */}
        {surprise && bySlug[surprise] && (() => {
          const sur = enrichSim(bySlug[surprise]);
          return (
            <div className="sl-dock sl-glass" role="dialog" aria-label="Surprise pick" style={{ borderRadius: 18, padding: 14, display: 'flex', alignItems: 'center', gap: 14 }}>
              <div className={sur.c} style={{ width: 56, height: 56, flex: '0 0 56px', borderRadius: 14, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'radial-gradient(circle, var(--cg), var(--emb) 70%)', border: '1px solid var(--line)' }}>
                <svg width={26} height={26} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={sur.icon} /></svg>
              </div>
              <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
                <span className="sl-mono" style={{ fontSize: 10, fontWeight: 700, letterSpacing: '.14em', color: 'var(--muted)' }}>TRY THIS · {sur.catName}</span>
                <span style={{ fontSize: 16, fontWeight: 700, color: 'var(--ink)' }}>{sur.title}</span>
              </div>
              <a className="sl-btn sl-btn-p" href={sur.url} target="_blank" rel="noopener noreferrer" style={{ minHeight: 44, padding: '10px 16px', fontSize: 14 }}>Launch</a>
              <button type="button" className="sl-icon-btn" onClick={doSurprise} aria-label="Pick another">
                <svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7" /></svg>
              </button>
              <button type="button" className="sl-icon-btn" onClick={() => setSurprise(null)} aria-label="Close">
                <svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
              </button>
            </div>
          );
        })()}
        <Footer />
      </div>
    </>
  );
};

export default SimulationsLandingPage;
