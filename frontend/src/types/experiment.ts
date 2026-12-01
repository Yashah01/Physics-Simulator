export type ExperimentCategory =
  | 'Classical Mechanics'
  | 'Fluid Mechanics'
  | 'Thermodynamics'
  | 'Waves & Acoustics'
  | 'Optics & Light'
  | 'Electromagnetism'
  | 'Modern & Quantum Physics'
  | 'Relativity & Advanced';

export type SimKernel =
  | 'pendulum'
  | 'foucault'
  | 'projectile'
  | 'freefall'
  | 'spring'
  | 'collision1d'
  | 'collision2d'
  | 'incline'
  | 'circular'
  | 'torque'
  | 'inertia'
  | 'angularMomentum'
  | 'atwood'
  | 'ballistic'
  | 'kepler'
  | 'gravitation'
  | 'gyroscope'
  | 'centerOfMass'
  | 'rollingVsSliding'
  | 'buoyancy'
  | 'bernoulli'
  | 'torricelli'
  | 'stokes'
  | 'capillary'
  | 'reynolds'
  | 'pascal'
  | 'magnus'
  | 'idealGas'
  | 'calorimetry'
  | 'thermalExpansion'
  | 'carnot'
  | 'blackbody'
  | 'cooling'
  | 'maxwellBoltzmann'
  | 'conduction'
  | 'waveString'
  | 'doppler'
  | 'beats'
  | 'resonanceTube'
  | 'chladniShader'
  | 'rippleShader'
  | 'acousticLevitation'
  | 'snell'
  | 'mirrorLens'
  | 'doubleSlitShader'
  | 'polarization'
  | 'fiberOptics'
  | 'prism'
  | 'rayleigh'
  | 'thinFilmShader'
  | 'dcCircuit'
  | 'coulomb'
  | 'gauss'
  | 'capacitor'
  | 'rcCircuit'
  | 'biotSavart'
  | 'lorentz'
  | 'faraday'
  | 'rlcCircuit'
  | 'acGenerator'
  | 'hysteresis'
  | 'hallEffect'
  | 'solenoid'
  | 'photoelectric'
  | 'bohr'
  | 'radioactiveDecay'
  | 'compton'
  | 'deBroglie'
  | 'heisenberg'
  | 'tunneling'
  | 'box1d'
  | 'sternGerlach'
  | 'rutherford'
  | 'zeeman'
  | 'timeDilation'
  | 'lengthContraction'
  | 'massEnergy'
  | 'relDoppler'
  | 'twinParadox'
  | 'gravLensingShader'
  | 'blackHoleShader'
  | 'michelsonMorley'
  | 'millikan'
  | 'franckHertz';

export interface SliderControlSpec {
  key: string;
  label: string;
  min: number;
  max: number;
  step: number;
  defaultValue: number;
  unit: string;
  controlType?: 'knob' | 'slider';
}

export interface ToggleControlSpec {
  key: string;
  label: string;
  defaultValue: boolean;
}

export interface SensorSpec {
  id: string;
  label: string;
  unit: string;
  variableKey: string;
  kind: 'digital' | 'gauge' | 'stopwatch' | 'protractor' | 'spectrometer' | 'oscilloscope';
}

export interface GraphSpec {
  title: string;
  xLabel: string;
  yLabel: string;
  graphType: 'line' | 'phase' | 'bar' | 'spectrum';
  expectedCurve: string;
  xKey: string;
  yKey: string;
}

export interface ExperimentBlueprint {
  id: string;
  number: number;
  slug: string;
  title: string;
  category: ExperimentCategory;
  objective: string;
  kernel: SimKernel;
  difficulty: 'Introductory' | 'Intermediate' | 'Advanced';
  equations: string[];
  constants: Array<{ symbol: string; value: string; description: string }>;
  calculatedVariables: Array<{ key: string; label: string; unit: string }>;
  sliders: SliderControlSpec[];
  toggles: ToggleControlSpec[];
  sensors: SensorSpec[];
  initialStateDescription: string;
  dynamicBehaviorDescription: string;
  visualAids: string[];
  graph: GraphSpec;
  verificationCondition: string;
  tags: string[];
}

export type SimulationParams = Record<string, number | boolean>;

export interface SimulationTelemetry {
  time: number;
  metrics: Record<string, number>;
  chartPoint?: { x: number; y: number };
  spectrumBins?: Array<{ x: number; y: number; color?: string }>;
  statusMessage?: string;
  verified?: boolean;
  collisionIntensity?: number;
}

export interface SavedSimulationRecord {
  id: string;
  userId: string;
  experimentId: string;
  experimentTitle: string;
  experimentCategory: string;
  title: string;
  variables: SimulationParams;
  results: Record<string, number>;
  notes?: string | null;
  snapshotUrl?: string | null;
  createdAt: string;
  updatedAt: string;
}
