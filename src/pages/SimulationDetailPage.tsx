import React, { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Header from '../components/layout/Header';
import Footer from '../components/layout/Footer';
import { useTheme } from '../contexts/ThemeContext';
import { useSEO } from '../lib/seoService';
import { mountHeroObservatoryBg, HeroBgInstance } from '../lib/heroObservatoryBg';
import {
  getInteractiveSimulationBySlug,
  InteractiveSimulationContent,
  SAMPLE_SIMULATION_CONTENT_JSON,
  SIMULATION_HTML_FILES,
} from '../lib/interactiveService';
import { SIMULATIONS_CATALOG } from '../lib/simulationsCatalog';
import './SimulationDetailPage.css';

export interface LocalSimulationMeta {
  slug: string;
  title: string;
  description: string;
  htmlPath: string;
}

export const LOCAL_SIMULATIONS: Record<string, LocalSimulationMeta> = Object.fromEntries(
  SIMULATIONS_CATALOG.filter((s) => s.htmlPath).map((s) => [
    s.slug,
    {
      slug: s.slug,
      title: s.title,
      description: s.desc,
      htmlPath: s.htmlPath!,
    },
  ])
);

function buildFallbackContent(slug: string): InteractiveSimulationContent | null {
  const local = LOCAL_SIMULATIONS[slug];
  if (!local && slug !== 'cosmic-calendar') return null;

  if (slug === 'frames-of-motion') {
    return SAMPLE_SIMULATION_CONTENT_JSON;
  }

  const title = local?.title || 'Cosmic Calendar';
  const subtitle =
    local?.description ||
    'The 13.8-billion-year story of the universe, folded into one calendar year.';
  return {
    ...SAMPLE_SIMULATION_CONTENT_JSON,
    slug,
    title,
    subtitle,
    intro: `Explore ${title} in an interactive browser model — adjust parameters, zoom in or switch to full screen, and test your intuition with the concept guide and quiz below.`,
    sim_html_path: local?.htmlPath || SIMULATION_HTML_FILES[slug] || '',
    simulation: {
      title: `${title} simulation`,
      launch_label: 'Launch simulation',
      subtitle: 'Loads in a moment · best in full screen',
      tip: 'Press Esc to leave full screen.',
    },
    concept: {
      kicker: 'The idea behind it',
      title: `Exploring ${title}`,
      lead: subtitle,
      subsections: [
        {
          heading: 'Interactive model',
          body_html: `<p>${subtitle} Upload a custom JSON in <strong>Admin → Interactives</strong> to customise this section, FAQs, quiz questions, and teacher notes for <strong>${title}</strong>.</p>`,
        },
      ],
    },
    teachers: {
      title: `Teaching with ${title}`,
      cards: SAMPLE_SIMULATION_CONTENT_JSON.teachers?.cards || [],
    },
    embed: {
      title: 'Embed this simulation on your site',
      lead: `Put ${title} straight into your class website, LMS or blog. It stays free, needs no account and updates automatically.`,
    },
  };
}

const SimulationDetailPage: React.FC = () => {
  const { slug = '' } = useParams<{ slug: string }>();
  const { theme } = useTheme();
  const mode: 'dark' | 'light' | 'sepia' =
    theme === 'light' ? 'light' : theme === 'sepia' ? 'sepia' : 'dark';

  const [content, setContent] = useState<InteractiveSimulationContent | null>(() =>
    buildFallbackContent(slug)
  );
  const [loading, setLoading] = useState(true);
  const [simLaunched, setSimLaunched] = useState(false);
  const [isFilledFs, setIsFilledFs] = useState(false);
  const [isNativeFs, setIsNativeFs] = useState(false);
  const isFullscreen = isNativeFs || isFilledFs;
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const [hlKey, setHlKey] = useState<string | null>(null);
  const [embedSize, setEmbedSize] = useState<'responsive' | '800x450' | '1280x720'>('responsive');
  const [embedCopied, setEmbedCopied] = useState(false);
  const [shareCopied, setShareCopied] = useState(false);

  // Quiz state
  const [qIdx, setQIdx] = useState(0);
  const [qScore, setQScore] = useState(0);
  const [qPicked, setQPicked] = useState<number | null>(null);
  const [qDone, setQDone] = useState(false);

  // Feedback form state
  const [rating, setRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(0);
  const [fbTags, setFbTags] = useState<string[]>([]);
  const [fbMsg, setFbMsg] = useState('');
  const [fbSent, setFbSent] = useState(false);

  // Related carousel state
  const sliderRef = useRef<HTMLDivElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [relIdx, setRelIdx] = useState(0);
  const [relMaxIdx, setRelMaxIdx] = useState(0);

  const heroHostRef = useRef<HTMLDivElement | null>(null);
  const heroBgRef = useRef<HeroBgInstance | null>(null);
  const simBoxRef = useRef<HTMLDivElement | null>(null);
  const pageRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setSimLaunched(false);
    setQIdx(0);
    setQScore(0);
    setQPicked(null);
    setQDone(false);

    (async () => {
      const dbRec = await getInteractiveSimulationBySlug(slug);
      if (!active) return;
      if (dbRec) {
        const merged: InteractiveSimulationContent = {
          ...(buildFallbackContent(slug) || { slug, title: dbRec.title }),
          ...(dbRec.content || {}),
          slug: dbRec.slug,
          title: dbRec.title || dbRec.content?.title || slug,
          subtitle: dbRec.content?.subtitle || dbRec.short_desc,
          sim_html_path:
            dbRec.sim_html_path ||
            dbRec.content?.sim_html_path ||
            SIMULATION_HTML_FILES[dbRec.slug] ||
            '',
        };
        setContent(merged);
      } else {
        setContent(buildFallbackContent(slug));
      }
      setLoading(false);
    })();

    return () => {
      active = false;
    };
  }, [slug]);

  useSEO({
    title: content?.seo?.title || (content ? `${content.title} · Zwosmos Interactives` : 'Simulation · Zwosmos'),
    description:
      content?.seo?.description ||
      content?.subtitle ||
      'Interactive science and astronomy simulation on Zwosmos.',
    type: 'website',
  });

  // Mount Three.js observatory hero background (deferred slightly for smooth initial paint)
  useEffect(() => {
    const host = heroHostRef.current;
    if (!host) return;
    let instance: HeroBgInstance | null = null;
    const timer = window.setTimeout(() => {
      try {
        instance = mountHeroObservatoryBg(host, {
          parallax: true,
          shootingStars: true,
          telescopes: true,
          quality: 1,
          mode,
        });
        heroBgRef.current = instance;
      } catch {
        // Poster fallback handles gracefully
      }
    }, 150);
    return () => {
      window.clearTimeout(timer);
      instance?.destroy();
      heroBgRef.current = null;
    };
  }, [slug]);

  // Sync theme mode with Three.js hero
  useEffect(() => {
    heroBgRef.current?.setMode(mode);
  }, [mode]);

  // Reveal on scroll
  useEffect(() => {
    const container = pageRef.current;
    if (!container) return;
    const els = container.querySelectorAll('.rv');
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver(
        (entries) => {
          entries.forEach((e) => {
            if (e.isIntersecting) {
              e.target.classList.add('in');
              io.unobserve(e.target);
            }
          });
        },
        { rootMargin: '0px 0px -6% 0px' }
      );
      els.forEach((el, i) => {
        (el as HTMLElement).style.transitionDelay = `${(i % 4) * 70}ms`;
        io.observe(el);
      });
      return () => io.disconnect();
    } else {
      els.forEach((el) => el.classList.add('in'));
    }
  }, [content, loading]);

  // Carousel measurement
  useEffect(() => {
    const slider = sliderRef.current;
    const track = trackRef.current;
    if (!slider || !track || !track.children.length) return;
    const measure = () => {
      const w = slider.clientWidth;
      slider.style.setProperty('--pv', w < 560 ? '1.15' : w < 900 ? '2' : '3');
      const gap = parseFloat(getComputedStyle(track).columnGap) || 16;
      const stepPx = track.children[0].getBoundingClientRect().width + gap;
      const maxShift = Math.max(0, track.scrollWidth - w);
      const maxI = stepPx ? Math.ceil(maxShift / stepPx - 0.01) : 0;
      setRelMaxIdx(maxI);
      setRelIdx((prev) => Math.min(prev, maxI));
    };
    const ro = new ResizeObserver(measure);
    ro.observe(slider);
    measure();
    return () => ro.disconnect();
  }, [content]);

  // Esc exits fallback fill fullscreen + sync native fullscreenchange
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isFilledFs) setIsFilledFs(false);
    };
    const onFsChange = () => {
      const fsEl = document.fullscreenElement || (document as any).webkitFullscreenElement;
      setIsNativeFs(!!fsEl);
    };
    window.addEventListener('keydown', onKey);
    document.addEventListener('fullscreenchange', onFsChange);
    document.addEventListener('webkitfullscreenchange', onFsChange);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('fullscreenchange', onFsChange);
      document.removeEventListener('webkitfullscreenchange', onFsChange);
    };
  }, [isFilledFs]);

  // Keep injected watermark size synced with fullscreen state
  useEffect(() => {
    try {
      const doc = iframeRef.current?.contentDocument;
      const img = doc?.getElementById('zw-sim-watermark')?.querySelector('img') as HTMLImageElement | null;
      if (img) {
        const activeFs = isFullscreen || !!(doc?.fullscreenElement || (doc as any)?.webkitFullscreenElement);
        img.style.height = activeFs ? '24px' : '18px';
      }
    } catch {}
  }, [isFullscreen]);

  const openSimulationFullscreen = () => {
    setSimLaunched(true);
    const box = simBoxRef.current;
    if (!box) return;
    const nativeEl = document.fullscreenElement || (document as any).webkitFullscreenElement;
    if (nativeEl) return;
    if (box.requestFullscreen) {
      box.requestFullscreen().catch(() => setIsFilledFs(true));
    } else {
      setIsFilledFs(true);
    }
  };

  const handleFullscreenToggle = () => {
    const box = simBoxRef.current;
    if (!box) return;
    const nativeEl = document.fullscreenElement || (document as any).webkitFullscreenElement;
    if (nativeEl) {
      document.exitFullscreen?.();
      return;
    }
    if (isFilledFs) {
      setIsFilledFs(false);
      return;
    }
    if (box.requestFullscreen) {
      box.requestFullscreen().catch(() => setIsFilledFs(true));
    } else {
      setIsFilledFs(true);
    }
  };

  if (!loading && !content) {
    return (
      <div className="zw-sim-page" data-zw-mode={mode}>
        <div className="zw-sim-header-overlay">
        <Header />
      </div>
        <main style={{ minHeight: '75vh', display: 'grid', placeItems: 'center', padding: '140px 24px 80px', textAlign: 'center' }}>
          <div>
            <h1 style={{ fontSize: '32px', marginBottom: '12px' }}>Simulation not found</h1>
            <p style={{ color: 'var(--muted)', maxWidth: '460px', margin: '0 auto 24px' }}>
              This simulation hasn&apos;t been added yet or no content JSON has been uploaded for &ldquo;{slug}&rdquo;.
            </p>
            <Link className="btn btn--primary" to="/interactive">
              ← Back to Interactives
            </Link>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  const sim = content!;
  const simSrc = sim?.sim_html_path || SIMULATION_HTML_FILES[slug] || '';
  const pageUrl = typeof window !== 'undefined' ? window.location.href.split('#')[0] : `https://zwosmos.com/interactive/${slug}`;
  const fullSimUrl = simSrc
    ? (typeof window !== 'undefined' ? `${window.location.origin}${simSrc}` : simSrc)
    : pageUrl;

  const embedCodeText =
    embedSize === 'responsive'
      ? `<div style="position:relative;width:100%;padding-top:56.25%">\n  <iframe src="${fullSimUrl}" title="${sim?.title || 'Simulation'} by Zwosmos" allow="fullscreen" allowfullscreen loading="lazy" style="position:absolute;inset:0;width:100%;height:100%;border:0;border-radius:12px"></iframe>\n</div>\n<p style="font:13px/1.4 sans-serif;margin:8px 0 0;text-align:right">${sim?.title || 'Simulation'} · Powered by <a href="https://zwosmos.com/interactive" target="_blank" rel="noopener">Zwosmos</a></p>`
      : `<iframe src="${fullSimUrl}" title="${sim?.title || 'Simulation'} by Zwosmos" allow="fullscreen" allowfullscreen loading="lazy" width="${embedSize.split('x')[0]}" height="${embedSize.split('x')[1]}" style="max-width:100%;border:0;border-radius:12px"></iframe>\n<p style="font:13px/1.4 sans-serif;margin:8px 0 0;text-align:right">${sim?.title || 'Simulation'} · Powered by <a href="https://zwosmos.com/interactive" target="_blank" rel="noopener">Zwosmos</a></p>`;

  const questions = sim?.quiz?.questions || [];
  const relatedList = sim?.related || [];
  const RATING_WORDS = ['Tap a star to rate', 'Poor', 'Fair', 'Good', 'Very good', 'Excellent'];

  const scrollRelTo = (nextI: number) => {
    const slider = sliderRef.current;
    const track = trackRef.current;
    if (!slider || !track || !track.children.length) return;
    const clamped = Math.max(0, Math.min(relMaxIdx, nextI));
    const gap = parseFloat(getComputedStyle(track).columnGap) || 16;
    const stepPx = track.children[0].getBoundingClientRect().width + gap;
    const maxShift = Math.max(0, track.scrollWidth - slider.clientWidth);
    track.style.transform = `translate3d(${-Math.min(clamped * stepPx, maxShift)}px,0,0)`;
    setRelIdx(clamped);
  };

  return (
    <div className="zw-sim-page" data-zw-mode={mode} ref={pageRef}>
      <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true" focusable="false">
        <defs>
          <linearGradient id="zgrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" style={{ stopColor: 'var(--accent-cyan)' }} />
            <stop offset=".55" style={{ stopColor: 'var(--accent-lavender)' }} />
            <stop offset="1" style={{ stopColor: 'var(--accent-pink)' }} />
          </linearGradient>
        </defs>
      </svg>
      <div className="zw-sim-header-overlay">
        <Header />
      </div>

      <main id="main">
        {/* HERO */}
        <section className="hero on-dark" aria-labelledby="sim-title">
          <div className="zw-hero-bg" id="heroBg" ref={heroHostRef} aria-hidden="true" />
          <div className="wrap">
            <div className="hero-inner">
              <nav className="crumbs rv in" aria-label="Breadcrumb">
                <ol>
                  <li><Link to="/">Zwosmos</Link></li>
                  <li><Link to="/interactive">Interactives</Link></li>
                  <li aria-current="page">{sim.title}</li>
                </ol>
              </nav>
              <h1 id="sim-title" className="grad-text rv in">{sim.title}</h1>
              {sim.subtitle && <p className="sub rv in">{sim.subtitle}</p>}
              {sim.intro && <p className="intro rv in">{sim.intro}</p>}
              <div className="cta rv in">
                <button
                  type="button"
                  className="btn btn--primary"
                  onClick={openSimulationFullscreen}
                >
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg>
                  {sim.simulation?.launch_label || 'Launch simulation'}
                </button>
                <a
                  className="btn"
                  href="#how-to-use"
                  onClick={(e) => {
                    e.preventDefault();
                    document.getElementById('how-to-use')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }}
                >
                  How it works
                </a>
              </div>
            </div>
          </div>
          <span className="scroll-cue" aria-hidden="true" />
        </section>

        {/* AT A GLANCE */}
        <section className="glance-band" aria-label="Simulation at a glance">
          <div className="wrap">
            <dl className="glance">
              <div
                className="gl"
                tabIndex={0}
                onMouseEnter={(e) => {
                  e.currentTarget.querySelectorAll<SVGElement>('.draw').forEach((p) => {
                    p.style.animation = 'none';
                    void p.getBoundingClientRect();
                    p.style.animation = '';
                  });
                }}
              >
                <dt>
                  <span className="gi" aria-hidden="true">
                    <svg viewBox="0 0 48 48">
                      <circle className="draw" pathLength={1} cx="24" cy="24" r="9" />
                      <path className="draw d2" pathLength={1} d="M17 20.5c4 1.8 10 2.2 14 1.6" />
                      <ellipse className="draw d3" pathLength={1} cx="24" cy="24" rx="20" ry="7" transform="rotate(-20 24 24)" />
                      <g className="spin"><circle className="fill" cx="44" cy="24" r="1.8" /></g>
                      <path className="draw d3" pathLength={1} d="M6 8l1 2.4L9.4 11 7 12l-1 2.4L5 12l-2.4-1L5 10z" />
                    </svg>
                  </span>
                  <span>Subject</span>
                </dt>
                <dd>{sim.at_a_glance?.subject || 'Astronomy · Physics'}</dd>
              </div>
              <div
                className="gl"
                tabIndex={0}
                onMouseEnter={(e) => {
                  e.currentTarget.querySelectorAll<SVGElement>('.draw').forEach((p) => {
                    p.style.animation = 'none';
                    void p.getBoundingClientRect();
                    p.style.animation = '';
                  });
                }}
              >
                <dt>
                  <span className="gi" aria-hidden="true">
                    <svg viewBox="0 0 48 48">
                      <path className="draw" pathLength={1} d="M24 10L4 19l20 9 20-9z" />
                      <path className="draw d2" pathLength={1} d="M12 23v9c0 3 5.4 6 12 6s12-3 12-6v-9" />
                      <g className="tassel">
                        <path className="draw d3" pathLength={1} d="M37 20v11" />
                        <path className="draw d3" pathLength={1} d="M35 31h4l-1 5h-2z" />
                      </g>
                    </svg>
                  </span>
                  <span>Level</span>
                </dt>
                <dd>{sim.at_a_glance?.level || 'Age 10+ · Grades 5–12'}</dd>
              </div>
              <div
                className="gl"
                tabIndex={0}
                onMouseEnter={(e) => {
                  e.currentTarget.querySelectorAll<SVGElement>('.draw').forEach((p) => {
                    p.style.animation = 'none';
                    void p.getBoundingClientRect();
                    p.style.animation = '';
                  });
                }}
              >
                <dt>
                  <span className="gi" aria-hidden="true">
                    <svg viewBox="0 0 48 48">
                      <circle className="draw" pathLength={1} cx="24" cy="27" r="15" />
                      <path className="draw d2" pathLength={1} d="M20 6h8M24 6v6M36 13l3-3" />
                      <path className="draw d3" pathLength={1} d="M24 15v2M36 27h-2M24 39v-2M12 27h2" />
                      <g className="hand"><path d="M24 27V18" strokeWidth="2" /></g>
                      <circle className="fill" cx="24" cy="27" r="1.8" />
                    </svg>
                  </span>
                  <span>Time to explore</span>
                </dt>
                <dd>{sim.at_a_glance?.time_to_explore || '10–20 minutes'}</dd>
              </div>
              <div
                className="gl works"
                tabIndex={0}
                onMouseEnter={(e) => {
                  e.currentTarget.querySelectorAll<SVGElement>('.draw').forEach((p) => {
                    p.style.animation = 'none';
                    void p.getBoundingClientRect();
                    p.style.animation = '';
                  });
                }}
              >
                <dt>
                  <span className="devs" aria-hidden="true">
                    <span className="dev d-desk" title="Desktop"><svg viewBox="0 0 34 30"><rect className="draw" pathLength={1} x="1" y="1" width="32" height="20" rx="2" /><path className="draw" pathLength={1} d="M13 21l-1 6h10l-1-6M9 28h16" /></svg></span>
                    <span className="dev d-lap" title="Laptop"><svg viewBox="0 0 36 26"><rect className="draw" pathLength={1} x="5" y="1" width="26" height="17" rx="2" /><path className="draw" pathLength={1} d="M1 22h34l-2 3H3zM15 22h6" /></svg></span>
                    <span className="dev d-tab" title="Tablet"><svg viewBox="0 0 20 28"><rect className="draw" pathLength={1} x="1" y="1" width="18" height="26" rx="3" /><path className="draw" pathLength={1} d="M8.5 23.5h3" /></svg></span>
                    <span className="dev d-mob" title="Mobile"><svg viewBox="0 0 14 24"><rect className="draw" pathLength={1} x="1" y="1" width="12" height="22" rx="3" /><path className="draw" pathLength={1} d="M5.5 3.5h3M6 20h2" /></svg></span>
                    <span className="dev d-board" title="Smartboard"><svg viewBox="0 0 38 32"><rect className="draw" pathLength={1} x="1" y="1" width="36" height="22" rx="1.5" /><path className="draw" pathLength={1} d="M8 17l6-6 4 4 7-8M19 23v4M12 31l7-4 7 4" /><circle className="draw" pathLength={1} cx="29" cy="15" r="2" /></svg></span>
                  </span>
                  <span>Works on</span>
                </dt>
                <dd>{sim.at_a_glance?.works_on || 'Desktop · Laptop · Tablet · Mobile · Smartboard'}</dd>
              </div>
            </dl>
          </div>
        </section>

        {/* HOW TO USE */}
        <section className="band" id="how-to-use" aria-labelledby="howto-title">
          <div className="wrap">
            <div className="sec-head rv">
              <span className="kicker">Before you start</span>
              <h2 id="howto-title">How to use this simulation</h2>
              <p className="lead">Three quick steps to get the best view, and the same set of controls you&apos;ll find on every Zwosmos simulation.</p>
            </div>
            <div className="howto-grid">
              <ol className="steps">
                <li className="step rv">
                  <span className="node" aria-hidden="true"><svg viewBox="0 0 24 24"><g className="a-fs"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" /></g></svg></span>
                  <div className="step-body"><small>Step 1</small><strong>Go full screen</strong><span>Better viewed in full screen. Tap the corner button on the simulation, or press <kbd>Esc</kbd> to come back.</span></div>
                </li>
                <li className="step rv">
                  <span className="node" aria-hidden="true"><svg viewBox="0 0 24 24"><g className="a-rot"><rect x="7" y="3" width="10" height="18" rx="2" /><path d="M11 18h2" /></g></svg></span>
                  <div className="step-body"><small>Step 2</small><strong>Turn to landscape</strong><span>On tablets and phones, hold your device sideways so every panel fits on screen.</span></div>
                </li>
                <li className="step rv">
                  <span className="node" aria-hidden="true"><svg viewBox="0 0 24 24"><g className="a-drag"><path d="M9 11V5a2 2 0 0 1 4 0v5" /><path d="M13 10a2 2 0 0 1 4 0v2a2 2 0 0 1 3 1.7V15a7 7 0 0 1-7 7h-1a6 6 0 0 1-5.3-3.2L4 15a1.8 1.8 0 0 1 3-2l2 2" /></g></svg></span>
                  <div className="step-body"><small>Step 3</small><strong>Explore freely</strong><span>Drag to move, pinch or scroll to zoom, and tap anything that glows to learn more.</span></div>
                </li>
              </ol>

              <div className="ctrl glass rv">
                <div className="ctrl-head">
                  <h3>Your controls</h3>
                  <div className="mini-tools" role="group" aria-label="Control preview">
                    {[
                      { k: 'fs', label: 'Full screen', paths: ['M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5'] },
                      { k: 'zo', label: 'Zoom out', paths: ['M5 12h14'] },
                      { k: 'zi', label: 'Zoom in', paths: ['M12 5v14M5 12h14'] },
                      { k: 'fit', label: 'Fit to screen', paths: ['M12 2v4M12 18v4M2 12h4M18 12h4'], circle: true },
                      { k: 'rs', label: 'Reset', paths: ['M3 12a9 9 0 1 0 3-6.7', 'M3 4v5h5'] },
                      { k: 'hide', label: 'Hide interface', paths: ['M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z'], circle: true, sepBefore: true },
                    ].map((btn) => (
                      <React.Fragment key={btn.k}>
                        {btn.sepBefore && <span className="sep" aria-hidden="true" />}
                        <button
                          className={`tbtn${hlKey === btn.k ? ' hl' : ''}`}
                          type="button"
                          aria-label={btn.label}
                          onMouseEnter={() => setHlKey(btn.k)}
                          onMouseLeave={() => setHlKey(null)}
                          onClick={() => setHlKey(btn.k)}
                        >
                          <svg viewBox="0 0 24 24" aria-hidden="true">
                            {btn.paths.map((d, i) => <path key={i} d={d} />)}
                            {btn.circle && <circle cx="12" cy="12" r="3" />}
                          </svg>
                        </button>
                      </React.Fragment>
                    ))}
                  </div>
                </div>
                <ul className="legend">
                  {[
                    { k: 'fs', title: 'Full screen', desc: 'Fill the whole display', paths: ['M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5'] },
                    { k: 'zo', title: 'Zoom out', desc: 'See the bigger picture', paths: ['M5 12h14'] },
                    { k: 'zi', title: 'Zoom in', desc: 'Look closer at details', paths: ['M12 5v14M5 12h14'] },
                    { k: 'fit', title: 'Fit to screen', desc: 'Re-centre the view', paths: ['M12 2v4M12 18v4M2 12h4M18 12h4'], circle: true },
                    { k: 'rs', title: 'Reset', desc: 'Start again from the beginning', paths: ['M3 12a9 9 0 1 0 3-6.7', 'M3 4v5h5'] },
                    { k: 'hide', title: 'Hide interface', desc: 'Clean view for presenting', paths: ['M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z'], circle: true },
                  ].map((item) => (
                    <li
                      key={item.k}
                      className={hlKey === item.k ? 'hl' : ''}
                      onMouseEnter={() => setHlKey(item.k)}
                      onMouseLeave={() => setHlKey(null)}
                    >
                      <span className="k">
                        <svg viewBox="0 0 24 24" aria-hidden="true">
                          {item.paths.map((d, i) => <path key={i} d={d} />)}
                          {item.circle && <circle cx="12" cy="12" r="3" />}
                        </svg>
                      </span>
                      <b>{item.title}</b>
                      <span>{item.desc}</span>
                    </li>
                  ))}
                </ul>
                <div className="keys"><span><kbd>Esc</kbd> leave full screen</span><span><kbd>+</kbd> <kbd>−</kbd> zoom</span><span><kbd>R</kbd> reset</span></div>
              </div>
            </div>

            <div className="perks">
              <div className="perk rv"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="3" width="20" height="13" rx="1.5" /><path d="M7 12l3-3 2 2 4-4M12 16v3M8 22l4-3 4 3" /></svg><div><b>Smartboard friendly</b><span>Big targets for finger or stylus</span></div></div>
              <div className="perk rv"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="12" rx="2" /><path d="M7 21h10M9 13l2-2 2 2 3-3" /></svg><div><b>Touch, mouse &amp; keyboard</b><span>Same controls on every device</span></div></div>
              <div className="perk rv"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12M7 10l5 5 5-5M4 21h16" /></svg><div><b>Nothing to install</b><span>No download, no login</span></div></div>
              <div className="perk rv"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8z" /></svg><div><b>Free for classrooms</b><span>Lessons, homework, talks</span></div></div>
            </div>
          </div>
        </section>

        {/* SIMULATION STAGE */}
        <section className="band sim-band" id="simulation" aria-labelledby="simulation-title">
          <div className="wrap">
            <div className="sec-head rv" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '12px' }}>
              <div>
                <span className="kicker">Try it now</span>
                <h2 id="simulation-title">{sim.simulation?.title || `${sim.title} simulation`}</h2>
              </div>
              {simSrc && (
                <button
                  type="button"
                  className="btn"
                  onClick={openSimulationFullscreen}
                  style={{ minHeight: '40px', padding: '8px 14px', fontSize: '13.5px' }}
                >
                  Open full view
                </button>
              )}
            </div>

            <div className="sim-shell rv">
              <div
                ref={simBoxRef}
                className={`sim on-dark${simSrc || simLaunched ? ' active' : ''}${simSrc ? ' has-frame' : ''}${isFilledFs ? ' fill' : ''}`}
                id="sim"
                role="region"
                aria-label={sim.simulation?.title || `${sim.title} simulation`}
              >
                {simSrc && (
                  <iframe
                    ref={iframeRef}
                    className="sim-frame"
                    src={simSrc}
                    title={sim.title}
                    allow="fullscreen; autoplay"
                    allowFullScreen
                    loading="lazy"
                    onLoad={(e) => {
                      try {
                        const doc = e.currentTarget.contentDocument;
                        if (!doc || !doc.body || doc.getElementById('zw-sim-watermark')) return;
                        const wm = doc.createElement('div');
                        wm.id = 'zw-sim-watermark';
                        wm.setAttribute('aria-hidden', 'true');
                        wm.style.cssText =
                          'position:fixed;left:16px;bottom:12px;z-index:2147483647;pointer-events:none;opacity:0.78;display:inline-flex;align-items:center;filter:drop-shadow(0 1px 6px rgba(0,0,0,0.8));transition:all 0.2s ease;';
                        const img = doc.createElement('img');
                        img.src = `${window.location.origin}/assets/icons/Zwosmos_Logo_Light.svg`;
                        img.alt = '';
                        const syncWm = () => {
                          const innerFs = doc.fullscreenElement || (doc as any).webkitFullscreenElement;
                          const targetParent = (innerFs as HTMLElement) || doc.body;
                          if (wm.parentNode !== targetParent) targetParent.appendChild(wm);
                          const parentFs = !!(document.fullscreenElement || (document as any).webkitFullscreenElement);
                          img.style.height = innerFs || parentFs ? '24px' : '18px';
                        };
                        img.style.cssText = 'height:18px;width:auto;display:block;';
                        wm.appendChild(img);
                        doc.body.appendChild(wm);
                        doc.addEventListener('fullscreenchange', syncWm);
                        doc.addEventListener('webkitfullscreenchange', syncWm);
                        syncWm();
                      } catch {}
                    }}
                  />
                )}

                {!simSrc && (
                  <button
                    className="sim-facade"
                    type="button"
                    id="simLaunch"
                    onClick={() => setSimLaunched(true)}
                    aria-label={`Launch ${sim.title} simulation`}
                  >
                    <span className="sim-poster" aria-hidden="true" />
                    <span className="play" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 5.5v13l10.5-6.5z" /></svg></span>
                    <span className="sim-cta">
                      <b>{sim.simulation?.launch_label || 'Launch simulation'}</b>
                      <small>{sim.simulation?.subtitle || 'Loads in a moment · best in full screen'}</small>
                    </span>
                  </button>
                )}

                {simLaunched && !simSrc && (
                  <div className="sim-ph" id="simPh">
                    <div className="orb" aria-hidden="true" />
                    <h3>Simulation window</h3>
                    <p>Upload or link the HTML file for <code>{slug}</code> in Admin → Interactives to run it here.</p>
                  </div>
                )}

                <div className="tools glass" role="toolbar" aria-label="Simulation view tools">
                  <button
                    className="tbtn"
                    type="button"
                    id="fsBtn"
                    onClick={handleFullscreenToggle}
                    aria-label={isFullscreen ? 'Exit full screen' : 'Full screen'}
                    title={isFullscreen ? 'Exit full screen' : 'Full screen'}
                  >
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d={isFullscreen ? 'M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5' : 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5'} />
                    </svg>
                  </button>
                </div>

                {!simSrc && (
                  <div
                    aria-hidden="true"
                    style={{
                      position: 'absolute',
                      left: '14px',
                      bottom: '10px',
                      zIndex: 12,
                      pointerEvents: 'none',
                      opacity: 0.72,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      filter: 'drop-shadow(0 1px 6px rgba(0, 0, 0, 0.7))',
                    }}
                  >
                    <img
                      src="/assets/icons/Zwosmos_Logo_Light.svg"
                      alt=""
                      style={{ height: '18px', width: 'auto', display: 'block' }}
                    />
                  </div>
                )}
              </div>
            </div>
            <div className="sim-meta">
              <span><b>Tip:</b> {sim.simulation?.tip || 'press Esc to leave full screen.'}</span>
              <span>Last updated <time dateTime={sim.updated_at_iso || '2026-12-09'}>{sim.updated_at_label || '9 Dec 2026'}</time></span>
            </div>
          </div>
        </section>

        {/* CONCEPT */}
        {sim.concept && (
          <section className="band" id="concept" aria-labelledby="concept-title">
            <div className="wrap">
              <div className="sec-head rv">
                <span className="kicker">{sim.concept.kicker || 'The idea behind it'}</span>
                <h2 id="concept-title">{sim.concept.title}</h2>
                {sim.concept.lead && <p className="lead">{sim.concept.lead}</p>}
              </div>
              <div className="concept">
                <article className="prose rv">
                  {(sim.concept.subsections || []).map((sub, i) => (
                    <React.Fragment key={i}>
                      <h3>{sub.heading}</h3>
                      <div dangerouslySetInnerHTML={{ __html: sub.body_html }} />
                      {i === 0 && sim.concept?.scale_cards && sim.concept.scale_cards.length > 0 && (
                        <div className="scale">
                          {sim.concept.scale_cards.map((sc, k) => (
                            <div key={k}><b className="grad-text">{sc.value}</b><span>{sc.label}</span></div>
                          ))}
                        </div>
                      )}
                    </React.Fragment>
                  ))}
                </article>
                {sim.concept.timeline && sim.concept.timeline.items?.length > 0 && (
                  <aside className="timeline glass rv" aria-labelledby="tl-title">
                    <h3 id="tl-title">{sim.concept.timeline.title || 'Key milestones'}</h3>
                    <ol style={{ listStyle: 'none', margin: 0, padding: 0 }}>
                      {sim.concept.timeline.items.map((it, idx) => (
                        <li key={idx} className={it.highlight ? 'dec' : ''}>
                          <time>{it.time}</time>
                          <span>{it.title}{it.detail && <small>{it.detail}</small>}</span>
                        </li>
                      ))}
                    </ol>
                    {sim.concept.timeline.note && <p className="note">{sim.concept.timeline.note}</p>}
                  </aside>
                )}
              </div>
            </div>
          </section>
        )}

        {/* FAQ */}
        {sim.faq && sim.faq.length > 0 && (
          <section className="band" id="faq" aria-labelledby="faq-title" style={{ paddingTop: 0 }}>
            <div className="wrap">
              <div className="sec-head rv">
                <span className="kicker">Questions</span>
                <h2 id="faq-title">Frequently asked questions</h2>
              </div>
              <div className="faq rv">
                {sim.faq.map((item, idx) => (
                  <details key={idx} open={idx === 0}>
                    <summary><h3>{item.q}</h3></summary>
                    <p>{item.a}</p>
                  </details>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* QUIZ */}
        {questions.length > 0 && (
          <section className="band" id="quiz" aria-labelledby="quiz-title" style={{ paddingTop: 0 }}>
            <div className="wrap">
              <div className="sec-head rv">
                <span className="kicker">Check your understanding</span>
                <h2 id="quiz-title">{sim.quiz?.title || `Quick quiz: ${sim.title}`}</h2>
                {sim.quiz?.lead && <p className="lead">{sim.quiz.lead}</p>}
              </div>
              <div className="quiz glass rv" id="quizCard" aria-live="polite">
                {!qDone ? (
                  <>
                    <div className="q-top">
                      <span>Question {qIdx + 1} of {questions.length}</span>
                      <span className="q-bar">
                        {questions.map((_, i) => (
                          <i key={i} className={i < qIdx ? 'done' : i === qIdx ? 'now' : ''} />
                        ))}
                      </span>
                    </div>
                    <h3>{questions[qIdx].q}</h3>
                    <ul className="q-opts">
                      {questions[qIdx].options.map((opt, i) => {
                        let cls = 'q-opt';
                        if (qPicked !== null) {
                          if (i === questions[qIdx].answer) cls += ' right';
                          else if (i === qPicked) cls += ' wrong';
                          else cls += ' dim';
                        }
                        return (
                          <li key={i}>
                            <button
                              className={cls}
                              type="button"
                              disabled={qPicked !== null}
                              onClick={() => {
                                setQPicked(i);
                                if (i === questions[qIdx].answer) setQScore((s) => s + 1);
                              }}
                            >
                              <span className="l">{'ABCD'[i]}</span>
                              <span>{opt}</span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                    {qPicked !== null && (
                      <div className="q-slot">
                        <div className={`q-why ${qPicked === questions[qIdx].answer ? '' : 'no'}`}>
                          <b>{qPicked === questions[qIdx].answer ? 'Correct!' : 'Not quite.'}</b>
                          <p>{questions[qIdx].why}</p>
                        </div>
                        <div className="q-foot" style={{ marginTop: 16 }}>
                          <button
                            className="btn btn--primary"
                            type="button"
                            onClick={() => {
                              if (qIdx + 1 < questions.length) {
                                setQIdx((n) => n + 1);
                                setQPicked(null);
                              } else {
                                setQDone(true);
                              }
                            }}
                          >
                            {qIdx + 1 < questions.length ? 'Next question' : 'See my score'}
                          </button>
                        </div>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="q-end">
                    <svg className="q-ring" viewBox="0 0 132 132" aria-hidden="true">
                      <circle className="bg" cx="66" cy="66" r="54" />
                      <circle
                        className="fg"
                        cx="66"
                        cy="66"
                        r="54"
                        strokeDasharray={2 * Math.PI * 54}
                        strokeDashoffset={2 * Math.PI * 54 * (1 - qScore / questions.length)}
                      />
                      <text x="66" y="76" textAnchor="middle">{qScore}/{questions.length}</text>
                    </svg>
                    <h3>You scored {qScore} out of {questions.length}</h3>
                    <p>
                      {qScore === questions.length
                        ? 'Perfect score! You mastered this topic.'
                        : 'Nice effort. Explore the simulation again and give it another try.'}
                    </p>
                    <div className="q-foot" style={{ justifyContent: 'center' }}>
                      <button
                        className="btn"
                        type="button"
                        onClick={() => {
                          setQIdx(0);
                          setQScore(0);
                          setQPicked(null);
                          setQDone(false);
                        }}
                      >
                        Try again
                      </button>
                      <button
                        type="button"
                        className="btn btn--primary"
                        onClick={openSimulationFullscreen}
                      >
                        Launch full simulation
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </section>
        )}

        {/* FOR TEACHERS */}
        {sim.teachers && sim.teachers.cards?.length > 0 && (
          <section className="band" id="teachers" aria-labelledby="teach-title" style={{ paddingTop: 0 }}>
            <div className="wrap">
              <div className="sec-head rv">
                <span className="kicker">In the classroom</span>
                <h2 id="teach-title">{sim.teachers.title || `Teaching with ${sim.title}`}</h2>
              </div>
              <div className="teach">
                {sim.teachers.cards.map((card, i) => (
                  <div className="card glass rv" key={i}>
                    <span className="ico">
                      <svg viewBox="0 0 24 24">
                        <path d="M4 19V5a2 2 0 0 1 2-2h12v18H6a2 2 0 0 1-2-2zM8 7h6" />
                      </svg>
                    </span>
                    <h3>{card.title}</h3>
                    {card.body && <p>{card.body}</p>}
                    {card.items && card.items.length > 0 && (
                      card.list_type === 'ol' ? (
                        <ol>{card.items.map((li, k) => <li key={k}>{li}</li>)}</ol>
                      ) : (
                        <ul>{card.items.map((li, k) => <li key={k}>{li}</li>)}</ul>
                      )
                    )}
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* EMBED */}
        <section className="band" id="embed" aria-labelledby="embed-title" style={{ paddingTop: 0 }}>
          <div className="wrap embed-grid">
            <div className="sec-head rv" style={{ margin: 0 }}>
              <span className="kicker">For teachers &amp; bloggers</span>
              <h2 id="embed-title">{sim.embed?.title || 'Embed this simulation on your site'}</h2>
              <p className="lead">{sim.embed?.lead || `Put ${sim.title} straight into your class website, LMS or blog.`}</p>
              <ul className="embed-list">
                <li>Works in Google Sites, Moodle, WordPress, Blogger and most LMSs</li>
                <li>Full screen and touch work inside the embed</li>
                <li>Please keep the “Powered by Zwosmos” line under the frame</li>
              </ul>
            </div>
            <div className="embed glass rv" id="embedCard">
              <div className="embed-head">
                <h3>Embed code</h3>
                <div className="seg" role="group" aria-label="Embed size">
                  {(['responsive', '800x450', '1280x720'] as const).map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      aria-pressed={embedSize === sz}
                      onClick={() => setEmbedSize(sz)}
                    >
                      {sz === 'responsive' ? 'Responsive' : sz.replace('x', ' × ')}
                    </button>
                  ))}
                </div>
              </div>
              <pre className="code"><code>{embedCodeText}</code></pre>
              <div className="embed-foot">
                <button
                  className="btn btn--primary"
                  type="button"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(embedCodeText);
                      setEmbedCopied(true);
                      setTimeout(() => setEmbedCopied(false), 2200);
                    } catch {}
                  }}
                >
                  <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2" /><path d="M5 15V6a2 2 0 0 1 2-2h9" /></svg>
                  <span>{embedCopied ? 'Copied' : 'Copy code'}</span>
                </button>
                <span className="fb-note">Paste it into an HTML or embed block.</span>
              </div>
            </div>
          </div>
        </section>

        {/* RELATED SIMS */}
        {relatedList.length > 0 && (
          <section className="band" id="related" aria-labelledby="rel-title" style={{ paddingTop: 0 }}>
            <div className="wrap">
              <div className="row-head rv">
                <div className="sec-head" style={{ margin: 0 }}>
                  <span className="kicker">Keep exploring</span>
                  <h2 id="rel-title">Related simulations</h2>
                </div>
                <div className="rel-nav">
                  <button className="tbtn" type="button" disabled={relIdx === 0} onClick={() => scrollRelTo(relIdx - 1)} aria-label="Previous simulations">
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6l-6 6 6 6" /></svg>
                  </button>
                  <button className="tbtn" type="button" disabled={relIdx >= relMaxIdx} onClick={() => scrollRelTo(relIdx + 1)} aria-label="Next simulations">
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>
                  </button>
                </div>
              </div>
              <div className="slider rv" id="relSlider" ref={sliderRef} role="region" aria-roledescription="carousel" aria-label="Related simulations" tabIndex={0}>
                <div className="track" id="relTrack" ref={trackRef}>
                  {relatedList.map((rel) => (
                    <Link className="rel" key={rel.slug} to={`/interactive/${rel.slug}`}>
                      <div
                        className="thumb"
                        style={{
                          ['--t' as any]:
                            rel.thumb_gradient ||
                            'radial-gradient(circle at 50% 50%,#42e2ff,#1d445b 40%,#0e0d23 75%)',
                        }}
                      />
                      <b>{rel.title}</b>
                      <span>{rel.desc}</span>
                    </Link>
                  ))}
                </div>
              </div>
              {relMaxIdx > 0 && (
                <div className="dots" id="relDots" role="group" aria-label="Choose slide">
                  {Array.from({ length: relMaxIdx + 1 }, (_, i) => (
                    <button
                      key={i}
                      type="button"
                      aria-current={i === relIdx}
                      aria-label={`Go to slide ${i + 1}`}
                      onClick={() => scrollRelTo(i)}
                    />
                  ))}
                </div>
              )}
            </div>
          </section>
        )}

        {/* WHY ZWOSMOS INTERACTIVES */}
        <section className="band why" id="why-zwosmos" aria-labelledby="why-title">
          <div className="wrap">
            <div className="sec-head rv">
              <span className="kicker">About Zwosmos Interactives</span>
              <h2 id="why-title">Science you can touch, for every age</h2>
              <p className="lead">Zwosmos Interactives are hands-on simulations that turn big ideas in space, physics and Earth science into things you can move, test and see for yourself. Built for students and teachers, and just as much fun for curious adults.</p>
            </div>
            <div className="feat">
              <article className="rv"><span className="ico"><svg viewBox="0 0 24 24"><path d="M12 2l2.4 6.9H22l-6 4.4 2.3 7L12 16l-6.3 4.3 2.3-7-6-4.4h7.6z" /></svg></span><h3>Learn by doing</h3><p>Change a value, watch the result. Every sim is built around one idea you can explore yourself.</p></article>
              <article className="rv"><span className="ico"><svg viewBox="0 0 24 24"><path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11z" /><path d="M9 12l2 2 4-4" /></svg></span><h3>Science-checked</h3><p>Built on real data and accepted models, with notes on where we simplify for clarity.</p></article>
              <article className="rv"><span className="ico"><svg viewBox="0 0 24 24"><rect x="2" y="4" width="20" height="13" rx="1.5" /><path d="M8 21h8M12 17v4" /></svg></span><h3>Classroom ready</h3><p>Smartboard friendly, full screen, a hide-interface mode for presenting, and guided tours.</p></article>
              <article className="rv"><span className="ico"><svg viewBox="0 0 24 24"><rect x="5" y="2" width="14" height="20" rx="2" /><path d="M11 18h2" /></svg></span><h3>Any device</h3><p>Desktop, tablet or phone. Touch, mouse and keyboard all work the same way.</p></article>
              <article className="rv"><span className="ico"><svg viewBox="0 0 24 24"><path d="M12 3v12M7 10l5 5 5-5M4 21h16" /></svg></span><h3>No install, no login</h3><p>Open the page and start. Nothing to download, no account needed.</p></article>
              <article className="rv"><span className="ico"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg></span><h3>Short, focused sessions</h3><p>Most sims take 10 to 20 minutes, perfect for a lesson starter or a quick explainer.</p></article>
              <article className="rv"><span className="ico"><svg viewBox="0 0 24 24"><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" /><circle cx="12" cy="12" r="9" /></svg></span><h3>Same controls everywhere</h3><p>One familiar tool row on every sim: full screen, zoom, fit, reset and hide interface.</p></article>
              <article className="rv"><span className="ico"><svg viewBox="0 0 24 24"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8z" /></svg></span><h3>Free to use</h3><p>Free for students, teachers and anyone curious about how the universe works.</p></article>
            </div>
          </div>
        </section>

        {/* FINALE CTA + FEEDBACK */}
        <section className="band finale" id="feedback" aria-labelledby="cta-title">
          <div className="wrap finale-grid">
            <div className="cta-col rv">
              <span className="kicker">Your next step</span>
              <h2 id="cta-title">{sim.cta?.title || 'Keep exploring the universe'}</h2>
              <p className="lead">{sim.cta?.lead || `Run ${sim.title} with your class, then jump into another Zwosmos simulation. Every one is free.`}</p>
              <div className="cta-row">
                <button
                  type="button"
                  className="btn btn--primary"
                  onClick={openSimulationFullscreen}
                >
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg>
                  Launch simulation
                </button>
                <Link className="btn" to="/interactive">Browse all simulations</Link>
              </div>
              <button
                className="share"
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(pageUrl);
                    setShareCopied(true);
                    setTimeout(() => setShareCopied(false), 2600);
                  } catch {}
                }}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7" /><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7" /></svg>
                <span>{shareCopied ? 'Link copied' : 'Copy link to share with your class'}</span>
              </button>
            </div>

            <form
              className="fb glass rv"
              onSubmit={(e) => {
                e.preventDefault();
                if (!rating) return;
                setFbSent(true);
              }}
              noValidate
            >
              {!fbSent ? (
                <div className="fb-body">
                  <h3 id="fb-title">How was this simulation?</h3>
                  <div className="stars" role="radiogroup" aria-labelledby="fb-title" onMouseLeave={() => setHoverRating(0)}>
                    {[1, 2, 3, 4, 5].map((v) => (
                      <button
                        key={v}
                        type="button"
                        role="radio"
                        aria-checked={rating === v}
                        className={(hoverRating || rating) >= v ? 'on' : ''}
                        onMouseEnter={() => setHoverRating(v)}
                        onClick={() => setRating(v)}
                        aria-label={`${v} stars`}
                      >
                        <svg viewBox="0 0 24 24"><path d="M12 2.8l2.8 5.8 6.3.9-4.6 4.4 1.1 6.3L12 17.2l-5.6 3 1.1-6.3L2.9 9.5l6.3-.9z" /></svg>
                      </button>
                    ))}
                    <span className="stars-label">{RATING_WORDS[hoverRating || rating]}</span>
                  </div>
                  <fieldset className="chips">
                    <legend>What stood out? <span>(optional)</span></legend>
                    {[
                      { val: 'easy-to-use', label: 'Easy to use' },
                      { val: 'learned-something', label: 'Learned something new' },
                      { val: 'great-for-class', label: 'Great for class' },
                      { val: 'needs-more-detail', label: 'Needs more detail' },
                      { val: 'found-a-bug', label: 'Found a bug' },
                    ].map((c) => (
                      <label key={c.val}>
                        <input
                          type="checkbox"
                          checked={fbTags.includes(c.val)}
                          onChange={() =>
                            setFbTags((prev) =>
                              prev.includes(c.val) ? prev.filter((x) => x !== c.val) : [...prev, c.val]
                            )
                          }
                        />
                        <span>{c.label}</span>
                      </label>
                    ))}
                  </fieldset>
                  <label className="fb-msg">
                    <span>Anything we should add or fix? <em>(optional)</em></span>
                    <textarea rows={3} maxLength={800} value={fbMsg} onChange={(e) => setFbMsg(e.target.value)} placeholder="Your idea, question or bug report" />
                  </label>
                  <div className="fb-foot">
                    <button className="btn btn--primary" type="submit" disabled={!rating}>Send feedback</button>
                    <span className="fb-note">No sign-up needed.</span>
                  </div>
                </div>
              ) : (
                <div className="fb-done">
                  <svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="20" /><path d="M15 24.5l6 6 12-13" /></svg>
                  <h3>Thank you!</h3>
                  <p>Your feedback helps us make Zwosmos simulations better for every classroom.</p>
                  <button
                    className="btn"
                    type="button"
                    onClick={() => {
                      setFbSent(false);
                      setRating(0);
                      setFbTags([]);
                      setFbMsg('');
                    }}
                  >
                    Send more feedback
                  </button>
                </div>
              )}
            </form>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
};

export default SimulationDetailPage;
