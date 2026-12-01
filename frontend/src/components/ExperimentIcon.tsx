import React from 'react';
import type { ExperimentCategory, SimKernel } from '../types/experiment';

interface ExperimentIconProps {
  kernel: SimKernel;
  category: ExperimentCategory;
  accentColor: string;
  active: boolean;
}

export const ExperimentIcon: React.FC<ExperimentIconProps> = ({
  kernel,
  category,
  accentColor,
  active,
}) => {
  // Pendulum / Oscillator SVG
  if (kernel === 'pendulum' || kernel === 'foucault' || kernel === 'ballistic') {
    return (
      <svg viewBox="0 0 32 32" className="w-7 h-7 shrink-0" fill="none" aria-hidden="true">
        <line x1="6" y1="4" x2="26" y2="4" stroke="currentColor" strokeWidth="1.8" opacity="0.5" />
        <g className={active ? 'anim-pendulum' : ''}>
          <line x1="16" y1="4" x2="16" y2="23" stroke="currentColor" strokeWidth="1.8" />
          <circle cx="16" cy="24" r="4.2" fill={accentColor} />
        </g>
      </svg>
    );
  }

  // Projectile / Orbital Arc SVG
  if (
    kernel === 'projectile' ||
    kernel === 'kepler' ||
    kernel === 'gravitation' ||
    kernel === 'gravLensingShader' ||
    kernel === 'blackHoleShader'
  ) {
    return (
      <svg viewBox="0 0 32 32" className="w-7 h-7 shrink-0" fill="none" aria-hidden="true">
        <path
          d="M4 25 Q16 3 28 25"
          stroke={accentColor}
          strokeWidth="1.8"
          strokeDasharray="3 2"
          className={active ? 'anim-wave' : ''}
        />
        <circle cx="16" cy="14" r="3.4" fill={accentColor} className={active ? 'anim-pulse' : ''} />
        <circle cx="5" cy="25" r="2" fill="currentColor" opacity="0.6" />
      </svg>
    );
  }

  // Waves & Optics Interference SVG
  if (category === 'Waves & Acoustics' || category === 'Optics & Light') {
    return (
      <svg viewBox="0 0 32 32" className="w-7 h-7 shrink-0" fill="none" aria-hidden="true">
        <path
          d="M3 16 Q7 6 11 16 T19 16 T27 16"
          stroke={accentColor}
          strokeWidth="2.1"
          strokeLinecap="round"
          className={active ? 'anim-wave' : ''}
        />
        <path
          d="M3 20 Q7 28 11 20 T19 20 T27 20"
          stroke="currentColor"
          strokeWidth="1.2"
          opacity="0.45"
        />
      </svg>
    );
  }

  // Electromagnetism Coil / Field SVG
  if (category === 'Electromagnetism') {
    return (
      <svg viewBox="0 0 32 32" className="w-7 h-7 shrink-0" fill="none" aria-hidden="true">
        <path
          d="M17 4 L9 17 H16 L14 28 L23 15 H16 L17 4 Z"
          stroke={accentColor}
          strokeWidth="1.9"
          strokeLinejoin="round"
          fill={active ? accentColor : 'none'}
          fillOpacity={active ? 0.25 : 0}
          className={active ? 'anim-pulse' : ''}
        />
      </svg>
    );
  }

  // Thermodynamics Kinetic Vessel SVG
  if (category === 'Thermodynamics' || category === 'Fluid Mechanics') {
    return (
      <svg viewBox="0 0 32 32" className="w-7 h-7 shrink-0" fill="none" aria-hidden="true">
        <rect
          x="7"
          y="6"
          width="18"
          height="20"
          rx="3"
          stroke="currentColor"
          strokeWidth="1.6"
          opacity="0.65"
        />
        <g className={active ? 'anim-pulse' : ''}>
          <circle cx="13" cy="14" r="2.1" fill={accentColor} />
          <circle cx="19" cy="19" r="2.4" fill={accentColor} />
          <circle cx="14" cy="21" r="1.6" fill={accentColor} />
        </g>
      </svg>
    );
  }

  // Modern / Quantum / Relativity Orbiting Atom SVG
  return (
    <svg viewBox="0 0 32 32" className="w-7 h-7 shrink-0" fill="none" aria-hidden="true">
      <circle cx="16" cy="16" r="2.8" fill={accentColor} />
      <g className={active ? 'anim-orbit' : ''}>
        <ellipse
          cx="16"
          cy="16"
          rx="11.5"
          ry="4.8"
          transform="rotate(-30 16 16)"
          stroke={accentColor}
          strokeWidth="1.5"
        />
        <ellipse
          cx="16"
          cy="16"
          rx="11.5"
          ry="4.8"
          transform="rotate(30 16 16)"
          stroke="currentColor"
          strokeWidth="1.3"
          opacity="0.65"
        />
        <circle cx="24.5" cy="11" r="1.7" fill={accentColor} />
      </g>
    </svg>
  );
};
