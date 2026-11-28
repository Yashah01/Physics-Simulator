import React, { useRef } from 'react';
import { useLabTheme } from '../context/ThemeContext';
import type { SliderControlSpec } from '../types/experiment';
import { sensoryEngine } from '../utils/sensoryEngine';

interface HardwareButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'default' | 'primary' | 'danger';
  active?: boolean;
}

export const HardwareButton: React.FC<HardwareButtonProps> = ({
  variant = 'default',
  active = false,
  className = '',
  onClick,
  children,
  ...rest
}) => {
  const variantClass =
    variant === 'primary'
      ? 'tactile-btn-primary'
      : variant === 'danger'
        ? 'tactile-btn-danger'
        : '';

  return (
    <button
      type="button"
      className={`tactile-btn ${variantClass} ${active ? 'is-active' : ''} ${className}`}
      onClick={(e) => {
        sensoryEngine.playButtonClick();
        onClick?.(e);
      }}
      {...rest}
    >
      {children}
    </button>
  );
};

// Industrial Mechanical Breaker Toggle Switch (Quantum Lab Dark <-> Clinical Lab Light)
export const ThemeBreakerSwitch: React.FC = () => {
  const { isLight, toggleTheme } = useLabTheme();

  return (
    <div className="flex items-center gap-2">
      <span className="font-mono-tech text-[11px] uppercase tracking-wider opacity-75 hidden sm:inline">
        {isLight ? 'Clinical' : 'Quantum'}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={isLight}
        aria-label="Toggle Quantum Lab Dark Mode and Clinical Lab Light Mode"
        onClick={toggleTheme}
        className={`breaker-switch ${isLight ? 'is-light' : ''}`}
        title={
          isLight ? 'Switch to Quantum Lab (Dark Mode)' : 'Switch to Clinical Lab (Light Mode)'
        }
      >
        <span className="breaker-thumb">
          <span className="breaker-led" />
        </span>
      </button>
    </div>
  );
};

interface HardwareKnobProps {
  spec: SliderControlSpec;
  value: number;
  onChange: (nextVal: number) => void;
}

// Rotatable Conic-Gradient Dial mimicking lab synthesizer hardware
export const HardwareKnob: React.FC<HardwareKnobProps> = ({ spec, value, onChange }) => {
  const startYRef = useRef<number | null>(null);
  const startValRef = useRef<number>(value);

  const ratio = Math.max(0, Math.min(1, (value - spec.min) / Math.max(1e-6, spec.max - spec.min)));
  const fillPercent = `${Math.round(ratio * 75)}%`;
  const needleDeg = -135 + ratio * 270;

  const snapStep = (raw: number) => {
    const clamped = Math.max(spec.min, Math.min(spec.max, raw));
    const stepped = Math.round((clamped - spec.min) / spec.step) * spec.step + spec.min;
    return Number(stepped.toFixed(4));
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    startYRef.current = e.clientY;
    startValRef.current = value;
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (startYRef.current === null) return;
    const deltaY = startYRef.current - e.clientY;
    const range = spec.max - spec.min;
    const next = snapStep(startValRef.current + (deltaY / 140) * range);
    if (next !== value) {
      onChange(next);
    }
  };

  const handlePointerUp = () => {
    startYRef.current = null;
  };

  return (
    <div className="flex flex-col items-center gap-1.5 p-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-hardware-deep)]/60">
      <div
        role="slider"
        tabIndex={0}
        aria-label={spec.label}
        aria-valuemin={spec.min}
        aria-valuemax={spec.max}
        aria-valuenow={value}
        className="hardware-knob-ring"
        style={{ '--knob-fill': fillPercent } as React.CSSProperties}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onWheel={(e) => {
          e.preventDefault();
          const dir = e.deltaY < 0 ? 1 : -1;
          onChange(snapStep(value + dir * spec.step));
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowUp' || e.key === 'ArrowRight') {
            e.preventDefault();
            onChange(snapStep(value + spec.step));
          } else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') {
            e.preventDefault();
            onChange(snapStep(value - spec.step));
          }
        }}
      >
        <div className="hardware-knob-cap" style={{ transform: `rotate(${needleDeg}deg)` }}>
          <span className="hardware-knob-needle" />
        </div>
      </div>
      <div className="text-center leading-tight">
        <div className="text-[11px] font-medium opacity-80 line-clamp-1">{spec.label}</div>
        <div className="font-mono-tech text-xs font-semibold text-[var(--accent-primary)]">
          {Number(value.toFixed(3))} {spec.unit}
        </div>
      </div>
    </div>
  );
};

interface HardwareSliderProps {
  spec: SliderControlSpec;
  value: number;
  onChange: (nextVal: number) => void;
}

export const HardwareSlider: React.FC<HardwareSliderProps> = ({ spec, value, onChange }) => {
  const nearLimit =
    value <= spec.min + (spec.max - spec.min) * 0.04 ||
    value >= spec.max - (spec.max - spec.min) * 0.04;

  return (
    <div className="flex flex-col gap-1.5 py-1">
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium opacity-85">{spec.label}</span>
        <span
          className="font-mono-tech font-semibold"
          style={{ color: nearLimit ? 'var(--accent-mass)' : 'var(--accent-primary)' }}
        >
          {Number(value.toFixed(3))} {spec.unit}
        </span>
      </div>
      <input
        type="range"
        min={spec.min}
        max={spec.max}
        step={spec.step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="hardware-range"
        aria-label={spec.label}
      />
    </div>
  );
};
