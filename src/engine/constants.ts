import {
  DefensiveScheme,
  FranchiseSettings,
  OffensiveScheme,
  PlayerAttributes,
  Position,
  PotentialTier,
} from '../types/game';

export const POSITIONS: Position[] = ['QB', 'RB', 'WR', 'TE', 'OL', 'DL', 'LB', 'CB', 'S', 'K'];

export const OFFENSIVE_SCHEMES: OffensiveScheme[] = [
  'West Coast',
  'Air Raid',
  'Smashmouth Run',
  'Spread Option',
  'Pro Style',
];

export const DEFENSIVE_SCHEMES: DefensiveScheme[] = [
  '4-3 Cover 2',
  '3-4 Zone Blitz',
  'Nickel Press Man',
  'Tampa 2',
  '4-6 Aggressive',
];

export const POTENTIAL_TIERS: {
  tier: PotentialTier;
  minPot: number;
  maxPot: number;
  startingPointBudget: number;
  draftRoundHint: string;
  description: string;
}[] = [
  {
    tier: 'Raw Prospect',
    minPot: 78,
    maxPot: 84,
    startingPointBudget: 24,
    draftRoundHint: 'Day 3 Sleeper (Rd 4-5)',
    description: 'Underrated workhorse with lower starting hype and fierce chip-on-shoulder motivation.',
  },
  {
    tier: 'High-Ceiling Sleeper',
    minPot: 85,
    maxPot: 90,
    startingPointBudget: 30,
    draftRoundHint: 'Mid-Round Steal (Rd 2-3)',
    description: 'Explosive athletic tools paired with raw technique ready for rapid coaching growth.',
  },
  {
    tier: 'First-Round Caliber',
    minPot: 91,
    maxPot: 95,
    startingPointBudget: 36,
    draftRoundHint: 'First-Round Lock (Rd 1)',
    description: 'Pro-ready blue-chip talent expected to command immediate starting snaps.',
  },
  {
    tier: 'Generational Phenom',
    minPot: 96,
    maxPot: 99,
    startingPointBudget: 42,
    draftRoundHint: 'Top-5 Franchise Savior',
    description: 'Once-in-a-decade prospect under relentless media spotlight from day one.',
  },
];

export const DEFAULT_SETTINGS: FranchiseSettings = {
  leagueSize: 16,
  salaryCap: 255,
  quarterMinutes: 12,
  injuryFrequency: 'Realistic',
  progressionSpeed: 'Normal',
  tradeDifficulty: 'Realistic',
  draftClassQuality: 'Balanced',
};

export interface TeamTemplate {
  id: string;
  city: string;
  name: string;
  abbr: string;
  conference: 'Atlantic' | 'Pacific';
  division: 'North' | 'South';
  primaryColor: string;
  secondaryColor: string;
}

export const TEAM_TEMPLATES: TeamTemplate[] = [
  // Atlantic North (4)
  { id: 'bos', city: 'Boston', name: 'Minutemen', abbr: 'BOS', conference: 'Atlantic', division: 'North', primaryColor: '#0F4C81', secondaryColor: '#CBD5E1' },
  { id: 'nyc', city: 'New York', name: 'Empire', abbr: 'NYE', conference: 'Atlantic', division: 'North', primaryColor: '#1E293B', secondaryColor: '#10B981' },
  { id: 'phi', city: 'Philadelphia', name: 'Foundry', abbr: 'PHL', conference: 'Atlantic', division: 'North', primaryColor: '#065F46', secondaryColor: '#D97706' },
  { id: 'pit', city: 'Pittsburgh', name: 'Ironworks', abbr: 'PIT', conference: 'Atlantic', division: 'North', primaryColor: '#18181B', secondaryColor: '#F59E0B' },

  // Atlantic South (4)
  { id: 'atl', city: 'Atlanta', name: 'Firebirds', abbr: 'ATL', conference: 'Atlantic', division: 'South', primaryColor: '#991B1B', secondaryColor: '#E2E8F0' },
  { id: 'mia', city: 'Miami', name: 'Tide', abbr: 'MIA', conference: 'Atlantic', division: 'South', primaryColor: '#0F766E', secondaryColor: '#F97316' },
  { id: 'car', city: 'Charlotte', name: 'Monarchs', abbr: 'CAR', conference: 'Atlantic', division: 'South', primaryColor: '#0369A1', secondaryColor: '#0F172A' },
  { id: 'jax', city: 'Jacksonville', name: 'Galleons', abbr: 'JAX', conference: 'Atlantic', division: 'South', primaryColor: '#115E59', secondaryColor: '#D97706' },

  // Pacific North (4)
  { id: 'sea', city: 'Seattle', name: 'Cascades', abbr: 'SEA', conference: 'Pacific', division: 'North', primaryColor: '#064E3B', secondaryColor: '#84CC16' },
  { id: 'chi', city: 'Chicago', name: 'Gale', abbr: 'CHI', conference: 'Pacific', division: 'North', primaryColor: '#1E3A8A', secondaryColor: '#EA580C' },
  { id: 'min', city: 'Minneapolis', name: 'Valkyries', abbr: 'MIN', conference: 'Pacific', division: 'North', primaryColor: '#4C1D95', secondaryColor: '#FBBF24' },
  { id: 'den', city: 'Denver', name: 'Summit', abbr: 'DEN', conference: 'Pacific', division: 'North', primaryColor: '#9A3412', secondaryColor: '#1E293B' },

  // Pacific South (4)
  { id: 'dal', city: 'Dallas', name: 'Outlaws', abbr: 'DAL', conference: 'Pacific', division: 'South', primaryColor: '#1E293B', secondaryColor: '#94A3B8' },
  { id: 'sfo', city: 'San Francisco', name: 'Goldrush', abbr: 'SFO', conference: 'Pacific', division: 'South', primaryColor: '#B91C1C', secondaryColor: '#D97706' },
  { id: 'lax', city: 'Los Angeles', name: 'Condors', abbr: 'LAC', conference: 'Pacific', division: 'South', primaryColor: '#1D4ED8', secondaryColor: '#FACC15' },
  { id: 'hou', city: 'Houston', name: 'Orbit', abbr: 'HOU', conference: 'Pacific', division: 'South', primaryColor: '#0F172A', secondaryColor: '#DC2626' },

  // Extra 8 teams for 24-team league option
  { id: 'bal', city: 'Baltimore', name: 'Harbor', abbr: 'BAL', conference: 'Atlantic', division: 'North', primaryColor: '#3B0764', secondaryColor: '#F59E0B' },
  { id: 'buf', city: 'Buffalo', name: 'Tundra', abbr: 'BUF', conference: 'Atlantic', division: 'North', primaryColor: '#1D4ED8', secondaryColor: '#EF4444' },
  { id: 'tam', city: 'Tampa', name: 'Corsairs', abbr: 'TB', conference: 'Atlantic', division: 'South', primaryColor: '#7F1D1D', secondaryColor: '#78716C' },
  { id: 'nos', city: 'New Orleans', name: 'Brass', abbr: 'NO', conference: 'Atlantic', division: 'South', primaryColor: '#18181B', secondaryColor: '#CA8A04' },
  { id: 'gbp', city: 'Green Bay', name: 'Timber', abbr: 'GB', conference: 'Pacific', division: 'North', primaryColor: '#14532D', secondaryColor: '#EAB308' },
  { id: 'kcc', city: 'Kansas City', name: 'Arrowhead', abbr: 'KC', conference: 'Pacific', division: 'North', primaryColor: '#DC2626', secondaryColor: '#FDE047' },
  { id: 'lvg', city: 'Las Vegas', name: 'Mirage', abbr: 'LV', conference: 'Pacific', division: 'South', primaryColor: '#09090B', secondaryColor: '#A1A1AA' },
  { id: 'ari', city: 'Arizona', name: 'Canyon', abbr: 'ARI', conference: 'Pacific', division: 'South', primaryColor: '#881337', secondaryColor: '#F8FAFC' },
];

export const FIRST_NAMES = [
  'Marcus', 'Jalen', 'Caleb', 'Darius', 'Trevor', 'Devon', 'Malik', 'Tanner', 'Cole', 'Xavier',
  'Gavin', 'Bryce', 'Isaiah', 'Landon', 'Micah', 'Kyler', 'Roman', 'Camden', 'Tyson', 'Nolan',
  'Andre', 'Julian', 'Chase', 'Quentin', 'Damon', 'Braxton', 'Cade', 'Kobe', 'Garrett', 'Devin',
  'Zane', 'Kendall', 'Desmond', 'Sterling', 'Wyatt', 'Tristan', 'Hector', 'Mateo', 'Liam', 'Owen',
];

export const LAST_NAMES = [
  'Vance', 'Mercer', 'Callahan', 'Thornton', 'Holloway', 'Cross', 'Whitaker', 'Reyes', 'Kowalski', 'Benson',
  'Tate', 'Hollow', 'Sutton', 'Ramirez', 'Gallagher', 'Maddox', 'Strickland', 'Vega', 'Hawkins', 'Delgado',
  'Fletcher', 'Crawford', 'Monroe', 'Bridges', 'Keller', 'Washington', 'Simmons', 'Chambers', 'Byrd', 'Harmon',
  'Driscoll', 'Gaines', 'Prescott', 'Okafor', 'Lindqvist', 'Castillo', 'Hollis', 'Pruitt', 'Donovan', 'Boone',
];

export const COLLEGES = [
  'Alabama', 'Ohio State', 'Georgia', 'Michigan', 'Texas', 'Oregon', 'LSU', 'Clemson',
  'Notre Dame', 'Penn State', 'USC', 'Florida State', 'Oklahoma', 'Tennessee', 'Utah', 'Washington',
  'Miami', 'Wisconsin', 'Iowa', 'TCU', 'Boise State', 'North Dakota St.',
];

export const HOMETOWNS = [
  'Dallas, TX', 'Atlanta, GA', 'Columbus, OH', 'Miami, FL', 'Los Angeles, CA', 'Chicago, IL',
  'Charlotte, NC', 'Pittsburgh, PA', 'Seattle, WA', 'Baton Rouge, LA', 'Phoenix, AZ', 'Detroit, MI',
];

export const SKIN_TONES = ['#F5D0B5', '#E2B38F', '#C68B59', '#8D5524', '#5C3317', '#3B1F0E'];
export const HAIR_COLORS = ['#18181B', '#3F2718', '#6B4423', '#B45309', '#D4D4D8'];

export const POSITION_WEIGHTS: Record<Position, Partial<Record<keyof PlayerAttributes, number>>> = {
  QB: { throwPower: 0.28, throwAccuracy: 0.34, awareness: 0.24, agility: 0.08, speed: 0.06 },
  RB: { speed: 0.28, agility: 0.26, strength: 0.16, awareness: 0.16, catching: 0.08, stamina: 0.06 },
  WR: { speed: 0.30, catching: 0.32, agility: 0.22, awareness: 0.12, stamina: 0.04 },
  TE: { catching: 0.26, blocking: 0.24, strength: 0.20, speed: 0.16, awareness: 0.14 },
  OL: { blocking: 0.44, strength: 0.32, awareness: 0.18, stamina: 0.06 },
  DL: { strength: 0.32, tackling: 0.30, speed: 0.16, awareness: 0.16, stamina: 0.06 },
  LB: { tackling: 0.34, awareness: 0.24, speed: 0.20, strength: 0.14, agility: 0.08 },
  CB: { speed: 0.34, agility: 0.26, awareness: 0.22, catching: 0.10, tackling: 0.08 },
  S: { awareness: 0.28, speed: 0.26, tackling: 0.24, agility: 0.14, catching: 0.08 },
  K: { kicking: 0.72, awareness: 0.20, strength: 0.08 },
};

export function calculateOvr(position: Position, attrs: PlayerAttributes): number {
  const weights = POSITION_WEIGHTS[position];
  let sum = 0;
  let totalW = 0;
  for (const [key, w] of Object.entries(weights)) {
    const val = attrs[key as keyof PlayerAttributes] ?? 60;
    sum += val * (w ?? 0);
    totalW += w ?? 0;
  }
  const raw = totalW > 0 ? sum / totalW : 70;
  return Math.max(50, Math.min(99, Math.round(raw)));
}

export function getBaseAttributesForPosition(position: Position, targetOvr: number): PlayerAttributes {
  const jitter = () => Math.floor(Math.random() * 9) - 4;
  const clamp = (v: number) => Math.max(40, Math.min(99, Math.round(v)));
  const base: PlayerAttributes = {
    speed: clamp(targetOvr - 12 + jitter()),
    strength: clamp(targetOvr - 12 + jitter()),
    agility: clamp(targetOvr - 10 + jitter()),
    awareness: clamp(targetOvr - 4 + jitter()),
    throwPower: clamp(45 + jitter()),
    throwAccuracy: clamp(45 + jitter()),
    catching: clamp(52 + jitter()),
    tackling: clamp(48 + jitter()),
    blocking: clamp(48 + jitter()),
    kicking: clamp(42 + jitter()),
    stamina: clamp(78 + jitter()),
  };

  switch (position) {
    case 'QB':
      base.throwPower = clamp(targetOvr + 2 + jitter());
      base.throwAccuracy = clamp(targetOvr + 1 + jitter());
      base.awareness = clamp(targetOvr + jitter());
      base.speed = clamp(targetOvr - 8 + jitter());
      base.agility = clamp(targetOvr - 6 + jitter());
      break;
    case 'RB':
      base.speed = clamp(targetOvr + 2 + jitter());
      base.agility = clamp(targetOvr + 2 + jitter());
      base.strength = clamp(targetOvr - 4 + jitter());
      base.catching = clamp(targetOvr - 8 + jitter());
      break;
    case 'WR':
      base.speed = clamp(targetOvr + 3 + jitter());
      base.catching = clamp(targetOvr + 2 + jitter());
      base.agility = clamp(targetOvr + 1 + jitter());
      break;
    case 'TE':
      base.catching = clamp(targetOvr + jitter());
      base.blocking = clamp(targetOvr - 3 + jitter());
      base.strength = clamp(targetOvr + jitter());
      base.speed = clamp(targetOvr - 6 + jitter());
      break;
    case 'OL':
      base.blocking = clamp(targetOvr + 3 + jitter());
      base.strength = clamp(targetOvr + 3 + jitter());
      base.speed = clamp(54 + jitter());
      break;
    case 'DL':
      base.strength = clamp(targetOvr + 3 + jitter());
      base.tackling = clamp(targetOvr + 1 + jitter());
      base.speed = clamp(targetOvr - 9 + jitter());
      break;
    case 'LB':
      base.tackling = clamp(targetOvr + 2 + jitter());
      base.awareness = clamp(targetOvr + jitter());
      base.speed = clamp(targetOvr - 3 + jitter());
      base.strength = clamp(targetOvr - 2 + jitter());
      break;
    case 'CB':
      base.speed = clamp(targetOvr + 3 + jitter());
      base.agility = clamp(targetOvr + 2 + jitter());
      base.awareness = clamp(targetOvr + jitter());
      base.catching = clamp(targetOvr - 6 + jitter());
      break;
    case 'S':
      base.awareness = clamp(targetOvr + 2 + jitter());
      base.speed = clamp(targetOvr + jitter());
      base.tackling = clamp(targetOvr + jitter());
      break;
    case 'K':
      base.kicking = clamp(targetOvr + 4 + jitter());
      base.awareness = clamp(targetOvr - 2 + jitter());
      break;
  }

  return base;
}

export const ROSTER_SLOTS: Position[] = [
  'QB', 'QB',
  'RB', 'RB',
  'WR', 'WR', 'WR',
  'TE', 'TE',
  'OL', 'OL', 'OL',
  'DL', 'DL', 'DL',
  'LB', 'LB', 'LB',
  'CB', 'CB',
  'S', 'S',
  'K',
];
