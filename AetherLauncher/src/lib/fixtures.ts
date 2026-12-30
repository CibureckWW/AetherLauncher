import type {
  Achievement,
  AchievementDef,
  CatalogGame,
  Game,
  Profile,
  SessionInfo,
  Showcase,
  Source,
} from "./types";

export const now = () => Math.floor(Date.now() / 1000);
export const daysAgo = (days: number) => now() - Math.round(days * 86400);

const steam = (appId: string, file: string) =>
  `https://cdn.cloudflare.steamstatic.com/steam/apps/${appId}/${file}`;

type AchTuple = [name: string, title: string, description: string, icon: string, rarity: number, unlockedDays: number | null];

const achievementSets: Record<string, AchTuple[]> = {
  "cyberpunk-2077": [
    ["The Fool", "The Fool", "Complete the main storyline.", "🃏", 62.1, 40],
    ["The World", "The World", "Complete every gig in Night City.", "🌍", 18.4, 12],
    ["Legend of the Afterlife", "Legend of the Afterlife", "Reach the maximum street cred.", "🍸", 24.8, 9],
    ["V for Vendetta", "V for Vendetta", "Defeat Adam Smasher without taking damage.", "🎭", 31.2, null],
    ["Master Crafter", "Master Crafter", "Craft a legendary item.", "🔧", 12.7, 22],
    ["True Soldier", "True Soldier", "Complete all NCPD scanner hustles.", "🪖", 8.9, null],
  ],
  "elden-ring": [
    ["Elden Lord", "Elden Lord", "Achieve the Age of Fracture ending.", "👑", 39.5, 30],
    ["Shardbearer Malenia", "Shardbearer Malenia", "Defeat Malenia, Blade of Miquella.", "⚔️", 22.3, 18],
    ["Age of the Stars", "Age of the Stars", "Achieve the Age of the Stars ending.", "🌌", 15.8, null],
    ["Legendary Armaments", "Legendary Armaments", "Collect all legendary armaments.", "🗡️", 9.4, 20],
    ["Roundtable Hold", "Roundtable Hold", "Arrive at Roundtable Hold.", "🛡️", 48.6, 60],
    ["Perfect Order", "Perfect Order", "Complete the game without dying.", "💫", 5.2, null],
  ],
  "baldurs-gate-3": [
    ["All's Well That Ends Well", "All's Well That Ends Well", "Finish the story in any way.", "🎭", 35.1, 15],
    ["Absolute Power Corrupts", "Absolute Power Corrupts", "Claim the Crown of Karsus.", "🧠", 7.8, 8],
    ["Mind Blown", "Mind Blown", "Discover the truth of the Absolute.", "💥", 6.2, null],
    ["No Free Lunches", "No Free Lunches", "Refuse every deal offered by a devil.", "🍲", 41.0, 25],
    ["Fancy Footwork", "Fancy Footwork", "Win a battle without moving from your starting spot.", "👟", 13.6, null],
    ["Critical Hit", "Critical Hit", "Roll three natural 20s in a row.", "🎲", 2.1, null],
  ],
  hades: [
    ["Is There No Escape?", "Is There No Escape?", "Clear the Underworld.", "🚪", 44.2, 33],
    ["Hold the Onions", "Hold the Onions", "Survive the Bone Hydra.", "🧅", 61.3, 55],
    ["Champion of Elysium", "Champion of Elysium", "Defeat the Champions of Elysium.", "🏆", 28.7, 12],
    ["Bad Call", "Bad Call", "Choose a boon from a god who hates you.", "📞", 17.4, null],
    ["Friends in High Places", "Friends in High Places", "Max out a relationship with an Olympian.", "🤝", 23.9, 5],
    ["God of the Dead", "God of the Dead", "Complete a run on Extreme Measures 4.", "💀", 4.8, null],
  ],
  "hollow-knight": [
    ["Completion", "Completion", "Achieve 100% completion.", "🏁", 26.4, 70],
    ["Speedrun", "Speedrun", "Finish the game in under five hours.", "⏱️", 6.7, null],
    ["Dream No More", "Dream No More", "Defeat the Radiance.", "🌙", 12.8, 44],
    ["Pure Completion", "Pure Completion", "Achieve 112% completion.", "💎", 3.2, null],
    ["Watcher", "Watcher", "Listen to the Seer's final words.", "👁️", 33.6, 90],
    ["Fool", "Fool", "Complete the Trial of the Fool.", "🎪", 38.0, null],
  ],
  "red-dead-redemption-2": [
    ["Legend of the West", "Legend of the West", "Reach the highest honor rank.", "🌵", 19.3, 80],
    ["Gold Rush", "Gold Rush", "Earn 70 gold medals in Story Mode.", "💰", 11.2, null],
    ["It's Art", "It's Art", "Find all Dreamcatchers.", "🎨", 27.5, 34],
    ["Horses for Courses", "Horses for Courses", "Reach max bonding with a horse.", "🐎", 8.4, null],
    ["Best in the West", "Best in the West", "Complete every challenge.", "⭐", 4.1, null],
    ["Breakout", "Breakout", "Break out of Sisika Penitentiary.", "🔓", 52.0, 100],
  ],
  "god-of-war": [
    ["Father and Son", "Father and Son", "Complete the journey.", "🪓", 47.0, null],
    ["Dragon Slayer", "Dragon Slayer", "Defeat the Dragon of the Mountain.", "🐉", 22.9, null],
    ["Allfather Blinded", "Allfather Blinded", "Defeat the final Valkyrie.", "👁️", 6.3, null],
    ["The Truth", "The Truth", "Find the hidden mural.", "🖼️", 11.8, null],
  ],
  "ori-and-the-will-of-the-wisps": [
    ["Destiny", "Destiny", "Complete the story.", "🌳", 42.2, null],
    ["Shard Hunter", "Shard Hunter", "Collect every shard.", "💠", 9.7, null],
    ["Speedrunner", "Speedrunner", "Beat the game in under four hours.", "⚡", 5.9, null],
    ["Spirit Light", "Spirit Light", "Restore every spirit well.", "✨", 17.3, null],
  ],
};

interface GameSeed {
  slug: string;
  appId: string;
  title: string;
  description: string;
  developer: string;
  publisher: string;
  genres: string[];
  releaseDate: string;
  sizeGb: number;
  playSeconds: number;
  lastPlayed: number | null;
  favorite?: boolean;
  inLibrary?: boolean;
  requirements: { minimum: string; recommended: string };
}

const seeds: GameSeed[] = [
  {
    slug: "cyberpunk-2077",
    appId: "1091500",
    title: "Cyberpunk 2077",
    description:
      "Night City is an obsession — a sprawling megalopolis obsessed with power, glamour and body modification. You are V, a mercenary outlaw chasing a one-of-a-kind implant that holds the key to immortality.",
    developer: "CD PROJEKT RED",
    publisher: "CD PROJEKT RED",
    genres: ["RPG", "Action", "Open World"],
    releaseDate: "2020-12-10",
    sizeGb: 70,
    playSeconds: 78 * 3600 + 24 * 60,
    lastPlayed: daysAgo(0.2),
    favorite: true,
    inLibrary: true,
    requirements: {
      minimum: "Windows 10 64-bit · Core i7-6700 · 12 GB RAM · GTX 1060 6 GB · 70 GB SSD",
      recommended: "Windows 11 64-bit · Core i7-12700 · 16 GB RAM · RTX 3070 · 70 GB NVMe",
    },
  },
  {
    slug: "elden-ring",
    appId: "1245620",
    title: "Elden Ring",
    description:
      "Rise, Tarnished, and be guided by grace to brandish the power of the Elden Ring. A vast open world created by Hidetaka Miyazaki and George R. R. Martin, filled with mythic ruins, deadly demigods and secrets that refuse to stay buried.",
    developer: "FromSoftware Inc.",
    publisher: "Bandai Namco Entertainment",
    genres: ["Action RPG", "Souls-like", "Open World"],
    releaseDate: "2022-02-25",
    sizeGb: 60,
    playSeconds: 142 * 3600 + 12 * 60,
    lastPlayed: daysAgo(1.4),
    favorite: true,
    inLibrary: true,
    requirements: {
      minimum: "Windows 10 · Core i5-8400 · 12 GB RAM · GTX 1060 3 GB · 60 GB",
      recommended: "Windows 11 · Core i7-8700K · 16 GB RAM · GTX 1070 8 GB · 60 GB SSD",
    },
  },
  {
    slug: "baldurs-gate-3",
    appId: "1086940",
    title: "Baldur's Gate 3",
    description:
      "Gather your party and return to the Forgotten Realms in a tale of fellowship and betrayal, sacrifice and survival. Choose from a wide selection of D&D races and classes, or play as an origin character with a hand-crafted backstory.",
    developer: "Larian Studios",
    publisher: "Larian Studios",
    genres: ["RPG", "Turn-Based", "Fantasy"],
    releaseDate: "2023-08-03",
    sizeGb: 122,
    playSeconds: 96 * 3600 + 5 * 60,
    lastPlayed: daysAgo(2.1),
    favorite: true,
    inLibrary: true,
    requirements: {
      minimum: "Windows 10 · Core i5-4690 · 8 GB RAM · GTX 970 · 150 GB SSD",
      recommended: "Windows 11 · Core i7-8700K · 16 GB RAM · RTX 2060 Super · 150 GB NVMe",
    },
  },
  {
    slug: "hades",
    appId: "1145360",
    title: "Hades",
    description:
      "Defy the god of the dead as you hack and slash out of the Underworld in this rogue-like dungeon crawler. Wield Olympian powers, unlock legendary weapons and uncover the story of a dysfunctional family of gods.",
    developer: "Supergiant Games",
    publisher: "Supergiant Games",
    genres: ["Roguelike", "Action", "Isometric"],
    releaseDate: "2020-09-17",
    sizeGb: 15,
    playSeconds: 54 * 3600 + 40 * 60,
    lastPlayed: daysAgo(4.5),
    inLibrary: true,
    requirements: {
      minimum: "Windows 7 SP1 · Dual Core 2.4 GHz · 4 GB RAM · DX10 GPU · 15 GB",
      recommended: "Windows 10 · Quad Core 3.0 GHz · 8 GB RAM · GTX 950 · 15 GB SSD",
    },
  },
  {
    slug: "hollow-knight",
    appId: "367520",
    title: "Hollow Knight",
    description:
      "Forge your own path in Hollow Knight, an epic action adventure through a vast ruined kingdom of insects and heroes. Explore twisting caverns, battle tainted creatures and befriend bizarre bugs.",
    developer: "Team Cherry",
    publisher: "Team Cherry",
    genres: ["Metroidvania", "Platformer", "Indie"],
    releaseDate: "2017-02-24",
    sizeGb: 9,
    playSeconds: 41 * 3600 + 18 * 60,
    lastPlayed: daysAgo(7.2),
    inLibrary: true,
    requirements: {
      minimum: "Windows 7 · Core i3 · 4 GB RAM · GeForce GTX 560 · 9 GB",
      recommended: "Windows 10 · Core i5 · 8 GB RAM · GTX 770 · 9 GB SSD",
    },
  },
  {
    slug: "red-dead-redemption-2",
    appId: "1174180",
    title: "Red Dead Redemption 2",
    description:
      "America, 1899. Arthur Morgan and the Van der Linde gang are outlaws on the run. With federal agents massing and tensions rising, Arthur must choose between his own ideals and the gang that raised him.",
    developer: "Rockstar Games",
    publisher: "Rockstar Games",
    genres: ["Action", "Open World", "Western"],
    releaseDate: "2019-12-05",
    sizeGb: 115,
    playSeconds: 63 * 3600 + 52 * 60,
    lastPlayed: daysAgo(11),
    favorite: true,
    inLibrary: true,
    requirements: {
      minimum: "Windows 10 · Core i5-2500K · 8 GB RAM · GTX 770 2 GB · 115 GB",
      recommended: "Windows 11 · Core i7-4770K · 12 GB RAM · GTX 1060 6 GB · 115 GB SSD",
    },
  },
  {
    slug: "god-of-war",
    appId: "1593500",
    title: "God of War",
    description:
      "Kratos and Atreus journey through the Norse realms in a deeply personal story. Master the Leviathan Axe, face gods and monsters, and discover the cost of being a father.",
    developer: "Santa Monica Studio",
    publisher: "PlayStation PC LLC",
    genres: ["Action", "Adventure", "Mythology"],
    releaseDate: "2022-01-14",
    sizeGb: 70,
    playSeconds: 0,
    lastPlayed: null,
    inLibrary: false,
    requirements: {
      minimum: "Windows 10 · Core i5-2500K · 8 GB RAM · GTX 960 · 70 GB",
      recommended: "Windows 11 · Core i7-4770K · 16 GB RAM · RTX 2060 · 70 GB SSD",
    },
  },
  {
    slug: "ori-and-the-will-of-the-wisps",
    appId: "1057090",
    title: "Ori and the Will of the Wisps",
    description:
      "Embark on a journey in a world of exotic, hand-painted environments. Discover Ori's true destiny in a hauntingly beautiful metroidvania with a sweeping orchestral score.",
    developer: "Moon Studios",
    publisher: "Xbox Game Studios",
    genres: ["Metroidvania", "Platformer", "Indie"],
    releaseDate: "2020-03-11",
    sizeGb: 6,
    playSeconds: 0,
    lastPlayed: null,
    inLibrary: false,
    requirements: {
      minimum: "Windows 10 · Core i5-4460 · 8 GB RAM · GTX 950 · 6 GB",
      recommended: "Windows 10 · Core i7-7700 · 16 GB RAM · GTX 1060 · 6 GB SSD",
    },
  },
];

const gameId = (slug: string) => `game-${slug}`;

function buildAchievements(slug: string): Achievement[] {
  const set = achievementSets[slug] ?? [];
  return set.map(([name, title, description, icon, rarity, unlockedDays], index) => ({
    id: `ach-${slug}-${index}`,
    gameId: gameId(slug),
    name,
    title,
    description,
    icon,
    iconUrl: null,
    hidden: false,
    rarity,
    unlocked: unlockedDays !== null,
    unlockedAt: unlockedDays !== null ? daysAgo(unlockedDays) : null,
    source: "demo",
  }));
}

function achievementDefs(slug: string): AchievementDef[] {
  return (achievementSets[slug] ?? []).map(([name, title, description, icon, rarity]) => ({
    name,
    title,
    description,
    icon,
    hidden: false,
    rarity,
  }));
}

const librarySlugs = seeds.filter((s) => s.inLibrary).map((s) => s.slug);

let addedCounter = 0;
export const demoGames: Game[] = seeds
  .filter((s) => s.inLibrary)
  .map((seed) => {
    const achievements = buildAchievements(seed.slug);
    const unlocked = achievements.filter((a) => a.unlocked).length;
    addedCounter += 1;
    return {
      id: gameId(seed.slug),
      title: seed.title,
      description: seed.description,
      developer: seed.developer,
      publisher: seed.publisher,
      genres: seed.genres,
      coverUrl: steam(seed.appId, "library_600x900.jpg"),
      bannerUrl: steam(seed.appId, "library_hero.jpg"),
      trailerUrl: null,
      exePath: null,
      installDir: null,
      sourceId: "aether-featured",
      appId: seed.appId,
      catalogUid: `featured::${seed.slug}`,
      sizeBytes: seed.sizeGb * 1024 ** 3,
      requirements: seed.requirements,
      status: "ready",
      favorite: Boolean(seed.favorite),
      addedAt: daysAgo(120 - addedCounter * 7),
      lastPlayed: seed.lastPlayed,
      totalPlaySeconds: seed.playSeconds,
      playCount: Math.max(1, Math.round(seed.playSeconds / (3 * 3600))),
      achievementTotal: achievements.length,
      achievementUnlocked: unlocked,
    };
  });

export const demoAchievements: Achievement[] = seeds.flatMap((seed) => buildAchievements(seed.slug));

export const demoCatalog: CatalogGame[] = seeds.map((seed) => ({
  id: `featured::${seed.slug}`,
  sourceId: "aether-featured",
  sourceName: "Aether Featured",
  title: seed.title,
  description: seed.description,
  developer: seed.developer,
  publisher: seed.publisher,
  genres: seed.genres,
  coverUrl: steam(seed.appId, "library_600x900.jpg"),
  bannerUrl: steam(seed.appId, "library_hero.jpg"),
  trailerUrl: null,
  releaseDate: seed.releaseDate,
  appId: seed.appId,
  sizeBytes: seed.sizeGb * 1024 ** 3,
  requirements: seed.requirements,
  downloads: [
    {
      name: "Aether CDN · demo entry",
      url: "",
      sizeBytes: seed.sizeGb * 1024 ** 3,
      kind: "demo",
    },
  ],
  achievements: achievementDefs(seed.slug),
  installed: librarySlugs.includes(seed.slug),
}));

export const demoSources: Source[] = [
  {
    id: "aether-featured",
    name: "Aether Featured",
    url: "builtin://featured",
    enabled: true,
    kind: "builtin",
    addedAt: daysAgo(180),
    lastSync: daysAgo(0.4),
    gameCount: demoCatalog.length,
    error: null,
  },
  {
    id: "community-example",
    name: "Community Catalog (example)",
    url: "https://example.com/aether-source.json",
    enabled: false,
    kind: "json",
    addedAt: daysAgo(30),
    lastSync: null,
    gameCount: 0,
    error: "Demo source — replace the URL with a real catalog endpoint.",
  },
];

export const demoProfile: Profile = {
  displayName: "Nova",
  bio: "Collector of impossible worlds. Chasing rare achievements and perfect sunsets in Night City. Currently rebuilding my profile for the fifth time this week.",
  avatarUrl: "https://api.dicebear.com/9.x/glass/svg?seed=Nova&backgroundColor=6d28d9,0e7490",
  avatarAnim: "float",
  avatarCrop: { x: 0, y: 0, zoom: 1 },
  bannerUrl: steam("1091500", "library_hero.jpg"),
  bannerCrop: { x: 0, y: 0, zoom: 1 },
  backgroundUrl: steam("1245620", "library_hero.jpg"),
  backgroundKind: "image",
  accent: "#8b5cf6",
  glassOpacity: 0.55,
  glassBlur: 22,
  bannerDim: 0.3,
  frameStyle: "aurora",
  frameColor: "#a78bfa",
  pulseSpeed: 1.2,
  customCss: "",
  musicUrl: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3",
  musicTitle: "Neon Drift — Aether Sessions",
  status: "Building the perfect showcase ✦",
  title: "Night City Legend",
  updatedAt: now(),
};

export const demoShowcases: Showcase[] = [
  {
    id: "sc-favorites",
    kind: "favorites",
    title: "Hall of Worlds",
    position: 0,
    config: { gameIds: ["game-cyberpunk-2077", "game-elden-ring", "game-baldurs-gate-3", "game-hades"] },
    createdAt: now(),
  },
  {
    id: "sc-rare",
    kind: "achievements",
    title: "Trophy Cabinet",
    position: 1,
    config: {
      achievementIds: ["ach-elden-ring-1", "ach-cyberpunk-2077-4", "ach-baldurs-gate-3-1", "ach-hades-4"],
    },
    createdAt: now(),
  },
  {
    id: "sc-gallery",
    kind: "gallery",
    title: "Postcards from Elsewhere",
    position: 2,
    config: {
      images: [
        {
          id: "img-1",
          url: steam("1091500", "library_hero.jpg"),
          caption: "Night City, 02:47 — no destination, no rush.",
        },
        {
          id: "img-2",
          url: steam("1245620", "library_hero.jpg"),
          caption: "The Lands Between. A golden sky and a very long walk.",
        },
        {
          id: "img-3",
          url: steam("1174180", "library_hero.jpg"),
          caption: "Somewhere west of nowhere.",
        },
      ],
    },
    createdAt: now(),
  },
  {
    id: "sc-markdown",
    kind: "markdown",
    title: "Field Notes",
    position: 3,
    config: {
      content:
        "## Welcome to my corner of Aether\n\nI play for **stories that refuse to leave**, impossible architecture, and the exact moment a boss fight clicks.\n\n- 🎮 Currently replaying *Baldur's Gate 3* as a chaotic bard\n- 🏆 Hunting the last 5 achievements in *Elden Ring*\n- 🎧 Always building playlists for long night sessions\n\n> “The world is full of stories. All you have to do is listen.”\n\nFind me in Night City — I'll be the one taking photos of neon.",
    },
    createdAt: now(),
  },
  {
    id: "sc-stats",
    kind: "stats",
    title: "The Numbers",
    position: 4,
    config: { layout: "wide" },
    createdAt: now(),
  },
];

export function demoSessions(): SessionInfo[] {
  const sessions: SessionInfo[] = [];
  demoGames.forEach((game, gi) => {
    const chunks = [3.4, 1.2, 0.6];
    chunks.forEach((hours, ci) => {
      if (game.totalPlaySeconds < hours * 3600) return;
      const start = (game.lastPlayed ?? daysAgo(30)) - ci * 86400 * 3 - gi * 3600;
      sessions.push({
        id: `session-${game.id}-${ci}`,
        gameId: game.id,
        startedAt: start,
        endedAt: start + Math.round(hours * 3600),
        seconds: Math.round(hours * 3600),
        auto: false,
      });
    });
  });
  return sessions;
}

export function demoNotes() {
  return [
    {
      id: "note-cyberpunk",
      gameId: "game-cyberpunk-2077",
      content:
        "Before the final mission: craft legendary quickhacks, finish Rogue's questline, and visit the Afterlife one more time. Don't forget the secret ending requires 70% Johnny relationship.",
      updatedAt: daysAgo(2),
    },
    {
      id: "note-elden-ring",
      gameId: "game-elden-ring",
      content: "Malenia attempt #47. Waterfowl Dance timing: run in, then dodge toward her left shoulder. Try bleed build next.",
      updatedAt: daysAgo(4),
    },
  ];
}

export const browseExtraCovers = seeds.map((seed) => ({
  title: seed.title,
  coverUrl: steam(seed.appId, "library_600x900.jpg"),
  bannerUrl: steam(seed.appId, "library_hero.jpg"),
}));
