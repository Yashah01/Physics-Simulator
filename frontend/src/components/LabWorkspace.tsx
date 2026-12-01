import React, { useEffect, useRef, useState } from 'react';
import { Camera, CheckCircle2, Pause, Play, Radio, RotateCcw, Save, Sliders } from 'lucide-react';
import { io, type Socket } from 'socket.io-client';
import { useAuth } from '../context/AuthContext';
import { ThreeLabCanvas, type ThreeLabCanvasHandle } from '../sim/ThreeLabCanvas';
import type {
  ExperimentBlueprint,
  SimulationParams,
  SimulationTelemetry,
} from '../types/experiment';
import { apiRequest } from '../utils/apiClient';
import { FormulaDisplay } from './FormulaDisplay';
import { LiveTelemetryChart } from './LiveTelemetryChart';
import { HardwareButton, HardwareKnob, HardwareSlider } from './TactileControls';
import { VirtualSensors } from './VirtualSensors';

interface LabWorkspaceProps {
  experiment: ExperimentBlueprint;
  params: SimulationParams;
  onParamsChange: (next: SimulationParams) => void;
  onResetDefaults: () => void;
}

export const LabWorkspace: React.FC<LabWorkspaceProps> = ({
  experiment,
  params,
  onParamsChange,
  onResetDefaults,
}) => {
  const { user } = useAuth();
  const canvasRef = useRef<ThreeLabCanvasHandle | null>(null);
  const socketRef = useRef<Socket | null>(null);

  const [isPlaying, setIsPlaying] = useState(true);
  const [resetToken, setResetToken] = useState(0);
  const [telemetry, setTelemetry] = useState<SimulationTelemetry | null>(null);
  const [chartHistory, setChartHistory] = useState<Array<{ x: number; y: number }>>([]);
  const [roomConnected, setRoomConnected] = useState(false);
  const [roomPeers, setRoomPeers] = useState(1);
  const [saveTitle, setSaveTitle] = useState('');
  const [saveStatus, setSaveStatus] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Reset chart history & save title whenever active experiment switches
  useEffect(() => {
    setChartHistory([]);
    setSaveTitle(`${experiment.title} Run`);
    setSaveStatus(null);
  }, [experiment.id, experiment.title]);

  // Real-Time Collaborative WebSocket Room Synchronization
  useEffect(() => {
    if (!roomConnected) {
      socketRef.current?.disconnect();
      socketRef.current = null;
      setRoomPeers(1);
      return;
    }

    const socket = io('/', { withCredentials: true, reconnectionAttempts: 2 });
    socketRef.current = socket;
    const roomId = `lab:${experiment.id}`;

    socket.on('connect', () => {
      socket.emit('join-experiment', {
        roomId,
        experimentId: experiment.id,
        userName: user?.name ?? 'Lab Peer',
      });
    });

    socket.on('connect_error', () => {
      setSaveStatus(
        'Live WebSocket room requires stateful Node/Docker hosting (serverless deployment runs local physics at 60fps).',
      );
      setRoomConnected(false);
    });

    socket.on('room-presence', (payload: { peers: number }) => {
      setRoomPeers(payload.peers);
    });

    socket.on(
      'remote-state-update',
      (payload: { experimentId: string; params: SimulationParams; isPlaying: boolean }) => {
        if (payload.experimentId === experiment.id) {
          onParamsChange(payload.params);
          setIsPlaying(payload.isPlaying);
        }
      },
    );

    return () => {
      socket.emit('leave-experiment', roomId);
      socket.disconnect();
      socketRef.current = null;
    };
  }, [roomConnected, experiment.id, user?.name]);

  const updateParam = (key: string, val: number | boolean) => {
    const next = { ...params, [key]: val };
    onParamsChange(next);
    if (roomConnected && socketRef.current?.connected) {
      socketRef.current.emit('sync-state', {
        roomId: `lab:${experiment.id}`,
        experimentId: experiment.id,
        params: next,
        isPlaying,
      });
    }
  };

  const handleTelemetry = (next: SimulationTelemetry) => {
    setTelemetry(next);
    if (next.chartPoint) {
      setChartHistory((prev) => {
        const updated = [...prev, next.chartPoint!];
        return updated.length > 140 ? updated.slice(updated.length - 140) : updated;
      });
    }
  };

  const handleSaveState = async (includeSnapshot: boolean) => {
    if (!user) return;
    setSaving(true);
    setSaveStatus(null);
    try {
      let snapshotUrl: string | undefined;
      if (includeSnapshot) {
        const dataUrl = canvasRef.current?.captureSnapshotDataUrl();
        if (dataUrl) {
          const ticket = await apiRequest<{
            mode: string;
            url: string;
            fields: Record<string, string>;
            objectKey: string;
            publicUrl: string;
          }>('/api/storage/presign', {
            method: 'POST',
            body: JSON.stringify({
              filename: `${experiment.slug}.png`,
              contentType: 'image/png',
              sizeBytes: Math.max(1024, dataUrl.length),
            }),
          });

          if (ticket.mode === 'local-direct-upload') {
            const uploaded = await apiRequest<{ publicUrl: string }>(ticket.url, {
              method: 'POST',
              body: JSON.stringify({ key: ticket.objectKey, dataBase64: dataUrl }),
            });
            snapshotUrl = uploaded.publicUrl;
          } else {
            snapshotUrl = ticket.publicUrl;
          }
        }
      }

      await apiRequest('/api/simulations', {
        method: 'POST',
        body: JSON.stringify({
          experimentId: experiment.id,
          title: saveTitle.trim() || `${experiment.title} Snapshot`,
          variables: params,
          results: telemetry?.metrics ?? {},
          notes: `Captured at t=${(telemetry?.time ?? 0).toFixed(2)}s`,
          snapshotUrl,
        }),
      });
      setSaveStatus(
        includeSnapshot
          ? 'Saved state + 3D viewport snapshot to history!'
          : 'Saved simulation state to history!',
      );
    } catch (err) {
      setSaveStatus(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const knobs = experiment.sliders.filter((s) => s.controlType === 'knob');
  const sliders = experiment.sliders.filter((s) => s.controlType !== 'knob');

  return (
    <div className="max-w-[1460px] mx-auto grid grid-cols-1 lg:grid-cols-12 gap-4">
      {/* Left / Main Column: 3D Three.js Viewport + Sensors + Telemetry */}
      <div className="lg:col-span-8 flex flex-col gap-3.5">
        <div className="lab-panel p-3.5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono-tech text-[11px] px-2 py-0.5 rounded bg-[var(--bg-hardware-deep)] text-[var(--accent-primary)]">
                EXP #{String(experiment.number).padStart(3, '0')} • {experiment.category}
              </span>
              <span className="font-mono-tech text-[10px] opacity-70 uppercase">
                Kernel: {experiment.kernel}
              </span>
            </div>
            <h1 className="font-display text-xl font-bold mt-1">{experiment.title}</h1>
            <p className="text-xs opacity-75">{experiment.objective}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <HardwareButton
              variant="primary"
              active={isPlaying}
              onClick={() => setIsPlaying((p) => !p)}
            >
              {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              {isPlaying ? 'Pause' : 'Play'}
            </HardwareButton>

            <HardwareButton
              variant="danger"
              onClick={() => {
                onResetDefaults();
                setChartHistory([]);
                setResetToken((t) => t + 1);
              }}
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset
            </HardwareButton>

            <HardwareButton
              active={roomConnected}
              onClick={() => setRoomConnected((c) => !c)}
              title="Join real-time WebSocket Experiment Room"
            >
              <Radio
                className={`w-3.5 h-3.5 ${roomConnected ? 'text-[var(--accent-primary)] animate-pulse' : ''}`}
              />
              {roomConnected ? `Live Room (${roomPeers})` : 'Sync Room'}
            </HardwareButton>
          </div>
        </div>

        {/* 3D WebGL / Custom Shader Viewport */}
        <div className="relative lab-panel p-1.5 h-[430px] sm:h-[490px]">
          <ThreeLabCanvas
            ref={canvasRef}
            experiment={experiment}
            params={params}
            isPlaying={isPlaying}
            resetToken={resetToken}
            onTelemetry={handleTelemetry}
          />
          {/* Floating Vector Legend Overlay */}
          <div className="pointer-events-none absolute top-3.5 left-3.5 flex flex-wrap gap-2 text-[10px] font-mono-tech">
            <span className="px-2 py-1 rounded bg-[var(--bg-canvas)]/75 border border-[var(--accent-primary)] text-[var(--accent-primary)]">
              ■ Velocity / Optics / Flow
            </span>
            <span className="px-2 py-1 rounded bg-[var(--bg-canvas)]/75 border border-[var(--accent-secondary)] text-[var(--accent-secondary)]">
              ■ Opposing Force / Resistance
            </span>
            <span className="px-2 py-1 rounded bg-[var(--bg-canvas)]/75 border border-[var(--accent-mass)] text-[var(--accent-mass)]">
              ■ Interactive Mass (Drag 3D)
            </span>
          </div>
        </div>

        {/* Virtual Lab Instruments & Real-Time Plot */}
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-3.5">
          <div className="flex flex-col gap-3">
            <VirtualSensors sensors={experiment.sensors} telemetry={telemetry} />
            <div className="lab-panel p-3 flex flex-col gap-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-mono-tech uppercase text-[10px] text-[var(--accent-primary)]">
                  Governing Equations
                </span>
                <span className="flex items-center gap-1 text-[11px] text-[var(--accent-mass)]">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Verification Ready
                </span>
              </div>
              <div className="flex flex-wrap gap-4 items-center py-1 overflow-x-auto">
                {experiment.equations.map((eq, idx) => (
                  <FormulaDisplay key={idx} latex={eq} />
                ))}
              </div>
              <p className="text-[11px] opacity-75 border-t border-[var(--border-subtle)] pt-2">
                <strong>Law Check:</strong> {experiment.verificationCondition}
              </p>
            </div>
          </div>

          <LiveTelemetryChart
            spec={experiment.graph}
            history={chartHistory}
            latestTelemetry={telemetry}
          />
        </div>
      </div>

      {/* Right Hardware Control Rack */}
      <div className="lg:col-span-4 flex flex-col gap-3.5">
        <div className="lab-panel p-4 flex flex-col gap-4">
          <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-2.5">
            <div className="flex items-center gap-2">
              <Sliders className="w-4 h-4 text-[var(--accent-primary)]" />
              <h2 className="font-display text-sm font-bold uppercase tracking-wider">
                Control Rack
              </h2>
            </div>
            <span className="font-mono-tech text-[10px] opacity-70">60Hz FIXED STEP</span>
          </div>

          {/* Rotatable Conic-Gradient Hardware Knobs */}
          {knobs.length > 0 && (
            <div className="grid grid-cols-2 gap-2.5">
              {knobs.map((spec) => (
                <HardwareKnob
                  key={spec.key}
                  spec={spec}
                  value={Number(params[spec.key] ?? spec.defaultValue)}
                  onChange={(val) => updateParam(spec.key, val)}
                />
              ))}
            </div>
          )}

          {/* Precision Linear Sliders */}
          {sliders.length > 0 && (
            <div className="flex flex-col gap-2">
              {sliders.map((spec) => (
                <HardwareSlider
                  key={spec.key}
                  spec={spec}
                  value={Number(params[spec.key] ?? spec.defaultValue)}
                  onChange={(val) => updateParam(spec.key, val)}
                />
              ))}
            </div>
          )}

          {/* Physical Toggles */}
          <div className="border-t border-[var(--border-subtle)] pt-3 flex flex-col gap-2">
            {experiment.toggles.map((tog) => {
              const checked = Boolean(params[tog.key] ?? tog.defaultValue);
              return (
                <label
                  key={tog.key}
                  className="flex items-center justify-between gap-2 text-xs cursor-pointer select-none"
                >
                  <span className="opacity-85">{tog.label}</span>
                  <HardwareButton
                    active={checked}
                    onClick={() => updateParam(tog.key, !checked)}
                    className="py-1 px-2.5 text-[11px]"
                  >
                    {checked ? 'ON' : 'OFF'}
                  </HardwareButton>
                </label>
              );
            })}
          </div>
        </div>

        {/* Save Simulation Snapshot & Live Calculated Readouts */}
        <div className="lab-panel p-4 flex flex-col gap-3">
          <div className="font-display text-xs font-bold uppercase tracking-wider text-[var(--accent-primary)]">
            Persist Telemetry State
          </div>
          <input
            type="text"
            value={saveTitle}
            onChange={(e) => setSaveTitle(e.target.value)}
            placeholder="Run label (e.g. Resonance Peak Check)"
            className="px-3 py-2 rounded-lg bg-[var(--bg-hardware-deep)] border border-[var(--border-subtle)] text-xs"
          />
          <div className="grid grid-cols-2 gap-2">
            <HardwareButton
              variant="primary"
              disabled={saving}
              onClick={() => void handleSaveState(false)}
            >
              <Save className="w-3.5 h-3.5" /> Save State
            </HardwareButton>
            <HardwareButton disabled={saving} onClick={() => void handleSaveState(true)}>
              <Camera className="w-3.5 h-3.5" /> + 3D Snapshot
            </HardwareButton>
          </div>
          {saveStatus && (
            <div className="text-[11px] font-mono-tech text-[var(--accent-primary)]">
              {saveStatus}
            </div>
          )}

          <div className="border-t border-[var(--border-subtle)] pt-2.5 flex flex-col gap-1.5">
            <div className="text-[10px] font-mono-tech uppercase opacity-65">
              Live Solver Variables
            </div>
            {experiment.calculatedVariables.map((cv) => {
              const val = telemetry?.metrics?.[cv.key] ?? 0;
              return (
                <div
                  key={cv.key}
                  className="flex items-center justify-between text-xs font-mono-tech"
                >
                  <span className="opacity-75">{cv.label}</span>
                  <span className="font-semibold">
                    {Number.isFinite(val) ? val.toFixed(3) : '0.000'}{' '}
                    <span className="opacity-65 text-[10px]">{cv.unit}</span>
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
