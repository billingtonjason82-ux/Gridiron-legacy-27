import React, { useEffect, useMemo, useState } from 'react';
import { getTeamRatings } from '../engine/simulator';
import { ContractOffer, FranchiseSettings, LeagueState } from '../types/game';
import { Flame, Gavel, Settings, Trophy } from 'lucide-react';

interface LeagueDraftViewProps {
  state: LeagueState;
  onDraftPick: (prospectId: string) => void;
  onSimAiDraft: () => void;
  onSkipDraftToNextSeason: () => void;
  onSignContract: (offer: ContractOffer) => void;
  onUpdateSettings: (settings: FranchiseSettings) => void;
}

export const LeagueDraftView: React.FC<LeagueDraftViewProps> = ({
  state,
  onDraftPick,
  onSimAiDraft,
  onSkipDraftToNextSeason,
  onSignContract,
  onUpdateSettings,
}) => {
  const defaultTab =
    state.phase === 'DRAFT_ROOM' || state.phase === 'OFFSEASON_CONTRACTS' ? 'draft' : 'standings';
  const [subTab, setSubTab] = useState<'standings' | 'draft' | 'rivalries' | 'settings'>(defaultTab);
  const [posFilter, setPosFilter] = useState<string>('ALL');

  useEffect(() => {
    if (state.phase === 'DRAFT_ROOM' || state.phase === 'OFFSEASON_CONTRACTS') {
      setSubTab('draft');
    }
  }, [state.phase]);

  const { atlTeams, pacTeams } = useMemo(() => {
    const sortConf = (conf: 'Atlantic' | 'Pacific') =>
      Object.values(state.teams)
        .filter((t) => t.conference === conf)
        .sort((a, b) => b.wins - a.wins || (b.pointsFor - b.pointsAgainst) - (a.pointsFor - a.pointsAgainst));
    return {
      atlTeams: sortConf('Atlantic'),
      pacTeams: sortConf('Pacific'),
    };
  }, [state.teams]);

  const teamOvrMap = useMemo(() => {
    const map: Record<string, number> = {};
    for (const t of Object.values(state.teams)) {
      map[t.id] = getTeamRatings(t, state.players).ovr;
    }
    return map;
  }, [state.teams, state.players]);

  const currentPickTeamId =
    state.phase === 'DRAFT_ROOM'
      ? state.draftOrder[state.currentDraftPickIndex % state.draftOrder.length]
      : null;
  const isUserOnClock = currentPickTeamId === state.userTeamId;
  const currentRound = Math.floor(state.currentDraftPickIndex / state.draftOrder.length) + 1;
  const currentPickTeam = currentPickTeamId ? state.teams[currentPickTeamId] : null;

  const filteredProspects = useMemo(
    () => state.draftClass.filter((p) => posFilter === 'ALL' || p.position === posFilter),
    [state.draftClass, posFilter]
  );

  const statLeaders = useMemo(
    () =>
      Object.values(state.players)
        .filter((p) => !p.retired)
        .sort((a, b) => b.currentSeasonStats.av - a.currentSeasonStats.av)
        .slice(0, 8),
    [state.players]
  );

  return (
    <div className="space-y-6">
      {/* Sub-tabs */}
      <div className="flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 w-fit overflow-x-auto max-w-full">
        {[
          { id: 'standings', label: 'Standings & Leaders' },
          {
            id: 'draft',
            label:
              state.phase === 'OFFSEASON_CONTRACTS'
                ? 'Contract Offers'
                : state.phase === 'DRAFT_ROOM'
                  ? 'Draft Room (Live)'
                  : 'Scouting & Draft Board',
          },
          { id: 'rivalries', label: 'Division Rivalries' },
          { id: 'settings', label: 'Franchise Settings' },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setSubTab(tab.id as typeof subTab)}
            className={`px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              subTab === tab.id
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Standings & Stat Leaders */}
      {subTab === 'standings' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {[
              { title: 'Atlantic Conference', teams: atlTeams },
              { title: 'Pacific Conference', teams: pacTeams },
            ].map((group) => (
              <div
                key={group.title}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-2xl font-bold flex items-center gap-2">
                    <Trophy className="w-4 h-4 text-amber-500" />
                    {group.title}
                  </h2>
                  <span className="text-xs text-slate-500 dark:text-slate-400">Top 2 Reach Playoffs</span>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-xs sm:text-sm text-left">
                    <thead className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                      <tr>
                        <th className="py-2 pr-2 font-medium">#</th>
                        <th className="py-2 px-2 font-medium">Franchise</th>
                        <th className="py-2 px-2 font-medium text-right">W</th>
                        <th className="py-2 px-2 font-medium text-right">L</th>
                        <th className="py-2 px-2 font-medium text-right">DIFF</th>
                        <th className="py-2 pl-2 font-medium text-right">OVR</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800 font-mono-data">
                      {group.teams.map((t, idx) => {
                        const isUser = t.id === state.userTeamId;
                        const diff = t.pointsFor - t.pointsAgainst;
                        const ovr = teamOvrMap[t.id] ?? 75;
                        return (
                          <tr
                            key={t.id}
                            className={isUser ? 'bg-emerald-500/10 font-semibold' : ''}
                          >
                            <td className="py-2.5 pr-2 text-slate-500 dark:text-slate-400">{idx + 1}</td>
                            <td className="py-2.5 px-2 font-sans">
                              <span className="font-semibold">{t.city} {t.name}</span>
                              {idx < 2 && (
                                <span className="ml-2 text-[11px] text-emerald-600 dark:text-emerald-400">
                                  Playoff Seed
                                </span>
                              )}
                            </td>
                            <td className="py-2.5 px-2 text-right">{t.wins}</td>
                            <td className="py-2.5 px-2 text-right">{t.losses}</td>
                            <td className={`py-2.5 px-2 text-right ${diff >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-500'}`}>
                              {diff >= 0 ? `+${diff}` : diff}
                            </td>
                            <td className="py-2.5 pl-2 text-right">{ovr}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
          </div>

          {/* Season MVP / Stat Leaders */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <h2 className="font-display text-2xl font-bold">Season MVP Race &amp; Stat Leaders</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-xs sm:text-sm text-left">
                <thead className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                  <tr>
                    <th className="py-2 pr-2 font-medium">Player</th>
                    <th className="py-2 px-2 font-medium">Team</th>
                    <th className="py-2 px-2 font-medium">Pos</th>
                    <th className="py-2 px-2 font-medium text-right">AV</th>
                    <th className="py-2 pl-2 font-medium text-right">Season Production</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800 font-mono-data">
                  {statLeaders.map((p) => {
                    const st = p.currentSeasonStats;
                    const line =
                      p.position === 'QB'
                        ? `${st.passYards} PYD · ${st.passTDs} TD · ${st.interceptions} INT`
                        : p.position === 'RB'
                          ? `${st.rushYards} RYD · ${st.rushTDs} TD`
                          : p.position === 'WR' || p.position === 'TE'
                            ? `${st.receptions} REC · ${st.recYards} YD · ${st.recTDs} TD`
                            : `${st.tackles} TKL · ${st.sacks} SCK · ${st.defInts} INT`;
                    return (
                      <tr key={p.id} className={p.isUserCreated ? 'bg-emerald-500/10' : ''}>
                        <td className="py-2.5 pr-2 font-sans font-semibold">{p.name}</td>
                        <td className="py-2.5 px-2">{st.teamAbbr}</td>
                        <td className="py-2.5 px-2">{p.position}</td>
                        <td className="py-2.5 px-2 text-right text-emerald-600 dark:text-emerald-400 font-bold">
                          {st.av}
                        </td>
                        <td className="py-2.5 pl-2 text-right">{line}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Draft Room & Contract Negotiations */}
      {subTab === 'draft' && (
        <div className="space-y-6">
          {/* Contract Offers Window */}
          {state.phase === 'OFFSEASON_CONTRACTS' && state.contractOffers.length > 0 && (
            <section className="rounded-2xl border border-amber-500/50 bg-white dark:bg-slate-900 p-6 space-y-4">
              <div>
                <h2 className="font-display text-3xl font-bold">Free Agency &amp; Contract Negotiations</h2>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
                  Your current contract has expired. Choose where to sign your next multi-year deal before the Rookie Draft begins.
                </p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {state.contractOffers.map((offer) => (
                  <div
                    key={offer.id}
                    className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-col justify-between gap-4"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-2xl font-bold">{offer.teamName}</span>
                        <span className="font-mono-data text-sm font-bold text-emerald-600 dark:text-emerald-400">
                          {offer.years} yrs · ${(offer.annualSalary * offer.years).toFixed(1)}M
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                        ${offer.annualSalary}M/yr · ${offer.signingBonus}M Signing Bonus · {offer.rolePromise} · {offer.schemeFit}% Scheme Fit
                      </p>
                    </div>
                    <button
                      onClick={() => onSignContract(offer)}
                      className="h-11 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold cursor-pointer"
                    >
                      Sign with {offer.teamAbbr}
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Draft Auditorium Banner */}
          <section className="relative rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 min-h-[180px] flex flex-col justify-end">
            <img
              src="/src/assets/images/draft_stage_backdrop_1797486372426.jpg"
              alt="Professional football draft night stage"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/95 via-slate-950/70 to-slate-950/30" />
            <div className="relative z-10 p-6 text-white flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <p className="text-xs text-emerald-400 font-medium">
                  {state.phase === 'DRAFT_ROOM'
                    ? `Round ${currentRound} · Pick #${state.currentDraftPickIndex + 1} · On the Clock: ${currentPickTeam?.city} ${currentPickTeam?.name}`
                    : `Upcoming ${state.season + 1} Rookie Scouting Board`}
                </p>
                <h2 className="font-display text-3xl font-extrabold mt-1">
                  {state.phase === 'DRAFT_ROOM' ? 'Live League Draft Room' : 'Combine & Prospect Big Board'}
                </h2>
              </div>

              {state.phase === 'DRAFT_ROOM' && (
                <div className="flex items-center gap-2.5 shrink-0">
                  {!isUserOnClock && (
                    <button
                      onClick={onSimAiDraft}
                      className="h-10 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Gavel className="w-4 h-4" />
                      Sim to My Pick
                    </button>
                  )}
                  <button
                    onClick={onSkipDraftToNextSeason}
                    className="h-10 px-4 rounded-lg bg-white/15 hover:bg-white/25 text-white text-xs sm:text-sm font-medium cursor-pointer"
                  >
                    Auto-Complete Draft
                  </button>
                </div>
              )}
            </div>
          </section>

          {/* Draft Prospects Board */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-1.5 overflow-x-auto">
                {['ALL', 'QB', 'RB', 'WR', 'TE', 'OL', 'DL', 'LB', 'CB', 'S'].map((pos) => (
                  <button
                    key={pos}
                    onClick={() => setPosFilter(pos)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-mono-data font-semibold cursor-pointer ${
                      posFilter === pos
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {pos}
                  </button>
                ))}
              </div>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {filteredProspects.length} Prospects Available
              </span>
            </div>

            <div className="divide-y divide-slate-200 dark:divide-slate-800 max-h-[480px] overflow-y-auto">
              {filteredProspects.slice(0, 32).map((pr) => (
                <div key={pr.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2.5">
                      <span className="font-mono-data text-xs font-bold text-emerald-600 dark:text-emerald-400 w-7">
                        {pr.position}
                      </span>
                      <span className="text-sm font-semibold">{pr.name}</span>
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        {pr.college} · Age {pr.age}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 pl-9">
                      40-Yd: {pr.combine40} · Bench: {pr.benchReps} reps · Grade {pr.scoutGrade} · {pr.strengths[0]}
                    </p>
                  </div>

                  <div className="flex items-center gap-4 pl-9 sm:pl-0 shrink-0">
                    <div className="text-right font-mono-data text-xs">
                      <div className="font-bold text-sm">{pr.ovr} OVR</div>
                      <div className="text-slate-500 dark:text-slate-400">{pr.potential} POT</div>
                    </div>
                    {state.phase === 'DRAFT_ROOM' && isUserOnClock && (
                      <button
                        onClick={() => onDraftPick(pr.id)}
                        className="h-10 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
                      >
                        Draft
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Rivalries */}
      {subTab === 'rivalries' && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
          <h2 className="font-display text-2xl font-bold flex items-center gap-2">
            <Flame className="w-5 h-5 text-amber-500" />
            Active League Rivalries
          </h2>
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {state.rivalries.map((r) => {
              const tA = state.teams[r.teamAId];
              const tB = state.teams[r.teamBId];
              if (!tA || !tB) return null;
              return (
                <div key={r.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-bold">
                      {r.name} · {tA.abbr} ({r.aWins}) vs {tB.abbr} ({r.bWins})
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{r.lastSpark}</p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <div className="w-28 h-2 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                      <div className="h-full bg-amber-500" style={{ width: `${r.intensity}%` }} />
                    </div>
                    <span className="font-mono-data text-xs font-semibold">{r.intensity}% Heat</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Franchise Settings */}
      {subTab === 'settings' && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
          <div className="flex items-center gap-2">
            <Settings className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
            <h2 className="font-display text-2xl font-bold">Customizable Franchise Settings</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                Salary Cap ($M)
              </label>
              <input
                type="number"
                min={180}
                max={400}
                value={state.settings.salaryCap}
                onChange={(e) => {
                  const raw = Number(e.target.value);
                  if (!Number.isNaN(raw)) {
                    onUpdateSettings({ ...state.settings, salaryCap: raw });
                  }
                }}
                onBlur={(e) =>
                  onUpdateSettings({
                    ...state.settings,
                    salaryCap: Math.max(180, Math.min(400, Number(e.target.value) || 255)),
                  })
                }
                className="w-full h-11 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm font-mono-data"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                Quarter Length
              </label>
              <select
                value={state.settings.quarterMinutes}
                onChange={(e) =>
                  onUpdateSettings({
                    ...state.settings,
                    quarterMinutes: Number(e.target.value) as 10 | 12 | 15,
                  })
                }
                className="w-full h-11 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
              >
                <option value={10}>10 Minutes</option>
                <option value={12}>12 Minutes</option>
                <option value={15}>15 Minutes</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                Progression Speed
              </label>
              <select
                value={state.settings.progressionSpeed}
                onChange={(e) =>
                  onUpdateSettings({
                    ...state.settings,
                    progressionSpeed: e.target.value as FranchiseSettings['progressionSpeed'],
                  })
                }
                className="w-full h-11 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
              >
                <option value="Slow">Slow</option>
                <option value="Normal">Normal</option>
                <option value="Fast">Fast</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                Trade Difficulty
              </label>
              <select
                value={state.settings.tradeDifficulty}
                onChange={(e) =>
                  onUpdateSettings({
                    ...state.settings,
                    tradeDifficulty: e.target.value as FranchiseSettings['tradeDifficulty'],
                  })
                }
                className="w-full h-11 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
              >
                <option value="Casual">Casual</option>
                <option value="Realistic">Realistic</option>
                <option value="Strict">Strict</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                Injury Frequency
              </label>
              <select
                value={state.settings.injuryFrequency}
                onChange={(e) =>
                  onUpdateSettings({
                    ...state.settings,
                    injuryFrequency: e.target.value as FranchiseSettings['injuryFrequency'],
                  })
                }
                className="w-full h-11 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
              >
                <option value="Low">Low</option>
                <option value="Realistic">Realistic</option>
                <option value="High">High</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                Draft Class Quality
              </label>
              <select
                value={state.settings.draftClassQuality}
                onChange={(e) =>
                  onUpdateSettings({
                    ...state.settings,
                    draftClassQuality: e.target.value as FranchiseSettings['draftClassQuality'],
                  })
                }
                className="w-full h-11 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
              >
                <option value="Balanced">Balanced</option>
                <option value="Loaded">Loaded</option>
                <option value="Scarcity">Scarcity</option>
              </select>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
