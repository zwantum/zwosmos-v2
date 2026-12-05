import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { useSEO } from '../lib/seoService';

export interface LocalSimulationMeta {
  slug: string;
  title: string;
  description: string;
  htmlPath: string;
}

export const LOCAL_SIMULATIONS: Record<string, LocalSimulationMeta> = {
  'frames-of-motion': {
    slug: 'frames-of-motion',
    title: 'Frames of Motion',
    description:
      'Explore how the motion of the Moon, Earth, Sun and galaxies transforms across 8 cosmic reference frames.',
    htmlPath: '/simulations/frames-of-motion.html',
  },
  eclipse: {
    slug: 'eclipse',
    title: 'Zwosmos Eclipse Lab',
    description:
      'Explore solar and lunar eclipses in 3D with umbra & penumbra shadow cones, orbital tilt, and an Earth eyepiece view.',
    htmlPath: '/simulations/eclipse.html',
  },
  'robotic-explorers': {
    slug: 'robotic-explorers',
    title: 'Robotic Explorers',
    description:
      "Where humanity's working spacecraft are today (1977–2026): probes, rovers, orbiters and observatories across the Solar System.",
    htmlPath: '/simulations/robotic-explorers.html',
  },
  'solar-system-explorer': {
    slug: 'solar-system-explorer',
    title: 'Solar System Explorer',
    description:
      'Explore the Sun, planets, moons, belts and heliosphere in 3D with true-scale distances, sizes, speeds and ride-along views.',
    htmlPath: '/simulations/solar-system-explorer.html',
  },
};

const SimulationDetailPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const sim = slug ? LOCAL_SIMULATIONS[slug] : undefined;

  useSEO({
    title: sim ? `${sim.title} · Zwosmos Interactive` : 'Simulation Not Found · Zwosmos',
    description: sim?.description || 'Interactive space and physics simulation on Zwosmos.',
    type: 'website',
  });

  if (!sim) {
    return (
      <div
        style={{
          minHeight: '100vh',
          background: '#04050a',
          color: '#ece9e1',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '24px',
          textAlign: 'center',
          fontFamily: '"Instrument Sans", system-ui, sans-serif',
        }}
      >
        <h1 style={{ fontSize: '28px', marginBottom: '12px' }}>Simulation not found</h1>
        <p style={{ color: '#8f94a6', maxWidth: '420px', marginBottom: '24px' }}>
          This interactive simulation hasn&apos;t been added yet or the link is incorrect.
        </p>
        <Link
          to="/interactive"
          style={{
            padding: '10px 20px',
            borderRadius: '999px',
            background: '#ffb547',
            color: '#04050a',
            fontWeight: 600,
            textDecoration: 'none',
          }}
        >
          ← Back to Interactive Simulations
        </Link>
      </div>
    );
  }

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        width: '100vw',
        height: '100vh',
        background: '#04050a',
        overflow: 'hidden',
      }}
    >
      <iframe
        src={sim.htmlPath}
        title={sim.title}
        allow="fullscreen"
        allowFullScreen
        style={{
          width: '100%',
          height: '100%',
          border: 'none',
          display: 'block',
        }}
      />
    </div>
  );
};

export default SimulationDetailPage;
