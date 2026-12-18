import {
  ContractOffer,
  DraftPickAsset,
  DraftProspect,
  LeagueState,
  LiveGameState,
  PlayEvent,
  Player,
  Position,
  ScheduledGame,
  SeasonHistoryEntry,
  SocialPost,
  StoryEvent,
  Team,
} from '../types/game';
import { calculateOvr, DEFAULT_SETTINGS } from './constants';
import {
  createEmptySeasonStats,
  generateCoach,
  generateDraftClass,
  generatePlayer,
  generateSchedule,
  nextId,
} from './generator';

export function getTeamCapUsed(team: Team, players: Record<string, Player>): number {
  return Number(
    team.rosterIds.reduce((sum, id) => sum + (players[id]?.contract.annualSalary ?? 0), 0).toFixed(1)
  );
}

export function getTeamRatings(team: Team, players: Record<string, Player>): {
  off: number;
  def: number;
  ovr: number;
} {
  const roster = team.rosterIds.map((id) => players[id]).filter((p): p is Player => Boolean(p && p.injuryWeeks === 0));
  const offPos: Position[] = ['QB', 'RB', 'WR', 'TE', 'OL'];
  const defPos: Position[] = ['DL', 'LB', 'CB', 'S'];

  const offPlayers = roster.filter((p) => offPos.includes(p.position)).sort((a, b) => b.ovr - a.ovr).slice(0, 10);
  const defPlayers = roster.filter((p) => defPos.includes(p.position)).sort((a, b) => b.ovr - a.ovr).slice(0, 9);

  const off = offPlayers.length ? Math.round(offPlayers.reduce((s, p) => s + p.ovr, 0) / offPlayers.length) : 72;
  const def = defPlayers.length ? Math.round(defPlayers.reduce((s, p) => s + p.ovr, 0) / defPlayers.length) : 72;
  const coachBonus = Math.round(((team.coaches[0]?.rating ?? 75) - 75) * 0.15 + (team.chemistry - 75) * 0.08);
  return {
    off: Math.min(99, Math.max(55, off + coachBonus)),
    def: Math.min(99, Math.max(55, def + coachBonus)),
    ovr: Math.min(99, Math.max(55, Math.round((off + def) / 2 + coachBonus))),
  };
}

function formatClock(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

function pickStarter(team: Team, players: Record<string, Player>, pos: Position, index = 0): Player | undefined {
  const list = team.rosterIds
    .map((id) => players[id])
    .filter((p): p is Player => Boolean(p && p.position === pos && p.injuryWeeks === 0))
    .sort((a, b) => {
      if (a.isUserCreated && !b.isUserCreated && a.ovr >= b.ovr - 5) return -1;
      if (b.isUserCreated && !a.isUserCreated && b.ovr >= a.ovr - 5) return 1;
      return b.ovr - a.ovr;
    });
  return list[index] ?? list[0] ?? team.rosterIds.map((id) => players[id]).find((p) => p?.position === pos);
}

export function initLiveGame(state: LeagueState, game: ScheduledGame): LiveGameState {
  const firstPossession = Math.random() > 0.5 ? game.homeTeamId : game.awayTeamId;
  const qtrSeconds = state.settings.quarterMinutes * 60;
  return {
    gameId: game.id,
    week: game.week,
    homeTeamId: game.homeTeamId,
    awayTeamId: game.awayTeamId,
    quarter: 1,
    clockSeconds: qtrSeconds,
    possessionTeamId: firstPossession,
    yardLine: 25,
    down: 1,
    yardsToGo: 10,
    homeScore: 0,
    awayScore: 0,
    plays: [
      {
        id: nextId('play'),
        quarter: 1,
        clock: formatClock(qtrSeconds),
        down: 1,
        yardsToGo: 10,
        yardLine: 25,
        possessionTeamId: firstPossession,
        type: 'KICKOFF',
        description: `Opening kickoff returned to the 25-yard line by ${state.teams[firstPossession].abbr}.`,
        yardsGained: 0,
        isScore: false,
        isTurnover: false,
        homeScore: 0,
        awayScore: 0,
        winProbHome: 50,
      },
    ],
    boxScore: {},
    isFinished: false,
    tacticalFocus: 'Balanced',
  };
}

function addBoxStat(
  box: Record<string, Partial<Record<keyof Player['currentSeasonStats'], number>>>,
  playerId: string | undefined,
  stat: keyof Player['currentSeasonStats'],
  val: number
) {
  if (!playerId) return;
  if (!box[playerId]) box[playerId] = {};
  box[playerId][stat] = (box[playerId][stat] ?? 0) + val;
}

export function simulateNextPlay(state: LeagueState, live: LiveGameState): LiveGameState {
  if (live.isFinished) return live;

  const qtrSeconds = state.settings.quarterMinutes * 60;
  const next: LiveGameState = {
    ...live,
    plays: [...live.plays],
    boxScore: { ...live.boxScore },
  };
  const box = next.boxScore as Record<string, Record<string, number>>;

  const offTeam = state.teams[next.possessionTeamId];
  const defTeamId = next.possessionTeamId === next.homeTeamId ? next.awayTeamId : next.homeTeamId;
  const defTeam = state.teams[defTeamId];

  const offRatings = getTeamRatings(offTeam, state.players);
  const defRatings = getTeamRatings(defTeam, state.players);

  const qb = pickStarter(offTeam, state.players, 'QB');
  const rb = pickStarter(offTeam, state.players, 'RB');
  const wr1 = pickStarter(offTeam, state.players, 'WR', 0);
  const wr2 = pickStarter(offTeam, state.players, 'WR', 1);
  const te = pickStarter(offTeam, state.players, 'TE');
  const k = pickStarter(offTeam, state.players, 'K');
  const dl = pickStarter(defTeam, state.players, 'DL');
  const lb = pickStarter(defTeam, state.players, 'LB');
  const cb = pickStarter(defTeam, state.players, 'CB');

  const isUserOffense = offTeam.id === state.userTeamId;
  const isUserDefense = defTeam.id === state.userTeamId;

  // Tactical adjustments
  let passBias = offTeam.gameplan.passRate / 100;
  let bigPlayBonus = 0;
  let turnoverRisk = 0.025;
  let defPassStop = 0;

  if (isUserOffense) {
    if (next.tacticalFocus === 'Aggressive Pass') {
      passBias = Math.min(0.85, passBias + 0.22);
      bigPlayBonus += 2.5;
      turnoverRisk += 0.015;
    } else if (next.tacticalFocus === 'Ground & Pound') {
      passBias = Math.max(0.2, passBias - 0.22);
      turnoverRisk -= 0.008;
    }
  }
  if (isUserDefense) {
    if (next.tacticalFocus === 'All-Out Blitz') {
      bigPlayBonus += 1.5;
      defPassStop += 2;
    } else if (next.tacticalFocus === 'Prevent Shell') {
      defPassStop += 3;
      bigPlayBonus -= 2;
    }
  }

  // Scheme synergy
  if (offTeam.gameplan.offensiveScheme === 'Air Raid') passBias += 0.1;
  if (offTeam.gameplan.offensiveScheme === 'Smashmouth Run') passBias -= 0.12;

  const tempoDrain =
    offTeam.gameplan.tempo === 'No-Huddle' ? 18 : offTeam.gameplan.tempo === 'Chew Clock' ? 38 : 27;

  // 4th down decision
  if (next.down === 4) {
    const distToEndzone = 100 - next.yardLine;
    const goForIt =
      (offTeam.gameplan.fourthDown === 'Aggressive' && next.yardsToGo <= 5) ||
      (offTeam.gameplan.fourthDown === 'Analytics' && next.yardsToGo <= 2 && next.yardLine >= 45) ||
      (next.quarter === 4 && next.clockSeconds < 240 && ((offTeam.id === next.homeTeamId && next.homeScore < next.awayScore) || (offTeam.id === next.awayTeamId && next.awayScore < next.homeScore)));

    if (!goForIt) {
      if (distToEndzone <= 40) {
        // Field Goal Attempt
        const fgDist = distToEndzone + 17;
        const kickSkill = k?.attributes.kicking ?? 75;
        const successProb = Math.max(0.35, Math.min(0.96, (kickSkill / 100) - Math.max(0, fgDist - 35) * 0.015));
        const made = Math.random() < successProb;
        addBoxStat(box, k?.id, 'fgAttempts', 1);
        if (made) {
          addBoxStat(box, k?.id, 'fgMade', 1);
          if (offTeam.id === next.homeTeamId) next.homeScore += 3;
          else next.awayScore += 3;
        }
        const desc = made
          ? `${k?.name ?? 'Kicker'} drills a ${fgDist}-yard field goal! (+3 ${offTeam.abbr})`
          : `${k?.name ?? 'Kicker'} pushes a ${fgDist}-yard field goal wide right.`;
        next.possessionTeamId = defTeam.id;
        next.yardLine = made ? 25 : Math.max(20, 100 - next.yardLine);
        next.down = 1;
        next.yardsToGo = 10;
        next.clockSeconds = Math.max(0, next.clockSeconds - 8);
        next.plays.unshift(makePlayEvent(next, 'FG', desc, 0, made, false));
        return checkClockAdvance(next, qtrSeconds);
      } else {
        // Punt
        const puntYds = 38 + Math.floor(Math.random() * 14);
        const newSpot = Math.max(15, 100 - (next.yardLine + puntYds));
        const desc = `${offTeam.abbr} punts ${puntYds} yards; ${defTeam.abbr} takes over at their own ${newSpot}.`;
        next.possessionTeamId = defTeam.id;
        next.yardLine = newSpot;
        next.down = 1;
        next.yardsToGo = 10;
        next.clockSeconds = Math.max(0, next.clockSeconds - 10);
        next.plays.unshift(makePlayEvent(next, 'PUNT', desc, puntYds, false, false));
        return checkClockAdvance(next, qtrSeconds);
      }
    }
  }

  // Run or Pass
  const isPass = Math.random() < passBias;
  const ratingDiff = (offRatings.off - defRatings.def - defPassStop) * 0.14;
  next.clockSeconds = Math.max(0, next.clockSeconds - (isPass ? tempoDrain - 4 : tempoDrain + 4));

  let playType: PlayEvent['type'] = isPass ? 'PASS' : 'RUSH';
  let yardsGained = 0;
  let isTurnover = false;
  let isScore = false;
  let desc = '';

  if (isPass) {
    const targetPool = [wr1, wr2, te, rb].filter((p): p is Player => Boolean(p));
    const target = targetPool[Math.floor(Math.random() * targetPool.length)] ?? wr1;
    const sackProb = Math.max(0.03, 0.065 + (defTeam.gameplan.blitzRate / 100) * 0.05 - ratingDiff * 0.008);

    if (Math.random() < sackProb) {
      yardsGained = -(4 + Math.floor(Math.random() * 6));
      const tackler = Math.random() > 0.45 ? dl : lb;
      addBoxStat(box, tackler?.id, 'sacks', 1);
      addBoxStat(box, tackler?.id, 'tackles', 1);
      desc = `${tackler?.name ?? 'Pass rush'} breaks through to sack ${qb?.name ?? 'QB'} for ${yardsGained} yards.`;
    } else {
      addBoxStat(box, qb?.id, 'attempts', 1);
      const compProb = Math.max(
        0.44,
        Math.min(0.8, 0.61 + ((qb?.attributes.throwAccuracy ?? 75) - 75) * 0.004 + ratingDiff * 0.015)
      );

      if (Math.random() < turnoverRisk) {
        isTurnover = true;
        playType = 'TURNOVER';
        addBoxStat(box, qb?.id, 'interceptions', 1);
        const interceptor = Math.random() > 0.35 ? cb : lb;
        addBoxStat(box, interceptor?.id, 'defInts', 1);
        desc = `INTERCEPTED! ${interceptor?.name ?? 'Defender'} jumps ${target?.name ?? 'receiver'}'s route and picks off ${qb?.name ?? 'QB'}!`;
      } else if (Math.random() < compProb) {
        const explosive = Math.random() < 0.16 + bigPlayBonus * 0.02;
        yardsGained = explosive
          ? 16 + Math.floor(Math.random() * 28)
          : 3 + Math.floor(Math.random() * 11 + ratingDiff);
        yardsGained = Math.max(1, Math.min(100 - next.yardLine, yardsGained));

        addBoxStat(box, qb?.id, 'completions', 1);
        addBoxStat(box, qb?.id, 'passYards', yardsGained);
        addBoxStat(box, target?.id, 'receptions', 1);
        addBoxStat(box, target?.id, 'recYards', yardsGained);
        addBoxStat(box, cb?.id, 'tackles', 1);

        if (next.yardLine + yardsGained >= 100) {
          isScore = true;
          playType = 'TD';
          addBoxStat(box, qb?.id, 'passTDs', 1);
          addBoxStat(box, target?.id, 'recTDs', 1);
          if (offTeam.id === next.homeTeamId) next.homeScore += 7;
          else next.awayScore += 7;
          desc = `TOUCHDOWN ${offTeam.abbr}! ${qb?.name ?? 'QB'} fires a ${yardsGained}-yard strike to ${target?.name ?? 'WR'} in the end zone!`;
        } else {
          desc = `${qb?.name ?? 'QB'} connects with ${target?.name ?? 'WR'} for ${yardsGained} yards.`;
        }
      } else {
        yardsGained = 0;
        desc = `${qb?.name ?? 'QB'}'s pass intended for ${target?.name ?? 'WR'} falls incomplete.`;
      }
    }
  } else {
    // Rush play
    const runner = qb && Math.random() < 0.12 && (qb.attributes.speed ?? 65) > 78 ? qb : rb;
    addBoxStat(box, runner?.id, 'carries', 1);
    if (Math.random() < turnoverRisk * 0.45) {
      isTurnover = true;
      playType = 'TURNOVER';
      addBoxStat(box, lb?.id, 'tackles', 1);
      desc = `FUMBLE! ${lb?.name ?? 'Linebacker'} jars the ball loose from ${runner?.name ?? 'RB'}, recovered by ${defTeam.abbr}!`;
    } else {
      const breakaway = Math.random() < 0.1 + ((runner?.attributes.speed ?? 75) - 75) * 0.004;
      yardsGained = breakaway
        ? 14 + Math.floor(Math.random() * 24)
        : Math.max(-2, Math.floor(Math.random() * 7 + ratingDiff * 0.7));
      yardsGained = Math.min(100 - next.yardLine, yardsGained);

      addBoxStat(box, runner?.id, 'rushYards', yardsGained);
      addBoxStat(box, Math.random() > 0.5 ? lb?.id : dl?.id, 'tackles', 1);

      if (next.yardLine + yardsGained >= 100) {
        isScore = true;
        playType = 'TD';
        addBoxStat(box, runner?.id, 'rushTDs', 1);
        if (offTeam.id === next.homeTeamId) next.homeScore += 7;
        else next.awayScore += 7;
        desc = `TOUCHDOWN ${offTeam.abbr}! ${runner?.name ?? 'RB'} bursts through the seam for a ${yardsGained}-yard score!`;
      } else {
        desc = `${runner?.name ?? 'RB'} takes the handoff for ${yardsGained} yard${yardsGained === 1 ? '' : 's'}.`;
      }
    }
  }

  // Update field position / possession
  if (isScore) {
    next.plays.unshift(makePlayEvent(next, playType, desc, yardsGained, true, false));
    next.possessionTeamId = defTeam.id;
    next.yardLine = 25;
    next.down = 1;
    next.yardsToGo = 10;
  } else if (isTurnover) {
    next.plays.unshift(makePlayEvent(next, 'TURNOVER', desc, 0, false, true));
    next.possessionTeamId = defTeam.id;
    next.yardLine = Math.max(15, 100 - next.yardLine);
    next.down = 1;
    next.yardsToGo = 10;
  } else {
    next.yardLine = Math.max(1, Math.min(99, next.yardLine + yardsGained));
    if (yardsGained >= next.yardsToGo) {
      next.down = 1;
      next.yardsToGo = Math.min(10, 100 - next.yardLine);
    } else {
      next.down += 1;
      next.yardsToGo = Math.max(1, next.yardsToGo - yardsGained);
      if (next.down > 4) {
        // Turnover on downs
        next.plays.unshift(makePlayEvent(next, playType, `${desc} Turnover on downs!`, yardsGained, false, true));
        next.possessionTeamId = defTeam.id;
        next.yardLine = Math.max(15, 100 - next.yardLine);
        next.down = 1;
        next.yardsToGo = 10;
        return checkClockAdvance(next, qtrSeconds);
      }
    }
    next.plays.unshift(makePlayEvent(next, playType, desc, yardsGained, false, false));
  }

  return checkClockAdvance(next, qtrSeconds);
}

function makePlayEvent(
  live: LiveGameState,
  type: PlayEvent['type'],
  description: string,
  yardsGained: number,
  isScore: boolean,
  isTurnover: boolean
): PlayEvent {
  const scoreDiff = live.homeScore - live.awayScore;
  const timeRemainingPct = Math.max(0.05, (4 - live.quarter + live.clockSeconds / 720) / 4);
  const winProbHome = Math.max(
    4,
    Math.min(96, Math.round(50 + scoreDiff * (2.6 / timeRemainingPct)))
  );

  return {
    id: nextId('play'),
    quarter: live.quarter,
    clock: formatClock(live.clockSeconds),
    down: live.down,
    yardsToGo: live.yardsToGo,
    yardLine: live.yardLine,
    possessionTeamId: live.possessionTeamId,
    type,
    description,
    yardsGained,
    isScore,
    isTurnover,
    homeScore: live.homeScore,
    awayScore: live.awayScore,
    winProbHome,
  };
}

function checkClockAdvance(live: LiveGameState, qtrSeconds: number): LiveGameState {
  if (live.clockSeconds <= 0) {
    if (live.quarter < 4) {
      live.quarter += 1;
      live.clockSeconds = qtrSeconds;
      if (live.quarter === 3) {
        // Second half kickoff
        live.possessionTeamId =
          live.possessionTeamId === live.homeTeamId ? live.awayTeamId : live.homeTeamId;
        live.yardLine = 25;
        live.down = 1;
        live.yardsToGo = 10;
        live.plays.unshift(
          makePlayEvent(live, 'KICKOFF', 'Second half kickoff — fresh drive starts at the 25.', 0, false, false)
        );
      }
    } else {
      // Overtime sudden/mini resolution if tied
      if (live.homeScore === live.awayScore) {
        if (Math.random() > 0.5) live.homeScore += 3;
        else live.awayScore += 3;
        live.plays.unshift(
          makePlayEvent(
            live,
            'FG',
            `Overtime walk-off field goal! Final: ${live.homeScore}–${live.awayScore}.`,
            0,
            true,
            false
          )
        );
      }
      live.isFinished = true;
    }
  }
  return live;
}

export function simQuickGame(state: LeagueState, game: ScheduledGame): LiveGameState {
  let live = initLiveGame(state, game);
  let safety = 0;
  while (!live.isFinished && safety < 220) {
    live = simulateNextPlay(state, live);
    safety += 1;
  }
  if (!live.isFinished) {
    live.isFinished = true;
  }
  return live;
}

export function applyCompletedGameToState(state: LeagueState, gameId: string, live: LiveGameState): LeagueState {
  const teams = { ...state.teams };
  const players = { ...state.players };
  const schedule = state.schedule.map((g) => {
    if (g.id !== gameId) return g;
    return {
      ...g,
      played: true,
      homeScore: live.homeScore,
      awayScore: live.awayScore,
    };
  });

  const home = { ...teams[live.homeTeamId] };
  const away = { ...teams[live.awayTeamId] };
  const isPlayoff = schedule.find((g) => g.id === gameId)?.isPlayoff;

  if (!isPlayoff) {
    home.pointsFor += live.homeScore;
    home.pointsAgainst += live.awayScore;
    away.pointsFor += live.awayScore;
    away.pointsAgainst += live.homeScore;

    if (live.homeScore > live.awayScore) {
      home.wins += 1;
      away.losses += 1;
    } else if (live.awayScore > live.homeScore) {
      away.wins += 1;
      home.losses += 1;
    } else {
      home.ties += 1;
      away.ties += 1;
    }
  }

  // Update coach records
  home.coaches = home.coaches.map((c) => ({
    ...c,
    careerWins: c.careerWins + (live.homeScore > live.awayScore ? 1 : 0),
    careerLosses: c.careerLosses + (live.awayScore > live.homeScore ? 1 : 0),
  }));
  away.coaches = away.coaches.map((c) => ({
    ...c,
    careerWins: c.careerWins + (live.awayScore > live.homeScore ? 1 : 0),
    careerLosses: c.careerLosses + (live.homeScore > live.awayScore ? 1 : 0),
  }));

  teams[home.id] = home;
  teams[away.id] = away;

  // Apply boxScore stats to players
  for (const teamId of [home.id, away.id]) {
    for (const pid of teams[teamId].rosterIds) {
      const p = players[pid];
      if (!p) continue;
      const stats = { ...p.currentSeasonStats };
      if (p.injuryWeeks === 0) {
        stats.gamesPlayed += 1;
        const delta = live.boxScore[pid];
        if (delta) {
          stats.completions += delta.completions ?? 0;
          stats.attempts += delta.attempts ?? 0;
          stats.passYards += delta.passYards ?? 0;
          stats.passTDs += delta.passTDs ?? 0;
          stats.interceptions += delta.interceptions ?? 0;
          stats.carries += delta.carries ?? 0;
          stats.rushYards += delta.rushYards ?? 0;
          stats.rushTDs += delta.rushTDs ?? 0;
          stats.receptions += delta.receptions ?? 0;
          stats.recYards += delta.recYards ?? 0;
          stats.recTDs += delta.recTDs ?? 0;
          stats.tackles += delta.tackles ?? 0;
          stats.sacks += delta.sacks ?? 0;
          stats.defInts += delta.defInts ?? 0;
          stats.fgMade += delta.fgMade ?? 0;
          stats.fgAttempts += delta.fgAttempts ?? 0;
        }
        stats.av = Math.round(
          (stats.passYards / 280 +
            stats.passTDs * 1.4 +
            stats.rushYards / 110 +
            stats.rushTDs * 1.5 +
            stats.recYards / 120 +
            stats.recTDs * 1.5 +
            stats.tackles / 12 +
            stats.sacks * 1.4 +
            stats.defInts * 2.2 +
            stats.fgMade * 0.5) *
            1.1
        );
      }
      players[pid] = { ...p, currentSeasonStats: stats };
    }
  }

  // Update rivalry if one exists
  const rivalries = state.rivalries.map((riv) => {
    const match =
      (riv.teamAId === home.id && riv.teamBId === away.id) ||
      (riv.teamAId === away.id && riv.teamBId === home.id);
    if (!match) return riv;
    const homeWon = live.homeScore > live.awayScore;
    const aWon = riv.teamAId === home.id ? homeWon : !homeWon;
    return {
      ...riv,
      intensity: Math.min(100, riv.intensity + 6),
      aWins: riv.aWins + (aWon ? 1 : 0),
      bWins: riv.bWins + (aWon ? 0 : 1),
      lastSpark: `${home.abbr} ${live.homeScore} – ${away.abbr} ${live.awayScore} in Week ${live.week}`,
    };
  });

  return {
    ...state,
    teams,
    players,
    schedule,
    rivalries,
    activeLiveGame: null,
  };
}

export function generateWeeklyStoryAndSocial(state: LeagueState, userGameLive: LiveGameState | null): {
  story: StoryEvent | null;
  posts: SocialPost[];
} {
  const user = state.players[state.userPlayerId];
  const userTeam = state.teams[state.userTeamId];
  const posts: SocialPost[] = [];

  if (userGameLive) {
    const userWon =
      (userGameLive.homeTeamId === userTeam.id && userGameLive.homeScore > userGameLive.awayScore) ||
      (userGameLive.awayTeamId === userTeam.id && userGameLive.awayScore > userGameLive.homeScore);
    const oppId = userGameLive.homeTeamId === userTeam.id ? userGameLive.awayTeamId : userGameLive.homeTeamId;
    const opp = state.teams[oppId];
    const box = userGameLive.boxScore[user.id] ?? {};
    const statLine =
      user.position === 'QB'
        ? `${box.passYards ?? 0} yds, ${box.passTDs ?? 0} TD`
        : user.position === 'RB'
          ? `${box.rushYards ?? 0} rush yds, ${box.rushTDs ?? 0} TD`
          : user.position === 'WR' || user.position === 'TE'
            ? `${box.receptions ?? 0} rec, ${box.recYards ?? 0} yds`
            : `${box.tackles ?? 0} tkl, ${box.sacks ?? 0} sck`;

    posts.push({
      id: nextId('post'),
      week: state.week,
      season: state.season,
      authorName: userWon ? 'League Wire' : 'Pro Football Pulse',
      handle: userWon ? '@GridironWire27' : '@ProPulseHQ',
      role: 'League Insider',
      content: `FINAL: ${userTeam.abbr} ${userWon ? 'defeats' : 'falls to'} ${opp.abbr} (${userGameLive.homeScore}–${userGameLive.awayScore}). #${user.jerseyNumber} ${user.name} posted ${statLine}.`,
      likes: 1200 + Math.floor(Math.random() * 2400),
      reposts: 210 + Math.floor(Math.random() * 550),
      sentiment: userWon ? 'positive' : 'negative',
      isUserMention: true,
    });
  }

  // Generate dynamic story event every 2 weeks (or on key weeks)
  const storyTemplates: Array<() => StoryEvent> = [
    () => ({
      id: nextId('story'),
      week: state.week + 1,
      season: state.season,
      category: 'COACH',
      title: 'Late-Night Film Session With the Coordinator',
      source: `${userTeam.city} Facility`,
      description: `Coach ${userTeam.coaches[1].name} pulls you aside after practice to propose tailoring three red-zone concepts specifically around your strengths—if you stay an extra hour each night.`,
      choices: [
        {
          id: 'commit_film',
          label: 'Lock in for extra film and master the new package',
          impactSummary: '+7 Coach Trust · +1 OVR · +4 Awareness',
          outcomeText: 'Your command of the huddle jumps noticeably during walkthroughs.',
          socialReaction: {
            authorName: 'Derrick Vance',
            handle: '@VanceBeatWriter',
            role: 'Beat Writer',
            content: `Sources say ${user.name} was the last player leaving ${userTeam.abbr}'s facility all week. Coaches are expanding the playbook.`,
            sentiment: 'positive',
          },
          effects: { coachTrust: 7, ovrBoost: 1, chemistry: 3 },
        },
        {
          id: 'prioritize_recovery',
          label: 'Protect your legs and stick to recovery protocol',
          impactSummary: '+5 Morale · -2 Coach Trust · Zero Fatigue',
          outcomeText: 'You stay fresh for Sunday, though the staff questions your urgency.',
          socialReaction: {
            authorName: 'Locker Room Radio',
            handle: '@TurfTalkShow',
            role: 'Analyst',
            content: `Smart long-season pacing by ${user.name}, keeping durability top priority.`,
            sentiment: 'neutral',
          },
          effects: { morale: 5, coachTrust: -2 },
        },
      ],
    }),
    () => ({
      id: nextId('story'),
      week: state.week + 1,
      season: state.season,
      category: 'OFF_FIELD',
      title: 'National Endorsement & Charity Gala',
      source: 'Apex Apparel Partners',
      description: `A national athletic brand offers a feature commercial shoot this Thursday—right before a tough division matchup. Your agent pushes hard for the exposure.`,
      choices: [
        {
          id: 'take_deal',
          label: 'Film the national spot and host a youth clinic',
          impactSummary: '+$2.4M Earnings · +8 Fan Support · -3 Coach Trust',
          outcomeText: 'Your face hits billboards nationwide, though Coach grumbles about midweek distractions.',
          socialReaction: {
            authorName: `${userTeam.city} Faithful`,
            handle: `@${userTeam.abbr}Nation`,
            role: 'Fan Account',
            content: `${user.name} commercial already trending! Love seeing ${userTeam.abbr} stars go mainstream.`,
            sentiment: 'positive',
          },
          effects: { careerEarnings: 2.4, fanSupport: 8, teamRep: 4, coachTrust: -3 },
        },
        {
          id: 'decline_focus',
          label: 'Decline the shoot until the offseason',
          impactSummary: '+6 Coach Trust · +5 Locker Room Chemistry',
          outcomeText: 'Teammates respect your all-business focus heading into Sunday.',
          socialReaction: {
            authorName: 'Veteran Captain',
            handle: '@GridironVet',
            role: 'Teammate',
            content: `Nothing but respect for ${user.name}. Turned down Hollywood money to grind with the squad.`,
            sentiment: 'positive',
          },
          effects: { coachTrust: 6, chemistry: 5, morale: 2 },
        },
      ],
    }),
    () => ({
      id: nextId('story'),
      week: state.week + 1,
      season: state.season,
      category: 'RIVALRY',
      title: 'Sideline Mic Catches Division Trash Talk',
      source: 'League Broadcast Network',
      description: `An opposing star defender told reporters your ${userTeam.gameplan.offensiveScheme} attack is "predictable and soft." Reporters shove microphones in your face at your locker.`,
      choices: [
        {
          id: 'fire_back',
          label: '"Check the scoreboard Sunday—we’re hunting mismatches."',
          impactSummary: '+15 Rivalry Heat · +6 Fan Hype · +4 Morale',
          outcomeText: 'Clip goes viral instantly. Ticket demand spikes across the division.',
          socialReaction: {
            authorName: 'Gridiron Pulse',
            handle: '@GridironPulse',
            role: 'League Insider',
            content: `SPICY: ${user.name} just torched division rivals on live TV. This Sunday is must-watch television.`,
            sentiment: 'heated',
          },
          effects: { rivalryHeat: 15, fanSupport: 6, morale: 4 },
        },
        {
          id: 'stay_stoic',
          label: '"We do our talking between the white lines."',
          impactSummary: '+5 Team Reputation · +4 Coach Trust',
          outcomeText: 'Poised, veteran-like answer earns league-wide praise.',
          socialReaction: {
            authorName: 'Maya Lin-Park',
            handle: '@MayaOnTurf',
            role: 'Analyst',
            content: `${user.name} refuses to take the bait. Mature beyond their years.`,
            sentiment: 'positive',
          },
          effects: { teamRep: 5, coachTrust: 4 },
        },
      ],
    }),
    () => ({
      id: nextId('story'),
      week: state.week + 1,
      season: state.season,
      category: 'LOCKER_ROOM',
      title: 'Contract Dispute Tension in the Huddle',
      source: `${userTeam.name} Locker Room`,
      description: `A veteran starter is frustrated over target share and upcoming contract talks, creating tension in the meeting room. As a rising voice, teammates look to see where you stand.`,
      choices: [
        {
          id: 'back_teammate',
          label: 'Publicly back your teammate and push for shared touches',
          impactSummary: '+8 Chemistry · +5 Morale · -4 GM/Coach Trust',
          outcomeText: 'The locker room rallies around your loyalty, though the front office notes the pressure.',
          socialReaction: {
            authorName: 'Locker Room Insider',
            handle: '@InsideTheHuddle',
            role: 'Teammate',
            content: `${user.name} has the whole locker room’s back. Real leadership right there.`,
            sentiment: 'positive',
          },
          effects: { chemistry: 8, morale: 5, coachTrust: -4 },
        },
        {
          id: 'mediate_privately',
          label: 'Mediate privately between the veteran and Head Coach',
          impactSummary: '+5 Coach Trust · +4 Team Reputation · +3 Chemistry',
          outcomeText: 'Cool heads prevail and the offense stays aligned down the stretch.',
          socialReaction: {
            authorName: 'Derrick Vance',
            handle: '@VanceBeatWriter',
            role: 'Beat Writer',
            content: `Heard ${user.name} helped smooth over a tense week in ${userTeam.city}. Quiet franchise cornerstone traits.`,
            sentiment: 'neutral',
          },
          effects: { coachTrust: 5, teamRep: 4, chemistry: 3 },
        },
      ],
    }),
  ];

  const hasPending = state.storyEvents.some((e) => !e.resolvedChoiceId);
  const story = !hasPending && state.week % 2 === 1 ? storyTemplates[Math.floor(Math.random() * storyTemplates.length)]() : null;

  return { story, posts };
}

export function advanceWeek(
  state: LeagueState,
  preCompletedUserLive: LiveGameState | null = null
): LeagueState {
  let nextState = { ...state };
  const weekGames = nextState.schedule.filter((g) => g.week === nextState.week && !g.played);
  let userGameLive: LiveGameState | null = preCompletedUserLive;

  for (const game of weekGames) {
    const live = simQuickGame(nextState, game);
    if (game.homeTeamId === nextState.userTeamId || game.awayTeamId === nextState.userTeamId) {
      userGameLive = live;
    }
    nextState = applyCompletedGameToState(nextState, game.id, live);
  }

  // Injury ticks & minor random injuries
  const injRate =
    nextState.settings.injuryFrequency === 'Low'
      ? 0.004
      : nextState.settings.injuryFrequency === 'High'
        ? 0.018
        : 0.009;
  const updatedPlayers = { ...nextState.players };
  for (const pid of Object.keys(updatedPlayers)) {
    const p = updatedPlayers[pid];
    if (p.injuryWeeks > 0) {
      updatedPlayers[pid] = { ...p, injuryWeeks: p.injuryWeeks - 1 };
    } else if (Math.random() < injRate && nextState.week < 14) {
      updatedPlayers[pid] = { ...p, injuryWeeks: 1 + Math.floor(Math.random() * 2) };
    }
  }
  nextState.players = updatedPlayers;

  const { story, posts } = generateWeeklyStoryAndSocial(nextState, userGameLive);
  if (story) nextState.storyEvents = [story, ...nextState.storyEvents].slice(0, 40);
  if (posts.length > 0) nextState.socialFeed = [...posts, ...nextState.socialFeed].slice(0, 60);

  // Transition week / playoffs
  if (nextState.phase === 'REGULAR_SEASON') {
    if (nextState.week < 14) {
      nextState.week += 1;
    } else {
      // Seed Playoffs: Top 2 from Atlantic, Top 2 from Pacific -> Week 15 Conference Finals -> Week 16 Gridiron Bowl
      nextState = seedPlayoffs(nextState);
    }
  } else if (nextState.phase === 'PLAYOFFS') {
    const currentPlayoffGames = nextState.schedule.filter((g) => g.week === nextState.week && g.isPlayoff);
    if (nextState.week === 15 && currentPlayoffGames.length === 2) {
      // Advance winners to Week 16 Gridiron Bowl
      const winners = currentPlayoffGames.map((g) =>
        (g.homeScore ?? 0) >= (g.awayScore ?? 0) ? g.homeTeamId : g.awayTeamId
      );
      nextState.week = 16;
      nextState.schedule = [
        ...nextState.schedule,
        {
          id: nextId('bowl'),
          week: 16,
          homeTeamId: winners[0],
          awayTeamId: winners[1],
          played: false,
          isPlayoff: true,
          playoffRound: 'Gridiron Bowl Championship',
        },
      ];
    } else {
      // Season complete -> Process awards, history, progression, Hall of Fame!
      nextState = completeSeasonToOffseason(nextState);
    }
  }

  return nextState;
}

function seedPlayoffs(state: LeagueState): LeagueState {
  const sortStandings = (conf: 'Atlantic' | 'Pacific') =>
    Object.values(state.teams)
      .filter((t) => t.conference === conf)
      .sort((a, b) => b.wins - a.wins || (b.pointsFor - b.pointsAgainst) - (a.pointsFor - a.pointsAgainst));

  const atl = sortStandings('Atlantic');
  const pac = sortStandings('Pacific');

  const playoffGames: ScheduledGame[] = [
    {
      id: nextId('po_atl'),
      week: 15,
      homeTeamId: atl[0].id,
      awayTeamId: atl[1].id,
      played: false,
      isPlayoff: true,
      playoffRound: 'Atlantic Conference Championship',
    },
    {
      id: nextId('po_pac'),
      week: 15,
      homeTeamId: pac[0].id,
      awayTeamId: pac[1].id,
      played: false,
      isPlayoff: true,
      playoffRound: 'Pacific Conference Championship',
    },
  ];

  const userInPlayoffs = [atl[0].id, atl[1].id, pac[0].id, pac[1].id].includes(state.userTeamId);
  const announcement: SocialPost = {
    id: nextId('post'),
    week: 15,
    season: state.season,
    authorName: 'League Wire',
    handle: '@GridironWire27',
    role: 'League Insider',
    content: `PLAYOFF BRACKET SET: Atlantic (${atl[0].abbr} vs ${atl[1].abbr}) & Pacific (${pac[0].abbr} vs ${pac[1].abbr}). ${userInPlayoffs ? `${state.teams[state.userTeamId].abbr} punches their ticket!` : `${state.teams[state.userTeamId].abbr} misses the postseason.`}`,
    likes: 4120,
    reposts: 980,
    sentiment: userInPlayoffs ? 'positive' : 'neutral',
    isUserMention: true,
  };

  return {
    ...state,
    phase: 'PLAYOFFS',
    week: 15,
    schedule: [...state.schedule, ...playoffGames],
    socialFeed: [announcement, ...state.socialFeed].slice(0, 60),
  };
}

function completeSeasonToOffseason(state: LeagueState): LeagueState {
  const bowl = state.schedule.find((g) => g.isPlayoff && g.week === 16);
  const champId = bowl
    ? (bowl.homeScore ?? 0) >= (bowl.awayScore ?? 0)
      ? bowl.homeTeamId
      : bowl.awayTeamId
    : Object.values(state.teams).sort((a, b) => b.wins - a.wins)[0].id;
  const runnerId = bowl ? (champId === bowl.homeTeamId ? bowl.awayTeamId : bowl.homeTeamId) : champId;

  const champTeam = state.teams[champId];
  const runnerTeam = state.teams[runnerId];

  const activePlayers = Object.values(state.players).filter((p) => !p.retired);
  const mvpCandidate = [...activePlayers].sort((a, b) => b.currentSeasonStats.av - a.currentSeasonStats.av)[0];
  const opoyCandidate = [...activePlayers]
    .filter((p) => ['QB', 'RB', 'WR', 'TE'].includes(p.position))
    .sort((a, b) => b.currentSeasonStats.av - a.currentSeasonStats.av)[0];
  const rotyCandidate = [...activePlayers]
    .filter((p) => p.draftInfo.year === state.season)
    .sort((a, b) => b.currentSeasonStats.av - a.currentSeasonStats.av)[0] ?? mvpCandidate;
  const defCandidate = [...activePlayers]
    .filter((p) => ['DL', 'LB', 'CB', 'S'].includes(p.position))
    .sort((a, b) => b.currentSeasonStats.av - a.currentSeasonStats.av)[0];

  const updatedTeams = { ...state.teams };
  updatedTeams[champId] = {
    ...champTeam,
    championships: champTeam.championships + 1,
    coaches: champTeam.coaches.map((c) => ({ ...c, rings: c.rings + 1 })),
  };

  const progMultiplier =
    state.settings.progressionSpeed === 'Fast' ? 1.35 : state.settings.progressionSpeed === 'Slow' ? 0.7 : 1;

  const updatedPlayers: Record<string, Player> = { ...state.players };

  // Awards & Career Stats Archive & Aging/Progression/Retirement
  for (const pid of Object.keys(updatedPlayers)) {
    const p = updatedPlayers[pid];
    if (p.retired) continue;

    const awards = { ...p.awards };
    if (p.id === mvpCandidate?.id) awards.mvp += 1;
    if (p.id === opoyCandidate?.id) awards.opoy += 1;
    if (p.id === rotyCandidate?.id) awards.roty += 1;
    if (p.id === defCandidate?.id) awards.dpoy += 1;
    if (p.teamId === champId) awards.rings += 1;
    if (p.currentSeasonStats.av >= 14) awards.allPro += 1;
    if (p.currentSeasonStats.av >= 10) awards.proBowl += 1;

    const hofScore =
      awards.mvp * 35 +
      awards.opoy * 18 +
      awards.rings * 18 +
      awards.allPro * 12 +
      awards.proBowl * 5 +
      awards.dpoy * 22 +
      awards.roty * 8 +
      Math.round(p.careerStats.reduce((s, c) => s + c.av, p.currentSeasonStats.av) * 0.35);

    const archivedCareer = [...p.careerStats, p.currentSeasonStats];
    const nextAge = p.age + 1;

    // Realistic Progression
    const coachFactor = p.teamId && updatedTeams[p.teamId] ? (updatedTeams[p.teamId].coaches[0].rating - 75) * 0.08 : 0;
    let delta = 0;
    if (nextAge <= 25) {
      const room = Math.max(0, p.potential - p.ovr);
      delta = Math.round((Math.min(room, 1 + Math.random() * 3.5) + coachFactor) * progMultiplier);
    } else if (nextAge <= 29) {
      delta = Math.random() > 0.65 ? 1 : 0;
    } else {
      delta = -Math.round((1 + (nextAge - 29) * 0.65) * progMultiplier);
    }

    const attrs = { ...p.attributes };
    if (delta !== 0) {
      (Object.keys(attrs) as (keyof typeof attrs)[]).forEach((k) => {
        attrs[k] = Math.max(40, Math.min(99, attrs[k] + delta));
      });
    }
    const newOvr = calculateOvr(p.position, attrs);

    // Retirement logic (never auto-retire user before age 38 unless requested)
    const shouldRetire = !p.isUserCreated && (nextAge >= 38 || (nextAge >= 34 && newOvr < 71 && Math.random() > 0.45));
    const hofEligible = shouldRetire && hofScore >= 82;

    if (shouldRetire && p.teamId && updatedTeams[p.teamId]) {
      updatedTeams[p.teamId] = {
        ...updatedTeams[p.teamId],
        rosterIds: updatedTeams[p.teamId].rosterIds.filter((id) => id !== p.id),
      };
    }

    updatedPlayers[pid] = {
      ...p,
      age: nextAge,
      ovr: newOvr,
      attributes: attrs,
      awards,
      hofScore,
      careerStats: archivedCareer,
      injuryWeeks: 0,
      contract: {
        ...p.contract,
        yearsLeft: Math.max(0, p.contract.yearsLeft - 1),
      },
      retired: shouldRetire,
      retirementYear: shouldRetire ? state.season : undefined,
      hofInducted: hofEligible,
      hofYear: hofEligible ? state.season : undefined,
      teamId: shouldRetire ? null : p.teamId,
    };
  }

  const user = updatedPlayers[state.userPlayerId];
  const userTeam = updatedTeams[state.userTeamId];

  const historyEntry: SeasonHistoryEntry = {
    season: state.season,
    championTeamId: champId,
    championName: `${champTeam.city} ${champTeam.name}`,
    championAbbr: champTeam.abbr,
    runnerUpName: `${runnerTeam.city} ${runnerTeam.name}`,
    finalScore: bowl ? `${bowl.homeScore ?? 0}–${bowl.awayScore ?? 0}` : 'Title Clinched',
    mvpName: mvpCandidate?.name ?? 'League MVP',
    mvpTeamAbbr: mvpCandidate?.currentSeasonStats.teamAbbr ?? 'PRO',
    mvpStats:
      mvpCandidate?.position === 'QB'
        ? `${mvpCandidate.currentSeasonStats.passYards} YDS · ${mvpCandidate.currentSeasonStats.passTDs} TD`
        : `${mvpCandidate?.currentSeasonStats.av ?? 0} AV`,
    rotyName: rotyCandidate?.name ?? 'Rookie of the Year',
    userRecord: `${userTeam.wins}-${userTeam.losses}`,
    userOvr: user.ovr,
    userSeasonSummary:
      user.position === 'QB'
        ? `${user.currentSeasonStats.passYards} YDS / ${user.currentSeasonStats.passTDs} TD`
        : user.position === 'RB'
          ? `${user.currentSeasonStats.rushYards} RUSH YDS / ${user.currentSeasonStats.rushTDs} TD`
          : user.position === 'WR' || user.position === 'TE'
            ? `${user.currentSeasonStats.recYards} REC YDS / ${user.currentSeasonStats.recTDs} TD`
            : `${user.currentSeasonStats.tackles} TKL / ${user.currentSeasonStats.sacks} SCK`,
  };

  // Generate Contract Offers if User's contract expired (or extension offer)
  const fairSalary = Number(Math.max(2.5, Math.min(54, Math.pow(Math.max(1, user.ovr - 64) / 10, 2.1) * 3.5)).toFixed(1));
  const otherTeams = Object.values(updatedTeams).filter((t) => t.id !== userTeam.id);
  const pickedSuitors = [...otherTeams].sort(() => Math.random() - 0.5).slice(0, 3);

  const contractOffers: ContractOffer[] =
    user.contract.yearsLeft === 0
      ? [
          {
            id: nextId('offer'),
            teamId: userTeam.id,
            teamName: `${userTeam.city} ${userTeam.name}`,
            teamAbbr: userTeam.abbr,
            years: 4,
            annualSalary: fairSalary,
            signingBonus: Number((fairSalary * 0.45).toFixed(1)),
            rolePromise: user.ovr >= 83 ? 'Franchise Cornerstone' : 'Starter',
            schemeFit: 92,
          },
          ...pickedSuitors.map((t) => ({
            id: nextId('offer'),
            teamId: t.id,
            teamName: `${t.city} ${t.name}`,
            teamAbbr: t.abbr,
            years: 3 + Math.floor(Math.random() * 2),
            annualSalary: Number((fairSalary * (0.94 + Math.random() * 0.22)).toFixed(1)),
            signingBonus: Number((fairSalary * 0.5).toFixed(1)),
            rolePromise: 'Franchise Cornerstone' as const,
            schemeFit: 74 + Math.floor(Math.random() * 22),
          })),
        ]
      : [];

  // Draft Order: worst records pick first, champion picks last
  const draftOrder = Object.values(updatedTeams)
    .sort((a, b) => a.wins - b.wins || (a.pointsFor - a.pointsAgainst) - (b.pointsFor - b.pointsAgainst))
    .map((t) => t.id);

  const champPost: SocialPost = {
    id: nextId('post'),
    week: 16,
    season: state.season,
    authorName: 'League Wire',
    handle: '@GridironWire27',
    role: 'League Insider',
    content: `${champTeam.city} ${champTeam.name} win the ${state.season} Gridiron Bowl! MVP honors go to ${mvpCandidate?.name ?? 'the league leader'}.`,
    likes: 8420,
    reposts: 2940,
    sentiment: 'positive',
    isUserMention: champId === state.userTeamId,
  };

  return {
    ...state,
    phase: contractOffers.length > 0 ? 'OFFSEASON_CONTRACTS' : 'DRAFT_ROOM',
    teams: updatedTeams,
    players: updatedPlayers,
    contractOffers,
    draftOrder,
    currentDraftPickIndex: 0,
    draftClass: generateDraftClass(state.season + 1, state.settings.draftClassQuality, state.settings.leagueSize),
    history: [historyEntry, ...state.history],
    socialFeed: [champPost, ...state.socialFeed].slice(0, 60),
    activeLiveGame: null,
  };
}

export function signUserContract(state: LeagueState, offer: ContractOffer): LeagueState {
  const players = { ...state.players };
  const teams = { ...state.teams };
  const user = { ...players[state.userPlayerId] };

  if (user.teamId && user.teamId !== offer.teamId && teams[user.teamId]) {
    teams[user.teamId] = {
      ...teams[user.teamId],
      rosterIds: teams[user.teamId].rosterIds.filter((id) => id !== user.id),
    };
  }
  if (!teams[offer.teamId].rosterIds.includes(user.id)) {
    teams[offer.teamId] = {
      ...teams[offer.teamId],
      rosterIds: [user.id, ...teams[offer.teamId].rosterIds],
    };
  }

  user.teamId = offer.teamId;
  user.contract = {
    annualSalary: offer.annualSalary,
    yearsLeft: offer.years,
    signingBonus: offer.signingBonus,
    guaranteedPct: 75,
  };
  players[user.id] = user;

  const signPost: SocialPost = {
    id: nextId('post'),
    week: 1,
    season: state.season + 1,
    authorName: 'League Wire',
    handle: '@GridironWire27',
    role: 'League Insider',
    content: `BREAKING: ${user.name} inks a ${offer.years}-year, $${(offer.annualSalary * offer.years).toFixed(1)}M deal with the ${offer.teamName}!`,
    likes: 6200,
    reposts: 1840,
    sentiment: 'positive',
    isUserMention: true,
  };

  return {
    ...state,
    userTeamId: offer.teamId,
    careerEarnings: Number((state.careerEarnings + offer.signingBonus).toFixed(1)),
    players,
    teams,
    contractOffers: [],
    phase: 'DRAFT_ROOM',
    socialFeed: [signPost, ...state.socialFeed].slice(0, 60),
  };
}

export function makeDraftPick(state: LeagueState, prospectId: string): LeagueState {
  const totalPicks = state.draftOrder.length * 2; // 2 interactive rounds
  if (state.currentDraftPickIndex >= totalPicks) return state;

  const round = Math.floor(state.currentDraftPickIndex / state.draftOrder.length) + 1;
  const pickInRound = state.currentDraftPickIndex % state.draftOrder.length;
  const teamId = state.draftOrder[pickInRound];
  const team = state.teams[teamId];
  const prospect = state.draftClass.find((p) => p.id === prospectId) ?? state.draftClass[0];
  if (!prospect) return startNextSeason(state);

  const newSeason = state.season + 1;
  const rookieSalary = round === 1 ? 6.2 : 2.4;
  const newPlayer: Player = {
    id: nextId('plr'),
    name: prospect.name,
    position: prospect.position,
    age: prospect.age,
    jerseyNumber: 1 + Math.floor(Math.random() * 98),
    college: prospect.college,
    hometown: 'Draft Class',
    ovr: prospect.ovr,
    potential: prospect.potential,
    potentialTier: prospect.potentialTier,
    attributes: prospect.attributes,
    appearance: prospect.appearance,
    contract: {
      annualSalary: rookieSalary,
      yearsLeft: 4,
      signingBonus: Number((rookieSalary * 0.4).toFixed(1)),
      guaranteedPct: round === 1 ? 85 : 45,
    },
    teamId: team.id,
    careerStats: [],
    currentSeasonStats: createEmptySeasonStats(newSeason, team.id, team.abbr),
    awards: { mvp: 0, opoy: 0, dpoy: 0, roty: 0, allPro: 0, proBowl: 0, rings: 0 },
    morale: 85,
    injuryWeeks: 0,
    draftInfo: {
      year: newSeason,
      round,
      pick: state.currentDraftPickIndex + 1,
    },
    hofScore: 0,
  };

  const teams = { ...state.teams };
  teams[team.id] = {
    ...team,
    rosterIds: [...team.rosterIds, newPlayer.id],
  };

  const players = { ...state.players, [newPlayer.id]: newPlayer };
  const remainingClass = state.draftClass.filter((p) => p.id !== prospect.id);
  const nextIndex = state.currentDraftPickIndex + 1;

  const nextState: LeagueState = {
    ...state,
    teams,
    players,
    draftClass: remainingClass,
    currentDraftPickIndex: nextIndex,
  };

  if (nextIndex >= totalPicks) {
    return startNextSeason(nextState);
  }
  return nextState;
}

export function simAiUntilUserPickOrEnd(state: LeagueState): LeagueState {
  let curr = { ...state };
  const totalPicks = curr.draftOrder.length * 2;
  while (curr.phase === 'DRAFT_ROOM' && curr.currentDraftPickIndex < totalPicks) {
    const teamId = curr.draftOrder[curr.currentDraftPickIndex % curr.draftOrder.length];
    if (teamId === curr.userTeamId) break;
    const topProspect = curr.draftClass[0];
    if (!topProspect) return startNextSeason(curr);
    curr = makeDraftPick(curr, topProspect.id);
  }
  return curr;
}

export function startNextSeason(state: LeagueState): LeagueState {
  const nextSeason = state.season + 1;
  const teams = { ...state.teams };
  const players = { ...state.players };

  // Replenish any thin rosters via free agency & reset W/L
  for (const tid of Object.keys(teams)) {
    const t = { ...teams[tid] };
    t.wins = 0;
    t.losses = 0;
    t.ties = 0;
    t.pointsFor = 0;
    t.pointsAgainst = 0;

    // Trim oversized rosters (>27) by cutting lowest OVR non-user players
    if (t.rosterIds.length > 26) {
      const sorted = [...t.rosterIds].sort((a, b) => {
        if (a === state.userPlayerId) return -1;
        if (b === state.userPlayerId) return 1;
        return (players[b]?.ovr ?? 0) - (players[a]?.ovr ?? 0);
      });
      const kept = sorted.slice(0, 26);
      const cut = sorted.slice(26);
      cut.forEach((id) => delete players[id]);
      t.rosterIds = kept;
    }

    // Ensure at least 1 QB & 1 K
    const hasQB = t.rosterIds.some((id) => players[id]?.position === 'QB');
    if (!hasQB) {
      const faQb = generatePlayer('QB', 25, 73, nextSeason, t.id, t.abbr);
      players[faQb.id] = faQb;
      t.rosterIds.push(faQb.id);
    }
    const hasK = t.rosterIds.some((id) => players[id]?.position === 'K');
    if (!hasK) {
      const faK = generatePlayer('K', 26, 74, nextSeason, t.id, t.abbr);
      players[faK.id] = faK;
      t.rosterIds.push(faK.id);
    }

    // Renew AI expiring contracts or rotate coaches occasionally
    t.rosterIds.forEach((pid) => {
      const p = players[pid];
      if (p && !p.isUserCreated && p.contract.yearsLeft === 0) {
        players[pid] = {
          ...p,
          contract: { ...p.contract, yearsLeft: 2 + Math.floor(Math.random() * 2) },
        };
      }
    });

    // Coaching carousel for struggling AI teams
    if (t.id !== state.userTeamId && Math.random() > 0.85) {
      t.coaches = [generateCoach('HC'), ...t.coaches.slice(1)];
    }

    // Refresh future 3rd year draft picks
    t.draftPicks = [
      ...t.draftPicks.filter((pk) => pk.year >= nextSeason),
      { id: nextId('pick'), year: nextSeason + 2, round: 1, originalTeamId: t.id, originalTeamAbbr: t.abbr },
      { id: nextId('pick'), year: nextSeason + 2, round: 2, originalTeamId: t.id, originalTeamAbbr: t.abbr },
    ];

    teams[tid] = t;
  }

  // Reset currentSeasonStats for all active players
  for (const pid of Object.keys(players)) {
    const p = players[pid];
    if (!p.retired && p.teamId && teams[p.teamId]) {
      players[pid] = {
        ...p,
        currentSeasonStats: createEmptySeasonStats(nextSeason, p.teamId, teams[p.teamId].abbr),
      };
    }
  }

  const schedule = generateSchedule(teams, nextSeason);

  return {
    ...state,
    season: nextSeason,
    week: 1,
    phase: 'REGULAR_SEASON',
    teams,
    players,
    schedule,
    draftClass: generateDraftClass(nextSeason + 1, state.settings.draftClassQuality, state.settings.leagueSize),
    currentDraftPickIndex: 0,
    activeLiveGame: null,
  };
}

export function getPlayerTradeValue(p: Player): number {
  const ageFactor = p.age <= 24 ? 1.2 : p.age <= 28 ? 1.0 : p.age <= 31 ? 0.72 : 0.4;
  const ovrScore = Math.pow(Math.max(1, p.ovr - 58), 1.6) * 2.2;
  const potBonus = Math.max(0, p.potential - p.ovr) * 2.4;
  const posWeight = p.position === 'QB' ? 1.35 : p.position === 'WR' || p.position === 'DL' || p.position === 'CB' ? 1.1 : 1.0;
  return Math.round((ovrScore + potBonus) * ageFactor * posWeight);
}

export function getPickTradeValue(pick: DraftPickAsset, currentSeason: number): number {
  const baseByRound = [0, 320, 145, 70, 32];
  const yrDiscount = Math.max(0.7, 1 - (pick.year - currentSeason) * 0.14);
  return Math.round((baseByRound[pick.round] ?? 25) * yrDiscount);
}

export function evaluateTradeProposal(
  state: LeagueState,
  partnerTeamId: string,
  userPlayerIds: string[],
  userPickIds: string[],
  partnerPlayerIds: string[],
  partnerPickIds: string[]
): {
  accepted: boolean;
  userOfferVal: number;
  partnerAskVal: number;
  gmMessage: string;
} {
  const userTeam = state.teams[state.userTeamId];
  const partnerTeam = state.teams[partnerTeamId];
  const gm = partnerTeam.coaches.find((c) => c.role === 'GM') ?? partnerTeam.coaches[0];

  const userOfferVal =
    userPlayerIds.reduce((s, id) => s + (state.players[id] ? getPlayerTradeValue(state.players[id]) : 0), 0) +
    userPickIds.reduce((s, id) => {
      const pk = userTeam.draftPicks.find((p) => p.id === id);
      return s + (pk ? getPickTradeValue(pk, state.season) : 0);
    }, 0);

  const partnerAskVal =
    partnerPlayerIds.reduce((s, id) => s + (state.players[id] ? getPlayerTradeValue(state.players[id]) : 0), 0) +
    partnerPickIds.reduce((s, id) => {
      const pk = partnerTeam.draftPicks.find((p) => p.id === id);
      return s + (pk ? getPickTradeValue(pk, state.season) : 0);
    }, 0);

  const diffMod =
    state.settings.tradeDifficulty === 'Casual' ? 0.88 : state.settings.tradeDifficulty === 'Strict' ? 1.15 : 1.02;
  const required = Math.round(partnerAskVal * diffMod);
  const outgoingSalary = userPlayerIds.reduce((s, id) => s + (state.players[id]?.contract.annualSalary ?? 0), 0);
  const incomingSalary = partnerPlayerIds.reduce((s, id) => s + (state.players[id]?.contract.annualSalary ?? 0), 0);
  const capAfterTrade = Number((getTeamCapUsed(userTeam, state.players) - outgoingSalary + incomingSalary).toFixed(1));
  const capBlocked =
    state.settings.tradeDifficulty !== 'Casual' &&
    capAfterTrade > state.settings.salaryCap &&
    incomingSalary > outgoingSalary;

  const accepted = !capBlocked && userOfferVal > 0 && partnerAskVal > 0 && userOfferVal >= required;

  const gmMessage = capBlocked
    ? `Cap Violation: Adding $${incomingSalary.toFixed(1)}M pushes ${userTeam.abbr} to $${capAfterTrade.toFixed(1)}M over the $${state.settings.salaryCap}M salary cap.`
    : accepted
      ? `${gm.name} (${partnerTeam.abbr} GM): "Value lines up with our board. We have a deal."`
      : userOfferVal === 0 || partnerAskVal === 0
        ? 'Select assets from both sides to evaluate a trade.'
        : `${gm.name} (${partnerTeam.abbr} GM): "We value that package at ${required} pts, but your offer sits at ${userOfferVal} pts. Add another pick or higher-upside player."`;

  return {
    accepted,
    userOfferVal,
    partnerAskVal: required,
    gmMessage,
  };
}

export function executeTrade(
  state: LeagueState,
  partnerTeamId: string,
  userPlayerIds: string[],
  userPickIds: string[],
  partnerPlayerIds: string[],
  partnerPickIds: string[]
): LeagueState {
  const teams = { ...state.teams };
  const players = { ...state.players };
  const userTeam = { ...teams[state.userTeamId] };
  const partnerTeam = { ...teams[partnerTeamId] };

  // Swap players
  userTeam.rosterIds = [
    ...userTeam.rosterIds.filter((id) => !userPlayerIds.includes(id)),
    ...partnerPlayerIds,
  ];
  partnerTeam.rosterIds = [
    ...partnerTeam.rosterIds.filter((id) => !partnerPlayerIds.includes(id)),
    ...userPlayerIds,
  ];

  userPlayerIds.forEach((id) => {
    if (players[id]) players[id] = { ...players[id], teamId: partnerTeam.id };
  });
  partnerPlayerIds.forEach((id) => {
    if (players[id]) players[id] = { ...players[id], teamId: userTeam.id };
  });

  // Swap picks
  const movingToPartner = userTeam.draftPicks.filter((pk) => userPickIds.includes(pk.id));
  const movingToUser = partnerTeam.draftPicks.filter((pk) => partnerPickIds.includes(pk.id));
  userTeam.draftPicks = [...userTeam.draftPicks.filter((pk) => !userPickIds.includes(pk.id)), ...movingToUser];
  partnerTeam.draftPicks = [...partnerTeam.draftPicks.filter((pk) => !partnerPickIds.includes(pk.id)), ...movingToPartner];

  teams[userTeam.id] = userTeam;
  teams[partnerTeam.id] = partnerTeam;

  const headlinePlayers = [...partnerPlayerIds, ...userPlayerIds]
    .map((id) => players[id]?.name)
    .filter(Boolean)
    .slice(0, 2)
    .join(' & ');

  const tradePost: SocialPost = {
    id: nextId('post'),
    week: state.week,
    season: state.season,
    authorName: 'League Wire',
    handle: '@GridironWire27',
    role: 'League Insider',
    content: `TRADE ALERT: ${userTeam.abbr} and ${partnerTeam.abbr} complete a blockbuster swap involving ${headlinePlayers || 'draft capital'}.`,
    likes: 3420,
    reposts: 890,
    sentiment: 'neutral',
    isUserMention: true,
  };

  return {
    ...state,
    teams,
    players,
    socialFeed: [tradePost, ...state.socialFeed].slice(0, 60),
  };
}

export function resolveStoryChoice(state: LeagueState, eventId: string, choiceId: string): LeagueState {
  const event = state.storyEvents.find((e) => e.id === eventId);
  if (!event || event.resolvedChoiceId) return state;
  const choice = event.choices.find((c) => c.id === choiceId);
  if (!choice) return state;

  const teams = { ...state.teams };
  const players = { ...state.players };
  const userTeam = { ...teams[state.userTeamId] };
  const user = { ...players[state.userPlayerId] };

  const eff = choice.effects;
  if (eff.coachTrust) {
    userTeam.coaches = userTeam.coaches.map((c) => ({
      ...c,
      trust: Math.max(0, Math.min(100, c.trust + eff.coachTrust!)),
    }));
  }
  if (eff.teamRep) userTeam.reputation = Math.max(0, Math.min(100, userTeam.reputation + eff.teamRep));
  if (eff.fanSupport) userTeam.fanSupport = Math.max(0, Math.min(100, userTeam.fanSupport + eff.fanSupport));
  if (eff.chemistry) userTeam.chemistry = Math.max(0, Math.min(100, userTeam.chemistry + eff.chemistry));
  if (eff.morale) user.morale = Math.max(0, Math.min(100, user.morale + eff.morale));
  if (eff.ovrBoost) {
    const attrs = { ...user.attributes };
    attrs.awareness = Math.min(99, attrs.awareness + 2);
    user.attributes = attrs;
    user.ovr = Math.min(99, Math.max(user.ovr + eff.ovrBoost, calculateOvr(user.position, attrs)));
  }

  let rivalries = state.rivalries;
  if (eff.rivalryHeat) {
    rivalries = rivalries.map((r) =>
      r.teamAId === userTeam.id || r.teamBId === userTeam.id
        ? { ...r, intensity: Math.min(100, r.intensity + eff.rivalryHeat!) }
        : r
    );
  }

  teams[userTeam.id] = userTeam;
  players[user.id] = user;

  const reactionPost: SocialPost = {
    id: nextId('post'),
    week: state.week,
    season: state.season,
    authorName: choice.socialReaction.authorName,
    handle: choice.socialReaction.handle,
    role: choice.socialReaction.role,
    content: choice.socialReaction.content,
    likes: 1100 + Math.floor(Math.random() * 1900),
    reposts: 180 + Math.floor(Math.random() * 420),
    sentiment: choice.socialReaction.sentiment,
    isUserMention: true,
  };

  return {
    ...state,
    teams,
    players,
    rivalries,
    careerEarnings: Number((state.careerEarnings + (eff.careerEarnings ?? 0)).toFixed(1)),
    fanFollowing: Math.max(10, state.fanFollowing + (eff.fanSupport ?? 2) * 3),
    leagueReputation: Math.max(10, Math.min(100, state.leagueReputation + (eff.teamRep ?? 1))),
    storyEvents: state.storyEvents.map((e) => (e.id === eventId ? { ...e, resolvedChoiceId: choiceId } : e)),
    socialFeed: [reactionPost, ...state.socialFeed].slice(0, 60),
  };
}

export function createInitialSettings() {
  return { ...DEFAULT_SETTINGS };
}
