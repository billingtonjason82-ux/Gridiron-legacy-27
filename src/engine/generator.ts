import {
  Coach,
  DraftPickAsset,
  DraftProspect,
  FranchiseSettings,
  LeagueState,
  Player,
  PlayerAppearance,
  PlayerAttributes,
  Position,
  PotentialTier,
  Rivalry,
  ScheduledGame,
  SeasonStats,
  SocialPost,
  StoryEvent,
  Team,
} from '../types/game';
import {
  COLLEGES,
  DEFENSIVE_SCHEMES,
  FIRST_NAMES,
  getBaseAttributesForPosition,
  HAIR_COLORS,
  HOMETOWNS,
  LAST_NAMES,
  OFFENSIVE_SCHEMES,
  POTENTIAL_TIERS,
  ROSTER_SLOTS,
  SKIN_TONES,
  TEAM_TEMPLATES,
  calculateOvr,
} from './constants';

let idCounter = 1000;
export function nextId(prefix: string): string {
  idCounter += 1;
  return `${prefix}_${Date.now().toString(36)}_${idCounter}`;
}

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function capitalize(str: string): string {
  return str.charAt(0).toUpperCase() + str.slice(1);
}

export function generateName(): string {
  return `${capitalize(pick(FIRST_NAMES))} ${capitalize(pick(LAST_NAMES))}`;
}

export function createEmptySeasonStats(season: number, teamId: string, teamAbbr: string): SeasonStats {
  return {
    season,
    teamId,
    teamAbbr,
    gamesPlayed: 0,
    completions: 0,
    attempts: 0,
    passYards: 0,
    passTDs: 0,
    interceptions: 0,
    carries: 0,
    rushYards: 0,
    rushTDs: 0,
    receptions: 0,
    recYards: 0,
    recTDs: 0,
    tackles: 0,
    sacks: 0,
    defInts: 0,
    fgMade: 0,
    fgAttempts: 0,
    av: 0,
  };
}

export function randomAppearance(): PlayerAppearance {
  return {
    skinTone: pick(SKIN_TONES),
    hairStyle: pick(['Buzz', 'Fade', 'Locs', 'Flow', 'Clean Shaven']),
    hairColor: pick(HAIR_COLORS),
    facialHair: pick(['None', 'Stubble', 'Goatee', 'Full Beard']),
    visor: pick(['None', 'None', 'Clear', 'Smoke', 'Gold Tint']),
    helmetStyle: pick(['Modern Matte', 'Classic Gloss', 'Carbon Chrome']),
    build: pick(['Lean', 'Athletic', 'Powerhouse']),
  };
}

export function generatePlayer(
  position: Position,
  age: number,
  targetOvr: number,
  season: number,
  teamId: string | null,
  teamAbbr: string,
  potentialTierOverride?: PotentialTier
): Player {
  const attributes = getBaseAttributesForPosition(position, targetOvr);
  const ovr = calculateOvr(position, attributes);
  const tierObj = potentialTierOverride
    ? POTENTIAL_TIERS.find((t) => t.tier === potentialTierOverride) ?? POTENTIAL_TIERS[1]
    : ovr >= 86
      ? POTENTIAL_TIERS[3]
      : ovr >= 79
        ? POTENTIAL_TIERS[2]
        : ovr >= 71
          ? POTENTIAL_TIERS[1]
          : POTENTIAL_TIERS[0];

  const potential = Math.max(
    ovr,
    Math.min(99, Math.round(tierObj.minPot + Math.random() * (tierObj.maxPot - tierObj.minPot)))
  );

  const salaryScale = Math.max(0.9, Math.pow(Math.max(1, ovr - 62) / 12, 2.15) * 2.2);
  const annualSalary = Number(Math.min(48, Math.max(0.95, salaryScale)).toFixed(1));
  const yearsLeft = 1 + Math.floor(Math.random() * 4);

  return {
    id: nextId('plr'),
    name: generateName(),
    position,
    age,
    jerseyNumber: position === 'QB' ? 1 + Math.floor(Math.random() * 19) : 1 + Math.floor(Math.random() * 98),
    college: pick(COLLEGES),
    hometown: pick(HOMETOWNS),
    ovr,
    potential,
    potentialTier: tierObj.tier,
    attributes,
    appearance: randomAppearance(),
    contract: {
      annualSalary,
      yearsLeft,
      signingBonus: Number((annualSalary * 0.35).toFixed(1)),
      guaranteedPct: ovr > 82 ? 70 : 45,
    },
    teamId,
    careerStats: [],
    currentSeasonStats: createEmptySeasonStats(season, teamId ?? 'FA', teamAbbr),
    awards: { mvp: 0, opoy: 0, dpoy: 0, roty: 0, allPro: 0, proBowl: 0, rings: 0 },
    morale: 75 + Math.floor(Math.random() * 18),
    injuryWeeks: 0,
    draftInfo: {
      year: season - Math.max(0, age - 21),
      round: ovr >= 82 ? 1 : ovr >= 74 ? 2 : 3 + Math.floor(Math.random() * 3),
      pick: 1 + Math.floor(Math.random() * 32),
    },
    hofScore: 0,
  };
}

export function generateCoach(role: Coach['role']): Coach {
  const specialties: Record<Coach['role'], string[]> = {
    HC: ['Culture Architect', 'Fourth-Down Tactician', 'Playoff Closer', 'Player Developer'],
    OC: ['Vertical Passing', 'Zone Blocking Guru', 'Red-Zone Schemer', 'QB Whisperer'],
    DC: ['Exotic Pressure', 'Ball-Hawk Secondary', 'Run-Stuff Front', 'Halftime Adjuster'],
    GM: ['Draft Savant', 'Cap Strategist', 'Aggressive Trader', 'Free-Agency Closer'],
  };
  return {
    id: nextId('coach'),
    name: generateName(),
    role,
    age: 37 + Math.floor(Math.random() * 24),
    specialty: pick(specialties[role]),
    offensiveScheme: pick(OFFENSIVE_SCHEMES),
    defensiveScheme: pick(DEFENSIVE_SCHEMES),
    rating: 70 + Math.floor(Math.random() * 24),
    trust: 62 + Math.floor(Math.random() * 18),
    tenureYears: 1 + Math.floor(Math.random() * 6),
    careerWins: 18 + Math.floor(Math.random() * 85),
    careerLosses: 16 + Math.floor(Math.random() * 70),
    rings: Math.random() > 0.78 ? 1 : 0,
  };
}

export function generateDraftClass(
  season: number,
  quality: FranchiseSettings['draftClassQuality'],
  leagueSize: number
): DraftProspect[] {
  const count = leagueSize * 4; // 4 full rounds
  const prospects: DraftProspect[] = [];
  const positionsPool: Position[] = ['QB', 'RB', 'WR', 'WR', 'TE', 'OL', 'OL', 'DL', 'DL', 'LB', 'LB', 'CB', 'CB', 'S', 'K'];
  const qualityOffset = quality === 'Loaded' ? 4 : quality === 'Scarcity' ? -3 : 0;

  const strengthPool = [
    'Elite burst off the snap',
    'High football IQ in pre-snap reads',
    'Rare sideline body control',
    'Relentless motor through the whistle',
    'Smooth hip fluidity in space',
    'Clutch third-down composure',
  ];
  const weaknessPool = [
    'Needs refinement against press coverage',
    'Occasional pad-level inconsistency',
    'Raw footwork under interior pressure',
    'Over-aggressive on play-action fakes',
    'Lean frame needs pro strength program',
  ];

  for (let i = 0; i < count; i++) {
    const pos = positionsPool[i % positionsPool.length];
    const roundBias = Math.floor(i / leagueSize) + 1;
    const baseOvr = 78 - roundBias * 4 + Math.floor(Math.random() * 7) + qualityOffset;
    const attrs = getBaseAttributesForPosition(pos, Math.max(60, Math.min(84, baseOvr)));
    const ovr = calculateOvr(pos, attrs);
    const tierIdx = roundBias === 1 ? (Math.random() > 0.72 ? 3 : 2) : roundBias === 2 ? 1 : 0;
    const tierObj = POTENTIAL_TIERS[tierIdx];
    const potential = Math.max(
      ovr + 2,
      Math.min(99, Math.round(tierObj.minPot + Math.random() * (tierObj.maxPot - tierObj.minPot)))
    );

    const fortyBase = pos === 'WR' || pos === 'CB' ? 4.32 : pos === 'RB' || pos === 'S' ? 4.41 : pos === 'OL' || pos === 'DL' ? 4.92 : 4.62;
    const combine40 = (fortyBase + Math.random() * 0.24).toFixed(2) + 's';

    prospects.push({
      id: nextId('pros'),
      name: generateName(),
      position: pos,
      age: 21 + Math.floor(Math.random() * 2),
      college: pick(COLLEGES),
      ovr,
      potential,
      potentialTier: tierObj.tier,
      combine40,
      benchReps: pos === 'OL' || pos === 'DL' ? 24 + Math.floor(Math.random() * 14) : 12 + Math.floor(Math.random() * 14),
      scoutGrade: (5.8 + (ovr - 62) * 0.08).toFixed(1),
      strengths: [pick(strengthPool), pick(strengthPool)],
      weaknesses: [pick(weaknessPool)],
      projectedRound: Math.min(4, Math.max(1, roundBias)),
      attributes: attrs,
      appearance: randomAppearance(),
    });
  }

  // Sort by scout value descending
  return prospects.sort((a, b) => (b.ovr * 0.65 + b.potential * 0.35) - (a.ovr * 0.65 + a.potential * 0.35));
}

export function generateSchedule(teams: Record<string, Team>, season: number): ScheduledGame[] {
  const teamIds = Object.keys(teams);
  const games: ScheduledGame[] = [];
  const totalWeeks = 14;
  const n = teamIds.length;
  const rotated = [...teamIds];

  for (let week = 1; week <= totalWeeks; week++) {
    const fixed = rotated[0];
    const rest = rotated.slice(1);
    const ordered = [fixed, ...rest];

    for (let i = 0; i < n / 2; i++) {
      const a = ordered[i];
      const b = ordered[n - 1 - i];
      const homeTeamId = (week + i) % 2 === 0 ? a : b;
      const awayTeamId = homeTeamId === a ? b : a;
      games.push({
        id: nextId(`g_s${season}_w${week}`),
        week,
        homeTeamId,
        awayTeamId,
        played: false,
      });
    }

    // Rotate circle
    const last = rotated.pop()!;
    rotated.splice(1, 0, last);
  }

  return games;
}

export interface RookieCreationInput {
  name: string;
  position: Position;
  jerseyNumber: number;
  college: string;
  hometown: string;
  potentialTier: PotentialTier;
  attributes: PlayerAttributes;
  appearance: PlayerAppearance;
  startingTeamId: string;
}

export function initializeLeague(
  rookie: RookieCreationInput,
  settings: FranchiseSettings
): LeagueState {
  const season = 2027;
  const templates = TEAM_TEMPLATES.slice(0, settings.leagueSize);
  const teams: Record<string, Team> = {};
  const players: Record<string, Player> = {};

  for (const tpl of templates) {
    const hc = generateCoach('HC');
    const oc = generateCoach('OC');
    const dc = generateCoach('DC');
    const gm = generateCoach('GM');
    const rosterIds: string[] = [];

    const teamTierOvr = 72 + Math.floor(Math.random() * 9);
    for (const pos of ROSTER_SLOTS) {
      const age = 22 + Math.floor(Math.random() * 10);
      const p = generatePlayer(pos, age, teamTierOvr + Math.floor(Math.random() * 10) - 4, season, tpl.id, tpl.abbr);
      players[p.id] = p;
      rosterIds.push(p.id);
    }

    const draftPicks: DraftPickAsset[] = [];
    for (let yr = season; yr <= season + 2; yr++) {
      for (let rd = 1; rd <= 4; rd++) {
        draftPicks.push({
          id: nextId('pick'),
          year: yr,
          round: rd,
          originalTeamId: tpl.id,
          originalTeamAbbr: tpl.abbr,
        });
      }
    }

    teams[tpl.id] = {
      id: tpl.id,
      city: tpl.city,
      name: tpl.name,
      abbr: tpl.abbr,
      conference: tpl.conference,
      division: tpl.division,
      primaryColor: tpl.primaryColor,
      secondaryColor: tpl.secondaryColor,
      wins: 0,
      losses: 0,
      ties: 0,
      pointsFor: 0,
      pointsAgainst: 0,
      rosterIds,
      coaches: [hc, oc, dc, gm],
      gameplan: {
        offensiveScheme: hc.offensiveScheme,
        defensiveScheme: hc.defensiveScheme,
        tempo: 'Balanced',
        fourthDown: 'Analytics',
        passRate: 54,
        blitzRate: 30,
        doubleCoverStar: false,
      },
      draftPicks,
      championships: Math.floor(Math.random() * 3),
      reputation: 64 + Math.floor(Math.random() * 20),
      fanSupport: 66 + Math.floor(Math.random() * 22),
      chemistry: 72 + Math.floor(Math.random() * 14),
    };
  }

  // Insert User Rookie onto chosen team, replacing the lowest OVR player at that position
  const userTeam = teams[rookie.startingTeamId] ?? Object.values(teams)[0];
  const tierInfo = POTENTIAL_TIERS.find((t) => t.tier === rookie.potentialTier) ?? POTENTIAL_TIERS[1];
  const userOvr = calculateOvr(rookie.position, rookie.attributes);
  const userPot = Math.max(userOvr + 4, Math.round((tierInfo.minPot + tierInfo.maxPot) / 2));

  const rookieContractSalary =
    rookie.potentialTier === 'Generational Phenom'
      ? 9.4
      : rookie.potentialTier === 'First-Round Caliber'
        ? 5.2
        : rookie.potentialTier === 'High-Ceiling Sleeper'
          ? 2.1
          : 1.1;

  const userPlayer: Player = {
    id: nextId('user'),
    name: rookie.name.trim() || 'Alex Mercer',
    position: rookie.position,
    age: 21,
    jerseyNumber: rookie.jerseyNumber,
    college: rookie.college,
    hometown: rookie.hometown,
    ovr: userOvr,
    potential: userPot,
    potentialTier: rookie.potentialTier,
    attributes: rookie.attributes,
    appearance: rookie.appearance,
    contract: {
      annualSalary: rookieContractSalary,
      yearsLeft: 4,
      signingBonus: Number((rookieContractSalary * 0.4).toFixed(1)),
      guaranteedPct: rookie.potentialTier === 'Generational Phenom' ? 95 : 55,
    },
    teamId: userTeam.id,
    careerStats: [],
    currentSeasonStats: createEmptySeasonStats(season, userTeam.id, userTeam.abbr),
    awards: { mvp: 0, opoy: 0, dpoy: 0, roty: 0, allPro: 0, proBowl: 0, rings: 0 },
    morale: 86,
    injuryWeeks: 0,
    draftInfo: {
      year: season,
      round:
        rookie.potentialTier === 'Generational Phenom'
          ? 1
          : rookie.potentialTier === 'First-Round Caliber'
            ? 1
            : rookie.potentialTier === 'High-Ceiling Sleeper'
              ? 2
              : 4,
      pick:
        rookie.potentialTier === 'Generational Phenom'
          ? 3
          : rookie.potentialTier === 'First-Round Caliber'
            ? 14
            : rookie.potentialTier === 'High-Ceiling Sleeper'
              ? 46
              : 118,
    },
    isUserCreated: true,
    hofScore: 0,
  };

  // Replace lowest-rated backup at same position on userTeam
  const samePosIds = userTeam.rosterIds
    .filter((id) => players[id]?.position === rookie.position)
    .sort((a, b) => (players[a]?.ovr ?? 0) - (players[b]?.ovr ?? 0));
  if (samePosIds.length > 0) {
    const cutId = samePosIds[0];
    userTeam.rosterIds = userTeam.rosterIds.filter((id) => id !== cutId);
    delete players[cutId];
  }
  players[userPlayer.id] = userPlayer;
  userTeam.rosterIds.unshift(userPlayer.id);

  // Build Division Rivalries
  const rivalries: Rivalry[] = [];
  const divisionPairs: [string, string, string][] = [];
  const teamList = Object.values(teams);
  for (let i = 0; i < teamList.length; i++) {
    for (let j = i + 1; j < teamList.length; j++) {
      const tA = teamList[i];
      const tB = teamList[j];
      if (tA.conference === tB.conference && tA.division === tB.division && (tA.id === userTeam.id || tB.id === userTeam.id || Math.random() > 0.6)) {
        divisionPairs.push([tA.id, tB.id, `${tA.city}–${tB.city} Clash`]);
      }
    }
  }
  divisionPairs.slice(0, 10).forEach(([aId, bId, label]) => {
    rivalries.push({
      id: nextId('riv'),
      teamAId: aId,
      teamBId: bId,
      name: label,
      intensity: aId === userTeam.id || bId === userTeam.id ? 64 : 50 + Math.floor(Math.random() * 25),
      aWins: 3 + Math.floor(Math.random() * 6),
      bWins: 3 + Math.floor(Math.random() * 6),
      lastSpark: 'Preseason division power rankings sparked heated locker room chatter.',
    });
  });

  const schedule = generateSchedule(teams, season);
  const draftClass = generateDraftClass(season + 1, settings.draftClassQuality, settings.leagueSize);

  const initialStory: StoryEvent = {
    id: nextId('story'),
    week: 1,
    season,
    category: 'MEDIA',
    title: 'Introductory Rookie Press Conference',
    source: `${userTeam.city} Media Auditorium`,
    description: `Cameras flash as ${userPlayer.name} steps to the podium wearing #${userPlayer.jerseyNumber} for the ${userTeam.city} ${userTeam.name}. A beat writer asks how a ${userPlayer.potentialTier.toLowerCase()} plans to handle Week 1 pressure in ${userTeam.coaches[0].name}'s ${userTeam.gameplan.offensiveScheme} system.`,
    choices: [
      {
        id: 'humble_grind',
        label: 'Promise relentless film study and earn every snap',
        impactSummary: '+8 Coach Trust · +5 Chemistry · +3 Awareness',
        outcomeText: 'Coach nods approvingly from the side stage. Veterans appreciate a rookie respecting the locker room.',
        socialReaction: {
          authorName: 'Derrick Vance',
          handle: '@VanceBeatWriter',
          role: 'Beat Writer',
          content: `${userPlayer.name} said all the right things at the podium today. Zero ego, pure playbook focus. ${userTeam.abbr} staff is thrilled.`,
          sentiment: 'positive',
        },
        effects: { coachTrust: 8, chemistry: 5, fanSupport: 3, ovrBoost: 1 },
      },
      {
        id: 'bold_guarantee',
        label: 'Declare the division runs through your locker room now',
        impactSummary: '+10 Fan Hype · +12 Rivalry Heat · -4 Coach Trust',
        outcomeText: 'The room erupts. Division rivals clip the soundbite within minutes and pin it to their bulletin boards.',
        socialReaction: {
          authorName: 'Gridiron Pulse',
          handle: '@GridironPulse',
          role: 'League Insider',
          content: `WHOA: Rookie ${userPlayer.name} just put the entire ${userTeam.conference} ${userTeam.division} on notice before taking a single pro snap.`,
          sentiment: 'heated',
        },
        effects: { fanSupport: 10, teamRep: 5, rivalryHeat: 12, coachTrust: -4 },
      },
      {
        id: 'sponsor_brand',
        label: 'Shout out hometown roots and announce youth camp deal',
        impactSummary: '+6 Team Reputation · +$1.2M Endorsement · +4 Fan Support',
        outcomeText: 'Local businesses and community leaders rally around your arrival, boosting franchise optics immediately.',
        socialReaction: {
          authorName: 'Maya Lin-Park',
          handle: '@MayaOnTurf',
          role: 'Analyst',
          content: `Smart off-field move by ${userPlayer.name}. Already building a legacy in ${userTeam.city} before Week 1 kickoff.`,
          sentiment: 'positive',
        },
        effects: { teamRep: 6, fanSupport: 4, careerEarnings: 1.2 },
      },
    ],
  };

  const initialPosts: SocialPost[] = [
    {
      id: nextId('post'),
      week: 1,
      season,
      authorName: 'League Wire',
      handle: '@GridironWire27',
      role: 'League Insider',
      content: `Training camp wraps across all ${settings.leagueSize} franchises. Eyes locked on #${userPlayer.jerseyNumber} ${userPlayer.name} (${userPlayer.position}, ${userPlayer.ovr} OVR) making an immediate push in ${userTeam.city}.`,
      likes: 1840,
      reposts: 412,
      sentiment: 'positive',
      isUserMention: true,
    },
    {
      id: nextId('post'),
      week: 1,
      season,
      authorName: `${userTeam.city} Faithful`,
      handle: `@${userTeam.abbr}Nation`,
      role: 'Fan Account',
      content: `New ${userTeam.gameplan.offensiveScheme} wrinkles looked sharp in camp. If ${userPlayer.name} clicks with Coach ${userTeam.coaches[0].name.split(' ')[1]}, this offense is dangerous.`,
      likes: 920,
      reposts: 144,
      sentiment: 'neutral',
      isUserMention: true,
    },
  ];

  return {
    initialized: true,
    season,
    week: 1,
    phase: 'REGULAR_SEASON',
    userPlayerId: userPlayer.id,
    userTeamId: userTeam.id,
    careerEarnings: userPlayer.contract.signingBonus,
    fanFollowing: rookie.potentialTier === 'Generational Phenom' ? 185 : rookie.potentialTier === 'First-Round Caliber' ? 92 : 34,
    leagueReputation: 58,
    teams,
    players,
    schedule,
    rivalries,
    storyEvents: [initialStory],
    socialFeed: initialPosts,
    draftClass,
    draftOrder: Object.keys(teams),
    currentDraftPickIndex: 0,
    contractOffers: [],
    history: [],
    settings,
    activeLiveGame: null,
  };
}
