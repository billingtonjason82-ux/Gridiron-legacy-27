import React, { useMemo, useState } from 'react';
import { LeagueState, Player } from '../types/game';
import { PlayerPortrait } from './PlayerPortrait';
import { Award, FastForward, History, RotateCcw, Trophy } from 'lucide-react';

interface CareerHistoryViewProps {
  state: LeagueState;
  onSimFullSeason: () => void;
  onOpenOffseason: () => void;
  onResetCareer: () => void;
}

function getCareerTotals(p: Player) {
  const all = [...p.careerStats, p.currentSeasonStats];
  return all.reduce(
    (acc, s) => ({
      games: acc.games + s.gamesPlayed,
      passYds: acc.passYds + s.passYards,
      passTDs: acc.passTDs + s.passTDs,
      rushYds: acc.rushYds + s.rushYards,
      rushTDs: acc.rushTDs + s.rushTDs,
      recYds: acc.recYds + s.recYards,
      recTDs: acc.recTDs + s.recTDs,
      tackles: acc.tackles + s.tackles,
      sacks: acc.sacks + s.sacks,
      ints: acc.ints + s.defInts,
      av: acc.av + s.av,
    }),
    { games: 0, passYds: 0, passTDs: 0, rushYds: 0, rushTDs: 0, recYds: 0, recTDs: 0, tackles: 0, sacks: 0, ints: 0, av: 0 }
  );
}

export const CareerHistoryView: React.FC<CareerHistoryViewProps> = ({
  state,
  onSimFullSeason,
  onOpenOffseason,
  onResetCareer,
}) => {
  const [subTab, setSubTab] = useState<'ledger' | 'history' | 'hof'>('ledger');
  const [confirmReset, setConfirmReset] = useState(false);

  const user = state.players[state.userPlayerId];
  const userTeam = state.teams[state.userTeamId];
  const userTotals = useMemo(() => getCareerTotals(user), [user]);

  const hofInductees = useMemo(
    () =>
      Object.values(state.players)
        .filter((p) => p.hofInducted)
        .sort((a, b) => b.hofScore - a.hofScore),
    [state.players]
  );

  const hofWatchlist = useMemo(
    () =>
      Object.values(state.players)
        .filter((p) => !p.retired)
        .sort((a, b) => b.hofScore - a.hofScore)
        .slice(0, 8),
    [state.players]
  );

  const allTimePassers = useMemo(
    () =>
      Object.values(state.players)
        .filter((p) => p.position === 'QB')
        .map((p) => ({ player: p, totals: getCareerTotals(p) }))
        .sort((a, b) => b.totals.passYds - a.totals.passYds)
        .slice(0, 6),
    [state.players]
  );

  const allTimeRushers = useMemo(
    () =>
      Object.values(state.players)
        .filter((p) => p.position === 'RB')
        .map((p) => ({ player: p, totals: getCareerTotals(p) }))
        .sort((a, b) => b.totals.rushYds - a.totals.rushYds)
        .slice(0, 6),
    [state.players]
  );

  const hofPct = Math.min(100, Math.round((user.hofScore / 82) * 100));

  return (
    <div className="space-y-6">
      {/* Sub-tabs & Quick Multi-Season Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 w-fit">
          {[
            { id: 'ledger', label: 'Career Ledger' },
            { id: 'history', label: 'Multi-Decade History' },
            { id: 'hof', label: 'Hall of Fame' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setSubTab(tab.id as typeof subTab)}
              className={`px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                subTab === tab.id
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          {state.phase === 'OFFSEASON_CONTRACTS' || state.phase === 'DRAFT_ROOM' ? (
            <button
              onClick={onOpenOffseason}
              className="h-10 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FastForward className="w-4 h-4" />
              {state.phase === 'OFFSEASON_CONTRACTS' ? 'Open Contract Offers' : 'Open Draft Room'}
            </button>
          ) : (
            <button
              onClick={onSimFullSeason}
              className="h-10 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FastForward className="w-4 h-4" />
              Sim to Offseason
            </button>
          )}
          {confirmReset ? (
            <div className="flex items-center gap-2">
              <button
                onClick={onResetCareer}
                className="h-10 px-4 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              >
                Confirm New Career
              </button>
              <button
                onClick={() => setConfirmReset(false)}
                className="h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              onClick={() => setConfirmReset(true)}
              className="h-10 px-3.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              New Career
            </button>
          )}
        </div>
      </div>

      {/* User Career Ledger */}
      {subTab === 'ledger' && (
        <div className="space-y-6">
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="flex items-center gap-4">
              <PlayerPortrait
                appearance={user.appearance}
                jerseyNumber={user.jerseyNumber}
                primaryColor={userTeam.primaryColor}
                secondaryColor={userTeam.secondaryColor}
                size={92}
              />
              <div>
                <h1 className="font-display text-3xl font-bold">{user.name}</h1>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                  {user.position} · #{user.jerseyNumber} · {userTeam.city} {userTeam.name} · Age {user.age}
                </p>
                <p className="text-xs font-mono-data text-emerald-600 dark:text-emerald-400 mt-1">
                  {user.awards.rings} Rings · {user.awards.mvp} MVP
                  {user.awards.opoy > 0 ? ` · ${user.awards.opoy} OPOY` : ''}
                  {user.awards.dpoy > 0 ? ` · ${user.awards.dpoy} DPOY` : ''} · {user.awards.allPro} All-Pro · {user.awards.proBowl} Pro Bowl
                </p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-6 border-t md:border-t-0 md:border-l border-slate-200 dark:border-slate-800 pt-4 md:pt-0 md:pl-6 font-mono-data">
              <div>
                <span className="text-[11px] font-sans text-slate-500 dark:text-slate-400 block">
                  HOF Score
                </span>
                <span className="text-2xl font-bold text-amber-500">{user.hofScore} / 82</span>
              </div>
              <div>
                <span className="text-[11px] font-sans text-slate-500 dark:text-slate-400 block">
                  Career Earnings
                </span>
                <span className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                  ${state.careerEarnings.toFixed(1)}M
                </span>
              </div>
              <div>
                <span className="text-[11px] font-sans text-slate-500 dark:text-slate-400 block">
                  Career AV
                </span>
                <span className="text-2xl font-bold">{userTotals.av}</span>
              </div>
            </div>
          </section>

          {/* HOF Pace Bar */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-2">
            <div className="flex justify-between text-xs font-medium">
              <span>Hall of Fame Induction Pace</span>
              <span className="font-mono-data">{hofPct}% toward automatic Canton threshold</span>
            </div>
            <div className="h-2.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
              <div className="h-full bg-amber-500 transition-all" style={{ width: `${hofPct}%` }} />
            </div>
          </div>

          {/* Season-by-Season User Career Stats */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <h2 className="font-display text-2xl font-bold">Year-by-Year Statistical Ledger</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-xs sm:text-sm text-left font-mono-data">
                <thead className="border-b border-slate-200 dark:border-slate-800 text-xs font-sans text-slate-500 dark:text-slate-400">
                  <tr>
                    <th className="py-2 pr-2">Season</th>
                    <th className="py-2 px-2">Team</th>
                    <th className="py-2 px-2 text-right">GP</th>
                    <th className="py-2 px-2 text-right">AV</th>
                    <th className="py-2 pl-2 text-right">Season Totals</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {[user.currentSeasonStats, ...user.careerStats].map((st, idx) => {
                    const line =
                      user.position === 'QB'
                        ? `${st.passYards} PYD · ${st.passTDs} TD · ${st.interceptions} INT`
                        : user.position === 'RB'
                          ? `${st.rushYards} RYD · ${st.rushTDs} TD · ${st.recYards} REC`
                          : user.position === 'WR' || user.position === 'TE'
                            ? `${st.receptions} REC · ${st.recYards} YD · ${st.recTDs} TD`
                            : `${st.tackles} TKL · ${st.sacks} SCK · ${st.defInts} INT`;
                    return (
                      <tr key={`${st.season}_${idx}`}>
                        <td className="py-2.5 pr-2">{st.season}</td>
                        <td className="py-2.5 px-2">{st.teamAbbr}</td>
                        <td className="py-2.5 px-2 text-right">{st.gamesPlayed}</td>
                        <td className="py-2.5 px-2 text-right text-emerald-600 dark:text-emerald-400">{st.av}</td>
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

      {/* Multi-Decade History */}
      {subTab === 'history' && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
            <h2 className="font-display text-2xl font-bold flex items-center gap-2">
              <History className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
              Season-by-Season League Archive
            </h2>
            {state.history.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Complete your first full season (or click &ldquo;Sim to Offseason&rdquo;) to start recording championship history across decades.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs sm:text-sm text-left">
                  <thead className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                    <tr>
                      <th className="py-2 pr-2 font-medium">Year</th>
                      <th className="py-2 px-2 font-medium">Champion</th>
                      <th className="py-2 px-2 font-medium">Score</th>
                      <th className="py-2 px-2 font-medium">League MVP</th>
                      <th className="py-2 px-2 font-medium">ROTY</th>
                      <th className="py-2 pl-2 font-medium text-right">Your Season</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800 font-mono-data">
                    {state.history.map((h) => (
                      <tr key={h.season}>
                        <td className="py-2.5 pr-2 font-bold">{h.season}</td>
                        <td className="py-2.5 px-2 font-sans font-semibold">{h.championName}</td>
                        <td className="py-2.5 px-2">{h.finalScore}</td>
                        <td className="py-2.5 px-2 font-sans">
                          {h.mvpName} ({h.mvpTeamAbbr})
                        </td>
                        <td className="py-2.5 px-2 font-sans">{h.rotyName}</td>
                        <td className="py-2.5 pl-2 text-right">
                          {h.userRecord} · {h.userSeasonSummary}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
              <h3 className="font-display text-xl font-bold">All-Time Career Passing Leaders</h3>
              <div className="divide-y divide-slate-200 dark:divide-slate-800 text-xs sm:text-sm font-mono-data">
                {allTimePassers.map(({ player, totals }, i) => (
                  <div key={player.id} className="py-2.5 flex justify-between">
                    <span className="font-sans font-medium">
                      {i + 1}. {player.name} {player.retired ? '(Ret.)' : ''}
                    </span>
                    <span>
                      {totals.passYds.toLocaleString()} YDS · {totals.passTDs} TD
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
              <h3 className="font-display text-xl font-bold">All-Time Career Rushing Leaders</h3>
              <div className="divide-y divide-slate-200 dark:divide-slate-800 text-xs sm:text-sm font-mono-data">
                {allTimeRushers.map(({ player, totals }, i) => (
                  <div key={player.id} className="py-2.5 flex justify-between">
                    <span className="font-sans font-medium">
                      {i + 1}. {player.name} {player.retired ? '(Ret.)' : ''}
                    </span>
                    <span>
                      {totals.rushYds.toLocaleString()} YDS · {totals.rushTDs} TD
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Hall of Fame Gallery */}
      {subTab === 'hof' && (
        <div className="space-y-6">
          <section className="relative rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 min-h-[200px] flex flex-col justify-end">
            <img
              src="/src/assets/images/hall_of_fame_gallery_1797486372477.jpg"
              alt="Pro football Hall of Fame bronze bust museum gallery"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/95 via-slate-950/65 to-slate-950/20" />
            <div className="relative z-10 p-6 text-white">
              <p className="text-xs text-amber-400 font-medium">Canton Legacy Wing · Threshold: 82 HOF Score</p>
              <h2 className="font-display text-3xl sm:text-4xl font-extrabold mt-1">
                Pro Football Hall of Fame
              </h2>
              <p className="text-xs sm:text-sm text-slate-300 mt-1 max-w-2xl">
                Legends who surpass the career score threshold upon retirement are immortalized with bronze plaques across multiple decades of league history.
              </p>
            </div>
          </section>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Inducted Class */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
              <h3 className="font-display text-2xl font-bold flex items-center gap-2">
                <Trophy className="w-5 h-5 text-amber-500" />
                Enshrined Legends ({hofInductees.length})
              </h3>
              {hofInductees.length === 0 ? (
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  No retirees have entered the Hall of Fame yet. Advance through multiple seasons to witness veterans retire and earn enshrinement.
                </p>
              ) : (
                <div className="divide-y divide-slate-200 dark:divide-slate-800">
                  {hofInductees.map((p) => (
                    <div key={p.id} className="py-3.5 flex items-center justify-between gap-3">
                      <div>
                        <div className="text-sm font-bold">
                          {p.name} · {p.position}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          Class of {p.hofYear} · {p.awards.rings} Rings · {p.awards.mvp} MVP · {p.awards.allPro} All-Pro
                        </div>
                      </div>
                      <span className="font-mono-data text-sm font-bold text-amber-500">
                        {p.hofScore} PTS
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Active HOF Pace Tracker */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
              <h3 className="font-display text-2xl font-bold flex items-center gap-2">
                <Award className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                Active Players HOF Tracker
              </h3>
              <div className="divide-y divide-slate-200 dark:divide-slate-800">
                {hofWatchlist.map((p) => (
                  <div key={p.id} className="py-3 flex items-center justify-between gap-3">
                    <div>
                      <div className={`text-sm font-semibold ${p.isUserCreated ? 'text-emerald-600 dark:text-emerald-400' : ''}`}>
                        {p.name} ({p.position}, {p.age}y)
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {p.awards.rings}R · {p.awards.mvp} MVP · {p.awards.proBowl} PB
                      </div>
                    </div>
                    <span className="font-mono-data text-xs font-bold">{p.hofScore} / 82</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
