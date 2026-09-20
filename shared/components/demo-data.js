/**
 * AuraCast TV Demo Dataset
 * High-fidelity, completely offline mock content for Movies, TV Shows, Apps, Games, and Music.
 * Original visual identity and artwork generators.
 */

export const DemoContent = {
  hero: [
    {
      id: 'hero-1',
      title: 'CHRONOS: HORIZON ZERO',
      tagline: 'Time is not a straight line. It is a labyrinth.',
      category: 'movies',
      rating: '9.3',
      year: '2026',
      duration: '2h 28m',
      badge: '4K ULTRA HD • DOLBY VISION • ATMOS',
      genres: ['Sci-Fi', 'Mystery', 'Adventure'],
      description: 'When quantum anomaly signals are detected echoing from Jupiter\'s moon Europa, deep-space astrophysicist Elena Vance leads a desperate expedition through a collapsing temporal rift to prevent Earth\'s erasure.',
      backdrop: 'linear-gradient(135deg, #09152b 0%, #1e1035 45%, #050b14 100%)',
      posterColor: '#1a2744',
      accentColor: '#38bdf8',
      cast: 'Elena Vance, Marcus Cross, Dr. Aris Thorne',
      director: 'Kaelen Voss',
      type: 'movie'
    },
    {
      id: 'hero-2',
      title: 'NEON NEXUS: RETROGRADE',
      tagline: 'In a city made of glass and synthetic memories, truth is outlawed.',
      category: 'shows',
      rating: '9.1',
      year: '2026',
      duration: 'Season 2 • 8 Episodes',
      badge: '4K HDR • 5.1 SURROUND',
      genres: ['Cyberpunk', 'Crime Thriller', 'Action'],
      description: 'Under the perpetually rain-slicked towers of Neo-Kowloon, a rogue memory broker unearths an encrypted neural archive belonging to the syndicate that controls the metropolis’s atmospheric generators.',
      backdrop: 'linear-gradient(135deg, #1c0529 0%, #3b0764 40%, #09090b 100%)',
      posterColor: '#4c1d95',
      accentColor: '#f43f5e',
      cast: 'Ren Sato, Maya Lin, Viktor Creed',
      director: 'Hana Takahashi',
      type: 'series'
    },
    {
      id: 'hero-3',
      title: 'SOLARIS ODYSSEY',
      tagline: 'Beyond the edge of our solar system lies our origin.',
      category: 'movies',
      rating: '8.9',
      year: '2025',
      duration: '1h 56m',
      badge: 'IMAX ENHANCED • DOLBY ATMOS',
      genres: ['Documentary', 'Space Exploration', 'Cosmology'],
      description: 'Narrated by world-renowned astronomers, journey alongside the James Webb and Roman observatories as they unveil the birth of first-generation stars at cosmic dawn.',
      backdrop: 'linear-gradient(135deg, #172554 0%, #0369a1 40%, #020617 100%)',
      posterColor: '#0f172a',
      accentColor: '#06b6d4',
      cast: 'Dr. Sarah Al-Mansoor, Prof. Julian Hayes',
      director: 'David Attenborough Studios',
      type: 'movie'
    }
  ],

  continueWatching: [
    {
      id: 'cw-1',
      title: 'Neon Nexus',
      subtitle: 'S2:E4 • "Echo Chamber"',
      progress: 68,
      duration: '52m',
      timeLeft: '16m left',
      rating: '9.1',
      genres: ['Cyberpunk', 'Thriller'],
      badge: '4K HDR',
      gradient: 'linear-gradient(135deg, #581c87 0%, #1e1b4b 100%)',
      accent: '#c084fc',
      icon: 'zap',
      description: 'Ren and Maya infiltrate the high-orbit server arrays of Aether Corp before the quarantine pulse executes.'
    },
    {
      id: 'cw-2',
      title: 'Chronos: Horizon Zero',
      subtitle: 'Feature Film',
      progress: 34,
      duration: '2h 28m',
      timeLeft: '1h 38m left',
      rating: '9.3',
      genres: ['Sci-Fi', 'Mystery'],
      badge: '4K DOLBY',
      gradient: 'linear-gradient(135deg, #0c4a6e 0%, #082f49 100%)',
      accent: '#38bdf8',
      icon: 'compass',
      description: 'The Europa research team encounters the anomalous gravitational mirror.'
    },
    {
      id: 'cw-3',
      title: 'Deep Horizon: Arctic Abyss',
      subtitle: 'Episode 3 • "The Thermal Vent"',
      progress: 89,
      duration: '48m',
      timeLeft: '5m left',
      rating: '8.7',
      genres: ['Documentary', 'Nature'],
      badge: 'HD 5.1',
      gradient: 'linear-gradient(135deg, #064e3b 0%, #022c22 100%)',
      accent: '#34d399',
      icon: 'anchor',
      description: 'Deep submersible Bathys 4 dives beneath the Arctic ice shelf to discover geothermal vent ecosystems.'
    },
    {
      id: 'cw-4',
      title: 'Silicon Dynasty',
      subtitle: 'S1:E8 • "The Monopoly Trap"',
      progress: 15,
      duration: '58m',
      timeLeft: '49m left',
      rating: '8.8',
      genres: ['Drama', 'Tech'],
      badge: '4K HDR',
      gradient: 'linear-gradient(135deg, #78350f 0%, #451a03 100%)',
      accent: '#fbbf24',
      icon: 'cpu',
      description: 'Tensions peak inside the board room as the antitrust regulators freeze international accounts.'
    }
  ],

  trendingMovies: [
    {
      id: 'mov-1',
      title: 'Vanguard: Blackout',
      subtitle: '2026 • 2h 14m',
      rating: '8.8',
      genres: ['Action', 'Espionage'],
      badge: '4K HDR',
      gradient: 'linear-gradient(135deg, #991b1b 0%, #450a0a 100%)',
      accent: '#f87171',
      description: 'When global satellite communication collapses simultaneously, an elite black-ops unit must prevent weaponized orbital platforms from initiating global retaliation.'
    },
    {
      id: 'mov-2',
      title: 'The Cartographer of Dreams',
      subtitle: '2025 • 1h 48m',
      rating: '8.6',
      genres: ['Fantasy', 'Adventure'],
      badge: '4K VISION',
      gradient: 'linear-gradient(135deg, #4338ca 0%, #1e1b4b 100%)',
      accent: '#818cf8',
      description: 'A young mapmaker discovers an antique compass that charts continents that exist only in sleeping minds.'
    },
    {
      id: 'mov-3',
      title: 'Apex Paradox',
      subtitle: '2026 • 2h 05m',
      rating: '8.4',
      genres: ['Mystery', 'Psychological'],
      badge: '4K HDR',
      gradient: 'linear-gradient(135deg, #047857 0%, #064e3b 100%)',
      accent: '#34d399',
      description: 'A behavioral scientist participating in an isolated deep-bunker experiment realizes the simulation began years earlier.'
    },
    {
      id: 'mov-4',
      title: 'Velocity 9: Drift City',
      subtitle: '2025 • 1h 52m',
      rating: '8.1',
      genres: ['Action', 'Racing'],
      badge: 'DOLBY ATMOS',
      gradient: 'linear-gradient(135deg, #ea580c 0%, #7c2d12 100%)',
      accent: '#fb923c',
      description: 'Underground electric hypercar racers compete across sealed highway tunnels underneath Tokyo.'
    },
    {
      id: 'mov-5',
      title: 'Echoes of Valhalla',
      subtitle: '2026 • 2h 32m',
      rating: '9.0',
      genres: ['Historical', 'Epic'],
      badge: '4K ULTRA HD',
      gradient: 'linear-gradient(135deg, #374151 0%, #111827 100%)',
      accent: '#9ca3af',
      description: 'An epic chronicle of the North Sea maritime expeditions during the golden Norse sagas.'
    }
  ],

  topSeries: [
    {
      id: 'ser-1',
      title: 'The Orbital Foundry',
      subtitle: '3 Seasons • 24 Episodes',
      rating: '9.4',
      genres: ['Sci-Fi', 'Political Drama'],
      badge: '4K HDR',
      gradient: 'linear-gradient(135deg, #1e3a8a 0%, #172554 100%)',
      accent: '#60a5fa',
      description: 'The high-stakes political intrigue and worker rebellion aboard mankind’s first lunar manufacturing super-structure.'
    },
    {
      id: 'ser-2',
      title: 'Dark Spectrum',
      subtitle: '2 Seasons • 16 Episodes',
      rating: '8.9',
      genres: ['Supernatural', 'Thriller'],
      badge: '4K VISION',
      gradient: 'linear-gradient(135deg, #701a75 0%, #4a044e 100%)',
      accent: '#e879f9',
      description: 'A detective with infrared vision spots electromagnetic entities manipulating city infrastructure.'
    },
    {
      id: 'ser-3',
      title: 'Culinary Alchemy',
      subtitle: '4 Seasons • 32 Episodes',
      rating: '9.2',
      genres: ['Food', 'Culture', 'Doc'],
      badge: '4K HDR',
      gradient: 'linear-gradient(135deg, #b45309 0%, #78350f 100%)',
      accent: '#fcd34d',
      description: 'Master chefs reinvent ancient lost recipes using modern gastronomic and molecular techniques.'
    },
    {
      id: 'ser-4',
      title: 'Metropolis: 1929',
      subtitle: 'Limited Series • 6 Episodes',
      rating: '8.7',
      genres: ['Period Noir', 'Drama'],
      badge: 'HD 5.1',
      gradient: 'linear-gradient(135deg, #1f2937 0%, #030712 100%)',
      accent: '#d1d5db',
      description: 'A stylized noir drama tracking the financial cartels and underground jazz clubs during Wall Street’s historic boom and bust.'
    }
  ],

  installedApps: [
    {
      id: 'app-1',
      title: 'Prism Stream',
      subtitle: 'Originals & Movies',
      icon: '▶',
      color: '#ef4444',
      gradient: 'linear-gradient(135deg, #dc2626 0%, #991b1b 100%)',
      badge: 'Installed',
      description: 'Stream thousands of blockbuster cinema hits, award-winning original series, and documentaries.'
    },
    {
      id: 'app-2',
      title: 'CyberTube',
      subtitle: 'Online Video & Streams',
      icon: '▶',
      color: '#f43f5e',
      gradient: 'linear-gradient(135deg, #e11d48 0%, #be123c 100%)',
      badge: 'Updated',
      description: 'Watch gaming livestreams, educational channels, indie creators, and trending music videos worldwide.'
    },
    {
      id: 'app-3',
      title: 'Pulse Audio',
      subtitle: 'Music & Podcasts',
      icon: '♫',
      color: '#10b981',
      gradient: 'linear-gradient(135deg, #059669 0%, #047857 100%)',
      badge: 'Installed',
      description: '100+ million songs in Hi-Res Lossless audio, curated radio stations, and top weekly podcasts.'
    },
    {
      id: 'app-4',
      title: 'OmniCast Live',
      subtitle: 'Live Broadcasts & Sports',
      icon: '⚡',
      color: '#3b82f6',
      gradient: 'linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)',
      badge: 'Live',
      description: 'Comprehensive sports packages, Premier League, NBA, F1 live timing, and breaking international news.'
    },
    {
      id: 'app-5',
      title: 'Aura Media Hub',
      subtitle: 'Personal Cloud & NAS',
      icon: '⊞',
      color: '#eab308',
      gradient: 'linear-gradient(135deg, #ca8a04 0%, #a16207 100%)',
      badge: 'Connected',
      description: 'Stream all your personal movies, 4K home videos, lossless music, and photo memories from your local network.'
    },
    {
      id: 'app-6',
      title: 'RetroArcade',
      subtitle: 'Classic Game Emulation',
      icon: '🎮',
      color: '#8b5cf6',
      gradient: 'linear-gradient(135deg, #7c3aed 0%, #6d28d9 100%)',
      badge: 'Installed',
      description: 'Play timeless 8-bit, 16-bit, and 64-bit arcade classics directly on your TV stick with your phone controller.'
    }
  ],

  featuredGames: [
    {
      id: 'game-1',
      title: 'Neon Velocity 2099',
      subtitle: 'Cloud Racing • 60 FPS',
      rating: '4.8 ★',
      badge: 'Controller Ready',
      gradient: 'linear-gradient(135deg, #ec4899 0%, #831843 100%)',
      accent: '#f472b6',
      description: 'Anti-gravity supersonic racing on futuristic magnetic tracks. Steer using the phone\'s invisible trackpad or gyro.'
    },
    {
      id: 'game-2',
      title: 'Shadow of the Colossus Rift',
      subtitle: 'Action RPG • Co-op',
      rating: '4.9 ★',
      badge: 'Optimized',
      gradient: 'linear-gradient(135deg, #0284c7 0%, #0c4a6e 100%)',
      accent: '#38bdf8',
      description: 'Climb ancient celestial giants to restore the shattered constellations before darkness engulfs the realm.'
    },
    {
      id: 'game-3',
      title: 'Cosmic Invaders: Hyperdrive',
      subtitle: 'Arcade Shooter',
      rating: '4.7 ★',
      badge: 'Instant Play',
      gradient: 'linear-gradient(135deg, #7c3aed 0%, #4c1d95 100%)',
      accent: '#a78bfa',
      description: 'Fast-paced bullet-hell space combat with bullet-time mechanics and synthwave soundtrack.'
    }
  ],

  musicPlaylists: [
    {
      id: 'mus-1',
      title: 'Midnight Synthwave',
      subtitle: 'Retro Electronics • 50 Tracks',
      badge: 'Lossless',
      gradient: 'linear-gradient(135deg, #831843 0%, #3b0764 100%)',
      accent: '#f43f5e',
      description: 'Driving through nocturnal neon highways. Synth bass, retro drum machines, and warm analog sweeps.'
    },
    {
      id: 'mus-2',
      title: 'Deep Focus Ambient',
      subtitle: 'Zero Distractions • 4 Hours',
      badge: 'Hi-Res',
      gradient: 'linear-gradient(135deg, #14532d 0%, #064e3b 100%)',
      accent: '#4ade80',
      description: 'Gentle organic soundscapes, binaural tones, and minimalist piano textures for deep concentration.'
    },
    {
      id: 'mus-3',
      title: 'Cinema Symphony Live',
      subtitle: 'Epic Orchestral Suites',
      badge: 'Dolby Atmos',
      gradient: 'linear-gradient(135deg, #713f12 0%, #451a03 100%)',
      accent: '#fde047',
      description: 'Breathtaking live performances of iconic film scores by London Symphony Orchestra.'
    }
  ]
};
