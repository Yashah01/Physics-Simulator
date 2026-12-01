import type { SimKernel, SimulationParams } from '../../types/experiment';
import { createEmController } from './emEngine';
import { createFluidThermoController } from './fluidThermoEngine';
import { createMechanicsController } from './mechanicsEngine';
import { createQuantumRelativityController } from './quantumRelativityEngine';
import type { SimController } from './types';
import { createWavesOpticsController } from './wavesOpticsEngine';

export function createSimulationController(
  kernel: SimKernel,
  initialParams: SimulationParams,
  isLight: boolean,
): SimController {
  switch (kernel) {
    case 'pendulum':
    case 'foucault':
    case 'projectile':
    case 'freefall':
    case 'spring':
    case 'collision1d':
    case 'collision2d':
    case 'incline':
    case 'circular':
    case 'torque':
    case 'inertia':
    case 'angularMomentum':
    case 'atwood':
    case 'ballistic':
    case 'kepler':
    case 'gravitation':
    case 'gyroscope':
    case 'centerOfMass':
    case 'rollingVsSliding':
      return createMechanicsController(kernel, initialParams, isLight);

    case 'buoyancy':
    case 'bernoulli':
    case 'torricelli':
    case 'stokes':
    case 'capillary':
    case 'reynolds':
    case 'pascal':
    case 'magnus':
    case 'idealGas':
    case 'calorimetry':
    case 'thermalExpansion':
    case 'carnot':
    case 'blackbody':
    case 'cooling':
    case 'maxwellBoltzmann':
    case 'conduction':
      return createFluidThermoController(kernel, initialParams, isLight);

    case 'waveString':
    case 'doppler':
    case 'beats':
    case 'resonanceTube':
    case 'chladniShader':
    case 'rippleShader':
    case 'acousticLevitation':
    case 'snell':
    case 'mirrorLens':
    case 'doubleSlitShader':
    case 'polarization':
    case 'fiberOptics':
    case 'prism':
    case 'rayleigh':
    case 'thinFilmShader':
      return createWavesOpticsController(kernel, initialParams, isLight);

    case 'dcCircuit':
    case 'coulomb':
    case 'gauss':
    case 'capacitor':
    case 'rcCircuit':
    case 'biotSavart':
    case 'lorentz':
    case 'faraday':
    case 'rlcCircuit':
    case 'acGenerator':
    case 'hysteresis':
    case 'hallEffect':
    case 'solenoid':
      return createEmController(kernel, initialParams, isLight);

    case 'photoelectric':
    case 'bohr':
    case 'radioactiveDecay':
    case 'compton':
    case 'deBroglie':
    case 'heisenberg':
    case 'tunneling':
    case 'box1d':
    case 'sternGerlach':
    case 'rutherford':
    case 'zeeman':
    case 'timeDilation':
    case 'lengthContraction':
    case 'massEnergy':
    case 'relDoppler':
    case 'twinParadox':
    case 'gravLensingShader':
    case 'blackHoleShader':
    case 'michelsonMorley':
    case 'millikan':
    case 'franckHertz':
      return createQuantumRelativityController(kernel, initialParams, isLight);
  }
}
