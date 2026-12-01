import React, { useEffect, useRef } from 'react';
import { useLabTheme } from '../context/ThemeContext';
import type { GraphSpec, SimulationTelemetry } from '../types/experiment';

interface LiveTelemetryChartProps {
  spec: GraphSpec;
  history: Array<{ x: number; y: number }>;
  latestTelemetry: SimulationTelemetry | null;
}

export const LiveTelemetryChart: React.FC<LiveTelemetryChartProps> = ({
  spec,
  history,
  latestTelemetry,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const { isLight } = useLabTheme();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    const gridColor = isLight ? '#CBD5E1' : '#3B475A';
    const textColor = isLight ? '#0F172A' : '#F4F7FA';
    const accent = isLight ? '#0066FF' : '#00E5FF';
    const padL = 42;
    const padR = 14;
    const padT = 16;
    const padB = 26;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;

    // Blueprint gridlines
    ctx.strokeStyle = gridColor;
    ctx.lineWidth = 0.7;
    for (let i = 0; i <= 4; i++) {
      const y = padT + (plotH * i) / 4;
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(padL + plotW, y);
      ctx.stroke();
    }
    for (let i = 0; i <= 6; i++) {
      const x = padL + (plotW * i) / 6;
      ctx.beginPath();
      ctx.moveTo(x, padT);
      ctx.lineTo(x, padT + plotH);
      ctx.stroke();
    }

    const bins = latestTelemetry?.spectrumBins;
    if (bins && bins.length > 0) {
      const maxY = Math.max(1, ...bins.map((b) => b.y));
      const barW = Math.max(3, plotW / bins.length - 2);
      bins.forEach((b, idx) => {
        const bx = padL + (idx / bins.length) * plotW + 1;
        const bh = (Math.max(0, b.y) / maxY) * plotH;
        ctx.fillStyle = b.color ?? accent;
        ctx.fillRect(bx, padT + plotH - bh, barW, bh);
      });

      ctx.fillStyle = textColor;
      ctx.font = '10px JetBrains Mono, monospace';
      ctx.fillText(maxY.toFixed(1), 4, padT + 8);
      ctx.fillText('0', 18, padT + plotH);
      ctx.fillText(spec.xLabel, padL + plotW * 0.36, h - 6);
      return;
    }

    if (history.length < 2) {
      ctx.fillStyle = textColor;
      ctx.font = '11px JetBrains Mono, monospace';
      ctx.fillText('Awaiting telemetry stream...', padL + 12, padT + plotH / 2);
      return;
    }

    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;

    for (const pt of history) {
      if (pt.x < minX) minX = pt.x;
      if (pt.x > maxX) maxX = pt.x;
      if (pt.y < minY) minY = pt.y;
      if (pt.y > maxY) maxY = pt.y;
    }
    if (Math.abs(maxX - minX) < 1e-4) maxX = minX + 1;
    if (Math.abs(maxY - minY) < 1e-4) {
      minY -= 1;
      maxY += 1;
    }

    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    history.forEach((pt, i) => {
      const px = padL + ((pt.x - minX) / (maxX - minX)) * plotW;
      const py = padT + plotH - ((pt.y - minY) / (maxY - minY)) * plotH;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.stroke();

    // Axis ticks
    ctx.fillStyle = textColor;
    ctx.font = '10px JetBrains Mono, monospace';
    ctx.fillText(maxY.toFixed(1), 4, padT + 8);
    ctx.fillText(minY.toFixed(1), 4, padT + plotH);
    ctx.fillText(spec.xLabel, padL + plotW * 0.36, h - 6);
  }, [history, latestTelemetry, isLight, spec.xLabel]);

  return (
    <div className="lab-panel p-3 flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h4 className="font-display text-xs font-semibold uppercase tracking-wider text-[var(--accent-primary)]">
            {spec.title}
          </h4>
          <p className="text-[11px] opacity-70">{spec.expectedCurve}</p>
        </div>
        <span className="font-mono-tech text-[10px] px-2 py-0.5 rounded border border-[var(--border-subtle)] uppercase">
          {spec.graphType}
        </span>
      </div>
      <canvas
        ref={canvasRef}
        width={420}
        height={170}
        className="w-full h-[155px] rounded-lg bg-[var(--bg-hardware-deep)]/70 border border-[var(--border-subtle)]"
      />
    </div>
  );
};
