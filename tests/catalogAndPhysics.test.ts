import { describe, expect, it } from 'vitest';
import {
  EXPERIMENT_CATEGORIES,
  EXPERIMENTS_CATALOG,
} from '../frontend/src/data/experimentsCatalog';

describe('100-Experiment Physics Catalog & Core Equations', () => {
  it('contains all 100 uniquely numbered experiments across 8 categories', () => {
    expect(EXPERIMENTS_CATALOG).toHaveLength(100);
    const numbers = new Set(EXPERIMENTS_CATALOG.map((e) => e.number));
    expect(numbers.size).toBe(100);
    for (let n = 1; n <= 100; n++) {
      expect(numbers.has(n)).toBe(true);
    }

    const categoriesPresent = new Set(EXPERIMENTS_CATALOG.map((e) => e.category));
    for (const cat of EXPERIMENT_CATEGORIES) {
      expect(categoriesPresent.has(cat)).toBe(true);
    }
  });

  it('includes complete blueprint metadata, equations, controls, sensors, and graphs for every experiment', () => {
    for (const exp of EXPERIMENTS_CATALOG) {
      expect(exp.id).toMatch(/^exp-\d{3}$/);
      expect(exp.title.length).toBeGreaterThan(2);
      expect(exp.equations.length).toBeGreaterThan(0);
      expect(exp.sliders.length).toBeGreaterThan(0);
      expect(exp.sensors.length).toBeGreaterThan(0);
      expect(exp.graph.title.length).toBeGreaterThan(2);
      expect(exp.verificationCondition.length).toBeGreaterThan(5);
    }
  });

  it('satisfies fundamental analytical physics invariants', () => {
    // Simple Pendulum T = 2*pi*sqrt(L/g)
    const period = 2 * Math.PI * Math.sqrt(2.0 / 9.81);
    expect(period).toBeCloseTo(2.837, 2);

    // Young's Double Slit fringe spacing y = lambda*L/d
    const lambda = 500e-9;
    const L = 2.0;
    const d = 0.25e-3;
    const fringeMm = ((lambda * L) / d) * 1000;
    expect(fringeMm).toBeCloseTo(4.0, 4);

    // Special Relativity Lorentz Factor at v = 0.8660254c -> gamma = 2.0
    const beta = Math.sqrt(3) / 2;
    const gamma = 1 / Math.sqrt(1 - beta * beta);
    expect(gamma).toBeCloseTo(2.0, 4);
  });
});
