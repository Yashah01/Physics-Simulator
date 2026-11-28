import React from 'react';
import { Activity, Clock, Compass, Cpu, Gauge } from 'lucide-react';
import type { SensorSpec, SimulationTelemetry } from '../types/experiment';

interface VirtualSensorsProps {
  sensors: SensorSpec[];
  telemetry: SimulationTelemetry | null;
}

export const VirtualSensors: React.FC<VirtualSensorsProps> = ({ sensors, telemetry }) => {
  const iconFor = (kind: SensorSpec['kind']) => {
    switch (kind) {
      case 'stopwatch':
        return <Clock className="w-3.5 h-3.5 text-[var(--accent-primary)]" />;
      case 'protractor':
        return <Compass className="w-3.5 h-3.5 text-[var(--accent-mass)]" />;
      case 'oscilloscope':
      case 'spectrometer':
        return <Activity className="w-3.5 h-3.5 text-[var(--accent-primary)]" />;
      case 'gauge':
        return <Gauge className="w-3.5 h-3.5 text-[var(--accent-secondary)]" />;
      default:
        return <Cpu className="w-3.5 h-3.5 text-[var(--accent-primary)]" />;
    }
  };

  return (
    <div className="grid grid-cols-3 gap-2">
      {sensors.map((sensor) => {
        const raw =
          sensor.variableKey === 'time'
            ? (telemetry?.time ?? 0)
            : (telemetry?.metrics?.[sensor.variableKey] ?? 0);
        const formatted = Number.isFinite(raw)
          ? Math.abs(raw) >= 1000
            ? raw.toExponential(2)
            : raw.toFixed(2)
          : '0.00';

        return (
          <div
            key={sensor.id}
            className="lab-panel px-2.5 py-2 flex flex-col justify-between bg-[var(--bg-hardware-deep)]/65"
          >
            <div className="flex items-center justify-between gap-1 text-[10px] uppercase tracking-wider opacity-75">
              <span className="truncate">{sensor.label}</span>
              {iconFor(sensor.kind)}
            </div>
            <div className="font-mono-tech text-sm font-bold mt-1 text-[var(--text-primary)]">
              {formatted}{' '}
              <span className="text-[10px] font-normal text-[var(--accent-primary)]">
                {sensor.unit}
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
};
