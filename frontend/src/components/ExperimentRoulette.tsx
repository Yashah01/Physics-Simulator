import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Dices } from 'lucide-react';
import { EXPERIMENTS_CATALOG } from '../data/experimentsCatalog';
import type { ExperimentBlueprint, ExperimentCategory } from '../types/experiment';
import { sensoryEngine } from '../utils/sensoryEngine';
import { ExperimentIcon } from './ExperimentIcon';

type RouletteFilterPill =
  | 'All Labs'
  | 'Mechanics'
  | 'Waves & Optics'
  | 'Electromagnetism'
  | 'Thermodynamics'
  | 'Modern / Quantum';

const FILTER_PILLS: RouletteFilterPill[] = [
  'All Labs',
  'Mechanics',
  'Waves & Optics',
  'Electromagnetism',
  'Thermodynamics',
  'Modern / Quantum',
];

const SLOT_PITCH = 168; // px between centers (140px peripheral cards + generous breathing gap)
const SPRING_STIFFNESS = 0.14;
const SPRING_DAMPING = 0.82;
const MASS = 1.0;

function matchesPill(category: ExperimentCategory, pill: RouletteFilterPill): boolean {
  switch (pill) {
    case 'All Labs':
      return true;
    case 'Mechanics':
      return category === 'Classical Mechanics' || category === 'Fluid Mechanics';
    case 'Waves & Optics':
      return category === 'Waves & Acoustics' || category === 'Optics & Light';
    case 'Electromagnetism':
      return category === 'Electromagnetism';
    case 'Thermodynamics':
      return category === 'Thermodynamics';
    case 'Modern / Quantum':
      return category === 'Modern & Quantum Physics' || category === 'Relativity & Advanced';
  }
}

export function getDomainAccent(category: ExperimentCategory): string {
  switch (category) {
    case 'Classical Mechanics':
    case 'Fluid Mechanics':
      return '#38BDF8';
    case 'Waves & Acoustics':
    case 'Optics & Light':
    case 'Modern & Quantum Physics':
    case 'Relativity & Advanced':
      return '#A855F7';
    case 'Electromagnetism':
      return '#F59E0B';
    case 'Thermodynamics':
      return '#10B981';
  }
}

function getDifficultyBadge(diff: ExperimentBlueprint['difficulty']): string {
  return diff === 'Introductory' ? 'Beginner' : diff;
}

interface ExperimentRouletteProps {
  activeExperiment: ExperimentBlueprint;
  onSelectExperiment: (exp: ExperimentBlueprint) => void;
  onLaunchExperiment?: (exp: ExperimentBlueprint) => void;
  embedded?: boolean;
  keyboardDisabled?: boolean;
}

export const ExperimentRoulette: React.FC<ExperimentRouletteProps> = ({
  activeExperiment,
  onSelectExperiment,
  onLaunchExperiment,
  embedded = false,
  keyboardDisabled = false,
}) => {
  const [filterPill, setFilterPill] = useState<RouletteFilterPill>('All Labs');
  const [collapsed, setCollapsed] = useState(false);
  const [spinning, setSpinning] = useState(false);

  const filteredList = useMemo(
    () => EXPERIMENTS_CATALOG.filter((e) => matchesPill(e.category, filterPill)),
    [filterPill],
  );

  const activeIdxInFilter = useMemo(() => {
    const idx = filteredList.findIndex((e) => e.id === activeExperiment.id);
    return idx >= 0 ? idx : 0;
  }, [filteredList, activeExperiment.id]);

  // Visual state for virtualized window & centered card badge
  const [windowCenterIdx, setWindowCenterIdx] = useState(activeIdxInFilter);
  const [snappedIdx, setSnappedIdx] = useState(activeIdxInFilter);

  // Spring physics mutable state (zero React re-renders per 60-120fps animation frame)
  const trackRef = useRef<HTMLDivElement | null>(null);
  const cardRefs = useRef<Map<number, HTMLButtonElement>>(new Map());
  const offsetRef = useRef(activeIdxInFilter * SLOT_PITCH);
  const targetOffsetRef = useRef(activeIdxInFilter * SLOT_PITCH);
  const velocityRef = useRef(0);
  const isDraggingRef = useRef(false);
  const dragPointerStartXRef = useRef(0);
  const dragStartOffsetRef = useRef(0);
  const dragLastXRef = useRef(0);
  const dragLastTimeRef = useRef(0);
  const dragMovedPxRef = useRef(0);
  const freeSpinRef = useRef(false);
  const lastTickIdxRef = useRef(activeIdxInFilter);
  const lastCommittedIdRef = useRef(activeExperiment.id);

  const maxOffset = Math.max(0, (filteredList.length - 1) * SLOT_PITCH);

  // Sync external activeExperiment selection into spring target
  useEffect(() => {
    if (lastCommittedIdRef.current === activeExperiment.id) return;
    lastCommittedIdRef.current = activeExperiment.id;
    const idx = filteredList.findIndex((e) => e.id === activeExperiment.id);
    if (idx >= 0) {
      targetOffsetRef.current = idx * SLOT_PITCH;
      setWindowCenterIdx(idx);
      setSnappedIdx(idx);
      lastTickIdxRef.current = idx;
    }
  }, [activeExperiment.id, filteredList]);

  // Reset offset smoothly when switching category filter pill
  const handleFilterChange = (pill: RouletteFilterPill) => {
    sensoryEngine.playButtonClick();
    setFilterPill(pill);
    const nextList = EXPERIMENTS_CATALOG.filter((e) => matchesPill(e.category, pill));
    const matchIdx = nextList.findIndex((e) => e.id === activeExperiment.id);
    const nextIdx = matchIdx >= 0 ? matchIdx : 0;
    const nextOffset = nextIdx * SLOT_PITCH;
    offsetRef.current = nextOffset;
    targetOffsetRef.current = nextOffset;
    velocityRef.current = 0;
    freeSpinRef.current = false;
    setSpinning(false);
    setWindowCenterIdx(nextIdx);
    setSnappedIdx(nextIdx);
    lastTickIdxRef.current = nextIdx;
    if (matchIdx < 0 && nextList[0]) {
      lastCommittedIdRef.current = nextList[0].id;
      onSelectExperiment(nextList[0]);
    }
  };

  const snapToIndex = useCallback(
    (rawIdx: number, commitNow = true) => {
      const clampedIdx = Math.max(0, Math.min(filteredList.length - 1, rawIdx));
      freeSpinRef.current = false;
      targetOffsetRef.current = clampedIdx * SLOT_PITCH;
      setSnappedIdx(clampedIdx);
      setWindowCenterIdx(clampedIdx);
      const targetExp = filteredList[clampedIdx];
      if (commitNow && targetExp && targetExp.id !== lastCommittedIdRef.current) {
        lastCommittedIdRef.current = targetExp.id;
        onSelectExperiment(targetExp);
      }
    },
    [filteredList, onSelectExperiment],
  );

  // Surprise Lab: genuine roulette spin with decaying angular velocity + spring snap
  const triggerSurpriseSpin = () => {
    if (filteredList.length <= 1) return;
    sensoryEngine.playButtonClick();
    let pick = Math.floor(Math.random() * filteredList.length);
    if (pick === snappedIdx) {
      pick =
        (pick + 1 + Math.floor(Math.random() * (filteredList.length - 1))) % filteredList.length;
    }

    const currentIdx = Math.round(offsetRef.current / SLOT_PITCH);
    const direction = pick >= currentIdx ? 1 : -1;
    const distanceSlots =
      Math.abs(pick - currentIdx) + Math.min(8, Math.floor(filteredList.length / 2));
    freeSpinRef.current = false;
    velocityRef.current = direction * Math.max(36, distanceSlots * 3.4);
    targetOffsetRef.current = pick * SLOT_PITCH;
    setSpinning(true);
  };

  // GPU-composited Coverflow Physics Loop (60-120fps)
  useEffect(() => {
    if (collapsed) return;
    let rafId = 0;

    const applyCardTransforms = () => {
      const currentOff = offsetRef.current;
      cardRefs.current.forEach((el, idx) => {
        const d = (idx * SLOT_PITCH - currentOff) / SLOT_PITCH;
        const absD = Math.abs(d);
        const xPx = d * SLOT_PITCH;
        const scale = 1.12 - Math.min(absD * 0.12, 0.24);
        const opacity = 1.0 - Math.min(absD * 0.22, 0.55);
        const rotY = Math.max(-22, Math.min(22, -d * 10));
        const zIndex = 30 - Math.round(absD * 4);

        el.style.transform = `translate3d(calc(-50% + ${xPx.toFixed(2)}px), -50%, 0) scale(${scale.toFixed(4)}) rotateY(${rotY.toFixed(2)}deg)`;
        el.style.opacity = opacity.toFixed(3);
        el.style.zIndex = String(zIndex);
      });
    };

    const tick = () => {
      rafId = requestAnimationFrame(tick);

      if (!isDraggingRef.current) {
        if (freeSpinRef.current) {
          // Coast with inertia until velocity drops, then snap to nearest slot
          offsetRef.current += velocityRef.current;
          velocityRef.current *= 0.91;

          if (offsetRef.current < 0) {
            offsetRef.current = 0;
            velocityRef.current = 0;
          } else if (offsetRef.current > maxOffset) {
            offsetRef.current = maxOffset;
            velocityRef.current = 0;
          }

          if (Math.abs(velocityRef.current) < 1.8) {
            freeSpinRef.current = false;
            const nearest = Math.max(
              0,
              Math.min(filteredList.length - 1, Math.round(offsetRef.current / SLOT_PITCH)),
            );
            targetOffsetRef.current = nearest * SLOT_PITCH;
          }
        } else {
          // Spring-damper attraction to targetOffset (stiffness: 0.14, damping: 0.82, mass: 1.0)
          const displacement = targetOffsetRef.current - offsetRef.current;
          const force = displacement * SPRING_STIFFNESS;
          const accel = force / MASS;
          velocityRef.current = (velocityRef.current + accel) * SPRING_DAMPING;
          offsetRef.current += velocityRef.current;

          if (Math.abs(displacement) < 0.35 && Math.abs(velocityRef.current) < 0.25) {
            offsetRef.current = targetOffsetRef.current;
            velocityRef.current = 0;
            setSpinning(false);
            const settled = Math.max(
              0,
              Math.min(filteredList.length - 1, Math.round(offsetRef.current / SLOT_PITCH)),
            );
            const settledExp = filteredList[settled];
            if (settledExp && settledExp.id !== lastCommittedIdRef.current) {
              lastCommittedIdRef.current = settledExp.id;
              setSnappedIdx(settled);
              onSelectExperiment(settledExp);
            }
          }
        }
      }

      const liveIdx = Math.max(
        0,
        Math.min(filteredList.length - 1, Math.round(offsetRef.current / SLOT_PITCH)),
      );
      if (liveIdx !== lastTickIdxRef.current) {
        lastTickIdxRef.current = liveIdx;
        setWindowCenterIdx(liveIdx);
        setSnappedIdx(liveIdx);
        sensoryEngine.playRouletteTick();
      }

      applyCardTransforms();
    };

    applyCardTransforms();
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [collapsed, filteredList, maxOffset, onSelectExperiment]);

  // Vertical & Horizontal Mouse Wheel Mapping ({ passive: false })
  useEffect(() => {
    const el = trackRef.current;
    if (!el || collapsed) return;

    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      freeSpinRef.current = false;
      const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      const nextRaw = targetOffsetRef.current + delta * 0.85;
      const clamped = Math.max(0, Math.min(maxOffset, nextRaw));
      const nearestIdx = Math.round(clamped / SLOT_PITCH);
      targetOffsetRef.current = nearestIdx * SLOT_PITCH;
      const exp = filteredList[nearestIdx];
      if (exp && exp.id !== lastCommittedIdRef.current) {
        lastCommittedIdRef.current = exp.id;
        setSnappedIdx(nearestIdx);
        onSelectExperiment(exp);
      }
    };

    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => el.removeEventListener('wheel', handleWheel);
  }, [collapsed, filteredList, maxOffset, onSelectExperiment]);

  // Keyboard ArrowLeft / ArrowRight Stepping
  useEffect(() => {
    if (keyboardDisabled) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        snapToIndex(snappedIdx - 1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        snapToIndex(snappedIdx + 1);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [keyboardDisabled, snappedIdx, snapToIndex]);

  // Pointer Drag / Touch Swipe Handlers
  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    isDraggingRef.current = true;
    freeSpinRef.current = false;
    setSpinning(false);
    dragPointerStartXRef.current = e.clientX;
    dragStartOffsetRef.current = offsetRef.current;
    dragLastXRef.current = e.clientX;
    dragLastTimeRef.current = performance.now();
    dragMovedPxRef.current = 0;
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current) return;
    const dxTotal = e.clientX - dragPointerStartXRef.current;
    dragMovedPxRef.current = Math.max(dragMovedPxRef.current, Math.abs(dxTotal));
    const nextOffset = Math.max(0, Math.min(maxOffset, dragStartOffsetRef.current - dxTotal));
    offsetRef.current = nextOffset;
    targetOffsetRef.current = nextOffset;

    const now = performance.now();
    const dt = Math.max(8, now - dragLastTimeRef.current);
    const dxInstant = e.clientX - dragLastXRef.current;
    velocityRef.current = -(dxInstant / dt) * 16;
    dragLastXRef.current = e.clientX;
    dragLastTimeRef.current = now;
  };

  const onPointerRelease = () => {
    if (!isDraggingRef.current) return;
    isDraggingRef.current = false;
    if (Math.abs(velocityRef.current) > 3.5) {
      freeSpinRef.current = true;
    } else {
      const nearest = Math.round(offsetRef.current / SLOT_PITCH);
      snapToIndex(nearest);
    }
  };

  // Virtualized Window: strictly [center - 6 .. center + 6]
  const startWindow = Math.max(0, windowCenterIdx - 6);
  const endWindow = Math.min(filteredList.length - 1, windowCenterIdx + 6);
  const visibleSlice = filteredList.slice(startWindow, endWindow + 1);

  if (!embedded && collapsed) {
    const accent = getDomainAccent(activeExperiment.category);
    return (
      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-30 max-w-[94vw]">
        <div className="roulette-dock rounded-full px-3 py-2 flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => snapToIndex(snappedIdx - 1)}
            disabled={snappedIdx <= 0}
            aria-label="Previous Experiment"
            className="p-1.5 rounded-full hover:bg-white/10 disabled:opacity-35 cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span
            className="w-2 h-2 rounded-full shrink-0"
            style={{ backgroundColor: accent, boxShadow: `0 0 8px ${accent}` }}
          />
          <span className="font-display text-xs font-semibold truncate max-w-[220px] sm:max-w-[340px]">
            #{String(activeExperiment.number).padStart(3, '0')} • {activeExperiment.title}
          </span>
          <button
            type="button"
            onClick={() => snapToIndex(snappedIdx + 1)}
            disabled={snappedIdx >= filteredList.length - 1}
            aria-label="Next Experiment"
            className="p-1.5 rounded-full hover:bg-white/10 disabled:opacity-35 cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              sensoryEngine.playButtonClick();
              setCollapsed(false);
            }}
            aria-label="Expand Lab Dock"
            title="Expand Lab Dock"
            className="p-1.5 rounded-full border border-[var(--border-subtle)] hover:border-[var(--accent-primary)] cursor-pointer"
          >
            <ChevronUp className="w-4 h-4 text-[var(--accent-primary)]" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <section
      aria-label="Experiment Roulette Selector"
      className={
        embedded
          ? 'w-full max-w-[1200px] mx-auto px-4 sm:px-8 pb-6'
          : 'fixed bottom-3 left-1/2 -translate-x-1/2 z-30 w-[min(96vw,1080px)]'
      }
    >
      <div
        className={`${embedded ? 'intro-glass-card' : 'roulette-dock'} rounded-2xl px-4 sm:px-6 py-4 flex flex-col gap-3`}
      >
        {/* Category Filter, Surprise Spin & Optional Launch CTA */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {FILTER_PILLS.map((pill) => {
              const isSelected = filterPill === pill;
              return (
                <button
                  key={pill}
                  type="button"
                  onClick={() => handleFilterChange(pill)}
                  className={`px-2.5 py-1 rounded-full font-mono-tech text-[11px] font-medium transition-colors cursor-pointer border ${
                    isSelected
                      ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/15 text-[var(--accent-primary)]'
                      : 'border-[var(--border-subtle)] opacity-75 hover:opacity-100'
                  }`}
                >
                  {pill}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={triggerSurpriseSpin}
              className="px-3 py-1 rounded-full font-mono-tech text-[11px] font-semibold flex items-center gap-1.5 border border-[var(--accent-mass)]/70 bg-[var(--accent-mass)]/15 text-[var(--accent-mass)] hover:bg-[var(--accent-mass)]/25 cursor-pointer transition-transform active:scale-95"
            >
              <Dices className={`w-3.5 h-3.5 ${spinning ? 'animate-spin' : ''}`} />
              Surprise Lab
            </button>
            {onLaunchExperiment && (
              <button
                type="button"
                onClick={() => onLaunchExperiment(activeExperiment)}
                className="px-3.5 py-1 rounded-full font-mono-tech text-[11px] font-semibold flex items-center gap-1.5 bg-[var(--accent-primary)] text-slate-950 hover:opacity-95 cursor-pointer transition-opacity"
              >
                <span>Open #{String(activeExperiment.number).padStart(3, '0')}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
            {!embedded && (
              <button
                type="button"
                onClick={() => {
                  sensoryEngine.playButtonClick();
                  setCollapsed(true);
                }}
                aria-label="Minimize Lab Dock"
                title="Minimize Lab Dock"
                className="p-1.5 rounded-full border border-[var(--border-subtle)] hover:border-[var(--accent-primary)] cursor-pointer"
              >
                <ChevronDown className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* GPU Coverflow Track with Edge Fade Masks */}
        <div
          ref={trackRef}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerRelease}
          onPointerCancel={onPointerRelease}
          className="relative h-[112px] w-full overflow-hidden roulette-edge-mask touch-pan-y select-none cursor-grab active:cursor-grabbing"
          style={{ perspective: '1000px' }}
        >
          {visibleSlice.map((exp, offsetInSlice) => {
            const idx = startWindow + offsetInSlice;
            const isCenter = idx === snappedIdx;
            const accent = getDomainAccent(exp.category);

            return (
              <button
                key={exp.id}
                ref={(node) => {
                  if (node) cardRefs.current.set(idx, node);
                  else cardRefs.current.delete(idx);
                }}
                type="button"
                onClick={() => {
                  if (dragMovedPxRef.current > 6) return;
                  if (isCenter && onLaunchExperiment) {
                    onLaunchExperiment(exp);
                    return;
                  }
                  sensoryEngine.playButtonClick();
                  snapToIndex(idx);
                }}
                style={{
                  position: 'absolute',
                  top: '50%',
                  left: '50%',
                  width: isCenter ? '240px' : '140px',
                  height: isCenter ? '92px' : '84px',
                  borderColor: isCenter ? accent : 'var(--border-subtle)',
                  boxShadow: isCenter ? `0 0 22px ${accent}40` : 'none',
                  transformStyle: 'preserve-3d',
                  willChange: 'transform, opacity',
                }}
                className="rounded-xl border bg-[var(--bg-surface)] px-3 py-2 text-left flex flex-col justify-between transition-[width,height,border-color,box-shadow] duration-200 cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2 w-full">
                  <div className="flex items-center gap-2 min-w-0">
                    <ExperimentIcon
                      kernel={exp.kernel}
                      category={exp.category}
                      accentColor={accent}
                      active={isCenter}
                    />
                    {isCenter && (
                      <span
                        className="font-mono-tech text-[9px] font-bold px-1.5 py-0.5 rounded-full uppercase tracking-wider"
                        style={{
                          backgroundColor: `${accent}26`,
                          color: accent,
                          border: `1px solid ${accent}66`,
                        }}
                      >
                        ACTIVE
                      </span>
                    )}
                  </div>
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: accent }}
                  />
                </div>

                <div className="flex flex-col gap-0.5 w-full">
                  <div className="font-display text-xs font-bold leading-tight line-clamp-2">
                    {exp.title}
                  </div>
                  {isCenter && (
                    <div className="flex items-center justify-between text-[10px] font-mono-tech opacity-75">
                      <span>#{String(exp.number).padStart(3, '0')}</span>
                      <span>{getDifficultyBadge(exp.difficulty)}</span>
                    </div>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
};
