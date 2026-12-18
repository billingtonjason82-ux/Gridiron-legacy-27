import React from 'react';
import { PlayerAppearance } from '../types/game';

interface PlayerPortraitProps {
  appearance: PlayerAppearance;
  jerseyNumber: number;
  primaryColor?: string;
  secondaryColor?: string;
  size?: number;
  showHelmet?: boolean;
}

export const PlayerPortrait: React.FC<PlayerPortraitProps> = ({
  appearance,
  jerseyNumber,
  primaryColor = '#065F46',
  secondaryColor = '#D97706',
  size = 96,
  showHelmet = false,
}) => {
  const shoulderWidth =
    appearance.build === 'Powerhouse' ? 76 : appearance.build === 'Athletic' ? 68 : 60;
  const shoulderX = (100 - shoulderWidth) / 2;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      className="shrink-0 rounded-xl bg-slate-200 dark:bg-slate-800 border border-slate-300/70 dark:border-slate-700/80"
      aria-label={`Player portrait wearing jersey number ${jerseyNumber}`}
    >
      {/* Jersey & Pads */}
      <rect
        x={shoulderX}
        y="64"
        width={shoulderWidth}
        height="36"
        rx="14"
        fill={primaryColor}
      />
      {/* Collar V-trim */}
      <path
        d="M 41 64 L 50 75 L 59 64 Z"
        fill={secondaryColor}
      />
      {/* Jersey Number */}
      <text
        x="50"
        y="91"
        textAnchor="middle"
        fill="#FFFFFF"
        fontSize="16"
        fontWeight="800"
        fontFamily="Barlow Condensed, sans-serif"
      >
        {jerseyNumber}
      </text>

      {/* Neck */}
      <rect x="43" y="52" width="14" height="15" rx="4" fill={appearance.skinTone} />

      {/* Head */}
      <ellipse cx="50" cy="39" rx="16" ry="19" fill={appearance.skinTone} />

      {showHelmet ? (
        <g>
          {/* Helmet Shell */}
          <path
            d="M 31 38 C 31 18, 69 18, 69 38 L 69 47 C 69 51, 65 53, 62 52 L 58 46 L 42 46 L 38 52 C 34 53, 31 50, 31 46 Z"
            fill={
              appearance.helmetStyle === 'Carbon Chrome'
                ? '#334155'
                : appearance.helmetStyle === 'Classic Gloss'
                  ? primaryColor
                  : '#1E293B'
            }
            stroke={secondaryColor}
            strokeWidth="2"
          />
          {/* Visor */}
          {appearance.visor !== 'None' && (
            <path
              d="M 37 36 Q 50 34 63 36 L 61 45 Q 50 47 39 45 Z"
              fill={
                appearance.visor === 'Gold Tint'
                  ? 'rgba(245, 158, 11, 0.78)'
                  : appearance.visor === 'Smoke'
                    ? 'rgba(15, 23, 42, 0.85)'
                    : 'rgba(148, 163, 184, 0.35)'
              }
            />
          )}
          {/* Facemask */}
          <path
            d="M 36 42 L 64 42 M 38 48 L 62 48 M 44 42 L 44 55 M 56 42 L 56 55 M 40 55 L 60 55"
            stroke="#94A3B8"
            strokeWidth="2.2"
            strokeLinecap="round"
            fill="none"
          />
        </g>
      ) : (
        <g>
          {/* Hair Styles */}
          {appearance.hairStyle === 'Buzz' && (
            <path d="M 34 34 C 34 19, 66 19, 66 34 C 60 27, 40 27, 34 34 Z" fill={appearance.hairColor} />
          )}
          {appearance.hairStyle === 'Fade' && (
            <path d="M 34 32 C 34 15, 66 15, 66 32 L 64 25 L 36 25 Z" fill={appearance.hairColor} />
          )}
          {appearance.hairStyle === 'Flow' && (
            <path
              d="M 32 36 C 30 16, 70 16, 68 36 C 70 43, 66 47, 63 45 C 62 29, 38 29, 37 45 C 34 47, 30 43, 32 36 Z"
              fill={appearance.hairColor}
            />
          )}
          {appearance.hairStyle === 'Locs' && (
            <g fill={appearance.hairColor}>
              <path d="M 33 34 C 33 17, 67 17, 67 34 Z" />
              <rect x="30" y="30" width="5" height="22" rx="2.5" />
              <rect x="65" y="30" width="5" height="22" rx="2.5" />
              <rect x="34" y="25" width="4" height="14" rx="2" />
              <rect x="62" y="25" width="4" height="14" rx="2" />
            </g>
          )}

          {/* Eyes & Brows */}
          <circle cx="44" cy="38" r="1.8" fill="#18181B" />
          <circle cx="56" cy="38" r="1.8" fill="#18181B" />
          <path d="M 40 34 Q 44 32 47 34" stroke="#18181B" strokeWidth="1.5" fill="none" strokeLinecap="round" />
          <path d="M 53 34 Q 56 32 60 34" stroke="#18181B" strokeWidth="1.5" fill="none" strokeLinecap="round" />

          {/* Facial Hair */}
          {appearance.facialHair === 'Stubble' && (
            <path d="M 37 44 Q 50 56 63 44" stroke="rgba(24,24,27,0.28)" strokeWidth="4" fill="none" strokeLinecap="round" />
          )}
          {appearance.facialHair === 'Goatee' && (
            <path d="M 44 48 Q 50 56 56 48 L 53 56 L 47 56 Z" fill={appearance.hairColor} />
          )}
          {appearance.facialHair === 'Full Beard' && (
            <path d="M 35 42 C 35 58, 65 58, 65 42 C 60 47, 40 47, 35 42 Z" fill={appearance.hairColor} />
          )}

          {/* Expression */}
          <path d="M 46 47 Q 50 49.5 54 47" stroke="#27272A" strokeWidth="1.4" fill="none" strokeLinecap="round" />
        </g>
      )}
    </svg>
  );
};
