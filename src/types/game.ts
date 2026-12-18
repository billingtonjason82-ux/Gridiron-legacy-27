export type Position = 'QB' | 'RB' | 'WR' | 'TE' | 'OL' | 'DL' | 'LB' | 'CB' | 'S' | 'K';

export type PotentialTier =
  | 'Raw Prospect'
  | 'High-Ceiling Sleeper'
  | 'First-Round Caliber'
  | 'Generational Phenom';

export type OffensiveScheme =
  | 'West Coast'
  | 'Air Raid'
  | 'Smashmouth Run'
  | 'Spread Option'
  | 'Pro Style';

export type DefensiveScheme =
  | '4-3 Cover 2'
  | '3-4 Zone Blitz'
  | 'Nickel Press Man'
  | 'Tampa 2'
  | '4-6 Aggressive';

export type PlayTempo = 'Chew Clock' | 'Balanced' | 'No-Huddle';
export type FourthDownStyle = 'Conservative' | 'Analytics' | 'Aggressive';

export interface PlayerAttributes {
  speed: number;
  strength: number;
  agility: number;
  awareness: number;
  throwPower: number;
  throwAccuracy: number;
  catching: number;
  tackling: number;
  blocking: number;
  kicking: number;
  stamina: number;
}

export interface PlayerAppearance {
  skinTone: string;
  hairStyle: 'Buzz' | 'Fade' | 'Locs' | 'Flow' | 'Clean Shaven';
  hairColor: string;
  facialHair: 'None' | 'Stubble' | 'Goatee' | 'Full Beard';
  visor: 'Clear' | 'Smoke' | 'Gold Tint' | 'None';
  helmetStyle: 'Modern Matte' | 'Classic Gloss' | 'Carbon Chrome';
  build: 'Lean' | 'Athletic' | 'Powerhouse';
}

export interface SeasonStats {
  season: number;
  teamId: string;
  teamAbbr: string;
  gamesPlayed: number;
  completions: number;
  attempts: number;
  passYards: number;
  passTDs: number;
  interceptions: number;
  carries: number;
  rushYards: number;
  rushTDs: number;
  receptions: number;
  recYards: number;
  recTDs: number;
  tackles: number;
  sacks: number;
  defInts: number;
  fgMade: number;
  fgAttempts: number;
  av: number;
}

export interface PlayerContract {
  annualSalary: number; // in $M
  yearsLeft: number;
  signingBonus: number; // in $M
  guaranteedPct: number;
}

export interface Player {
  id: string;
  name: string;
  position: Position;
  age: number;
  jerseyNumber: number;
  college: string;
  hometown: string;
  ovr: number;
  potential: number;
  potentialTier: PotentialTier;
  attributes: PlayerAttributes;
  appearance: PlayerAppearance;
  contract: PlayerContract;
  teamId: string | null;
  careerStats: SeasonStats[];
  currentSeasonStats: SeasonStats;
  awards: {
    mvp: number;
    opoy: number;
    dpoy: number;
    roty: number;
    allPro: number;
    proBowl: number;
    rings: number;
  };
  morale: number;
  injuryWeeks: number;
  draftInfo: {
    year: number;
    round: number;
    pick: number;
  };
  isUserCreated?: boolean;
  retired?: boolean;
  retirementYear?: number;
  hofInducted?: boolean;
  hofYear?: number;
  hofScore: number;
}

export interface Coach {
  id: string;
  name: string;
  role: 'HC' | 'OC' | 'DC' | 'GM';
  age: number;
  specialty: string;
  offensiveScheme: OffensiveScheme;
  defensiveScheme: DefensiveScheme;
  rating: number;
  trust: number; // 0-100 relationship with user/org
  tenureYears: number;
  careerWins: number;
  careerLosses: number;
  rings: number;
}

export interface Gameplan {
  offensiveScheme: OffensiveScheme;
  defensiveScheme: DefensiveScheme;
  tempo: PlayTempo;
  fourthDown: FourthDownStyle;
  passRate: number; // 25 to 80
  blitzRate: number; // 10 to 70
  doubleCoverStar: boolean;
}

export interface DraftPickAsset {
  id: string;
  year: number;
  round: number;
  originalTeamId: string;
  originalTeamAbbr: string;
}

export interface Team {
  id: string;
  city: string;
  name: string;
  abbr: string;
  conference: 'Atlantic' | 'Pacific';
  division: 'North' | 'South';
  primaryColor: string;
  secondaryColor: string;
  wins: number;
  losses: number;
  ties: number;
  pointsFor: number;
  pointsAgainst: number;
  rosterIds: string[];
  coaches: Coach[];
  gameplan: Gameplan;
  draftPicks: DraftPickAsset[];
  championships: number;
  reputation: number;
  fanSupport: number;
  chemistry: number;
}

export interface Rivalry {
  id: string;
  teamAId: string;
  teamBId: string;
  name: string;
  intensity: number; // 0-100
  aWins: number;
  bWins: number;
  lastSpark: string;
}

export interface ScheduledGame {
  id: string;
  week: number;
  homeTeamId: string;
  awayTeamId: string;
  played: boolean;
  homeScore?: number;
  awayScore?: number;
  isPlayoff?: boolean;
  playoffRound?: string;
}

export interface PlayEvent {
  id: string;
  quarter: number;
  clock: string;
  down: number;
  yardsToGo: number;
  yardLine: number; // 1-99 from offense's own goal line
  possessionTeamId: string;
  type: 'PASS' | 'RUSH' | 'PUNT' | 'FG' | 'TURNOVER' | 'TD' | 'KICKOFF';
  description: string;
  yardsGained: number;
  isScore: boolean;
  isTurnover: boolean;
  homeScore: number;
  awayScore: number;
  winProbHome: number;
}

export interface LiveGameState {
  gameId: string;
  week: number;
  homeTeamId: string;
  awayTeamId: string;
  quarter: number;
  clockSeconds: number;
  possessionTeamId: string;
  yardLine: number;
  down: number;
  yardsToGo: number;
  homeScore: number;
  awayScore: number;
  plays: PlayEvent[];
  boxScore: Record<string, Partial<SeasonStats>>;
  isFinished: boolean;
  tacticalFocus: 'Balanced' | 'Aggressive Pass' | 'Ground & Pound' | 'All-Out Blitz' | 'Prevent Shell';
}

export interface StoryChoice {
  id: string;
  label: string;
  impactSummary: string;
  outcomeText: string;
  socialReaction: {
    authorName: string;
    handle: string;
    role: SocialPost['role'];
    content: string;
    sentiment: SocialPost['sentiment'];
  };
  effects: {
    coachTrust?: number;
    teamRep?: number;
    fanSupport?: number;
    chemistry?: number;
    morale?: number;
    rivalryHeat?: number;
    ovrBoost?: number;
    careerEarnings?: number;
  };
}

export interface StoryEvent {
  id: string;
  week: number;
  season: number;
  category: 'MEDIA' | 'LOCKER_ROOM' | 'OFF_FIELD' | 'RIVALRY' | 'CONTRACT' | 'COACH';
  title: string;
  source: string;
  description: string;
  choices: StoryChoice[];
  resolvedChoiceId?: string;
}

export interface SocialPost {
  id: string;
  week: number;
  season: number;
  authorName: string;
  handle: string;
  role: 'Beat Writer' | 'Teammate' | 'Rival' | 'Analyst' | 'Fan Account' | 'League Insider';
  content: string;
  likes: number;
  reposts: number;
  sentiment: 'positive' | 'negative' | 'heated' | 'neutral';
  isUserMention?: boolean;
}

export interface DraftProspect {
  id: string;
  name: string;
  position: Position;
  age: number;
  college: string;
  ovr: number;
  potential: number;
  potentialTier: PotentialTier;
  combine40: string;
  benchReps: number;
  scoutGrade: string;
  strengths: string[];
  weaknesses: string[];
  projectedRound: number;
  attributes: PlayerAttributes;
  appearance: PlayerAppearance;
}

export interface ContractOffer {
  id: string;
  teamId: string;
  teamName: string;
  teamAbbr: string;
  years: number;
  annualSalary: number;
  signingBonus: number;
  rolePromise: 'Franchise Cornerstone' | 'Starter' | 'Rotational';
  schemeFit: number;
}

export interface SeasonHistoryEntry {
  season: number;
  championTeamId: string;
  championName: string;
  championAbbr: string;
  runnerUpName: string;
  finalScore: string;
  mvpName: string;
  mvpTeamAbbr: string;
  mvpStats: string;
  rotyName: string;
  userRecord: string;
  userOvr: number;
  userSeasonSummary: string;
}

export interface FranchiseSettings {
  leagueSize: 16 | 24;
  salaryCap: number; // $M
  quarterMinutes: 10 | 12 | 15;
  injuryFrequency: 'Low' | 'Realistic' | 'High';
  progressionSpeed: 'Slow' | 'Normal' | 'Fast';
  tradeDifficulty: 'Casual' | 'Realistic' | 'Strict';
  draftClassQuality: 'Balanced' | 'Loaded' | 'Scarcity';
}

export type LeaguePhase =
  | 'REGULAR_SEASON'
  | 'PLAYOFFS'
  | 'OFFSEASON_CONTRACTS'
  | 'DRAFT_ROOM'
  | 'RETIRED';

export type NavSection =
  | 'hub'
  | 'gameplan'
  | 'roster'
  | 'league'
  | 'career';

export interface LeagueState {
  initialized: boolean;
  season: number;
  week: number; // 1-14 regular season, 15-17 playoffs
  phase: LeaguePhase;
  userPlayerId: string;
  userTeamId: string;
  careerEarnings: number; // $M
  fanFollowing: number; // K followers
  leagueReputation: number; // 0-100
  teams: Record<string, Team>;
  players: Record<string, Player>;
  schedule: ScheduledGame[];
  rivalries: Rivalry[];
  storyEvents: StoryEvent[];
  socialFeed: SocialPost[];
  draftClass: DraftProspect[];
  draftOrder: string[];
  currentDraftPickIndex: number;
  contractOffers: ContractOffer[];
  history: SeasonHistoryEntry[];
  settings: FranchiseSettings;
  activeLiveGame: LiveGameState | null;
}
