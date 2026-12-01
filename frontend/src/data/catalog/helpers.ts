import type {
  ExperimentBlueprint,
  ExperimentCategory,
  SimKernel,
  SliderControlSpec,
  ToggleControlSpec,
  SensorSpec,
  GraphSpec,
} from '../../types/experiment.js';

export function slugify(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

export interface PartialBlueprintInput {
  number: number;
  title: string;
  category: ExperimentCategory;
  objective: string;
  kernel: SimKernel;
  difficulty?: 'Introductory' | 'Intermediate' | 'Advanced';
  equations: string[];
  constants?: Array<{ symbol: string; value: string; description: string }>;
  calculatedVariables: Array<{ key: string; label: string; unit: string }>;
  sliders: SliderControlSpec[];
  toggles?: ToggleControlSpec[];
  sensors?: SensorSpec[];
  initialStateDescription?: string;
  dynamicBehaviorDescription?: string;
  visualAids?: string[];
  graph: GraphSpec;
  verificationCondition: string;
  tags?: string[];
}

export function createBlueprint(input: PartialBlueprintInput): ExperimentBlueprint {
  const slug = slugify(`${input.number}-${input.title}`);
  const primaryVar = input.calculatedVariables[0] ?? {
    key: 'primary',
    label: 'Output',
    unit: 'SI',
  };
  const secondaryVar = input.calculatedVariables[1] ?? primaryVar;

  return {
    id: `exp-${String(input.number).padStart(3, '0')}`,
    number: input.number,
    slug,
    title: input.title,
    category: input.category,
    objective: input.objective,
    kernel: input.kernel,
    difficulty:
      input.difficulty ??
      (input.number > 80 ? 'Advanced' : input.number > 40 ? 'Intermediate' : 'Introductory'),
    equations: input.equations,
    constants: input.constants ?? [
      { symbol: 'g', value: '9.81 m/s^2', description: 'Standard gravitational acceleration' },
    ],
    calculatedVariables: input.calculatedVariables,
    sliders: input.sliders,
    toggles: input.toggles ?? [
      { key: 'showVectors', label: 'Show Force & Velocity Vectors', defaultValue: true },
      { key: 'absoluteZero', label: 'Absolute Zero Ideal Mode', defaultValue: true },
      { key: 'showTrails', label: 'Trace Motion Path', defaultValue: true },
    ],
    sensors: input.sensors ?? [
      { id: 'clock', label: 'Lab Chrono', unit: 's', variableKey: 'time', kind: 'stopwatch' },
      {
        id: 'readout-a',
        label: primaryVar.label,
        unit: primaryVar.unit,
        variableKey: primaryVar.key,
        kind: 'digital',
      },
      {
        id: 'readout-b',
        label: secondaryVar.label,
        unit: secondaryVar.unit,
        variableKey: secondaryVar.key,
        kind: 'gauge',
      },
    ],
    initialStateDescription:
      input.initialStateDescription ??
      `Apparatus initialized at equilibrium t=0 inside the calibrated 3D metric grid with default SI parameters.`,
    dynamicBehaviorDescription:
      input.dynamicBehaviorDescription ??
      `Solver advances state at 60Hz using deterministic numerical integration while updating live force/velocity vectors and telemetry charts.`,
    visualAids: input.visualAids ?? [
      'Kinetic Cyan velocity & flow vectors',
      'Thermal Red opposing force & dissipation markers',
      'Amber Mass interactive physical bodies',
    ],
    graph: input.graph,
    verificationCondition: input.verificationCondition,
    tags: input.tags ?? [input.category.toLowerCase(), input.kernel],
  };
}
