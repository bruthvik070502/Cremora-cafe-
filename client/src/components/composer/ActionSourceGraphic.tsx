'use client';

import { motion } from 'framer-motion';
import type { ActionDef } from '@/types/cremora';

interface ActionSourceGraphicProps {
  action: ActionDef;
  accentColor: string;
  targetSurfaceY: number;
}

export function ActionSourceGraphic({
  action,
  accentColor,
  targetSurfaceY,
}: ActionSourceGraphicProps) {
  const isPour = action.type === 'pour' || action.type === 'drizzle';
  const isSiftOrSprinkle = action.type === 'sift' || action.type === 'sprinkle';
  const isSliceOrSpread = action.type === 'slice' || action.type === 'spread';
  const isPipe = action.type === 'pipe';
  const isTorch = action.type === 'torch';

  const streamW = Math.max(4, action.streamWidth || 8);

  return (
    <motion.g
      initial={{ opacity: 0, x: 54, y: -26, rotate: 0 }}
      animate={{
        opacity: [0, 1, 1, 0],
        x: isSliceOrSpread ? [46, -18, 22, 56] : [48, 0, 0, 38],
        y: [isSliceOrSpread ? 110 : -24, isSliceOrSpread ? 130 : 0, isSliceOrSpread ? 130 : 0, -24],
        rotate: isPour ? [0, -56, -64, 0] : isSiftOrSprinkle ? [0, -24, 18, -16, 0] : 0,
      }}
      transition={{ duration: Math.max(0.55, action.durationMs / 1000), ease: 'easeInOut' }}
      style={{ transformOrigin: '248px 72px' }}
    >
      {/* Minimalist studio vessel / tool silhouette */}
      {(action.source === 'milk-jug' || action.source === 'pitcher') && (
        <g transform="translate(226, 22)">
          <path
            d="M8 22 L44 10 L56 54 Q40 62 12 56 Z"
            fill="#F5F1EA"
            stroke="#1A1714"
            strokeOpacity="0.22"
            strokeWidth="1.4"
          />
          <path d="M50 22 Q68 26 56 46" fill="none" stroke="#1A1714" strokeOpacity="0.24" strokeWidth="2.4" />
        </g>
      )}

      {action.source === 'shot-glass' && (
        <g transform="translate(228, 30)">
          <path
            d="M6 12 L42 12 L36 48 L12 48 Z"
            fill="rgba(255,255,255,0.45)"
            stroke="#1A1714"
            strokeOpacity="0.3"
            strokeWidth="1.3"
          />
          <path d="M10 24 L38 24 L35 45 L13 45 Z" fill={accentColor} fillOpacity="0.88" />
        </g>
      )}

      {action.source === 'syrup-bottle' && (
        <g transform="translate(232, 16)">
          <rect
            x="10"
            y="18"
            width="24"
            height="46"
            rx="6"
            fill={accentColor}
            fillOpacity="0.85"
            stroke="#1A1714"
            strokeOpacity="0.22"
          />
          <rect x="17" y="4" width="10" height="16" rx="2" fill="#2A241F" />
        </g>
      )}

      {(action.source === 'cream-whipper' || action.source === 'piping-bag') && (
        <g transform="translate(216, 18)">
          <path
            d="M4 46 L26 6 L46 46 Z"
            fill="#FAF6EE"
            stroke="#1A1714"
            strokeOpacity="0.25"
            strokeWidth="1.3"
          />
          <circle cx="25" cy="48" r="5" fill={accentColor} />
        </g>
      )}

      {(action.source === 'shaker' || action.source === 'spoon') && (
        <g transform="translate(216, 22)">
          <rect
            x="10"
            y="10"
            width="28"
            height="36"
            rx="8"
            fill="#E7E0D6"
            stroke="#1A1714"
            strokeOpacity="0.28"
          />
          <line x1="14" y1="46" x2="34" y2="46" stroke="#1A1714" strokeDasharray="2 3" strokeWidth="2" />
        </g>
      )}

      {action.source === 'knife' && (
        <g transform="translate(182, 195)">
          <path
            d="M0 12 L96 8 Q106 8 106 16 L0 20 Z"
            fill="#E8E4DF"
            stroke="#1A1714"
            strokeOpacity="0.35"
            strokeWidth="1.2"
          />
          <rect x="-34" y="9" width="36" height="11" rx="4" fill="#3B2418" />
        </g>
      )}

      {(action.source === 'tongs' || action.source === 'hand') && !isTorch && (
        <g transform="translate(212, 28)">
          <path d="M6 0 L18 36 M32 0 L20 36" stroke="#4D453E" strokeWidth="2.2" strokeLinecap="round" />
        </g>
      )}

      {isTorch && (
        <g transform="translate(230, 128)">
          <ellipse cx="-24" cy="18" rx="34" ry="14" fill="#F2B861" fillOpacity="0.45" />
          <ellipse cx="-24" cy="18" rx="18" ry="7" fill="#FFF3D1" fillOpacity="0.7" />
        </g>
      )}

      {/* Tapered wobbling liquid stream */}
      {isPour && (
        <motion.path
          d={`M210 66 Q207 ${(66 + targetSurfaceY) / 2} 210 ${targetSurfaceY}`}
          fill="none"
          stroke={accentColor}
          strokeWidth={streamW}
          strokeLinecap="round"
          pathLength={1}
          strokeDasharray="1"
          initial={{ strokeDashoffset: 1, opacity: 0.9 }}
          animate={{ strokeDashoffset: [1, 0, 0, -1], opacity: [0.95, 0.95, 0.85, 0] }}
          transition={{ duration: Math.max(0.5, action.durationMs / 1000), ease: 'easeInOut' }}
        />
      )}

      {isPipe && (
        <motion.path
          d="M174 176 Q192 154 210 172 T246 172"
          fill="none"
          stroke={accentColor}
          strokeWidth="12"
          strokeLinecap="round"
          pathLength={1}
          strokeDasharray="1"
          initial={{ strokeDashoffset: 1 }}
          animate={{ strokeDashoffset: [1, 0] }}
          transition={{ duration: Math.max(0.5, action.durationMs / 1000) }}
        />
      )}
    </motion.g>
  );
}
