import { useEffect, useMemo, useRef, useState } from 'react';
import { CareerHistoryView } from './components/CareerHistoryView';
import { GameplanView } from './components/GameplanView';
import { HubDashboard } from './components/HubDashboard';
import { LeagueDraftView } from './components/LeagueDraftView';
import { LiveMatchSim } from './components/LiveMatchSim';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PWAInstallButton } from './components/PWAInstallButton';
import { RosterTradeView } from './components/RosterTradeView';
import { RookieCreator } from './components/RookieCreator';
import { initializeLeague, nextId, RookieCreationInput } from './engine/generator';
import {
  advanceWeek,
  applyCompletedGameToState,
  executeTrade,
  initLiveGame,
  makeDraftPick,
  resolveStoryChoice,
  signUserContract,
  simAiUntilUserPickOrEnd,
  startNextSeason,
} from './engine/simulator';
import { sfx } from './engine/sound';
import {
  Coach,
  ContractOffer,
  FranchiseSettings,
  Gameplan,
  LeagueState,
  LiveGameState,
  NavSection,
  ScheduledGame,
  SocialPost,
} from './types/game';
import {
  Award,
  ClipboardList,
  Globe,
  Home,
  Moon,
  Sun,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';

const STORAGE_KEY = 'gridiron_legacy_27_save_v1';

export default function App() {
  const [isDark, setIsDark] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    const saved = localStorage.getItem('gridiron_theme');
    return saved ? saved === 'dark' : true;
  });
  const [soundOn, setSoundOn] = useState(true);
  const [activeNav, setActiveNav] = useState<NavSection>('hub');
  const [showLiveMatch, setShowLiveMatch] = useState(true);

  const [league, setLeague] = useState<LeagueState | null>(() => {
    if (typeof window === 'undefined') return null;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? (JSON.parse(raw) as LeagueState) : null;
    } catch {
      return null;
    }
  });

  const latestLeagueRef = useRef<LeagueState | null>(league);
  latestLeagueRef.current = league;

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) root.classList.add('dark');
    else root.classList.remove('dark');
    localStorage.setItem('gridiron_theme', isDark ? 'dark' : 'light');
  }, [isDark]);

  useEffect(() => {
    sfx.enabled = soundOn;
  }, [soundOn]);

  useEffect(() => {
    if (!league) return;
    const timer = window.setTimeout(() => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(league));
      } catch {
        // Ignore quota errors
      }
    }, 450);
    return () => window.clearTimeout(timer);
  }, [league]);

  useEffect(() => {
    const flushSave = () => {
      if (!latestLeagueRef.current) return;
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(latestLeagueRef.current));
      } catch {
        // Ignore quota errors
      }
    };
    window.addEventListener('beforeunload', flushSave);
    return () => window.removeEventListener('beforeunload', flushSave);
  }, []);

  const handleStartCareer = (rookie: RookieCreationInput, settings: FranchiseSettings) => {
    const fresh = initializeLeague(rookie, settings);
    setLeague(fresh);
    setActiveNav('hub');
  };

  const nextUserGame: ScheduledGame | undefined = useMemo(() => {
    if (!league) return undefined;
    return league.schedule.find(
      (g) =>
        g.week === league.week &&
        !g.played &&
        (g.homeTeamId === league.userTeamId || g.awayTeamId === league.userTeamId)
    );
  }, [league]);

  if (!league) {
    return (
      <RookieCreator
        onStartCareer={handleStartCareer}
        isDark={isDark}
        onToggleTheme={() => setIsDark((d) => !d)}
      />
    );
  }

  const userTeam = league.teams[league.userTeamId];
  const userPlayer = league.players[league.userPlayerId];

  const handleNavigate = (tab: NavSection) => {
    setShowLiveMatch(false);
    setActiveNav(tab);
  };

  const handlePrimaryAdvance = () => {
    if (league.activeLiveGame) {
      setShowLiveMatch(true);
      return;
    }
    if (league.phase === 'OFFSEASON_CONTRACTS' || league.phase === 'DRAFT_ROOM') {
      setActiveNav('league');
      return;
    }
    const next = advanceWeek(league);
    setLeague(next);
    if (next.phase === 'OFFSEASON_CONTRACTS' || next.phase === 'DRAFT_ROOM') {
      setActiveNav('league');
    }
  };

  const handleStartLiveGame = (game: ScheduledGame) => {
    const live = initLiveGame(league, game);
    setShowLiveMatch(true);
    setLeague({ ...league, activeLiveGame: live });
  };

  const handleFinishLiveGame = (finishedLive: LiveGameState) => {
    let next = applyCompletedGameToState(league, finishedLive.gameId, finishedLive);
    next = advanceWeek(next, finishedLive);
    setShowLiveMatch(true);
    setLeague(next);
    setActiveNav(next.phase === 'OFFSEASON_CONTRACTS' || next.phase === 'DRAFT_ROOM' ? 'league' : 'hub');
  };

  const handleUpdateGameplan = (gp: Gameplan) => {
    setLeague({
      ...league,
      teams: {
        ...league.teams,
        [league.userTeamId]: {
          ...league.teams[league.userTeamId],
          gameplan: gp,
        },
      },
    });
  };

  const handleHireCoach = (role: Coach['role'], newCoach: Coach, alignScheme: boolean) => {
    const team = league.teams[league.userTeamId];
    const updatedCoaches = team.coaches.map((c) => (c.role === role ? { ...newCoach, tenureYears: 1 } : c));
    const updatedGameplan: Gameplan = alignScheme
      ? {
          ...team.gameplan,
          offensiveScheme: role === 'OC' || role === 'HC' ? newCoach.offensiveScheme : team.gameplan.offensiveScheme,
          defensiveScheme: role === 'DC' || role === 'HC' ? newCoach.defensiveScheme : team.gameplan.defensiveScheme,
        }
      : team.gameplan;

    const hirePost: SocialPost = {
      id: nextId('post'),
      week: league.week,
      season: league.season,
      authorName: 'Adam Schefter · Gridiron Insider',
      handle: '@GridironInsider',
      role: 'League Insider',
      content: `BREAKING: ${team.city} ${team.name} hire ${newCoach.name} (${newCoach.rating} OVR) as their new ${role} — specializing in ${role === 'DC' ? newCoach.defensiveScheme : newCoach.offensiveScheme}.`,
      likes: 1850 + Math.floor(Math.random() * 1400),
      reposts: 420 + Math.floor(Math.random() * 380),
      sentiment: 'positive',
      isUserMention: false,
    };

    setLeague({
      ...league,
      teams: {
        ...league.teams,
        [team.id]: {
          ...team,
          coaches: updatedCoaches,
          gameplan: updatedGameplan,
          chemistry: Math.min(99, team.chemistry + 2),
        },
      },
      socialFeed: [hirePost, ...league.socialFeed].slice(0, 60),
    });
  };

  const handleResolveStory = (eventId: string, choiceId: string) => {
    setLeague(resolveStoryChoice(league, eventId, choiceId));
  };

  const handlePostSocial = (content: string, tone: 'rally' | 'trash_talk') => {
    const team = league.teams[league.userTeamId];
    const post = {
      id: nextId('post'),
      week: league.week,
      season: league.season,
      authorName: userPlayer.name,
      handle: `@${userPlayer.name.replace(/\s+/g, '')}${userPlayer.jerseyNumber}`,
      role: 'Teammate' as const,
      content,
      likes: 640 + Math.floor(Math.random() * 1400),
      reposts: 120 + Math.floor(Math.random() * 350),
      sentiment: tone === 'trash_talk' ? ('heated' as const) : ('positive' as const),
      isUserMention: true,
    };

    const rivalries =
      tone === 'trash_talk'
        ? league.rivalries.map((r) =>
            r.teamAId === team.id || r.teamBId === team.id
              ? { ...r, intensity: Math.min(100, r.intensity + 5), lastSpark: `${userPlayer.name} stirred the pot on GridironFeed.` }
              : r
          )
        : league.rivalries;

    setLeague({
      ...league,
      fanFollowing: league.fanFollowing + (tone === 'rally' ? 6 : 11),
      rivalries,
      socialFeed: [post, ...league.socialFeed].slice(0, 60),
    });
  };

  const handleExecuteTrade = (
    partnerId: string,
    userPlayerIds: string[],
    userPickIds: string[],
    partnerPlayerIds: string[],
    partnerPickIds: string[]
  ) => {
    setLeague(executeTrade(league, partnerId, userPlayerIds, userPickIds, partnerPlayerIds, partnerPickIds));
  };

  const handleSimFullSeason = () => {
    let curr: LeagueState = { ...league, activeLiveGame: null };
    let guard = 0;
    while ((curr.phase === 'REGULAR_SEASON' || curr.phase === 'PLAYOFFS') && guard < 24) {
      curr = advanceWeek(curr);
      guard += 1;
    }
    setLeague(curr);
  };

  const handleResetCareer = () => {
    localStorage.removeItem(STORAGE_KEY);
    setLeague(null);
  };

  const primaryCtaLabel = league.activeLiveGame
    ? 'Live Match'
    : league.phase === 'OFFSEASON_CONTRACTS'
      ? 'Contract Offers'
      : league.phase === 'DRAFT_ROOM'
        ? 'Draft Room'
        : `Sim Week ${league.week}`;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 pb-20 md:pb-10">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 h-14 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-950/95 backdrop-blur-md">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-8">
          {/* Zone 1: Single text element wordmark */}
          <button
            onClick={() => handleNavigate('hub')}
            className="font-display text-xl font-extrabold tracking-tight whitespace-nowrap shrink-0 cursor-pointer"
          >
            GRIDIRON LEGACY 27
          </button>

          {/* Zone 2: 5 concise single-line text nav links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-400">
            {[
              { id: 'hub', label: 'Hub' },
              { id: 'gameplan', label: 'Gameplan' },
              { id: 'roster', label: 'Roster' },
              { id: 'league', label: 'League' },
              { id: 'career', label: 'Career' },
            ].map((item) => {
              const isSelected = !(league.activeLiveGame && showLiveMatch) && activeNav === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => handleNavigate(item.id as NavSection)}
                  className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    isSelected
                      ? 'text-emerald-600 dark:text-emerald-400 font-semibold underline underline-offset-8 decoration-2'
                      : 'hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary action */}
          <button
            onClick={handlePrimaryAdvance}
            className="px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {primaryCtaLabel}
          </button>
        </div>
      </header>

      {/* Workspace Utility Bar (Below the Top Bar Contract) */}
      <div className="border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2.5 flex items-center justify-between gap-4 text-xs">
          <div className="flex items-center gap-2 sm:gap-3 text-slate-600 dark:text-slate-400 truncate font-mono-data">
            <span className="font-semibold text-slate-900 dark:text-slate-100">
              {userTeam.city} {userTeam.name} ({userTeam.wins}-{userTeam.losses})
            </span>
            <span aria-hidden="true">·</span>
            <span>Season {league.season}</span>
            <span aria-hidden="true">·</span>
            <span>{league.phase === 'REGULAR_SEASON' ? `Week ${league.week}` : league.phase.replace('_', ' ')}</span>
            {league.activeLiveGame && !showLiveMatch && (
              <>
                <span aria-hidden="true">·</span>
                <button
                  onClick={() => setShowLiveMatch(true)}
                  className="text-emerald-600 dark:text-emerald-400 font-semibold hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Live Match Paused ({league.activeLiveGame.awayScore}–{league.activeLiveGame.homeScore})
                </button>
              </>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton />
            <button
              onClick={() => setSoundOn((s) => !s)}
              aria-label="Toggle sound effects"
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
            >
              {soundOn ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">{soundOn ? 'FX On' : 'Muted'}</span>
            </button>
            <button
              onClick={() => setIsDark((d) => !d)}
              aria-label="Toggle light or dark mode"
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
            >
              {isDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">{isDark ? 'Light' : 'Dark'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Content Viewport */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
        {league.activeLiveGame && showLiveMatch ? (
          <LiveMatchSim
            state={league}
            liveGame={league.activeLiveGame}
            onUpdateLiveGame={(live) => setLeague({ ...league, activeLiveGame: live })}
            onFinishGame={handleFinishLiveGame}
          />
        ) : (
          <>
            {activeNav === 'hub' && (
              <HubDashboard
                state={league}
                nextUserGame={nextUserGame}
                onStartLiveGame={handleStartLiveGame}
                onAdvanceWeek={handlePrimaryAdvance}
                onResolveStory={handleResolveStory}
                onPostSocial={handlePostSocial}
                onOpenSection={(sec) => setActiveNav(sec)}
              />
            )}
            {activeNav === 'gameplan' && (
              <GameplanView
                state={league}
                onUpdateGameplan={handleUpdateGameplan}
                onHireCoach={handleHireCoach}
              />
            )}
            {activeNav === 'roster' && (
              <RosterTradeView state={league} onExecuteTrade={handleExecuteTrade} />
            )}
            {activeNav === 'league' && (
              <LeagueDraftView
                state={league}
                onDraftPick={(pid) => setLeague(makeDraftPick(league, pid))}
                onSimAiDraft={() => setLeague(simAiUntilUserPickOrEnd(league))}
                onSkipDraftToNextSeason={() => setLeague(startNextSeason(league))}
                onSignContract={(offer: ContractOffer) => setLeague(signUserContract(league, offer))}
                onUpdateSettings={(settings) => setLeague({ ...league, settings })}
              />
            )}
            {activeNav === 'career' && (
              <CareerHistoryView
                state={league}
                onSimFullSeason={handleSimFullSeason}
                onOpenOffseason={() => setActiveNav('league')}
                onResetCareer={handleResetCareer}
              />
            )}
          </>
        )}
      </main>

      {/* Mobile Fixed Thumb-Zone Bottom Bar (<= 15% sticky height cap) */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-14 pb-safe bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 grid grid-cols-5 items-center">
        {[
          { id: 'hub', label: 'Hub', Icon: Home },
          { id: 'gameplan', label: 'Playbook', Icon: ClipboardList },
          { id: 'roster', label: 'Roster', Icon: Users },
          { id: 'league', label: 'League', Icon: Globe },
          { id: 'career', label: 'Legacy', Icon: Award },
        ].map(({ id, label, Icon }) => {
          const active = !(league.activeLiveGame && showLiveMatch) && activeNav === id;
          return (
            <button
              key={id}
              onClick={() => handleNavigate(id as NavSection)}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium cursor-pointer ${
                active ? 'text-emerald-600 dark:text-emerald-400 font-semibold' : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span>{label}</span>
            </button>
          );
        })}
      </nav>
      <OfflineIndicator />
    </div>
  );
}
