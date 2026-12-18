import React, { useMemo, useState } from 'react';
import { DEFENSIVE_SCHEMES, OFFENSIVE_SCHEMES } from '../engine/constants';
import { generateCoach } from '../engine/generator';
import { getTeamRatings } from '../engine/simulator';
import {
  Coach,
  DefensiveScheme,
  FourthDownStyle,
  Gameplan,
  LeagueState,
  OffensiveScheme,
  PlayTempo,
} from '../types/game';
import { RefreshCw, Shield, Sliders, Trophy, UserCheck, Users, Zap } from 'lucide-react';

interface GameplanViewProps {
  state: LeagueState;
  onUpdateGameplan: (gp: Gameplan) => void;
  onHireCoach: (role: Coach['role'], newCoach: Coach, alignScheme: boolean) => void;
}

const OFF_DESC: Record<OffensiveScheme, string> = {
  'West Coast': 'High-percentage rhythm passes, YAC slant concepts, and ball control.',
  'Air Raid': 'Four-wide vertical spacing, aggressive deep shots, and high tempo.',
  'Smashmouth Run': 'Power gap blocking, heavy play-action, and clock domination.',
  'Spread Option': 'RPO reads, quarterback mobility threats, and perimeter speed.',
  'Pro Style': 'Balanced under-center formations, tight end seams, and adaptable reads.',
};

const DEF_DESC: Record<DefensiveScheme, string> = {
  '4-3 Cover 2': 'Disciplined four-man rush with two deep safeties preventing explosives.',
  '3-4 Zone Blitz': 'Disguised linebacker pressures paired with underneath zone traps.',
  'Nickel Press Man': 'Aggressive jam coverage on wideouts with five defensive backs.',
  'Tampa 2': 'Middle linebacker drops deep down the seam to shut down vertical routes.',
  '4-6 Aggressive': 'Eight-man box commitment engineered to suffocate the run game.',
};

const ROLE_LABELS: Record<Coach['role'], string> = {
  HC: 'Head Coach',
  OC: 'Offensive Coord.',
  DC: 'Defensive Coord.',
  GM: 'General Manager',
};

export const GameplanView: React.FC<GameplanViewProps> = ({
  state,
  onUpdateGameplan,
  onHireCoach,
}) => {
  const team = state.teams[state.userTeamId];
  const gp = team.gameplan;
  const ratings = getTeamRatings(team, state.players);
  const hc = team.coaches[0];
  const oc = team.coaches[1];
  const dc = team.coaches[2];

  const [marketRole, setMarketRole] = useState<'HC' | 'OC' | 'DC'>('OC');
  const [marketNonce, setMarketNonce] = useState(0);
  const [alignOnHire, setAlignOnHire] = useState(true);

  const candidates = useMemo(() => {
    void marketNonce;
    return [
      generateCoach(marketRole),
      generateCoach(marketRole),
      generateCoach(marketRole),
    ].sort((a, b) => b.rating - a.rating);
  }, [marketRole, marketNonce]);

  const offFit = hc.offensiveScheme === gp.offensiveScheme || oc.offensiveScheme === gp.offensiveScheme;
  const defFit = hc.defensiveScheme === gp.defensiveScheme || dc.defensiveScheme === gp.defensiveScheme;

  const update = (patch: Partial<Gameplan>) => onUpdateGameplan({ ...gp, ...patch });

  return (
    <div className="space-y-6">
      {/* Header Summary */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold">Tactical Playbook &amp; Coaching Staff</h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            {team.city} {team.name} · Offense {ratings.off} OVR · Defense {ratings.def} OVR · Chemistry {team.chemistry}%
          </p>
        </div>
        <div className="flex items-center gap-4 text-xs font-mono-data">
          <div>
            <span className="text-slate-500 dark:text-slate-400 block">Off. Staff Fit</span>
            <span className={offFit ? 'text-emerald-600 dark:text-emerald-400 font-semibold' : 'text-amber-500 font-semibold'}>
              {offFit ? 'Aligned (+Synergy)' : 'Custom Override'}
            </span>
          </div>
          <div>
            <span className="text-slate-500 dark:text-slate-400 block">Def. Staff Fit</span>
            <span className={defFit ? 'text-emerald-600 dark:text-emerald-400 font-semibold' : 'text-amber-500 font-semibold'}>
              {defFit ? 'Aligned (+Synergy)' : 'Custom Override'}
            </span>
          </div>
        </div>
      </section>

      {/* Active Coaching Staff & Real-Time Hiring Market */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-bold flex items-center gap-2">
              <Users className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
              Active Sideline Staff
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Your real-time coaches pace the 3D sideline on gameday, call coordinator adjustments, and shape scheme synergy.
            </p>
          </div>
          <span className="text-xs font-mono-data text-slate-500 dark:text-slate-400">
            Staff Avg Rating:{' '}
            {Math.round(team.coaches.reduce((acc, c) => acc + c.rating, 0) / Math.max(1, team.coaches.length))} OVR
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {team.coaches.map((coach) => (
            <div
              key={coach.id}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-4 space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-[11px] font-mono-data text-emerald-600 dark:text-emerald-400 font-semibold">
                    {coach.role} · {ROLE_LABELS[coach.role]}
                  </div>
                  <div className="text-base font-bold text-slate-900 dark:text-slate-100 mt-0.5">
                    {coach.name}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    Age {coach.age} · {coach.tenureYears}y tenure
                  </div>
                </div>
                <div className="text-right font-mono-data">
                  <div className="text-xl font-extrabold text-slate-900 dark:text-white">{coach.rating}</div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400">OVR</div>
                </div>
              </div>

              <div className="text-xs space-y-1 text-slate-600 dark:text-slate-300">
                <div>Specialty: {coach.specialty}</div>
                <div className="font-mono-data text-[11px] text-slate-500 dark:text-slate-400">
                  {coach.offensiveScheme} · {coach.defensiveScheme}
                </div>
              </div>

              <div className="space-y-1">
                <div className="flex justify-between text-[11px] font-mono-data text-slate-500 dark:text-slate-400">
                  <span>Locker Room Trust</span>
                  <span>{coach.trust}%</span>
                </div>
                <div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-emerald-500 transition-all"
                    style={{ width: `${coach.trust}%` }}
                  />
                </div>
              </div>

              <div className="flex items-center justify-between pt-1 border-t border-slate-200 dark:border-slate-800 text-[11px] font-mono-data text-slate-500 dark:text-slate-400">
                <span>
                  {coach.careerWins}-{coach.careerLosses} Career
                </span>
                <span className="inline-flex items-center gap-1 text-amber-500 font-semibold">
                  <Trophy className="w-3 h-3" />
                  {coach.rings} {coach.rings === 1 ? 'Ring' : 'Rings'}
                </span>
              </div>
            </div>
          ))}
        </div>

        {/* Coaching Market */}
        <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 mr-1">
                Coaching Hire Market:
              </span>
              {(['HC', 'OC', 'DC'] as const).map((r) => (
                <button
                  key={r}
                  onClick={() => setMarketRole(r)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    marketRole === r
                      ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900 dark:border-white'
                      : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {ROLE_LABELS[r]}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-3 flex-wrap">
              <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={alignOnHire}
                  onChange={(e) => setAlignOnHire(e.target.checked)}
                  className="accent-emerald-600 cursor-pointer"
                />
                Auto-align playbook on hire
              </label>
              <button
                onClick={() => setMarketNonce((n) => n + 1)}
                className="h-9 px-3.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Scout Candidates
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {candidates.map((cand) => (
              <div
                key={cand.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 flex flex-col justify-between gap-3"
              >
                <div className="space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-sm font-bold text-slate-900 dark:text-slate-100">{cand.name}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {ROLE_LABELS[cand.role]} · Age {cand.age}
                      </div>
                    </div>
                    <span className="font-mono-data text-base font-extrabold text-emerald-600 dark:text-emerald-400">
                      {cand.rating} OVR
                    </span>
                  </div>
                  <div className="text-xs text-slate-600 dark:text-slate-300">
                    {cand.specialty}
                  </div>
                  <div className="text-[11px] font-mono-data text-slate-500 dark:text-slate-400">
                    {cand.role === 'DC' ? cand.defensiveScheme : cand.offensiveScheme} · {cand.careerWins}-{cand.careerLosses} · {cand.rings} Rings
                  </div>
                </div>

                <button
                  onClick={() => {
                    onHireCoach(cand.role, cand, alignOnHire);
                    setMarketNonce((n) => n + 1);
                  }}
                  className="h-10 w-full rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <UserCheck className="w-3.5 h-3.5" />
                  Hire as {cand.role}
                </button>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Offensive Scheme */}
        <div className="lg:col-span-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-2xl font-bold flex items-center gap-2">
              <Zap className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
              Offensive Philosophy
            </h2>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              OC Pref: {oc.offensiveScheme}
            </span>
          </div>

          <div className="space-y-2.5">
            {OFFENSIVE_SCHEMES.map((scheme) => {
              const active = gp.offensiveScheme === scheme;
              return (
                <button
                  key={scheme}
                  onClick={() => update({ offensiveScheme: scheme })}
                  className={`w-full text-left p-3.5 rounded-xl border transition-colors cursor-pointer ${
                    active
                      ? 'border-emerald-600 bg-emerald-500/10'
                      : 'border-slate-200 dark:border-slate-800 hover:border-slate-400 dark:hover:border-slate-600'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold">{scheme}</span>
                    {oc.offensiveScheme === scheme && (
                      <span className="text-[11px] font-mono-data text-emerald-600 dark:text-emerald-400">
                        Coordinator Specialty
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{OFF_DESC[scheme]}</p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Defensive Scheme */}
        <div className="lg:col-span-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-2xl font-bold flex items-center gap-2">
              <Shield className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
              Defensive Front &amp; Coverage
            </h2>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              DC Pref: {dc.defensiveScheme}
            </span>
          </div>

          <div className="space-y-2.5">
            {DEFENSIVE_SCHEMES.map((scheme) => {
              const active = gp.defensiveScheme === scheme;
              return (
                <button
                  key={scheme}
                  onClick={() => update({ defensiveScheme: scheme })}
                  className={`w-full text-left p-3.5 rounded-xl border transition-colors cursor-pointer ${
                    active
                      ? 'border-emerald-600 bg-emerald-500/10'
                      : 'border-slate-200 dark:border-slate-800 hover:border-slate-400 dark:hover:border-slate-600'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold">{scheme}</span>
                    {dc.defensiveScheme === scheme && (
                      <span className="text-[11px] font-mono-data text-emerald-600 dark:text-emerald-400">
                        Coordinator Specialty
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{DEF_DESC[scheme]}</p>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Situational Sliders & Tempo */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-6">
        <div className="flex items-center gap-2">
          <Sliders className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
          <h2 className="font-display text-2xl font-bold">Situational Tendencies &amp; Tempo</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-2">
            <div className="flex justify-between text-sm font-medium">
              <span>Pass / Run Tendency</span>
              <span className="font-mono-data text-emerald-600 dark:text-emerald-400">
                {gp.passRate}% Pass / {100 - gp.passRate}% Run
              </span>
            </div>
            <input
              type="range"
              min={25}
              max={80}
              value={gp.passRate}
              onChange={(e) => update({ passRate: Number(e.target.value) })}
              className="w-full accent-emerald-600 cursor-pointer"
            />
          </div>

          <div className="space-y-2">
            <div className="flex justify-between text-sm font-medium">
              <span>Defensive Blitz Aggression</span>
              <span className="font-mono-data text-amber-600 dark:text-amber-400">
                {gp.blitzRate}% Blitz Rate
              </span>
            </div>
            <input
              type="range"
              min={10}
              max={70}
              value={gp.blitzRate}
              onChange={(e) => update({ blitzRate: Number(e.target.value) })}
              className="w-full accent-amber-500 cursor-pointer"
            />
          </div>

          <div className="space-y-2">
            <label className="block text-sm font-medium">Offensive Tempo</label>
            <div className="grid grid-cols-3 gap-2">
              {(['Chew Clock', 'Balanced', 'No-Huddle'] as PlayTempo[]).map((tempo) => (
                <button
                  key={tempo}
                  onClick={() => update({ tempo })}
                  className={`h-11 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                    gp.tempo === tempo
                      ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900 dark:border-white'
                      : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {tempo}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <label className="block text-sm font-medium">Fourth-Down Decision Model</label>
            <div className="grid grid-cols-3 gap-2">
              {(['Conservative', 'Analytics', 'Aggressive'] as FourthDownStyle[]).map((style) => (
                <button
                  key={style}
                  onClick={() => update({ fourthDown: style })}
                  className={`h-11 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                    gp.fourthDown === style
                      ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900 dark:border-white'
                      : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {style}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
