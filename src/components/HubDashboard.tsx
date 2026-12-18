import React, { useMemo, useState } from 'react';
import { getTeamRatings } from '../engine/simulator';
import { LeagueState, ScheduledGame, SocialPost } from '../types/game';
import { PlayerPortrait } from './PlayerPortrait';
import {
  Flame,
  Heart,
  MessageSquare,
  Play,
  Repeat2,
  Send,
  ShieldCheck,
  FastForward,
  Users,
} from 'lucide-react';

interface HubDashboardProps {
  state: LeagueState;
  nextUserGame: ScheduledGame | undefined;
  onStartLiveGame: (game: ScheduledGame) => void;
  onAdvanceWeek: () => void;
  onResolveStory: (eventId: string, choiceId: string) => void;
  onPostSocial: (content: string, tone: 'rally' | 'trash_talk') => void;
  onOpenSection: (section: 'gameplan' | 'roster' | 'league' | 'career') => void;
}

export const HubDashboard: React.FC<HubDashboardProps> = ({
  state,
  nextUserGame,
  onStartLiveGame,
  onAdvanceWeek,
  onResolveStory,
  onPostSocial,
  onOpenSection,
}) => {
  const [socialDraft, setSocialDraft] = useState('');
  const [socialTone, setSocialTone] = useState<'rally' | 'trash_talk'>('rally');

  const user = state.players[state.userPlayerId];
  const userTeam = state.teams[state.userTeamId];
  const userRatings = useMemo(
    () => getTeamRatings(userTeam, state.players),
    [userTeam, state.players]
  );
  const pendingStory = state.storyEvents.find((e) => !e.resolvedChoiceId);
  const recentResolved = state.storyEvents.find((e) => e.resolvedChoiceId);

  const oppTeamId = nextUserGame
    ? nextUserGame.homeTeamId === userTeam.id
      ? nextUserGame.awayTeamId
      : nextUserGame.homeTeamId
    : null;
  const oppTeam = oppTeamId ? state.teams[oppTeamId] : null;
  const oppRatings = useMemo(
    () => (oppTeam ? getTeamRatings(oppTeam, state.players) : null),
    [oppTeam, state.players]
  );

  const activeRivalry = oppTeam
    ? state.rivalries.find(
        (r) =>
          (r.teamAId === userTeam.id && r.teamBId === oppTeam.id) ||
          (r.teamAId === oppTeam.id && r.teamBId === userTeam.id)
      )
    : null;

  const submitPost = (e: React.FormEvent) => {
    e.preventDefault();
    if (!socialDraft.trim()) return;
    onPostSocial(socialDraft.trim(), socialTone);
    setSocialDraft('');
  };

  return (
    <div className="space-y-6">
      {/* Top Hero Matchup & Career Identity Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Matchup Focal Card */}
        <div className="lg:col-span-8 relative rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 min-h-[250px] flex flex-col justify-between">
          <img
            src="/src/assets/images/coach_war_room_1797486372324.jpg"
            alt="Head coach strategy room overlooking stadium field"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/95 via-slate-950/75 to-slate-950/45" />

          <div className="relative z-10 p-6 flex items-center justify-between gap-4 text-xs text-slate-300">
            <span>
              Season {state.season} · {state.phase === 'PLAYOFFS' ? nextUserGame?.playoffRound ?? 'Postseason' : `Week ${state.week} of 14`}
            </span>
            {activeRivalry && (
              <span className="text-amber-400 font-medium inline-flex items-center gap-1.5">
                <Flame className="w-3.5 h-3.5" />
                {activeRivalry.name} ({activeRivalry.intensity}% Heat)
              </span>
            )}
          </div>

          <div className="relative z-10 p-6 pt-2 text-white space-y-5">
            {nextUserGame && oppTeam && oppRatings ? (
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                  <p className="text-xs text-emerald-400 font-medium mb-1">
                    {nextUserGame.homeTeamId === userTeam.id ? 'Home Game' : 'Road Matchup'} · {userTeam.gameplan.offensiveScheme} vs {oppTeam.gameplan.defensiveScheme}
                  </p>
                  <h1 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight leading-none [text-wrap:balance]">
                    {userTeam.city} {userTeam.name} vs {oppTeam.city} {oppTeam.name}
                  </h1>
                  <p className="text-xs sm:text-sm text-slate-300 mt-2 font-mono-data">
                    {userTeam.abbr} ({userTeam.wins}-{userTeam.losses}, {userRatings.ovr} OVR) · {oppTeam.abbr} ({oppTeam.wins}-{oppTeam.losses}, {oppRatings.ovr} OVR)
                  </p>
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                  <button
                    onClick={() => onStartLiveGame(nextUserGame)}
                    className="h-11 px-5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    Call Live Game
                  </button>
                  <button
                    onClick={onAdvanceWeek}
                    className="h-11 px-4 rounded-lg bg-white/10 hover:bg-white/20 backdrop-blur-sm text-white text-sm font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <FastForward className="w-4 h-4" />
                    Sim Week
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                  <p className="text-xs text-amber-400 font-medium mb-1">
                    {state.phase === 'OFFSEASON_CONTRACTS'
                      ? 'Free Agency Window'
                      : state.phase === 'DRAFT_ROOM'
                        ? 'Annual Rookie Draft'
                        : 'Postseason Play'}
                  </p>
                  <h1 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight leading-none">
                    {state.phase === 'OFFSEASON_CONTRACTS'
                      ? 'Contract Negotiations Open'
                      : state.phase === 'DRAFT_ROOM'
                        ? 'League Draft War Room'
                        : 'Playoff Bracket Active'}
                  </h1>
                  <p className="text-xs sm:text-sm text-slate-300 mt-2">
                    {userTeam.city} finished regular season at {userTeam.wins}-{userTeam.losses}.
                  </p>
                </div>
                <button
                  onClick={() =>
                    state.phase === 'OFFSEASON_CONTRACTS' || state.phase === 'DRAFT_ROOM'
                      ? onOpenSection('league')
                      : onAdvanceWeek()
                  }
                  className="h-11 px-5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold whitespace-nowrap cursor-pointer"
                >
                  {state.phase === 'OFFSEASON_CONTRACTS'
                    ? 'Review Contract Offers'
                    : state.phase === 'DRAFT_ROOM'
                      ? 'Enter Draft Room'
                      : 'Advance Postseason'}
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Rookie & Franchise Snapshot */}
        <div className="lg:col-span-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-col justify-between gap-4">
          <div className="flex items-start gap-4">
            <PlayerPortrait
              appearance={user.appearance}
              jerseyNumber={user.jerseyNumber}
              primaryColor={userTeam.primaryColor}
              secondaryColor={userTeam.secondaryColor}
              size={76}
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-2xl font-bold truncate">{user.name}</h2>
                <span className="font-mono-data text-xl font-bold text-emerald-600 dark:text-emerald-400">
                  {user.ovr} OVR
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {user.position} · #{user.jerseyNumber} · Age {user.age} · Pot {user.potential}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                ${user.contract.annualSalary}M/yr ·{' '}
                {user.contract.yearsLeft === 0
                  ? 'Expiring deal'
                  : `${user.contract.yearsLeft} ${user.contract.yearsLeft === 1 ? 'yr' : 'yrs'} left`}
                {user.injuryWeeks > 0 && (
                  <span className="text-amber-500 font-semibold"> · Recovering ({user.injuryWeeks}w)</span>
                )}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-3 border-t border-slate-200 dark:border-slate-800 text-xs">
            <div>
              <span className="text-slate-500 dark:text-slate-400 block">Team Reputation</span>
              <span className="font-mono-data text-base font-semibold">{userTeam.reputation}/100</span>
            </div>
            <div>
              <span className="text-slate-500 dark:text-slate-400 block">Locker Chemistry</span>
              <span className="font-mono-data text-base font-semibold">{userTeam.chemistry}/100</span>
            </div>
            <div>
              <span className="text-slate-500 dark:text-slate-400 block">Fan Following</span>
              <span className="font-mono-data text-base font-semibold">{state.fanFollowing}K</span>
            </div>
            <div>
              <span className="text-slate-500 dark:text-slate-400 block">Career Earnings</span>
              <span className="font-mono-data text-base font-semibold text-emerald-600 dark:text-emerald-400">
                ${state.careerEarnings.toFixed(1)}M
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Main 2-Column Workspace: Story/Coaches + Social Media Feed */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left 7 cols: Active Story Choice & Coaching Staff Trust */}
        <div className="lg:col-span-7 space-y-6">
          {/* Interactive Rookie Career Story Card */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-2xl font-bold">Career Wire &amp; Decisions</h2>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {pendingStory ? `${pendingStory.category.replace('_', ' ')} · Action Needed` : 'Up to date'}
              </span>
            </div>

            {pendingStory ? (
              <div className="space-y-4">
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {pendingStory.source} · Week {pendingStory.week}
                  </p>
                  <h3 className="text-lg font-semibold mt-1">{pendingStory.title}</h3>
                  <p className="text-sm text-slate-600 dark:text-slate-300 mt-1.5 leading-relaxed">
                    {pendingStory.description}
                  </p>
                </div>

                <div className="space-y-2.5">
                  {pendingStory.choices.map((c) => (
                    <button
                      key={c.id}
                      onClick={() => onResolveStory(pendingStory.id, c.id)}
                      className="w-full text-left p-4 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-emerald-600 dark:hover:border-emerald-500 hover:bg-emerald-500/5 transition-colors cursor-pointer"
                    >
                      <div className="text-sm font-semibold">{c.label}</div>
                      <div className="text-xs text-emerald-600 dark:text-emerald-400 mt-1 font-mono-data">
                        {c.impactSummary}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            ) : recentResolved ? (
              <div className="py-2 space-y-2">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Last Decision · {recentResolved.title}
                </p>
                <p className="text-sm text-slate-700 dark:text-slate-300">
                  {recentResolved.choices.find((c) => c.id === recentResolved.resolvedChoiceId)?.outcomeText}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Simulate games to unlock new media interviews, off-field deals, and rivalry moments.
                </p>
              </div>
            ) : (
              <p className="text-sm text-slate-500 dark:text-slate-400">
                No pending events this week. Advance the schedule to trigger new storylines.
              </p>
            )}
          </div>

          {/* Coaching Staff Relationships */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-2xl font-bold flex items-center gap-2">
                <Users className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                Coaching Staff &amp; Trust
              </h2>
              <button
                onClick={() => onOpenSection('gameplan')}
                className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
              >
                Adjust Gameplan
              </button>
            </div>

            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {userTeam.coaches.map((coach) => (
                <div key={coach.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono-data text-xs font-bold text-slate-500 dark:text-slate-400 w-7">
                        {coach.role}
                      </span>
                      <span className="text-sm font-semibold">{coach.name}</span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 pl-9">
                      {coach.specialty} · {coach.careerWins}-{coach.careerLosses} · {coach.rating} Rating
                    </p>
                  </div>

                  <div className="flex items-center gap-3 pl-9 sm:pl-0">
                    <div className="w-28 h-2 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className={`h-full ${coach.trust >= 70 ? 'bg-emerald-500' : coach.trust >= 45 ? 'bg-amber-500' : 'bg-red-500'}`}
                        style={{ width: `${coach.trust}%` }}
                      />
                    </div>
                    <span className="font-mono-data text-xs font-semibold w-16 text-right">
                      {coach.trust}% Trust
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right 5 cols: GridironFeed Social Media Integration */}
        <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-col space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-2xl font-bold flex items-center gap-2">
              <MessageSquare className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
              GridironFeed
            </h2>
            <span className="text-xs text-slate-500 dark:text-slate-400">League Pulse</span>
          </div>

          {/* Interactive Post Composer */}
          <form onSubmit={submitPost} className="space-y-2.5 pb-4 border-b border-slate-200 dark:border-slate-800">
            <textarea
              rows={2}
              value={socialDraft}
              maxLength={160}
              onChange={(e) => setSocialDraft(e.target.value)}
              placeholder={`Post to fans & league media as #${user.jerseyNumber} ${user.name}...`}
              className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 resize-none"
            />
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
                <button
                  type="button"
                  onClick={() => setSocialTone('rally')}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md cursor-pointer ${
                    socialTone === 'rally'
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Rally Fans
                </button>
                <button
                  type="button"
                  onClick={() => setSocialTone('trash_talk')}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md cursor-pointer ${
                    socialTone === 'trash_talk'
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Call Out Rival
                </button>
              </div>
              <button
                type="submit"
                disabled={!socialDraft.trim()}
                className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                Post
              </button>
            </div>
          </form>

          {/* Feed Stream */}
          <div className="divide-y divide-slate-200 dark:divide-slate-800 max-h-[520px] overflow-y-auto pr-1">
            {state.socialFeed.map((post: SocialPost) => (
              <article key={post.id} className="py-3.5 space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="font-semibold truncate">{post.authorName}</span>
                    {post.role === 'League Insider' && (
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                    )}
                    <span className="text-slate-500 dark:text-slate-400 truncate">{post.handle}</span>
                  </div>
                  <span className="text-slate-400 dark:text-slate-500 shrink-0">
                    S{post.season} W{post.week}
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                  {post.content}
                </p>
                <div className="flex items-center gap-5 text-[11px] text-slate-500 dark:text-slate-400 font-mono-data pt-1">
                  <span className="inline-flex items-center gap-1">
                    <Heart className="w-3.5 h-3.5" />
                    {post.likes.toLocaleString()}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Repeat2 className="w-3.5 h-3.5" />
                    {post.reposts.toLocaleString()}
                  </span>
                  <span>{post.role}</span>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};
