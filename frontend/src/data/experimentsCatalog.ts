import type { ExperimentBlueprint, ExperimentCategory } from '../types/experiment.js';
import { MECHANICS_EXPERIMENTS } from './catalog/mechanics.js';
import { FLUID_EXPERIMENTS } from './catalog/fluids.js';
import { THERMO_EXPERIMENTS } from './catalog/thermo.js';
import { WAVES_EXPERIMENTS } from './catalog/waves.js';
import { OPTICS_EXPERIMENTS } from './catalog/optics.js';
import { EM_EXPERIMENTS } from './catalog/electromagnetism.js';
import { QUANTUM_EXPERIMENTS } from './catalog/quantum.js';
import { RELATIVITY_EXPERIMENTS } from './catalog/relativity.js';

export const EXPERIMENT_CATEGORIES: ExperimentCategory[] = [
  'Classical Mechanics',
  'Fluid Mechanics',
  'Thermodynamics',
  'Waves & Acoustics',
  'Optics & Light',
  'Electromagnetism',
  'Modern & Quantum Physics',
  'Relativity & Advanced',
];

export const EXPERIMENTS_CATALOG: ExperimentBlueprint[] = [
  ...MECHANICS_EXPERIMENTS,
  ...FLUID_EXPERIMENTS,
  ...THERMO_EXPERIMENTS,
  ...WAVES_EXPERIMENTS,
  ...OPTICS_EXPERIMENTS,
  ...EM_EXPERIMENTS,
  ...QUANTUM_EXPERIMENTS,
  ...RELATIVITY_EXPERIMENTS,
].sort((a, b) => a.number - b.number);

export function findExperimentByIdOrSlug(idOrSlug: string): ExperimentBlueprint | undefined {
  return EXPERIMENTS_CATALOG.find((exp) => exp.id === idOrSlug || exp.slug === idOrSlug);
}
