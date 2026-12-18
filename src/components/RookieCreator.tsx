import React, { useMemo, useState } from 'react';
import {
  COLLEGES,
  DEFAULT_SETTINGS,
  getBaseAttributesForPosition,
  HAIR_COLORS,
  HOMETOWNS,
  POSITIONS,
  POTENTIAL_TIERS,
  SKIN_TONES,
  TEAM_TEMPLATES,
  calculateOvr,
} from '../engine/constants';
import { RookieCreationInput } from '../engine/generator';
import {
  FranchiseSettings,
  PlayerAppearance,
  PlayerAttributes,
  Position,
  PotentialTier,
} from '../types/game';
import { OfflineIndicator } from './OfflineIndicator';
import { Player3DViewer } from './Player3DViewer';
import { PWAInstallButton } from './PWAInstallButton';
import { ChevronRight, Shield, Sliders, Sparkles, Sun, Moon, UserPlus } from 'lucide-react';

interface RookieCreatorProps {
  onStartCareer: (rookie: RookieCreationInput, settings: FranchiseSettings) => void;
  isDark: boolean;
  onToggleTheme: () => void;
}

const KEY_ATTRS_BY_POS: Record<Position, (keyof PlayerAttributes)[]> = {
  QB: ['throwPower', 'throwAccuracy', 'awareness', 'speed', 'agility', 'stamina'],
  RB: ['speed', 'agility', 'strength', 'awareness', 'catching', 'stamina'],
  WR: ['speed', 'catching', 'agility', 'awareness', 'stamina', 'strength'],
  TE: ['catching', 'blocking', 'strength', 'speed', 'awareness', 'stamina'],
  OL: ['blocking', 'strength', 'awareness', 'stamina', 'agility', 'speed'],
  DL: ['strength', 'tackling', 'speed', 'awareness', 'stamina', 'agility'],
  LB: ['tackling', 'awareness', 'speed', 'strength', 'agility', 'stamina'],
  CB: ['speed', 'agility', 'awareness', 'catching', 'tackling', 'stamina'],
  S: ['awareness', 'speed', 'tackling', 'agility', 'catching', 'stamina'],
  K: ['kicking', 'awareness', 'strength', 'stamina', 'speed', 'agility'],
};

const ATTR_LABELS: Record<keyof PlayerAttributes, string> = {
  speed: 'Speed',
  strength: 'Strength',
  agility: 'Agility',
  awareness: 'Football IQ',
  throwPower: 'Throw Power',
  throwAccuracy: 'Throw Accuracy',
  catching: 'Catching',
  tackling: 'Tackling',
  blocking: 'Blocking',
  kicking: 'Kicking',
  stamina: 'Stamina',
};

export const RookieCreator: React.FC<RookieCreatorProps> = ({
  onStartCareer,
  isDark,
  onToggleTheme,
}) => {
  const [step, setStep] = useState<'identity' | 'attributes' | 'franchise'>('identity');
  const [name, setName] = useState('Caleb Vance');
  const [position, setPosition] = useState<Position>('QB');
  const [jerseyNumber, setJerseyNumber] = useState(7);
  const [college, setCollege] = useState('Ohio State');
  const [hometown, setHometown] = useState('Dallas, TX');
  const [potentialTier, setPotentialTier] = useState<PotentialTier>('First-Round Caliber');

  const [appearance, setAppearance] = useState<PlayerAppearance>({
    skinTone: SKIN_TONES[2],
    hairStyle: 'Fade',
    hairColor: HAIR_COLORS[0],
    facialHair: 'Stubble',
    visor: 'Smoke',
    helmetStyle: 'Modern Matte',
    build: 'Athletic',
  });
  const [previewHelmet, setPreviewHelmet] = useState(false);

  const [baseAttrs, setBaseAttrs] = useState<PlayerAttributes>(() =>
    getBaseAttributesForPosition('QB', 76)
  );
  const [spentPoints, setSpentPoints] = useState<Partial<Record<keyof PlayerAttributes, number>>>({});
  const [settings, setSettings] = useState<FranchiseSettings>(DEFAULT_SETTINGS);
  const [startingTeamId, setStartingTeamId] = useState('bos');

  const tierInfo = POTENTIAL_TIERS.find((t) => t.tier === potentialTier) ?? POTENTIAL_TIERS[2];
  const totalBudget = tierInfo.startingPointBudget;
  const usedPoints = Object.values(spentPoints).reduce((s, v) => s + (v ?? 0), 0);
  const remainingPoints = Math.max(0, totalBudget - usedPoints);

  const finalAttrs: PlayerAttributes = useMemo(() => {
    const merged = { ...baseAttrs };
    for (const k of Object.keys(spentPoints) as (keyof PlayerAttributes)[]) {
      merged[k] = Math.min(99, merged[k] + (spentPoints[k] ?? 0));
    }
    return merged;
  }, [baseAttrs, spentPoints]);

  const liveOvr = useMemo(() => calculateOvr(position, finalAttrs), [position, finalAttrs]);

  const availableTeams = TEAM_TEMPLATES.slice(0, settings.leagueSize);
  const selectedTeam = availableTeams.find((t) => t.id === startingTeamId) ?? availableTeams[0];

  const handlePositionChange = (pos: Position) => {
    setPosition(pos);
    setBaseAttrs(getBaseAttributesForPosition(pos, 74));
    setSpentPoints({});
    if (pos === 'QB' && jerseyNumber > 19) setJerseyNumber(7);
  };

  const handleTierChange = (tier: PotentialTier) => {
    setPotentialTier(tier);
    setSpentPoints({});
  };

  const adjustAttr = (key: keyof PlayerAttributes, delta: number) => {
    const currentBonus = spentPoints[key] ?? 0;
    const currentVal = baseAttrs[key] + currentBonus;
    if (delta > 0 && (remainingPoints <= 0 || currentVal >= 99)) return;
    if (delta < 0 && currentBonus <= 0) return;
    setSpentPoints((prev) => ({
      ...prev,
      [key]: Math.max(0, (prev[key] ?? 0) + delta),
    }));
  };

  const launchCareer = () => {
    onStartCareer(
      {
        name,
        position,
        jerseyNumber,
        college,
        hometown,
        potentialTier,
        attributes: finalAttrs,
        appearance,
        startingTeamId: selectedTeam.id,
      },
      settings
    );
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <OfflineIndicator />
      {/* Clean 3-zone Top Bar */}
      <header className="border-b border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-slate-950/90 backdrop-blur-md sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-6">
          <span className="font-display text-xl font-extrabold tracking-tight whitespace-nowrap shrink-0">
            GRIDIRON LEGACY 27
          </span>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-400">
            <button
              onClick={() => setStep('identity')}
              className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                step === 'identity' ? 'text-emerald-600 dark:text-emerald-400 font-semibold' : 'hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              1. Identity &amp; Look
            </button>
            <button
              onClick={() => setStep('attributes')}
              className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                step === 'attributes' ? 'text-emerald-600 dark:text-emerald-400 font-semibold' : 'hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              2. Attributes &amp; Potential
            </button>
            <button
              onClick={() => setStep('franchise')}
              className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                step === 'franchise' ? 'text-emerald-600 dark:text-emerald-400 font-semibold' : 'hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              3. Franchise &amp; Rules
            </button>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton />
            <button
              onClick={onToggleTheme}
              aria-label="Toggle color theme"
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-900 transition-colors cursor-pointer"
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              onClick={launchCareer}
              className="px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Start Career
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        {/* Hero Split Banner */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-8 relative rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 min-h-[220px] sm:min-h-[260px] flex flex-col justify-end">
            <img
              src="/src/assets/images/stadium_hero_banner_1797486371494.jpg"
              alt="Floodlit professional football stadium at dusk"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/95 via-slate-950/60 to-slate-950/20" />
            <div className="relative z-10 p-6 sm:p-8 text-white max-w-2xl">
              <p className="text-xs font-medium text-emerald-400 tracking-wide mb-2">
                Rookie Career &amp; Tactical Head Coach Simulation
              </p>
              <h1 className="font-display text-3xl sm:text-5xl font-extrabold tracking-tight leading-none [text-wrap:balance]">
                Forge a Multi-Decade Pro Football Dynasty
              </h1>
              <p className="mt-3 text-sm text-slate-300 leading-relaxed max-w-xl">
                Customize your rookie prospect, command live playcalling and halftime schemes, navigate media storms and contract talks, and chase the Hall of Fame.
              </p>
            </div>
          </div>

          {/* Live 3D Prospect Card */}
          <div className="lg:col-span-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between gap-4">
            <Player3DViewer
              appearance={appearance}
              jerseyNumber={jerseyNumber}
              primaryColor={selectedTeam.primaryColor}
              secondaryColor={selectedTeam.secondaryColor}
              showHelmet={previewHelmet}
              heightClass="h-48"
            />
            <div className="min-w-0">
              <div className="flex items-center justify-between gap-2">
                <span className="font-display text-2xl font-bold truncate">
                  {name || 'Unnamed Rookie'}
                </span>
                <span className="font-mono-data text-2xl font-bold text-emerald-600 dark:text-emerald-400 shrink-0">
                  {liveOvr}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 mt-1">
                <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  {position} · #{jerseyNumber} · {college} · {selectedTeam.abbr}
                </p>
                <button
                  type="button"
                  onClick={() => setPreviewHelmet((v) => !v)}
                  className="text-xs font-medium text-emerald-600 dark:text-emerald-400 hover:underline shrink-0 cursor-pointer"
                >
                  {previewHelmet ? 'Show Face' : 'Show Helmet'}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3 pt-4 border-t border-slate-200 dark:border-slate-800 text-center">
              <div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">Draft Projection</div>
                <div className="font-mono-data text-sm font-semibold mt-0.5">
                  {potentialTier === 'Generational Phenom' ? 'Top 5' : potentialTier === 'First-Round Caliber' ? 'Round 1' : potentialTier === 'High-Ceiling Sleeper' ? 'Rd 2-3' : 'Rd 4-5'}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">Ceiling Pot.</div>
                <div className="font-mono-data text-sm font-semibold mt-0.5">{tierInfo.maxPot}</div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">Points Left</div>
                <div className="font-mono-data text-sm font-semibold text-amber-600 dark:text-amber-400 mt-0.5">
                  {remainingPoints}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Mobile Step Switcher */}
        <div className="flex md:hidden items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800">
          {[
            { id: 'identity', label: '1. Identity' },
            { id: 'attributes', label: '2. Attributes' },
            { id: 'franchise', label: '3. Franchise' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setStep(tab.id as typeof step)}
              className={`flex-1 py-2.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                step === tab.id
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Builder Workspace */}
        {step === 'identity' && (
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-6">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-2xl font-bold flex items-center gap-2">
                  <UserPlus className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                  Rookie Bio &amp; Position
                </h2>
                <span className="text-xs text-slate-500 dark:text-slate-400">Age 21 · Entering Draft</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                    Full Name
                  </label>
                  <input
                    type="text"
                    value={name}
                    maxLength={28}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full h-11 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                    Jersey Number (1–99)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={99}
                    value={jerseyNumber}
                    onChange={(e) => setJerseyNumber(Math.max(1, Math.min(99, Number(e.target.value) || 1)))}
                    className="w-full h-11 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm font-mono-data focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                    College Program
                  </label>
                  <select
                    value={college}
                    onChange={(e) => setCollege(e.target.value)}
                    className="w-full h-11 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  >
                    {COLLEGES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                    Hometown
                  </label>
                  <select
                    value={hometown}
                    onChange={(e) => setHometown(e.target.value)}
                    className="w-full h-11 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  >
                    {HOMETOWNS.map((h) => (
                      <option key={h} value={h}>{h}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-2">
                  Primary Position
                </label>
                <div className="grid grid-cols-5 gap-2">
                  {POSITIONS.map((pos) => (
                    <button
                      key={pos}
                      type="button"
                      onClick={() => handlePositionChange(pos)}
                      className={`h-11 rounded-lg text-sm font-semibold font-mono-data border transition-colors cursor-pointer ${
                        position === pos
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 hover:border-slate-400 dark:hover:border-slate-600'
                      }`}
                    >
                      {pos}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Appearance Customization */}
            <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
              <h2 className="font-display text-2xl font-bold">Appearance &amp; Gear</h2>

              <div>
                <span className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-2">Skin Tone</span>
                <div className="flex items-center gap-2.5 flex-wrap">
                  {SKIN_TONES.map((tone) => (
                    <button
                      key={tone}
                      type="button"
                      aria-label={`Select skin tone ${tone}`}
                      onClick={() => setAppearance((a) => ({ ...a, skinTone: tone }))}
                      style={{ backgroundColor: tone }}
                      className={`w-9 h-9 rounded-full border-2 transition-transform cursor-pointer ${
                        appearance.skinTone === tone ? 'border-emerald-500 scale-110' : 'border-transparent'
                      }`}
                    />
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">Hair Style</label>
                  <select
                    value={appearance.hairStyle}
                    onChange={(e) =>
                      setAppearance((a) => ({ ...a, hairStyle: e.target.value as PlayerAppearance['hairStyle'] }))
                    }
                    className="w-full h-11 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
                  >
                    {['Buzz', 'Fade', 'Locs', 'Flow', 'Clean Shaven'].map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">Facial Hair</label>
                  <select
                    value={appearance.facialHair}
                    onChange={(e) =>
                      setAppearance((a) => ({ ...a, facialHair: e.target.value as PlayerAppearance['facialHair'] }))
                    }
                    className="w-full h-11 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
                  >
                    {['None', 'Stubble', 'Goatee', 'Full Beard'].map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">Helmet Visor</label>
                  <select
                    value={appearance.visor}
                    onChange={(e) => {
                      setAppearance((a) => ({ ...a, visor: e.target.value as PlayerAppearance['visor'] }));
                      setPreviewHelmet(true);
                    }}
                    className="w-full h-11 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
                  >
                    {['None', 'Clear', 'Smoke', 'Gold Tint'].map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">Body Frame</label>
                  <select
                    value={appearance.build}
                    onChange={(e) =>
                      setAppearance((a) => ({ ...a, build: e.target.value as PlayerAppearance['build'] }))
                    }
                    className="w-full h-11 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
                  >
                    {['Lean', 'Athletic', 'Powerhouse'].map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  onClick={() => setStep('attributes')}
                  className="px-5 py-2.5 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-sm font-semibold inline-flex items-center gap-2 hover:opacity-90 transition-opacity cursor-pointer"
                >
                  Next: Attributes &amp; Potential
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </section>
        )}

        {step === 'attributes' && (
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Potential Tier Selection */}
            <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
              <div className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-amber-500" />
                <h2 className="font-display text-2xl font-bold">Starting Potential Tier</h2>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Determines your starting attribute point pool, draft stock, and long-term developmental ceiling.
              </p>

              <div className="space-y-3">
                {POTENTIAL_TIERS.map((t) => {
                  const active = t.tier === potentialTier;
                  return (
                    <button
                      key={t.tier}
                      type="button"
                      onClick={() => handleTierChange(t.tier)}
                      className={`w-full text-left p-4 rounded-xl border transition-colors cursor-pointer ${
                        active
                          ? 'border-emerald-600 bg-emerald-500/10'
                          : 'border-slate-200 dark:border-slate-800 hover:border-slate-400 dark:hover:border-slate-600'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-sm">{t.tier}</span>
                        <span className="font-mono-data text-xs text-emerald-600 dark:text-emerald-400">
                          {t.startingPointBudget} pts · {t.minPot}-{t.maxPot} POT
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{t.draftRoundHint}</p>
                      <p className="text-xs text-slate-600 dark:text-slate-300 mt-1.5 leading-relaxed">
                        {t.description}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Attribute Allocator */}
            <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <h2 className="font-display text-2xl font-bold">Attribute Allocation ({position})</h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Spend points on key traits for your position. Overall rating updates live.
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-xs text-slate-500 dark:text-slate-400">Remaining Pool</div>
                  <div className="font-mono-data text-2xl font-bold text-amber-600 dark:text-amber-400">
                    {remainingPoints} pts
                  </div>
                </div>
              </div>

              <div className="divide-y divide-slate-200 dark:divide-slate-800">
                {KEY_ATTRS_BY_POS[position].map((attrKey) => {
                  const val = finalAttrs[attrKey];
                  const added = spentPoints[attrKey] ?? 0;
                  return (
                    <div key={attrKey} className="py-3.5 flex items-center justify-between gap-4">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between text-sm font-medium mb-1.5">
                          <span>{ATTR_LABELS[attrKey]}</span>
                          <span className="font-mono-data font-semibold">
                            {val}
                            {added > 0 && (
                              <span className="text-emerald-600 dark:text-emerald-400 ml-1.5 text-xs">
                                (+{added})
                              </span>
                            )}
                          </span>
                        </div>
                        <div className="h-2 w-full bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-emerald-600 dark:bg-emerald-500 transition-all duration-150"
                            style={{ width: `${val}%` }}
                          />
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => adjustAttr(attrKey, -2)}
                          disabled={added <= 0}
                          className="w-10 h-10 rounded-lg border border-slate-300 dark:border-slate-700 font-mono-data text-base font-bold disabled:opacity-35 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          -
                        </button>
                        <button
                          type="button"
                          onClick={() => adjustAttr(attrKey, 2)}
                          disabled={remainingPoints < 2 || val >= 99}
                          className="w-10 h-10 rounded-lg border border-slate-300 dark:border-slate-700 font-mono-data text-base font-bold disabled:opacity-35 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="pt-2 flex justify-between items-center">
                <button
                  type="button"
                  onClick={() => setStep('identity')}
                  className="px-4 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-medium cursor-pointer"
                >
                  Back
                </button>
                <button
                  type="button"
                  onClick={() => setStep('franchise')}
                  className="px-5 py-2.5 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-sm font-semibold inline-flex items-center gap-2 hover:opacity-90 cursor-pointer"
                >
                  Next: Franchise &amp; Rules
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </section>
        )}

        {step === 'franchise' && (
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Landing Team Picker */}
            <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
              <div className="flex items-center gap-2">
                <Shield className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                <h2 className="font-display text-2xl font-bold">Select Drafting Franchise</h2>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {availableTeams.map((t) => {
                  const selected = t.id === selectedTeam.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setStartingTeamId(t.id)}
                      className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                        selected
                          ? 'border-emerald-600 bg-emerald-500/10'
                          : 'border-slate-200 dark:border-slate-800 hover:border-slate-400 dark:hover:border-slate-600'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className="w-7 h-7 rounded-md flex items-center justify-center text-[11px] font-bold text-white font-mono-data"
                          style={{ backgroundColor: t.primaryColor }}
                        >
                          {t.abbr}
                        </span>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">
                          {t.conference.slice(0, 3)}
                        </span>
                      </div>
                      <div className="text-xs font-semibold mt-2 truncate">{t.city}</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{t.name}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Franchise Settings */}
            <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
              <div className="flex items-center gap-2">
                <Sliders className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                <h2 className="font-display text-2xl font-bold">Franchise Settings</h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                    League Size
                  </label>
                  <select
                    value={settings.leagueSize}
                    onChange={(e) => setSettings((s) => ({ ...s, leagueSize: Number(e.target.value) as 16 | 24 }))}
                    className="w-full h-11 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
                  >
                    <option value={16}>16 Franchises (Fast)</option>
                    <option value={24}>24 Franchises (Deep)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                    Salary Cap ($M)
                  </label>
                  <input
                    type="number"
                    min={180}
                    max={400}
                    value={settings.salaryCap}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (!Number.isNaN(val)) {
                        setSettings((s) => ({ ...s, salaryCap: val }));
                      }
                    }}
                    onBlur={(e) =>
                      setSettings((s) => ({
                        ...s,
                        salaryCap: Math.max(180, Math.min(400, Number(e.target.value) || 255)),
                      }))
                    }
                    className="w-full h-11 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm font-mono-data"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                    Quarter Length
                  </label>
                  <select
                    value={settings.quarterMinutes}
                    onChange={(e) =>
                      setSettings((s) => ({ ...s, quarterMinutes: Number(e.target.value) as 10 | 12 | 15 }))
                    }
                    className="w-full h-11 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
                  >
                    <option value={10}>10 Minutes</option>
                    <option value={12}>12 Minutes (Standard)</option>
                    <option value={15}>15 Minutes (Pro)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                    Progression Speed
                  </label>
                  <select
                    value={settings.progressionSpeed}
                    onChange={(e) =>
                      setSettings((s) => ({
                        ...s,
                        progressionSpeed: e.target.value as FranchiseSettings['progressionSpeed'],
                      }))
                    }
                    className="w-full h-11 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
                  >
                    <option value="Slow">Slow</option>
                    <option value="Normal">Normal</option>
                    <option value="Fast">Fast</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                    Trade Difficulty
                  </label>
                  <select
                    value={settings.tradeDifficulty}
                    onChange={(e) =>
                      setSettings((s) => ({
                        ...s,
                        tradeDifficulty: e.target.value as FranchiseSettings['tradeDifficulty'],
                      }))
                    }
                    className="w-full h-11 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
                  >
                    <option value="Casual">Casual</option>
                    <option value="Realistic">Realistic</option>
                    <option value="Strict">Strict</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                    Injury Frequency
                  </label>
                  <select
                    value={settings.injuryFrequency}
                    onChange={(e) =>
                      setSettings((s) => ({
                        ...s,
                        injuryFrequency: e.target.value as FranchiseSettings['injuryFrequency'],
                      }))
                    }
                    className="w-full h-11 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
                  >
                    <option value="Low">Low</option>
                    <option value="Realistic">Realistic</option>
                    <option value="High">High</option>
                  </select>
                </div>
              </div>

              <div className="pt-3 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setStep('attributes')}
                  className="px-4 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-medium cursor-pointer"
                >
                  Back
                </button>
                <button
                  type="button"
                  onClick={launchCareer}
                  className="flex-1 py-3 px-5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold transition-colors cursor-pointer"
                >
                  Enter the League
                </button>
              </div>
            </div>
          </section>
        )}
      </main>
    </div>
  );
};
