export interface SimulationCatalogEntry {
  slug: string;
  title: string;
  cat: 'planets' | 'orbits' | 'light' | 'weather' | 'stars' | 'time' | 'matter';
  desc: string;
  three?: boolean;
  soon?: boolean;
  htmlPath?: string;
}

export const SIMULATIONS_CATALOG: SimulationCatalogEntry[] = [
  // Planets & Moons
  { slug: 'jump-anywhere', title: 'Jump Anywhere', cat: 'planets', three: true, htmlPath: '/simulations/jump-anywhere.html', desc: 'Jump on every world in the Solar System and feel how surface gravity changes your leap.' },
  { slug: 'solar-system-explorer', title: 'Solar System Explorer', cat: 'planets', three: true, htmlPath: '/simulations/solar-system-explorer.html', desc: 'Explore the Sun, planets, moons, belts and heliosphere in 3D with true-scale distances, sizes, speeds and ride-along views.' },
  { slug: 'tilted-worlds', title: 'Tilted Worlds', cat: 'planets', three: true, htmlPath: '/simulations/tilted-worlds.html', desc: 'Every planet and Pluto side by side, spinning at their real axial tilts and in their real directions.' },
  { slug: 'moon-families', title: 'Moon Families', cat: 'planets', three: true, htmlPath: '/simulations/moon-families.html', desc: 'Each planet with all of its moons, so whole moon families can be compared at a glance.' },
  { slug: 'inside-the-worlds', title: 'Inside the Worlds', cat: 'planets', three: true, htmlPath: '/simulations/inside-the-worlds.html', desc: 'Cut open the Sun, the planets and the Moon and watch their inner layers separate.' },
  { slug: 'planet-fit', title: 'How Many Planets in a Planet?', cat: 'planets', three: true, htmlPath: '/simulations/planet-fit.html', desc: 'Pick a jar planet, pour in another and count how many fit inside to feel planet sizes.' },
  { slug: 'sink-or-float', title: 'Sink or Float', cat: 'planets', three: true, htmlPath: '/simulations/sink-or-float.html', desc: 'Drop planets into a jar of layered liquids and let density decide where each one settles.' },
  { slug: 'same-sun-different-skies', title: 'Same Sun, Different Skies', cat: 'planets', three: true, htmlPath: '/simulations/same-sun-different-skies.html', desc: 'Stand on each world and see how big the Sun looks in its sky.' },
  { slug: 'moon-celestial-anchor', title: 'Moon – The Celestial Anchor', cat: 'planets', three: true, htmlPath: '/simulations/moon-celestial-anchor.html', desc: 'Tides, a steady axial tilt, day length and eclipses: why the Moon matters to Earth.' },
  { slug: 'moon-phases-lab', title: 'Moon Phases Lab', cat: 'planets', three: true, htmlPath: '/simulations/moon-phases-lab.html', desc: 'Rotate the Moon around Earth in 3D and see why its illuminated phase changes from night to night.' },
  { slug: 'eclipse', title: 'Zwosmos Eclipse Lab', cat: 'planets', three: true, htmlPath: '/simulations/eclipse.html', desc: 'Explore solar and lunar eclipses in 3D with umbra & penumbra shadow cones, orbital tilt, and an Earth eyepiece view.' },
  { slug: 'analemma', title: "The Sun's Figure 8", cat: 'planets', three: true, htmlPath: '/simulations/analemma.html', desc: "Track the Sun's figure-8 analemma path through the year, on Earth and on other worlds." },
  { slug: 'reason-for-seasons', title: 'The Reason for the Seasons', cat: 'planets', three: true, htmlPath: '/simulations/reason-for-seasons.html', desc: 'Tilt Earth’s axis and trace sunlight angles across the year to see why seasons happen.' },
  { slug: 'solstice-sun-stands-still', title: 'The Day the Sun Stands Still', cat: 'planets', three: true, htmlPath: '/simulations/solstice-sun-stands-still.html', desc: 'Follow the Sun’s rising and setting points along the horizon through solstices and equinoxes.' },
  { slug: 'wandering-pole-star', title: 'The Wandering Pole Star', cat: 'planets', htmlPath: '/simulations/wandering-pole-star.html', desc: "Trace Earth's 25,772-year axial precession and watch which star becomes the North Star over millennia." },

  // Gravity & Orbits
  { slug: 'newtons-cannon', title: "Newton's Cannon", cat: 'orbits', three: true, htmlPath: '/simulations/newtons-cannon.html', desc: 'Fire from a mountaintop to see how orbits work: fall short, circle the Earth or escape for good.' },
  { slug: 'orbit-match', title: 'Orbit Match', cat: 'orbits', htmlPath: '/simulations/orbit-match.html', desc: 'Launch satellites at different speeds and altitudes to match target orbits around Earth.' },
  { slug: 'lagrange-points', title: 'Earth–Moon Lagrange Points', cat: 'orbits', three: true, htmlPath: '/simulations/lagrange-points.html', desc: 'Find the five gravitational balance points of the Earth–Moon system.' },
  { slug: 'fabric-of-spacetime', title: 'The Fabric of Spacetime', cat: 'orbits', three: true, htmlPath: '/simulations/fabric-of-spacetime.html', desc: "Drop planets and stars onto a stretchy grid to see Einstein's general relativity at work." },
  { slug: 'gravity-lattice', title: 'The Gravity Lattice', cat: 'orbits', three: true, htmlPath: '/simulations/gravity-lattice.html', desc: 'Masses bend a 3D lattice of space, with clocks that tick slower near them.' },
  { slug: 'black-hole', title: 'Anatomy of a Black Hole', cat: 'orbits', three: true, htmlPath: '/simulations/black-hole.html', desc: 'Mass, density, the accretion disc, the event horizon and gravitational lensing, one layer at a time.' },
  { slug: 'retrograde-mars', title: 'Retrograde Mars', cat: 'orbits', three: true, htmlPath: '/simulations/retrograde-mars.html', desc: "Why Mars seems to loop backwards: Earth's view compared with the view from above the Sun." },
  { slug: 'frames-of-motion', title: 'Frames of Motion', cat: 'orbits', htmlPath: '/simulations/frames-of-motion.html', desc: 'Watch how the motion of the Moon, Earth, Sun and galaxies transforms across 8 cosmic reference frames.' },
  { slug: 'helix-vortex', title: 'Helix Vortex', cat: 'orbits', three: true, htmlPath: '/simulations/helix-vortex.html', desc: 'See the Solar System trace a 3D helical vortex as the Sun races through the Milky Way.' },
  { slug: 'launch-window', title: 'Launch Window', cat: 'orbits', htmlPath: '/simulations/launch-window.html', desc: 'Send a spacecraft to Mars and learn why launch windows open only every 26 months.' },
  { slug: 'robotic-explorers', title: 'Robotic Explorers', cat: 'orbits', htmlPath: '/simulations/robotic-explorers.html', desc: "Where humanity's working spacecraft are today (1977–2026): probes, rovers, orbiters and observatories across the Solar System." },

  // Light & Waves
  { slug: 'electromagnetic-spectrum', title: 'Electromagnetic Spectrum', cat: 'light', three: true, htmlPath: '/simulations/electromagnetic-spectrum.html', desc: 'From radio waves to gamma rays: the whole electromagnetic spectrum, seen through space.' },
  { slug: 'invisible-sky', title: 'The Invisible Sky', cat: 'light', three: true, htmlPath: '/simulations/invisible-sky.html', desc: "Slide through wavelengths and reveal galaxies and objects your eyes can't see." },
  { slug: 'chasing-light', title: 'Chasing Light', cat: 'light', three: true, htmlPath: '/simulations/chasing-light.html', desc: 'Watch light circle Earth and cross to the Sun at its real speed.' },
  { slug: 'redshift', title: 'Red Shift, Blue Shift', cat: 'light', three: true, htmlPath: '/simulations/redshift.html', desc: 'The Doppler effect, and how redshift reveals an expanding universe.' },
  { slug: 'lenses-and-light', title: 'Lenses & Light', cat: 'light', soon: true, desc: 'Trace the path of light through different kinds of lenses.' },

  // Space Weather
  { slug: 'earths-invisible-shield', title: "Earth's Invisible Shield", cat: 'weather', three: true, htmlPath: '/simulations/earths-invisible-shield.html', desc: "Steer the solar wind into Earth's magnetic field, then switch the field off and see what changes." },
  { slug: 'aurora-lab', title: 'Aurora Lab', cat: 'weather', three: true, htmlPath: '/simulations/aurora-lab.html', desc: 'Turn up a solar storm and watch the Northern Lights spread across the sky.' },

  // Stars & Scale
  { slug: 'scale-of-universe', title: 'The Scale of Universe', cat: 'stars', three: true, htmlPath: '/simulations/scale-of-universe.html', desc: 'From the Planck length to the observable universe, compared two objects at a time.' },
  { slug: 'star-comparison', title: 'Star Comparison', cat: 'stars', three: true, htmlPath: '/simulations/star-comparison.html', desc: 'From the smallest stars to the biggest ever found, starting with our Sun.' },
  { slug: 'inside-the-stars', title: 'Inside the Stars', cat: 'stars', three: true, htmlPath: '/simulations/inside-the-stars.html', desc: 'Open up every type of star and explore the layers inside.' },
  { slug: 'constellations-gazer', title: 'Constellations Gazer', cat: 'stars', three: true, htmlPath: '/simulations/constellations-gazer.html', desc: 'Turn Orion around and watch it fall apart into stars at their real distances.' },
  { slug: 'celestial-bodies', title: 'Celestial Bodies', cat: 'stars', three: true, htmlPath: '/simulations/celestial-bodies.html', desc: 'A visual encyclopedia of every kind of object in the universe.' },
  { slug: 'how-long-to-get-there', title: 'How Long to Get There', cat: 'stars', three: true, htmlPath: '/simulations/how-long-to-get-there.html', desc: 'Race a walker, a jet, Voyager and light to the Moon, the Sun and the nearest star.' },
  { slug: 'comet-map', title: 'Comet Cluster Map', cat: 'stars', three: true, htmlPath: '/simulations/comet-map.html', desc: 'The known comets of the Solar System on their orbits, filtered by how they are named.' },

  // Cosmic Time
  { slug: 'cosmic-calendar', title: 'The Cosmic Calendar', cat: 'time', three: true, htmlPath: '/simulations/cosmic-calendar.html', desc: 'The whole history of the universe squeezed into a single calendar year.' },
  { slug: 'cosmic-calendar-sequel', title: 'Cosmic Calendar Sequel', cat: 'time', three: true, htmlPath: '/simulations/cosmic-calendar-sequel.html', desc: "What may happen next year and thereafter, from the Sun's old age to Andromeda." },
  { slug: 'voyager', title: 'Cult of Voyagers', cat: 'time', three: true, htmlPath: '/simulations/voyager.html', desc: 'Follow Voyager 1 & 2 from launch in 1977 through the Grand Tour and out into interstellar space.' },
  { slug: 'leap-year', title: 'Leap Year', cat: 'time', three: true, htmlPath: '/simulations/leap-year.html', desc: 'See why Earth’s 365.2422-day orbit needs a leap day almost every four years to keep calendars in sync.' },
  { slug: 'timelines', title: 'Zwosmos Timelines', cat: 'time', desc: 'A new subject every day: a person, an event or a history, step by step.' },

  // Matter & Chaos
  { slug: 'you-are-stardust', title: 'You Are Stardust', cat: 'matter', htmlPath: '/simulations/you-are-stardust.html', desc: 'Tap any element on the periodic table to see where in the cosmos it was made.' },
  { slug: 'butterfly-pendulum', title: 'Butterfly Pendulum', cat: 'matter', htmlPath: '/simulations/butterfly-pendulum.html', desc: 'A chaotic double pendulum where the tiniest nudge leads to a completely different path.' },
  { slug: 'particle-family', title: 'Matter, Unpacked', cat: 'matter', three: true, htmlPath: '/simulations/particle-family.html', desc: 'Break an atom down into its quarks, leptons and force carriers across the Standard Model.' },
  { slug: 'neutrinos', title: 'Ghost Particles', cat: 'matter', soon: true, desc: 'Neutrinos, IceCube and the faint blue light they leave behind.' },
];
