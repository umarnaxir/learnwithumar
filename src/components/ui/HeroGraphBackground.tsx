'use client';

import React from 'react';
import styled from 'styled-components';

const GraphBackdrop = styled.div`
  position: absolute;
  bottom: 0;
  top: 0;
  left: 50%;
  transform: translateX(-50%);
  width: min(1040px, calc(100vw - 48px));
  pointer-events: none;
  overflow: hidden;
  z-index: 0;
  mask-image: linear-gradient(
    to right,
    transparent 0%,
    rgba(0, 0, 0, 0.9) 14%,
    rgba(0, 0, 0, 0.9) 86%,
    transparent 100%
  );
  -webkit-mask-image: linear-gradient(
    to right,
    transparent 0%,
    rgba(0, 0, 0, 0.9) 14%,
    rgba(0, 0, 0, 0.9) 86%,
    transparent 100%
  );

  &::before {
    content: '';
    position: absolute;
    inset: 0;
    background: radial-gradient(
      ellipse 70% 65% at 45% 55%,
      ${({ theme }) =>
        theme.mode === 'dark' ? 'rgba(0, 0, 0, 0.72)' : 'rgba(255, 255, 255, 0.75)'} 0%,
      transparent 100%
    );
    z-index: 1;
    pointer-events: none;
  }

  &::after {
    content: '';
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    height: 90px;
    background: linear-gradient(
      to top,
      ${({ theme }) => theme.colors.background} 0%,
      transparent 100%
    );
    pointer-events: none;
  }
`;

const GridOverlay = styled.div`
  position: absolute;
  inset: 0;
  background-image:
    linear-gradient(to right, rgba(255, 107, 53, 0.045) 1px, transparent 1px),
    linear-gradient(to bottom, rgba(255, 107, 53, 0.045) 1px, transparent 1px);
  background-size: 28px 28px;
  mask-image: radial-gradient(ellipse 85% 80% at 65% 60%, rgba(0, 0, 0, 0.9) 0%, transparent 100%);
  -webkit-mask-image: radial-gradient(ellipse 85% 80% at 65% 60%, rgba(0, 0, 0, 0.9) 0%, transparent 100%);
`;

const GraphSvg = styled.svg`
  position: absolute;
  right: 0;
  bottom: 0;
  width: 100%;
  height: 100%;
  max-height: 580px;
  min-width: 640px;
  opacity: ${({ theme }) => (theme.mode === 'dark' ? 0.92 : 0.88)};
  filter: ${({ theme }) =>
    theme.mode === 'dark'
      ? 'drop-shadow(0 8px 18px rgba(139, 92, 246, 0.28))'
      : 'drop-shadow(0 6px 14px rgba(139, 92, 246, 0.2))'};
`;

const BARS = [
  { x: 40, h: 18 },
  { x: 112, h: 24 },
  { x: 184, h: 34 },
  { x: 256, h: 28 },
  { x: 328, h: 46 },
  { x: 400, h: 66 },
  { x: 472, h: 82 },
  { x: 544, h: 104 },
  { x: 616, h: 136 },
  { x: 688, h: 164 },
  { x: 760, h: 196 },
  { x: 832, h: 224 },
  { x: 904, h: 276 },
  { x: 976, h: 315 },
  { x: 1048, h: 355 },
  { x: 1120, h: 398 },
];

export function HeroGraphBackground() {
  return (
    <GraphBackdrop aria-hidden="true">
      <GridOverlay />
      <GraphSvg
        viewBox="0 0 1200 420"
        preserveAspectRatio="xMaxYMax slice"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <linearGradient id="seogramHeroBarGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="rgb(255, 107, 53)" stopOpacity="0.28" />
            <stop offset="100%" stopColor="rgb(255, 107, 53)" stopOpacity="0.05" />
          </linearGradient>
          <linearGradient id="seogramHeroLineGrad" x1="0" y1="1" x2="1" y2="0">
            <stop offset="0%" stopColor="rgb(255, 107, 53)" stopOpacity="0.12" />
            <stop offset="50%" stopColor="rgb(255, 107, 53)" stopOpacity="0.28" />
            <stop offset="100%" stopColor="rgb(255, 107, 53)" stopOpacity="0.42" />
          </linearGradient>
        </defs>

        {BARS.map((bar) => (
          <rect
            key={bar.x}
            x={bar.x}
            y={420 - bar.h}
            width="50"
            height={bar.h}
            rx="4"
            fill="url(#seogramHeroBarGrad)"
          />
        ))}

        <path
          d="M 20 392 C 160 368, 280 302, 410 308 C 520 314, 620 232, 740 162 C 830 110, 910 88, 995 92"
          stroke="url(#seogramHeroLineGrad)"
          strokeWidth="6"
          strokeLinecap="round"
        />
        <path
          d="M 976 70 L 1018 93 L 976 116"
          stroke="rgb(255, 107, 53)"
          strokeOpacity="0.34"
          strokeWidth="6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </GraphSvg>
      <div
        style={{
          position: 'absolute',
          bottom: 0,
          left: '50%',
          transform: 'translateX(-50%)',
          width: 'min(920px, calc(100% - 48px))',
          height: '2px',
          background:
            'linear-gradient(90deg, transparent 0%, rgb(255, 107, 53) 32%, rgb(139, 92, 246) 68%, transparent 100%)',
          opacity: 0.75,
          zIndex: 2,
          pointerEvents: 'none',
        }}
      />
    </GraphBackdrop>
  );
}
