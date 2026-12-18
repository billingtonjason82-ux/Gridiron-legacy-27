import React, { useEffect, useMemo, useRef, useState } from 'react';
import { POSITIONS } from '../engine/constants';
import {
  evaluateTradeProposal,
  getPickTradeValue,
  getPlayerTradeValue,
  getTeamCapUsed,
} from '../engine/simulator';
import { LeagueState, Player, Position } from '../types/game';
import { Player3DViewer } from './Player3DViewer';
import { ArrowLeftRight, DollarSign, Search, UserCheck } from 'lucide-react';

interface RosterTradeViewProps {
  state: LeagueState;
  onExecuteTrade: (
    partnerTeamId: string,
    userPlayerIds: string[],
    userPickIds: string[],
    partnerPlayerIds: string[],
    partnerPickIds: string[]
  ) => void;
}

export const RosterTradeView: React.FC<RosterTradeViewProps> = ({ state, onExecuteTrade }) => {
  const [subTab, setSubTab] = useState<'roster' | 'trade'>('roster');
  const [posFilter, setPosFilter] = useState<Position | 'ALL'>('ALL');
  const [selectedTeamId, setSelectedTeamId] = useState(state.userTeamId);
  const prevUserTeamRef = useRef(state.userTeamId);
  const [searchQuery, setSearchQuery] = useState('');
  const [inspectedPlayerId, setInspectedPlayerId] = useState<string>(state.userPlayerId);

  useEffect(() => {
    if (prevUserTeamRef.current !== state.userTeamId) {
      if (selectedTeamId === prevUserTeamRef.current) {
        setSelectedTeamId(state.userTeamId);
      }
      prevUserTeamRef.current = state.userTeamId;
    }
  }, [state.userTeamId, selectedTeamId]);

  // Trade Machine State
  const otherTeams = useMemo(
    () => Object.values(state.teams).filter((t) => t.id !== state.userTeamId),
    [state.teams, state.userTeamId]
  );
  const [partnerId, setPartnerId] = useState<string>(() => otherTeams[0]?.id ?? '');
  const [userSendPlayers, setUserSendPlayers] = useState<string[]>([]);
  const [userSendPicks, setUserSendPicks] = useState<string[]>([]);
  const [partnerSendPlayers, setPartnerSendPlayers] = useState<string[]>([]);
  const [partnerSendPicks, setPartnerSendPicks] = useState<string[]>([]);
  const [tradeNotice, setTradeNotice] = useState<string | null>(null);

  const activeTeam = state.teams[selectedTeamId] ?? state.teams[state.userTeamId];
  const capUsed = useMemo(() => getTeamCapUsed(activeTeam, state.players), [activeTeam, state.players]);
  const capSpace = Number((state.settings.salaryCap - capUsed).toFixed(1));

  const rosterPlayers = useMemo(() => {
    return activeTeam.rosterIds
      .map((id) => state.players[id])
      .filter((p): p is Player => {
        if (!p) return false;
        if (posFilter !== 'ALL' && p.position !== posFilter) return false;
        if (searchQuery.trim() && !p.name.toLowerCase().includes(searchQuery.toLowerCase())) return false;
        return true;
      })
      .sort((a, b) => b.ovr - a.ovr);
  }, [activeTeam, state.players, posFilter, searchQuery]);

  const inspected = state.players[inspectedPlayerId] ?? rosterPlayers[0];
  const inspectedTeam = inspected?.teamId ? state.teams[inspected.teamId] : activeTeam;

  // Trade Evaluation
  const userTeam = state.teams[state.userTeamId];
  const partnerTeam = otherTeams.find((t) => t.id === partnerId) ?? otherTeams[0];

  const userTradablePlayers = useMemo(
    () =>
      userTeam.rosterIds
        .map((id) => state.players[id])
        .filter((p): p is Player => Boolean(p && !p.isUserCreated))
        .sort((a, b) => b.ovr - a.ovr),
    [userTeam.rosterIds, state.players]
  );

  const partnerTradablePlayers = useMemo(
    () =>
      (partnerTeam?.rosterIds ?? [])
        .map((id) => state.players[id])
        .filter((p): p is Player => Boolean(p))
        .sort((a, b) => b.ovr - a.ovr),
    [partnerTeam, state.players]
  );
  const tradeEval = useMemo(() => {
    if (!partnerTeam) return null;
    return evaluateTradeProposal(
      state,
      partnerTeam.id,
      userSendPlayers,
      userSendPicks,
      partnerSendPlayers,
      partnerSendPicks
    );
  }, [state, partnerTeam, userSendPlayers, userSendPicks, partnerSendPlayers, partnerSendPicks]);

  const toggleItem = (list: string[], setList: React.Dispatch<React.SetStateAction<string[]>>, id: string) => {
    setTradeNotice(null);
    setList((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handlePartnerChange = (newPartnerId: string) => {
    setPartnerId(newPartnerId);
    setPartnerSendPlayers([]);
    setPartnerSendPicks([]);
    setTradeNotice(null);
  };

  const handleCompleteTrade = () => {
    if (!tradeEval?.accepted || !partnerTeam) return;
    onExecuteTrade(
      partnerTeam.id,
      userSendPlayers,
      userSendPicks,
      partnerSendPlayers,
      partnerSendPicks
    );
    setUserSendPlayers([]);
    setUserSendPicks([]);
    setPartnerSendPlayers([]);
    setPartnerSendPicks([]);
    setTradeNotice(`Trade finalized with ${partnerTeam.city} ${partnerTeam.name}!`);
  };

  return (
    <div className="space-y-6">
      {/* Sub-navigation & Cap Strip */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 w-fit">
          <button
            onClick={() => setSubTab('roster')}
            className={`px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              subTab === 'roster'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Roster &amp; Player Profiles
          </button>
          <button
            onClick={() => setSubTab('trade')}
            className={`px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              subTab === 'trade'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Dynamic Trade Machine
          </button>
        </div>

        <div className="flex items-center gap-5 text-xs font-mono-data">
          <div>
            <span className="text-slate-500 dark:text-slate-400 mr-1.5">Payroll:</span>
            <span className="font-semibold">${capUsed}M / ${state.settings.salaryCap}M</span>
          </div>
          <div>
            <span className="text-slate-500 dark:text-slate-400 mr-1.5">Cap Space:</span>
            <span className={`font-semibold ${capSpace >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-500'}`}>
              ${capSpace}M
            </span>
          </div>
        </div>
      </div>

      {subTab === 'roster' ? (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Roster Table (Left 7 cols) */}
          <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <select
                value={activeTeam.id}
                onChange={(e) => setSelectedTeamId(e.target.value)}
                className="h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm font-semibold"
              >
                {Object.values(state.teams).map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.city} {t.name} ({t.wins}-{t.losses})
                  </option>
                ))}
              </select>

              <div className="relative flex-1 sm:max-w-xs">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search player name..."
                  className="w-full h-10 pl-9 pr-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs sm:text-sm"
                />
              </div>
            </div>

            {/* Position Filter */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              <button
                onClick={() => setPosFilter('ALL')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold shrink-0 cursor-pointer ${
                  posFilter === 'ALL'
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                }`}
              >
                All ({activeTeam.rosterIds.length})
              </button>
              {POSITIONS.map((pos) => (
                <button
                  key={pos}
                  onClick={() => setPosFilter(pos)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-mono-data font-semibold shrink-0 cursor-pointer ${
                    posFilter === pos
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {pos}
                </button>
              ))}
            </div>

            <div className="overflow-x-auto max-h-[540px] overflow-y-auto">
              <table className="w-full text-xs sm:text-sm text-left">
                <thead className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                  <tr>
                    <th className="py-2 pr-2 font-medium">Player</th>
                    <th className="py-2 px-2 font-medium">Pos</th>
                    <th className="py-2 px-2 font-medium text-right">Age</th>
                    <th className="py-2 px-2 font-medium text-right">OVR</th>
                    <th className="py-2 px-2 font-medium text-right">POT</th>
                    <th className="py-2 pl-2 font-medium text-right">Salary</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {rosterPlayers.map((p) => {
                    const selected = inspected?.id === p.id;
                    return (
                      <tr
                        key={p.id}
                        onClick={() => setInspectedPlayerId(p.id)}
                        className={`cursor-pointer transition-colors ${
                          selected
                            ? 'bg-emerald-500/10'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                        }`}
                      >
                        <td className="py-2.5 pr-2">
                          <div className="font-semibold flex items-center gap-1.5">
                            <span>#{p.jerseyNumber} {p.name}</span>
                            {p.isUserCreated && (
                              <UserCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                            )}
                          </div>
                          {p.injuryWeeks > 0 && (
                            <span className="text-[11px] text-red-500">
                              Injured ({p.injuryWeeks}w)
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-2 font-mono-data text-xs">{p.position}</td>
                        <td className="py-2.5 px-2 font-mono-data text-right">{p.age}</td>
                        <td className="py-2.5 px-2 font-mono-data font-bold text-right text-emerald-600 dark:text-emerald-400">
                          {p.ovr}
                        </td>
                        <td className="py-2.5 px-2 font-mono-data text-right text-slate-500 dark:text-slate-400">
                          {p.potential}
                        </td>
                        <td className="py-2.5 pl-2 font-mono-data text-right">
                          ${p.contract.annualSalary}M
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Detailed Player Profile Inspector (Right 5 cols) */}
          <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
            {inspected ? (
              <>
                <Player3DViewer
                  appearance={inspected.appearance}
                  jerseyNumber={inspected.jerseyNumber}
                  primaryColor={inspectedTeam?.primaryColor}
                  secondaryColor={inspectedTeam?.secondaryColor}
                  showHelmet={true}
                  heightClass="h-44"
                />
                <div className="min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-display text-2xl font-bold truncate">{inspected.name}</h2>
                    <span className="font-mono-data text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                      {inspected.ovr} OVR
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {inspected.position} · #{inspected.jerseyNumber} · Age {inspected.age} · {inspected.college}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    {inspected.potentialTier} (Pot {inspected.potential}) · Drafted {inspected.draftInfo.year} Rd {inspected.draftInfo.round}
                  </p>
                </div>

                {/* Contract & Awards Row */}
                <div className="grid grid-cols-3 gap-3 py-3 border-y border-slate-200 dark:border-slate-800 text-xs">
                  <div>
                    <span className="text-slate-500 dark:text-slate-400 block">Contract</span>
                    <span className="font-mono-data font-semibold">
                      ${inspected.contract.annualSalary}M · {inspected.contract.yearsLeft}y
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 dark:text-slate-400 block">Morale</span>
                    <span className="font-mono-data font-semibold">{inspected.morale}%</span>
                  </div>
                  <div>
                    <span className="text-slate-500 dark:text-slate-400 block">Awards</span>
                    <span className="font-mono-data font-semibold">
                      {inspected.awards.rings}R · {inspected.awards.mvp} MVP · {inspected.awards.proBowl} PB
                    </span>
                  </div>
                </div>

                {/* Core Attribute Breakdown */}
                <div className="space-y-2.5">
                  <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    Scouting Attribute Grades
                  </h3>
                  <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
                    {[
                      ['Speed', inspected.attributes.speed],
                      ['Strength', inspected.attributes.strength],
                      ['Agility', inspected.attributes.agility],
                      ['Football IQ', inspected.attributes.awareness],
                      ['Throw Power', inspected.attributes.throwPower],
                      ['Accuracy', inspected.attributes.throwAccuracy],
                      ['Catching', inspected.attributes.catching],
                      ['Tackling', inspected.attributes.tackling],
                      ['Blocking', inspected.attributes.blocking],
                      ['Stamina', inspected.attributes.stamina],
                    ].map(([label, val]) => (
                      <div key={String(label)} className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-1">
                        <span className="text-slate-600 dark:text-slate-400">{label}</span>
                        <span className="font-mono-data font-semibold">{val}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Season & Career Stat Log */}
                <div className="space-y-2">
                  <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    Season &amp; Career Production
                  </h3>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs font-mono-data text-left">
                      <thead className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                        <tr>
                          <th className="py-1.5 pr-2">Yr</th>
                          <th className="py-1.5 px-2">Tm</th>
                          <th className="py-1.5 px-2 text-right">GP</th>
                          <th className="py-1.5 pl-2 text-right">Key Stats</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                        {[inspected.currentSeasonStats, ...inspected.careerStats].slice(0, 6).map((st, idx) => {
                          const summary =
                            inspected.position === 'QB'
                              ? `${st.passYards} PYD · ${st.passTDs} TD · ${st.interceptions} INT`
                              : inspected.position === 'RB'
                                ? `${st.rushYards} RYD · ${st.rushTDs} TD · ${st.recYards} REC`
                                : inspected.position === 'WR' || inspected.position === 'TE'
                                  ? `${st.receptions} REC · ${st.recYards} YD · ${st.recTDs} TD`
                                  : inspected.position === 'K'
                                    ? `${st.fgMade}/${st.fgAttempts} FG`
                                    : `${st.tackles} TKL · ${st.sacks} SCK · ${st.defInts} INT`;
                          return (
                            <tr key={`${st.season}_${idx}`}>
                              <td className="py-1.5 pr-2">{st.season}</td>
                              <td className="py-1.5 px-2">{st.teamAbbr}</td>
                              <td className="py-1.5 px-2 text-right">{st.gamesPlayed}</td>
                              <td className="py-1.5 pl-2 text-right">{summary}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            ) : (
              <p className="text-sm text-slate-500">Select a player to inspect full profile.</p>
            )}
          </div>
        </section>
      ) : (
        /* Dynamic Trade Machine */
        <section className="space-y-6">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-2xl font-bold flex items-center gap-2">
                  <ArrowLeftRight className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                  League Trade Machine
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Difficulty: {state.settings.tradeDifficulty} · AI GMs weigh OVR, age curve, potential, and pick value.
                </p>
              </div>
              <select
                value={partnerTeam?.id}
                onChange={(e) => handlePartnerChange(e.target.value)}
                className="h-11 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm font-semibold"
              >
                {otherTeams.map((t) => (
                  <option key={t.id} value={t.id}>
                    Partner: {t.city} {t.name} ({t.wins}-{t.losses})
                  </option>
                ))}
              </select>
            </div>

            {tradeEval && (
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <p className="text-xs sm:text-sm font-medium">{tradeEval.gmMessage}</p>
                  <p className="text-xs font-mono-data text-slate-500 dark:text-slate-400">
                    Your Offer Value: {tradeEval.userOfferVal} pts · Partner Ask Value: {tradeEval.partnerAskVal} pts
                  </p>
                  {tradeNotice && (
                    <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">{tradeNotice}</p>
                  )}
                </div>

                <button
                  onClick={handleCompleteTrade}
                  disabled={!tradeEval.accepted}
                  className="h-11 px-5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Execute Trade
                </button>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* User Side */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
              <h3 className="font-display text-xl font-bold">
                {userTeam.city} {userTeam.name} Assets
              </h3>

              <div>
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 block mb-2">
                  Draft Picks
                </span>
                <div className="flex flex-wrap gap-2">
                  {userTeam.draftPicks.slice(0, 8).map((pk) => {
                    const active = userSendPicks.includes(pk.id);
                    return (
                      <button
                        key={pk.id}
                        onClick={() => toggleItem(userSendPicks, setUserSendPicks, pk.id)}
                        className={`px-3 py-1.5 rounded-lg border text-xs font-mono-data cursor-pointer ${
                          active
                            ? 'bg-emerald-600 text-white border-emerald-600'
                            : 'border-slate-200 dark:border-slate-800'
                        }`}
                      >
                        {pk.year} Rd {pk.round} ({pk.originalTeamAbbr}) · {getPickTradeValue(pk, state.season)}p
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="divide-y divide-slate-200 dark:divide-slate-800 max-h-[340px] overflow-y-auto">
                {userTradablePlayers.map((p) => {
                  const active = userSendPlayers.includes(p.id);
                  return (
                    <button
                      key={p.id}
                      onClick={() => toggleItem(userSendPlayers, setUserSendPlayers, p.id)}
                      className={`w-full py-2.5 px-2 flex items-center justify-between text-xs text-left cursor-pointer ${
                        active ? 'bg-emerald-500/10 font-semibold' : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                      }`}
                    >
                      <span>
                        {p.position} · {p.name} ({p.age}y)
                      </span>
                      <span className="font-mono-data">
                        {p.ovr} OVR · {getPlayerTradeValue(p)} pts
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Partner Side */}
            {partnerTeam && (
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
                <h3 className="font-display text-xl font-bold">
                  {partnerTeam.city} {partnerTeam.name} Assets
                </h3>

                <div>
                  <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 block mb-2">
                    Draft Picks
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {partnerTeam.draftPicks.slice(0, 8).map((pk) => {
                      const active = partnerSendPicks.includes(pk.id);
                      return (
                        <button
                          key={pk.id}
                          onClick={() => toggleItem(partnerSendPicks, setPartnerSendPicks, pk.id)}
                          className={`px-3 py-1.5 rounded-lg border text-xs font-mono-data cursor-pointer ${
                            active
                              ? 'bg-emerald-600 text-white border-emerald-600'
                              : 'border-slate-200 dark:border-slate-800'
                          }`}
                        >
                          {pk.year} Rd {pk.round} ({pk.originalTeamAbbr}) · {getPickTradeValue(pk, state.season)}p
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="divide-y divide-slate-200 dark:divide-slate-800 max-h-[340px] overflow-y-auto">
                  {partnerTradablePlayers.map((p) => {
                    const active = partnerSendPlayers.includes(p.id);
                    return (
                      <button
                        key={p.id}
                        onClick={() => toggleItem(partnerSendPlayers, setPartnerSendPlayers, p.id)}
                        className={`w-full py-2.5 px-2 flex items-center justify-between text-xs text-left cursor-pointer ${
                          active ? 'bg-emerald-500/10 font-semibold' : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                        }`}
                      >
                        <span>
                          {p.position} · {p.name} ({p.age}y)
                        </span>
                        <span className="font-mono-data flex items-center gap-2">
                          <DollarSign className="w-3 h-3 text-slate-400" />
                          {p.contract.annualSalary}M · {p.ovr} OVR · {getPlayerTradeValue(p)} pts
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
};
