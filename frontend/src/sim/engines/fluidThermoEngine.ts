import * as THREE from 'three';
import type { SimKernel, SimulationParams, SimulationTelemetry } from '../../types/experiment';
import {
  boolParam,
  createVectorArrow,
  getThemePalette,
  makeGlowMaterial,
  makeMassMaterial,
  numParam,
  syncMaterialTheme,
  updateVectorArrow,
  type SimController,
} from './types';

export function createFluidThermoController(
  kernel: SimKernel,
  initialParams: SimulationParams,
  initialLight: boolean,
): SimController {
  const group = new THREE.Group();
  const pal = getThemePalette(initialLight);

  if (kernel === 'idealGas' || kernel === 'maxwellBoltzmann') {
    const boxWireMat = new THREE.LineBasicMaterial({ color: pal.primary });
    const boxGeo = new THREE.BoxGeometry(1, 1, 1);
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(boxGeo), boxWireMat);
    edges.position.set(0, 1.4, 0);
    group.add(edges);

    const particleCount = 120;
    const pGeo = new THREE.SphereGeometry(0.075, 10, 10);
    const pMat = makeGlowMaterial(initialLight, 'primary');
    const instanced = new THREE.InstancedMesh(pGeo, pMat, particleCount);
    group.add(instanced);

    const pos: THREE.Vector3[] = [];
    const vel: THREE.Vector3[] = [];
    for (let i = 0; i < particleCount; i++) {
      pos.push(
        new THREE.Vector3(
          (Math.random() - 0.5) * 2.2,
          1.4 + (Math.random() - 0.5) * 2.0,
          (Math.random() - 0.5) * 2.2,
        ),
      );
      vel.push(
        new THREE.Vector3(
          Math.random() - 0.5,
          Math.random() - 0.5,
          Math.random() - 0.5,
        ).normalize(),
      );
    }

    const dummy = new THREE.Object3D();
    let time = 0;

    return {
      group,
      draggables: [],
      step(dt, params, isLight): SimulationTelemetry {
        const T = numParam(params, 'temperature', 300);
        const V = numParam(params, 'volume', 3.0);
        const n = numParam(params, 'moles', 1.5);
        const molarMass = numParam(params, 'molarMass', 28);

        time += dt;
        const boxW = Math.cbrt(V) * 1.9;
        edges.scale.set(boxW, boxW, boxW);
        const half = boxW * 0.46;

        const speedFactor = Math.sqrt((T / 300) * (28 / Math.max(2, molarMass))) * 2.6;
        const activeCount = Math.min(particleCount, Math.max(20, Math.round(n * 38)));

        for (let i = 0; i < particleCount; i++) {
          if (i >= activeCount) {
            dummy.scale.setScalar(0);
            dummy.updateMatrix();
            instanced.setMatrixAt(i, dummy.matrix);
            continue;
          }
          const p = pos[i];
          const v = vel[i];
          p.addScaledVector(v, speedFactor * dt);
          if (Math.abs(p.x) > half) {
            p.x = Math.sign(p.x) * half;
            v.x *= -1;
          }
          if (Math.abs(p.y - 1.4) > half) {
            p.y = 1.4 + Math.sign(p.y - 1.4) * half;
            v.y *= -1;
          }
          if (Math.abs(p.z) > half) {
            p.z = Math.sign(p.z) * half;
            v.z *= -1;
          }
          dummy.position.copy(p);
          dummy.scale.setScalar(1);
          dummy.updateMatrix();
          instanced.setMatrixAt(i, dummy.matrix);
        }
        instanced.instanceMatrix.needsUpdate = true;

        const pressureKpa = (n * 8.314 * T) / V;
        const rmsSpeed = Math.sqrt((3 * 8.314 * T) / (molarMass * 0.001));
        const vPeak = Math.sqrt((2 * 8.314 * T) / (molarMass * 0.001));
        const internalEnergy = 1.5 * n * 8.314 * T * 0.001;

        const spectrumBins = Array.from({ length: 18 }, (_, idx) => {
          const speed = (idx + 1) * 120;
          const ratio = speed / Math.max(100, vPeak);
          const prob = ratio * ratio * Math.exp(-ratio * ratio) * 2.7;
          return {
            x: speed,
            y: Number((prob * 100).toFixed(2)),
            color: isLight ? '#0066FF' : '#00E5FF',
          };
        });

        return {
          time,
          metrics: {
            time,
            pressure: pressureKpa,
            rmsSpeed,
            vPeak,
            internalEnergy,
          },
          chartPoint: { x: time, y: pressureKpa },
          spectrumBins: kernel === 'maxwellBoltzmann' ? spectrumBins : undefined,
          verified: true,
        };
      },
      updateTheme(isLight) {
        const p = getThemePalette(isLight);
        boxWireMat.color.setHex(p.primary);
        syncMaterialTheme(pMat, isLight, 'primary', 0.6);
      },
    };
  }

  // Fluid Dynamics & Thermodynamics Parametric 3D Kernel
  const tankMat = new THREE.MeshStandardMaterial({
    color: pal.primary,
    transparent: true,
    opacity: 0.24,
    roughness: 0.1,
    metalness: 0.1,
  });
  const tank = new THREE.Mesh(new THREE.BoxGeometry(3.8, 2.5, 2.2), tankMat);
  tank.position.set(0, 1.35, 0);
  group.add(tank);

  const objectMat = makeMassMaterial(initialLight);
  const objectMesh = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.1, 1.1), objectMat);
  objectMesh.position.set(0, 1.4, 0);
  group.add(objectMesh);

  const flowCount = 72;
  const flowGeo = new THREE.SphereGeometry(0.06, 8, 8);
  const flowMat = makeGlowMaterial(initialLight, 'primary');
  const flowParticles = new THREE.InstancedMesh(flowGeo, flowMat, flowCount);
  group.add(flowParticles);

  const flowVec: THREE.Vector3[] = Array.from({ length: flowCount }, (_, idx) => {
    const lane = ((idx % 9) - 4) * 0.22;
    return new THREE.Vector3(-2.8 + (idx / flowCount) * 5.6, 1.35 + lane, ((idx % 3) - 1) * 0.3);
  });

  const upArrow = createVectorArrow(pal.primary);
  const downArrow = createVectorArrow(pal.secondary);
  group.add(upArrow, downArrow);

  const dummy = new THREE.Object3D();
  let time = 0;
  let bodyY = 1.6;
  let bodyVy = 0;
  let sampleTemp = numParam(initialParams, 'sampleTempInit', 550);
  let bathTemp = 295;
  let coolingT = numParam(initialParams, 'initialTemp', 620);

  return {
    group,
    draggables: [
      {
        mesh: objectMesh,
        mass: 5,
        isSoft: kernel === 'pascal' || kernel === 'carnot',
        onDragOffset: (pos) => {
          bodyY = Math.max(0.55, Math.min(2.6, pos.y));
          bodyVy = 0;
          objectMesh.position.y = bodyY;
        },
      },
    ],
    step(dt, params, isLight): SimulationTelemetry {
      const p = getThemePalette(isLight);
      const showVectors = boolParam(params, 'showVectors', true);
      time += dt;

      if (kernel === 'buoyancy') {
        tank.visible = true;
        flowParticles.visible = false;
        const rhoObj = numParam(params, 'objectDensity', 750);
        const rhoF = numParam(params, 'fluidDensity', 1000);
        const vol = numParam(params, 'volume', 0.5);
        const g = 9.81;
        const waterTop = 2.1;
        const submergedFrac = Math.max(0, Math.min(1, (waterTop - (bodyY - 0.55)) / 1.1));
        const fb = rhoF * vol * submergedFrac * g;
        const fg = rhoObj * vol * g;
        const net = fb - fg;
        const mass = rhoObj * vol;
        bodyVy = (bodyVy + (net / mass) * dt) * 0.96;
        bodyY = Math.max(0.6, Math.min(2.65, bodyY + bodyVy * 0.18 * dt));
        objectMesh.position.set(0, bodyY, 0);

        updateVectorArrow(
          upArrow,
          objectMesh.position,
          new THREE.Vector3(0, fb * 0.0005, 0),
          0.7,
          p.primary,
          showVectors,
        );
        updateVectorArrow(
          downArrow,
          objectMesh.position,
          new THREE.Vector3(0, -fg * 0.0005, 0),
          0.7,
          p.secondary,
          showVectors,
        );

        return {
          time,
          metrics: {
            time,
            buoyantForce: fb,
            submergedPct: submergedFrac * 100,
            netForce: net,
          },
          chartPoint: { x: time, y: submergedFrac * 100 },
          verified: true,
        };
      }

      if (
        kernel === 'bernoulli' ||
        kernel === 'reynolds' ||
        kernel === 'magnus' ||
        kernel === 'torricelli'
      ) {
        tank.visible = kernel === 'torricelli';
        flowParticles.visible = true;
        objectMesh.visible = kernel === 'magnus';
        const vIn = numParam(
          params,
          'inletSpeed',
          numParam(params, 'velocity', numParam(params, 'windSpeed', 4)),
        );
        const ratio = numParam(params, 'throatRatio', 2.5);
        const rho = numParam(params, 'fluidDensity', 1000);
        const visc = numParam(params, 'viscosity', 0.02);
        const diam = numParam(params, 'diameter', 0.08);

        const re = (rho * vIn * diam) / Math.max(0.001, visc);
        const spin = numParam(params, 'spinRate', 16);
        const magR = numParam(params, 'radius', 0.4);
        objectMesh.position.set(0, 1.4, 0);
        objectMesh.rotation.z -= spin * dt;

        for (let i = 0; i < flowCount; i++) {
          const fp = flowVec[i];
          const inThroat = Math.abs(fp.x) < 1.1;
          const localSpeed = kernel === 'bernoulli' && inThroat ? vIn * ratio : vIn;
          fp.x += localSpeed * 0.45 * dt;
          if (kernel === 'reynolds' && re > 2600) {
            fp.y += Math.sin(time * 8 + i) * 0.018;
          }
          if (fp.x > 2.8) {
            fp.x = -2.8;
            fp.y = 1.35 + ((i % 9) - 4) * 0.22;
          }
          dummy.position.copy(fp);
          if (kernel === 'bernoulli') {
            const pinch = Math.abs(fp.x) < 1.1 ? 1 / Math.sqrt(ratio) : 1;
            dummy.position.y = 1.35 + (fp.y - 1.35) * pinch;
          }
          dummy.scale.setScalar(1);
          dummy.updateMatrix();
          flowParticles.setMatrixAt(i, dummy.matrix);
        }
        flowParticles.instanceMatrix.needsUpdate = true;

        const v2 = vIn * ratio;
        const deltaP = (0.5 * rho * (v2 * v2 - vIn * vIn)) / 1000;
        const hHead = Math.max(0.2, numParam(params, 'headHeight', 3.2) - ((time * 0.06) % 2.4));
        const effluxV = Math.sqrt(2 * numParam(params, 'gravity', 9.81) * hHead);
        const liftF = 2 * Math.PI * 1.225 * vIn * spin * magR * magR;

        if (kernel === 'magnus') {
          updateVectorArrow(
            upArrow,
            objectMesh.position,
            new THREE.Vector3(0, liftF * 0.08, 0),
            0.7,
            p.primary,
            showVectors,
          );
        }

        return {
          time,
          metrics: {
            time,
            v1: vIn,
            v2,
            deltaP,
            flowRate: 0.1 * vIn,
            reynolds: re,
            turbulence: Math.min(100, Math.max(0, ((re - 2300) / 1700) * 100)),
            effluxSpeed: effluxV,
            waterHead: hHead,
            jetRange: 2 * Math.sqrt(Math.max(0.1, hHead * 1.2)),
            liftForce: liftF,
            deflectionY: liftF * 0.04,
          },
          chartPoint: {
            x: time,
            y:
              kernel === 'reynolds'
                ? re
                : kernel === 'torricelli'
                  ? effluxV
                  : kernel === 'magnus'
                    ? liftF * 0.04
                    : deltaP,
          },
          verified: true,
        };
      }

      if (kernel === 'blackbody') {
        tank.visible = false;
        flowParticles.visible = false;
        const T = numParam(params, 'temperature', 3200);
        const area = numParam(params, 'area', 1.0);
        const eps = numParam(params, 'emissivity', 1.0);
        const sigma = 5.67e-8;
        const power = eps * sigma * area * Math.pow(T, 4);
        const peakLambda = 2.898e6 / T;

        // Tint glowing emitter sphere based on Wien blackbody temperature
        const hue = Math.max(0, Math.min(0.62, (T - 1200) / 8500));
        objectMat.color.setHSL(hue, 0.9, 0.55);
        objectMat.emissive.setHSL(hue, 0.95, isLight ? 0.1 : 0.45);
        objectMesh.position.set(0, 1.4, 0);

        const spectrumBins = Array.from({ length: 20 }, (_, idx) => {
          const wl = 200 + idx * 100;
          const x = 14387770 / (wl * T);
          const intensity =
            1 / Math.pow(wl / 1000, 5) / Math.max(0.01, Math.exp(Math.min(20, x)) - 1);
          return {
            x: wl,
            y: Number((intensity * 0.1).toFixed(2)),
            color: isLight ? '#0066FF' : '#FFB020',
          };
        });

        return {
          time,
          metrics: { time, radiatedPower: power, peakLambda },
          spectrumBins,
          verified: true,
        };
      }

      // Unified Thermo/Fluid Parametric Solver (stokes, capillary, pascal, calorimetry, thermalExpansion, carnot, cooling, conduction)
      tank.visible = kernel === 'stokes' || kernel === 'capillary' || kernel === 'calorimetry';
      flowParticles.visible = false;
      objectMesh.visible = true;

      const tHot = numParam(params, 'tHot', numParam(params, 'hotTemp', 750));
      const tCold = numParam(params, 'tCold', 300);
      const eff = Math.max(0, (1 - tCold / Math.max(100, tHot)) * 100);
      const cycleSpeed = numParam(params, 'cycleSpeed', 1.0);
      const pistonY = 1.2 + Math.sin(time * cycleSpeed * Math.PI) * 0.55;
      objectMesh.position.set(0, pistonY, 0);

      // Calorimetry / Cooling / Conduction continuous integration
      const coolK = numParam(params, 'coolingK', 0.22);
      const ambT = numParam(params, 'ambientTemp', 295);
      coolingT += -coolK * (coolingT - ambT) * dt;
      sampleTemp += -0.35 * (sampleTemp - bathTemp) * dt;
      bathTemp += 0.18 * (sampleTemp - bathTemp) * dt;

      const d1 = numParam(params, 'd1', 0.1);
      const d2 = numParam(params, 'd2', 0.5);
      const fIn = numParam(params, 'inputForce', 120);
      const fOut = fIn * Math.pow(d2 / d1, 2);
      const deltaL =
        numParam(params, 'alpha', 23) *
        1e-3 *
        numParam(params, 'length0', 2.5) *
        numParam(params, 'deltaT', 220);

      const capR = numParam(params, 'tubeRadius', 0.8) * 1e-3;
      const capGamma = numParam(params, 'surfaceTension', 0.072);
      const capTheta = (numParam(params, 'contactAngle', 15) * Math.PI) / 180;
      const riseMm = ((2 * capGamma * Math.cos(capTheta)) / (1000 * 9.81 * capR)) * 1000;

      const visc = numParam(params, 'viscosity', 1.2);
      const spR = numParam(params, 'radius', 0.15);
      const rhoS = numParam(params, 'sphereDensity', 2700);
      const stokesVt = (2 * spR * spR * 9.81 * (rhoS - 1000)) / (9 * visc);
      const stokesV = stokesVt * (1 - Math.exp(-time * 1.4));

      const kCond = numParam(params, 'conductivity', 385);
      const areaCond = numParam(params, 'area', 0.05);
      const flux = kCond * areaCond * ((tHot - 300) / 1.0);
      const midTemp = 300 + (tHot - 300) * 0.5 * (1 - Math.exp(-time * 0.6));

      return {
        time,
        metrics: {
          time,
          efficiency: eff,
          workOutput: eff * 0.25,
          pressure: 120 + Math.sin(time * cycleSpeed * Math.PI) * 55,
          entropyDelta: Math.sin(time * cycleSpeed * Math.PI) * 4.2,
          outputForce: fOut,
          mechAdv: Math.pow(d2 / d1, 2),
          deltaL,
          stress: deltaL / 2.5,
          riseHeight: riseMm,
          laplaceP: (2 * capGamma) / capR,
          speed: stokesV,
          terminalV: stokesVt,
          viscousDrag: 6 * Math.PI * visc * spR * stokesV,
          objectTemp: coolingT,
          coolingRate: Math.abs(coolK * (coolingT - ambT)),
          tempSample: sampleTemp,
          tempBath: bathTemp,
          heatTransferred: Math.abs(sampleTemp - 550) * 0.385,
          liquidFraction: Math.min(100, (time * 12) % 100),
          heatFlux: flux,
          midTemp,
        },
        chartPoint: {
          x: time,
          y:
            kernel === 'cooling'
              ? coolingT
              : kernel === 'calorimetry'
                ? sampleTemp
                : kernel === 'stokes'
                  ? stokesV
                  : kernel === 'pascal'
                    ? fOut
                    : kernel === 'thermalExpansion'
                      ? deltaL
                      : kernel === 'capillary'
                        ? riseMm
                        : kernel === 'conduction'
                          ? midTemp
                          : 120 + Math.sin(time * cycleSpeed * Math.PI) * 55,
        },
        verified: true,
      };
    },
    updateTheme(isLight) {
      const p = getThemePalette(isLight);
      tankMat.color.setHex(p.primary);
      syncMaterialTheme(objectMat, isLight, 'mass', 0.28);
      syncMaterialTheme(flowMat, isLight, 'primary', 0.65);
    },
  };
}
