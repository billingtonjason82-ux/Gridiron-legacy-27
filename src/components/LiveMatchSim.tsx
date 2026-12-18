import React, { useEffect, useMemo, useRef, useState } from 'react';
import { simulateNextPlay } from '../engine/simulator';
import { sfx } from '../engine/sound';
import { Coach, LeagueState, LiveGameState, Player, Position, Team } from '../types/game';
import { Stadium3DView } from './Stadium3DView';
import { FastForward, Headphones, Pause, Play, Shield, SkipForward, Trophy, Users } from 'lucide-react';

interface LiveMatchSimProps {
  state: LeagueState;
  liveGame: LiveGameState;
  onUpdateLiveGame: (live: LiveGameState) => void;
  onFinishGame: (live: LiveGameState) => void;
}

const TACTICAL_CALLS: {
  id: LiveGameState['tacticalFocus'];
  label: string;
  hint: string;
}[] = [
  { id: 'Balanced', label: 'Balanced Scheme', hint: 'Standard gameplan mix' },
  { id: 'Aggressive Pass', label: 'Air Attack', hint: 'Boost deep pass rate' },
  { id: 'Ground & Pound', label: 'Power Run', hint: 'Burn clock & protect ball' },
  { id: 'All-Out Blitz', label: 'Dial Up Blitz', hint: 'Pressure QB, risk big play' },
  { id: 'Prevent Shell', label: 'Cover 3 Shell', hint: 'Limit explosive gains' },
];

function getActiveUnitStarters(
  team: Team,
  players: Record<string, Player>,
  slots: { pos: Position; idx: number; label: string }[]
): { label: string; player: Player }[] {
  const roster = team.rosterIds.map((id) => players[id]).filter((p): p is Player => Boolean(p));
  const usedIds = new Set<string>();
  const result: { label: string; player: Player }[] = [];

  for (const slot of slots) {
    const candidates = roster
      .filter((p) => p.position === slot.pos && !usedIds.has(p.id))
      .sort((a, b) => {
        if (a.isUserCreated && !b.isUserCreated) return -1;
        if (!a.isUserCreated && b.isUserCreated) return 1;
        return b.ovr - a.ovr;
      });
    const chosen = candidates[0];
    if (chosen) {
      usedIds.add(chosen.id);
      result.push({ label: slot.label, player: chosen });
    }
  }
  return result;
}

function getSidelineCoachAdvice(
  liveGame: LiveGameState,
  userTeam: Team,
  oppTeam: Team,
  isUserHome: boolean
): {
  activeCoach: Coach;
  headCoach: Coach;
  recommended: LiveGameState['tacticalFocus'];
  headline: string;
  rationale: string;
} {
  const hc = userTeam.coaches[0];
  const oc = userTeam.coaches[1];
  const dc = userTeam.coaches[2];
  const userPoss = liveGame.possessionTeamId === userTeam.id;
  const userScore = isUserHome ? liveGame.homeScore : liveGame.awayScore;
  const oppScore = isUserHome ? liveGame.awayScore : liveGame.homeScore;
  const diff = userScore - oppScore;
  const latest = liveGame.plays[0];

  if (liveGame.isFinished) {
    return {
      activeCoach: hc,
      headCoach: hc,
      recommended: liveGame.tacticalFocus,
      headline: diff >= 0 ? `${hc.name} addresses the locker room after a win.` : `${hc.name} takes accountability on the postgame mic.`,
      rationale:
        diff >= 0
          ? `Execution across ${userTeam.abbr}'s ${userTeam.gameplan.offensiveScheme} and ${userTeam.gameplan.defensiveScheme} closed out ${oppTeam.abbr}.`
          : `Film review starts tomorrow — tightening situational discipline will be priority one.`,
    };
  }

  if (userPoss) {
    let recommended: LiveGameState['tacticalFocus'] = 'Balanced';
    let rationale = `${oc.offensiveScheme} concepts are keeping ${oppTeam.abbr}'s front off-balance.`;

    if (diff <= -7 && liveGame.quarter >= 3) {
      recommended = 'Aggressive Pass';
      rationale = `Down ${Math.abs(diff)} in Q${liveGame.quarter} — push seams and vertical routes outside the numbers.`;
    } else if (diff >= 7 && liveGame.quarter === 4) {
      recommended = 'Ground & Pound';
      rationale = `Protect the ${diff}-point edge, lean on the offensive line, and drain the play clock.`;
    } else if (liveGame.down >= 3 && liveGame.yardsToGo >= 7) {
      recommended = 'Aggressive Pass';
      rationale = `3rd & ${liveGame.yardsToGo} situation — dial up intermediate isolation throws past the sticks.`;
    } else if (latest?.isTurnover) {
      recommended = 'Ground & Pound';
      rationale = `Steady the offense after the turnover with high-percentage runs and quick rhythm reads.`;
    }

    return {
      activeCoach: oc,
      headCoach: hc,
      recommended,
      headline: `${oc.name} (${oc.role}) calling ${oc.offensiveScheme} on the headset`,
      rationale,
    };
  }

  // Defense
  let recommended: LiveGameState['tacticalFocus'] = 'Balanced';
  let rationale = `${dc.defensiveScheme} shell is matching ${oppTeam.abbr}'s personnel groupings.`;

  if (diff >= 8 && liveGame.quarter === 4) {
    recommended = 'Prevent Shell';
    rationale = `Keep everything in front — rally and tackle inside the numbers to guard the lead.`;
  } else if (liveGame.down === 3 && liveGame.yardsToGo >= 6) {
    recommended = 'All-Out Blitz';
    rationale = `3rd & ${liveGame.yardsToGo} — bring simulated pressure off the edge to force an errant throw.`;
  } else if (latest && latest.yardsGained >= 18) {
    recommended = 'Prevent Shell';
    rationale = `Just gave up ${latest.yardsGained} yards — widen safeties to cap explosive plays.`;
  }

  return {
    activeCoach: dc,
    headCoach: hc,
    recommended,
    headline: `${dc.name} (${dc.role}) signaling ${dc.defensiveScheme} checks`,
    rationale,
  };
}

export const LiveMatchSim: React.FC<LiveMatchSimProps> = ({
  state,
  liveGame,
  onUpdateLiveGame,
  onFinishGame,
}) => {
  const [autoSpeed, setAutoSpeed] = useState<0 | 1 | 4>(0);

  const homeTeam = state.teams[liveGame.homeTeamId];
  const awayTeam = state.teams[liveGame.awayTeamId];
  const possTeam = state.teams[liveGame.possessionTeamId];
  const defTeam = possTeam.id === homeTeam.id ? awayTeam : homeTeam;
  const userTeam = state.teams[state.userTeamId];
  const isUserHome = homeTeam.id === userTeam.id;
  const oppTeam = isUserHome ? awayTeam : homeTeam;

  const latestPlay = liveGame.plays[0];
  const winProbHome = latestPlay?.winProbHome ?? 50;

  const stateRef = useRef(state);
  const liveGameRef = useRef(liveGame);
  const onUpdateLiveGameRef = useRef(onUpdateLiveGame);
  stateRef.current = state;
  liveGameRef.current = liveGame;
  onUpdateLiveGameRef.current = onUpdateLiveGame;

  useEffect(() => {
    if (autoSpeed === 0 || liveGame.isFinished) return;
    const ms = autoSpeed === 4 ? 220 : 850;
    const timer = window.setInterval(() => {
      const currLive = liveGameRef.current;
      if (currLive.isFinished) return;
      const next = simulateNextPlay(stateRef.current, currLive);
      liveGameRef.current = next;
      const newest = next.plays[0];
      if (newest?.isScore) sfx.playScore();
      else if (newest?.isTurnover) sfx.playWhistle();
      else sfx.playSnap();
      onUpdateLiveGameRef.current(next);
      if (next.isFinished) {
        setAutoSpeed(0);
        sfx.playWhistle();
      }
    }, ms);
    return () => window.clearInterval(timer);
  }, [autoSpeed, liveGame.isFinished]);

  const stepOnePlay = () => {
    if (liveGame.isFinished) return;
    const next = simulateNextPlay(state, liveGame);
    if (next.plays[0]?.isScore) sfx.playScore();
    else sfx.playSnap();
    onUpdateLiveGame(next);
  };

  const simQuarter = () => {
    setAutoSpeed(0);
    let curr = liveGame;
    const startQ = curr.quarter;
    let guard = 0;
    while (!curr.isFinished && curr.quarter === startQ && guard < 80) {
      curr = simulateNextPlay(state, curr);
      guard += 1;
    }
    sfx.playWhistle();
    onUpdateLiveGame(curr);
  };

  const simToEnd = () => {
    setAutoSpeed(0);
    let curr = liveGame;
    let guard = 0;
    while (!curr.isFinished && guard < 240) {
      curr = simulateNextPlay(state, curr);
      guard += 1;
    }
    sfx.playWhistle();
    onUpdateLiveGame(curr);
  };

  const mins = Math.floor(liveGame.clockSeconds / 60);
  const secs = liveGame.clockSeconds % 60;
  const clockStr = `${mins}:${secs < 10 ? '0' : ''}${secs}`;

  const coachAdvice = useMemo(
    () => getSidelineCoachAdvice(liveGame, userTeam, oppTeam, isUserHome),
    [liveGame, userTeam, oppTeam, isUserHome]
  );

  const onFieldOffense = useMemo(
    () =>
      getActiveUnitStarters(possTeam, state.players, [
        { pos: 'QB', idx: 0, label: 'QB' },
        { pos: 'RB', idx: 0, label: 'RB' },
        { pos: 'WR', idx: 0, label: 'WR1' },
        { pos: 'WR', idx: 1, label: 'WR2' },
        { pos: 'TE', idx: 0, label: 'TE' },
      ]),
    [possTeam, state.players]
  );

  const onFieldDefense = useMemo(
    () =>
      getActiveUnitStarters(defTeam, state.players, [
        { pos: 'DL', idx: 0, label: 'EDGE' },
        { pos: 'DL', idx: 1, label: 'DT' },
        { pos: 'LB', idx: 0, label: 'MLB' },
        { pos: 'CB', idx: 0, label: 'CB1' },
        { pos: 'S', idx: 0, label: 'FS' },
      ]),
    [defTeam, state.players]
  );

  const userTeamBoxRows = useMemo(() => {
    const scoreImpact = (st: LiveGameState['boxScore'][string]) =>
      (st.passYards ?? 0) +
      (st.rushYards ?? 0) * 1.5 +
      (st.recYards ?? 0) * 1.5 +
      (st.passTDs ?? 0) * 35 +
      (st.rushTDs ?? 0) * 45 +
      (st.recTDs ?? 0) * 45 +
      (st.tackles ?? 0) * 14 +
      (st.sacks ?? 0) * 28 +
      (st.defInts ?? 0) * 38 +
      (st.fgMade ?? 0) * 20;

    return userTeam.rosterIds
      .map((id) => ({
        player: state.players[id],
        stats: liveGame.boxScore[id],
      }))
      .filter((item) => item.player && item.stats && Object.keys(item.stats).length > 0)
      .sort((a, b) => scoreImpact(b.stats) - scoreImpact(a.stats));
  }, [userTeam.rosterIds, state.players, liveGame.boxScore]);

  const formatShortStat = (player: Player) => {
    const st = liveGame.boxScore[player.id];
    if (!st) return `${player.ovr} OVR`;
    if (st.attempts) return `${st.passYards ?? 0} PYD · ${st.passTDs ?? 0} TD`;
    if (st.carries) return `${st.rushYards ?? 0} RYD · ${st.rushTDs ?? 0} TD`;
    if (st.receptions) return `${st.receptions} REC · ${st.recYards ?? 0} YD`;
    if (st.tackles || st.sacks || st.defInts) return `${st.tackles ?? 0} TKL · ${st.sacks ?? 0} SCK`;
    return `${player.ovr} OVR`;
  };

  return (
    <div className="space-y-6">
      {/* Broadcast Scoreboard */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-5">
        <div className="grid grid-cols-3 items-center gap-4">
          {/* Away Team */}
          <div className="flex items-center gap-3">
            <div
              className="w-12 h-12 rounded-xl flex items-center justify-center font-display text-xl font-extrabold text-white shrink-0"
              style={{ backgroundColor: awayTeam.primaryColor }}
            >
              {awayTeam.abbr}
            </div>
            <div className="min-w-0">
              <div className="text-sm sm:text-base font-bold truncate">
                {awayTeam.city} {awayTeam.name}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 font-mono-data">
                {awayTeam.wins}-{awayTeam.losses} · Away
              </div>
            </div>
            <div className="ml-auto font-display text-4xl sm:text-5xl font-extrabold tabular-nums">
              {liveGame.awayScore}
            </div>
          </div>

          {/* Clock & Situation */}
          <div className="text-center border-x border-slate-200 dark:border-slate-800 px-2">
            <div className="font-mono-data text-lg sm:text-2xl font-bold">
              {liveGame.isFinished ? 'FINAL' : `Q${liveGame.quarter} · ${clockStr}`}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 mt-1 font-mono-data">
              {liveGame.isFinished
                ? `Week ${liveGame.week} Complete`
                : `${possTeam.abbr} Ball · ${liveGame.down}${liveGame.down === 1 ? 'st' : liveGame.down === 2 ? 'nd' : liveGame.down === 3 ? 'rd' : 'th'} & ${liveGame.yardsToGo} at ${liveGame.yardLine}`}
            </div>
          </div>

          {/* Home Team */}
          <div className="flex items-center gap-3">
            <div className="mr-auto font-display text-4xl sm:text-5xl font-extrabold tabular-nums">
              {liveGame.homeScore}
            </div>
            <div className="min-w-0 text-right">
              <div className="text-sm sm:text-base font-bold truncate">
                {homeTeam.city} {homeTeam.name}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 font-mono-data">
                {homeTeam.wins}-{homeTeam.losses} · Home
              </div>
            </div>
            <div
              className="w-12 h-12 rounded-xl flex items-center justify-center font-display text-xl font-extrabold text-white shrink-0"
              style={{ backgroundColor: homeTeam.primaryColor }}
            >
              {homeTeam.abbr}
            </div>
          </div>
        </div>

        {/* Interactive 3D Animated Stadium & Real-Time Players / Coaches */}
        <Stadium3DView
          liveGame={liveGame}
          homeTeam={homeTeam}
          awayTeam={awayTeam}
          players={state.players}
          userPlayerId={state.userPlayerId}
        />

        {/* Win Probability Bar */}
        <div className="space-y-1.5">
          <div className="flex justify-between text-xs font-mono-data text-slate-500 dark:text-slate-400">
            <span>{homeTeam.abbr} Win Prob: {winProbHome}%</span>
            <span>{awayTeam.abbr} Win Prob: {100 - winProbHome}%</span>
          </div>
          <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden flex">
            <div
              className="h-full transition-all duration-300"
              style={{ width: `${winProbHome}%`, backgroundColor: homeTeam.primaryColor }}
            />
            <div
              className="h-full transition-all duration-300"
              style={{ width: `${100 - winProbHome}%`, backgroundColor: awayTeam.primaryColor }}
            />
          </div>
        </div>

        {/* Playback & Tactical Controls */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pt-2 border-t border-slate-200 dark:border-slate-800">
          {!liveGame.isFinished ? (
            <>
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  onClick={stepOnePlay}
                  className="h-10 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <SkipForward className="w-4 h-4" />
                  Next Play
                </button>
                <button
                  onClick={() => setAutoSpeed((s) => (s === 1 ? 0 : 1))}
                  className={`h-10 px-3.5 rounded-lg border text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                    autoSpeed === 1
                      ? 'border-emerald-600 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                      : 'border-slate-300 dark:border-slate-700'
                  }`}
                >
                  {autoSpeed === 1 ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                  1x
                </button>
                <button
                  onClick={() => setAutoSpeed((s) => (s === 4 ? 0 : 4))}
                  className={`h-10 px-3.5 rounded-lg border text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                    autoSpeed === 4
                      ? 'border-emerald-600 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                      : 'border-slate-300 dark:border-slate-700'
                  }`}
                >
                  <FastForward className="w-4 h-4" />
                  4x
                </button>
                <button
                  onClick={simQuarter}
                  className="h-10 px-3.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Sim Quarter
                </button>
                <button
                  onClick={simToEnd}
                  className="h-10 px-3.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Sim to End
                </button>
              </div>

              <div className="flex items-center gap-1.5 flex-wrap">
                {TACTICAL_CALLS.map((call) => (
                  <button
                    key={call.id}
                    onClick={() => onUpdateLiveGame({ ...liveGame, tacticalFocus: call.id })}
                    title={call.hint}
                    className={`px-3 py-2 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      liveGame.tacticalFocus === call.id
                        ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900 dark:border-white'
                        : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {call.label}
                  </button>
                ))}
              </div>
            </>
          ) : (
            <div className="w-full flex items-center justify-between gap-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-emerald-600 dark:text-emerald-400">
                <Trophy className="w-5 h-5" />
                Final Score: {awayTeam.abbr} {liveGame.awayScore} – {homeTeam.abbr} {liveGame.homeScore}
              </div>
              <button
                onClick={() => onFinishGame(liveGame)}
                className="h-11 px-5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              >
                Post-Game &amp; Advance Week
              </button>
            </div>
          )}
        </div>

        {/* Real-Time Sideline Coach Headset Feed */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center shrink-0 text-emerald-600 dark:text-emerald-400">
              <Headphones className="w-5 h-5" />
            </div>
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                <span className="font-semibold text-slate-900 dark:text-slate-100">
                  {coachAdvice.headline}
                </span>
                <span className="text-slate-400" aria-hidden="true">·</span>
                <span className="font-mono-data text-slate-500 dark:text-slate-400">
                  Rating {coachAdvice.activeCoach.rating} · Trust {coachAdvice.activeCoach.trust}%
                </span>
                <span className="text-slate-400" aria-hidden="true">·</span>
                <span className="font-mono-data text-slate-500 dark:text-slate-400">
                  HC {coachAdvice.headCoach.name}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                {coachAdvice.rationale}
              </p>
            </div>
          </div>

          {!liveGame.isFinished && (
            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={() => onUpdateLiveGame({ ...liveGame, tacticalFocus: coachAdvice.recommended })}
                disabled={liveGame.tacticalFocus === coachAdvice.recommended}
                className={`h-10 px-4 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  liveGame.tacticalFocus === coachAdvice.recommended
                    ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 cursor-default'
                    : 'border-emerald-600 bg-emerald-600 hover:bg-emerald-500 text-white'
                }`}
              >
                {liveGame.tacticalFocus === coachAdvice.recommended
                  ? `Active: ${coachAdvice.recommended}`
                  : `Call ${coachAdvice.recommended}`}
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Real-Time On-Field Personnel Strip */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h3 className="font-display text-xl font-bold flex items-center gap-2">
            <Users className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            On-Field Personnel Matchup
          </h3>
          <span className="text-xs text-slate-500 dark:text-slate-400 font-mono-data">
            {possTeam.abbr} Offense vs {defTeam.abbr} Defense · Click any player or coach in 3D view to inspect
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Possession Offense */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                {possTeam.city} {possTeam.name} · Active Offense
              </span>
              <span className="font-mono-data text-slate-500 dark:text-slate-400">
                {possTeam.gameplan.offensiveScheme} · OC {possTeam.coaches[1]?.name}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
              {onFieldOffense.map(({ label, player }) => (
                <div
                  key={player.id}
                  className={`rounded-lg border p-2.5 space-y-1 ${
                    player.id === state.userPlayerId
                      ? 'border-emerald-500/60 bg-emerald-500/10'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50'
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px] font-mono-data">
                    <span className="font-bold text-slate-500 dark:text-slate-400">{label}</span>
                    <span className="font-bold text-emerald-600 dark:text-emerald-400">{player.ovr}</span>
                  </div>
                  <div className="text-xs font-semibold truncate">
                    #{player.jerseyNumber} {player.name.split(' ').slice(-1)[0]}
                  </div>
                  <div className="text-[11px] font-mono-data text-slate-500 dark:text-slate-400 truncate">
                    {formatShortStat(player)}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Active Defense */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                {defTeam.city} {defTeam.name} · Active Defense
              </span>
              <span className="font-mono-data text-slate-500 dark:text-slate-400">
                {defTeam.gameplan.defensiveScheme} · DC {defTeam.coaches[2]?.name}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
              {onFieldDefense.map(({ label, player }) => (
                <div
                  key={player.id}
                  className={`rounded-lg border p-2.5 space-y-1 ${
                    player.id === state.userPlayerId
                      ? 'border-emerald-500/60 bg-emerald-500/10'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50'
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px] font-mono-data">
                    <span className="font-bold text-slate-500 dark:text-slate-400">{label}</span>
                    <span className="font-bold text-emerald-600 dark:text-emerald-400">{player.ovr}</span>
                  </div>
                  <div className="text-xs font-semibold truncate">
                    #{player.jerseyNumber} {player.name.split(' ').slice(-1)[0]}
                  </div>
                  <div className="text-[11px] font-mono-data text-slate-500 dark:text-slate-400 truncate">
                    {formatShortStat(player)}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Live Play-by-Play + Real-Time Box Score */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <h3 className="font-display text-xl font-bold">Play-by-Play Log</h3>
          <div className="divide-y divide-slate-200 dark:divide-slate-800 max-h-[380px] overflow-y-auto pr-1">
            {liveGame.plays.map((play) => (
              <div key={play.id} className="py-2.5 text-xs sm:text-sm space-y-0.5">
                <div className="flex items-center justify-between text-[11px] font-mono-data text-slate-500 dark:text-slate-400">
                  <span>
                    Q{play.quarter} {play.clock} · {state.teams[play.possessionTeamId]?.abbr} · {play.down}&amp;{play.yardsToGo}
                  </span>
                  <span className={play.isScore ? 'text-emerald-600 dark:text-emerald-400 font-bold' : play.isTurnover ? 'text-red-500 font-bold' : ''}>
                    {play.awayScore}–{play.homeScore}
                  </span>
                </div>
                <p className={`${play.isScore ? 'font-semibold text-emerald-700 dark:text-emerald-300' : play.isTurnover ? 'font-semibold text-red-600 dark:text-red-400' : 'text-slate-700 dark:text-slate-300'}`}>
                  {play.description}
                </p>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-xl font-bold flex items-center gap-2">
              <Shield className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              {userTeam.abbr} Live Box Score
            </h3>
            <span className="text-xs text-slate-500 dark:text-slate-400">Real-Time Stats</span>
          </div>

          <div className="overflow-x-auto max-h-[380px] overflow-y-auto">
            <table className="w-full text-xs text-left">
              <thead className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="py-2 pr-2 font-medium">Player</th>
                  <th className="py-2 px-2 font-medium">Pos</th>
                  <th className="py-2 pl-2 font-medium text-right">Game Line</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800 font-mono-data">
                {userTeamBoxRows.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="py-6 text-center text-slate-500 dark:text-slate-400 font-sans">
                      Simulate plays to populate live player statistics.
                    </td>
                  </tr>
                ) : (
                  userTeamBoxRows.map(({ player, stats }) => {
                    const parts: string[] = [];
                    if (stats.attempts) parts.push(`${stats.completions ?? 0}/${stats.attempts}, ${stats.passYards ?? 0} PYD, ${stats.passTDs ?? 0} TD`);
                    if (stats.carries) parts.push(`${stats.carries} CAR, ${stats.rushYards ?? 0} RYD, ${stats.rushTDs ?? 0} TD`);
                    if (stats.receptions) parts.push(`${stats.receptions} REC, ${stats.recYards ?? 0} YD, ${stats.recTDs ?? 0} TD`);
                    if (stats.tackles || stats.sacks || stats.defInts) parts.push(`${stats.tackles ?? 0} TKL, ${stats.sacks ?? 0} SCK, ${stats.defInts ?? 0} INT`);
                    if (stats.fgAttempts) parts.push(`${stats.fgMade ?? 0}/${stats.fgAttempts} FG`);
                    return (
                      <tr key={player.id} className={player.isUserCreated ? 'bg-emerald-500/5' : ''}>
                        <td className="py-2 pr-2 font-sans font-medium">
                          {player.name} {player.isUserCreated && <span className="text-emerald-600 dark:text-emerald-400 text-[11px]">(You)</span>}
                        </td>
                        <td className="py-2 px-2 text-slate-500 dark:text-slate-400">{player.position}</td>
                        <td className="py-2 pl-2 text-right">{parts.join(' · ') || 'Active'}</td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
};
