// data.js — every named thing in Rivalread GP: 12 tracks, 24 racers, 18 items, 9 cups.
// Content is generated from small seed tables so the codex, HUD strips and race
// setup all read the same catalogue.

export const GAME_TITLE = 'RIVALREAD GP';
export const STRIP = '12 tracks · 24 racers · 18 items · 9 cups · 1 rival who reads you';

// A tiny deterministic generator: same seed, same catalogue, every load.
export function mulberry(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const TRACK_SEEDS = [
  ['Lantern Harbor', 'harbor', '#ff9d5c', '#274b8f', 'dusk docks, crane shadows, a shortcut through the fish market'],
  ['Mango Mesa', 'desert', '#ffd166', '#b5533c', 'sun-baked switchbacks and a canyon jump over the dry river'],
  ['Neon Monsoon', 'city', '#37e0c8', '#23235e', 'rain-slick neon streets; puddles drift you for free'],
  ['Pinecone Pass', 'forest', '#7bd88a', '#1d4d33', 'pine hairpins, log bridges, pollen boost pads'],
  ['Cinder Caldera', 'volcano', '#ff6b4a', '#3a1c2e', 'lava channels beside the racing line, ash on the apex'],
  ['Frostbite Falls', 'snow', '#bfe9ff', '#31517d', 'ice shelves and a frozen waterfall shortcut'],
  ['Saffron Bazaar', 'market', '#ffb703', '#7f4f24', 'awnings, spice stalls, alleys barely kart-wide'],
  ['Coral Circuit', 'reef', '#ff8fab', '#146c7e', 'glass tunnels under the reef, turtle-shell ramps'],
  ['Clockwork Quarry', 'factory', '#c9ced6', '#4a4238', 'gear lifts, conveyor straights, piston gates'],
  ['Velvet Vineyard', 'hills', '#c77dff', '#3c5a2e', 'terraced vines and a barrel-roll cellar cut'],
  ['Aurora Aerodrome', 'sky', '#8affd1', '#1b2a5e', 'runway loops under the northern lights'],
  ['Grand Mirror Mile', 'mirror', '#f4f1de', '#5e2b97', "Vexa's home track: every corner is a question she already knows"],
];

export const TRACKS = TRACK_SEEDS.map(([name, biome, accent, deep, blurb], i) => {
  const rnd = mulberry(1000 + i * 77);
  return {
    id: i, name, biome, accent, deep, blurb,
    seed: 4000 + i * 131,
    laps: 3,
    turns: 9 + Math.floor(rnd() * 8),
    lengthKm: (2.1 + rnd() * 1.9).toFixed(1),
    shortcut: ['fish-market alley', 'canyon jump', 'neon underpass', 'log bridge', 'lava shelf',
      'waterfall chute', 'spice alley', 'reef tunnel', 'gear lift', 'cellar cut',
      'runway loop', 'mirror gate'][i],
  };
});

const RACER_SEEDS = [
  ['You', '#ffd23f', '#20243d', 'the unreadable one — hopefully'],
  ['Vexa Mirror', '#e53888', '#2b0a2e', 'reads your habits and punishes the pattern'],
  ['Bram Tiller', '#4cc9f0', '#12355b', 'harbor pilot, brakes late, laughs later'],
  ['Pippa Sprocket', '#90e26a', '#274d13', 'built her kart from a lawnmower and spite'],
  ['Old Man Juno', '#f4a261', '#5e3a1c', 'forty seasons, zero mirrors, all memory'],
  ['Sable Quinn', '#9d4edd', '#2a0a4a', 'drifts before the corner exists'],
  ['Toto Marlin', '#2ec4b6', '#0b3d3a', 'reef diver, apex predator'],
  ['Greta Gravel', '#adb5bd', '#343a40', 'quarry champion, unbothered by rubble'],
  ['Nico Nectar', '#ffcf56', '#6b4e00', 'vineyard heir, boost sommelier'],
  ['Ivy Incline', '#57cc99', '#123524', 'climbs hills like they owe her money'],
  ['Rex Rumble', '#ef476f', '#4a0e24', 'volcano tour guide, thrill first'],
  ['Mina Monsoon', '#48cae4', '#023e8a', 'rain is just grip she has not met yet'],
  ['Koda Kite', '#ffe5d9', '#7f5539', 'aerodrome kid, flies the straights'],
  ['Lena Lantern', '#ffb703', '#5c3d00', 'night-market courier, shortcuts memorised'],
  ['Finn Frost', '#caf0f8', '#22577a', 'ice racer, heart rate of a glacier'],
  ['Zara Zephyr', '#e0aaff', '#3c096c', 'wind reader, slipstream artist'],
  ['Otto Octane', '#ff8500', '#4d2600', 'fuel chemist, suspiciously fast'],
  ['Uma Umbrella', '#80ffdb', '#0f4c5c', 'monsoon veteran, dry under pressure'],
  ['Hugo Harbor', '#90e0ef', '#03045e', 'crane operator, parks karts mid-race'],
  ['Tara Terra', '#d9ed92', '#386641', 'mesa guide, knows every cactus by name'],
  ['Silas Switch', '#f15bb5', '#590d22', 'changes line mid-corner, legally distinct'],
  ['Rosa Rampart', '#fee440', '#6a4c00', 'defensive wall with a smile'],
  ['Ezra Echo', '#00f5d4', '#00332b', 'copies your line one lap later'],
  ['Mara Mirage', '#f72585', '#3a0ca3', "Vexa's apprentice; almost as knowing"],
];

export const RACERS = RACER_SEEDS.map(([name, colour, dark, blurb], i) => {
  const rnd = mulberry(7000 + i * 53);
  return {
    id: i, name, colour, dark, blurb,
    skill: i === 0 ? 0.8 : 0.55 + rnd() * 0.42,
    aggression: i === 1 ? 1 : 0.2 + rnd() * 0.7,
    home: TRACKS[i % TRACKS.length].name,
  };
});

// kind drives the effect in race.js; tell is what Vexa learns when you hold it.
const ITEM_SEEDS = [
  ['Turbo Mango', 'boost', '🍑', 'instant +38 km/h for 2.2 s'],
  ['Triple Turbo Mango', 'boost3', '🥭', 'three boosts, chained'],
  ['Homing Papaya', 'rocket', '🚀', 'hunts the kart ahead of you'],
  ['Triple Papaya', 'rocket3', '🎯', 'three homing papayas'],
  ['Banana Peel', 'peel', '🍌', 'drop it on the racing line'],
  ['Peel Bunch', 'peel3', '🍌', 'three peels in a fan'],
  ['Bubble Shield', 'shield', '🫧', 'blocks one hit, pops with style'],
  ['Mirror Veil', 'veil', '🪞', 'Vexa cannot read you for 12 s'],
  ['Magnet Charm', 'magnet', '🧲', 'pulls item boxes and coins to you'],
  ['Coin Magnet XL', 'coins', '🪙', 'coins fly in, +top speed per coin'],
  ['Thunder Kettle', 'bolt', '⚡', 'everyone ahead spins once'],
  ['Ink Squid', 'ink', '🦑', 'blots the screens of rivals ahead'],
  ['Feather Hop', 'hop', '🪶', 'hop the shortcut gate, skip the bend'],
  ['Anchor Drop', 'anchor', '⚓', 'the leader drags an anchor for 4 s'],
  ['Swap Lantern', 'swap', '🏮', 'swap places with the kart ahead'],
  ['Starfruit', 'star', '⭐', 'invincible, faster, briefly famous'],
  ['Fog Horn', 'horn', '📣', 'shoves nearby karts sideways'],
  ['Second Wind', 'wind', '🌬️', 'recover from a spin instantly + boost'],
];

export const ITEMS = ITEM_SEEDS.map(([name, kind, icon, blurb], i) => ({
  id: i, name, kind, icon, blurb,
  rarity: i % 5 === 4 ? 'rare' : i % 3 === 2 ? 'uncommon' : 'common',
}));

export const CUPS = [
  'Harbor Cup', 'Mesa Cup', 'Monsoon Cup', 'Pine Cup', 'Caldera Cup',
  'Frost Cup', 'Bazaar Cup', 'Reef Cup', 'Mirror Cup',
].map((name, i) => ({
  name,
  tracks: [TRACKS[(i * 4) % 12].name, TRACKS[(i * 4 + 1) % 12].name,
    TRACKS[(i * 4 + 2) % 12].name, TRACKS[(i * 4 + 3) % 12].name],
  trophy: ['⚓', '🌵', '☔', '🌲', '🌋', '❄️', '🧺', '🪸', '🪞'][i],
}));

// What Vexa says when a habit crosses her threshold. One line per habit.
export const VEXA_LINES = {
  drift: 'You always drift the long way round. Noted.',
  inside: 'Inside line again? I will be waiting there.',
  outside: 'Wide and proud. The outside is mine now.',
  item: 'Holding that item like a secret. I can see it.',
  boost: 'Boost on the straight. Predictable, darling.',
  brake: 'You brake where the brave ones lift. Cute.',
  peel: 'Your peels land centre-track. Every time.',
};
