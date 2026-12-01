import * as THREE from 'three';
import type { SimKernel, SimulationParams, SimulationTelemetry } from '../../types/experiment';
import { COMMON_VERTEX_SHADER } from '../shaders/opticsShaders';
import { GRAV_LENSING_FRAGMENT_SHADER } from '../shaders/relativityShaders';
import { wavelengthNmToRgb } from '../textures';
import {
  getThemePalette,
  makeGlowMaterial,
  makeMassMaterial,
  numParam,
  syncMaterialTheme,
  type SimController,
} from './types';

export function createQuantumRelativityController(
  kernel: SimKernel,
  initialParams: SimulationParams,
  initialLight: boolean,
): SimController {
  const group = new THREE.Group();
  const pal = getThemePalette(initialLight);

  if (kernel === 'gravLensingShader') {
    const uniforms: Record<string, THREE.IUniform> = {
      uTime: { value: 0 },
      uMass: { value: numParam(initialParams, 'lensMass', 2.0) },
      uOffset: { value: numParam(initialParams, 'sourceOffset', 0.12) },
      uAccent: { value: new THREE.Color(pal.primary) },
    };
    const mat = new THREE.ShaderMaterial({
      uniforms,
      vertexShader: COMMON_VERTEX_SHADER,
      fragmentShader: GRAV_LENSING_FRAGMENT_SHADER,
    });
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 4.8), mat);
    screen.position.set(0, 1.8, 0);
    group.add(screen);

    let time = 0;
    return {
      group,
      draggables: [],
      step(dt, params): SimulationTelemetry {
        time += dt;
        const lensM = numParam(params, 'lensMass', 2.0);
        const offset = numParam(params, 'sourceOffset', 0.12);
        uniforms.uTime.value = time;
        uniforms.uMass.value = lensM;
        uniforms.uOffset.value = offset;

        const einsteinR = 1.45 * Math.sqrt(lensM);
        const mag = 1 + (einsteinR * einsteinR) / Math.max(0.05, offset * offset + 0.08);
        return {
          time,
          metrics: { time, einsteinRadius: einsteinR, magnification: mag },
          chartPoint: { x: time, y: mag },
          verified: true,
        };
      },
      updateTheme(isLight) {
        (uniforms.uAccent.value as THREE.Color).setHex(getThemePalette(isLight).primary);
      },
    };
  }

  if (kernel === 'blackHoleShader') {
    // 3D Deformed Flamm Paraboloid Spacetime Curvature Grid + Photon Geodesic
    const gridGeo = new THREE.PlaneGeometry(6.5, 6.5, 42, 42);
    gridGeo.rotateX(-Math.PI / 2);
    const gridMat = new THREE.MeshBasicMaterial({
      color: pal.primary,
      wireframe: true,
      transparent: true,
      opacity: 0.72,
    });
    const gridMesh = new THREE.Mesh(gridGeo, gridMat);
    gridMesh.position.set(0, 1.8, 0);
    group.add(gridMesh);

    const horizon = new THREE.Mesh(
      new THREE.SphereGeometry(0.45, 24, 24),
      new THREE.MeshBasicMaterial({ color: 0x000000 }),
    );
    horizon.position.set(0, 1.4, 0);
    group.add(horizon);

    const photonMat = makeGlowMaterial(initialLight, 'mass');
    const photon = new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 16), photonMat);
    group.add(photon);

    const basePos = (gridGeo.attributes.position as THREE.BufferAttribute).array as Float32Array;
    const baseCopy = new Float32Array(basePos);
    let time = 0;

    return {
      group,
      draggables: [],
      step(dt, params): SimulationTelemetry {
        time += dt;
        const mass = numParam(params, 'bhMass', 6.0);
        const impactB = numParam(params, 'impactB', 2.8);
        const posAttr = gridGeo.attributes.position as THREE.BufferAttribute;

        for (let i = 0; i < posAttr.count; i++) {
          const x = baseCopy[i * 3];
          const z = baseCopy[i * 3 + 2];
          const r = Math.max(0.45, Math.hypot(x, z));
          const dip = -(mass * 0.28) / (r + 0.35);
          posAttr.setY(i, dip);
        }
        posAttr.needsUpdate = true;

        const rs = 2.95 * mass;
        const photonSphere = 1.5 * rs;
        const rOrb = Math.max(0.65, impactB * 0.65);
        const ang = time * (2.5 / Math.max(0.8, rOrb * 0.5));
        photon.position.set(
          Math.cos(ang) * rOrb,
          1.8 - (mass * 0.25) / (rOrb + 0.4),
          Math.sin(ang) * rOrb,
        );
        horizon.scale.setScalar(0.65 + mass * 0.03);

        return {
          time,
          metrics: { time, schwarzschildR: rs, photonSphere },
          chartPoint: { x: time, y: photonSphere },
          verified: true,
        };
      },
      updateTheme(isLight) {
        gridMat.color.setHex(getThemePalette(isLight).primary);
        syncMaterialTheme(photonMat, isLight, 'mass', 0.75);
      },
    };
  }

  // Quantum & Relativity 3D Apparatus Kernel
  const primaryMat = makeGlowMaterial(initialLight, 'primary');
  const secondaryMat = makeGlowMaterial(initialLight, 'secondary');
  const massMat = makeMassMaterial(initialLight);

  const emitterPlate = new THREE.Mesh(new THREE.BoxGeometry(0.25, 2.2, 1.8), massMat);
  emitterPlate.position.set(-2.6, 1.5, 0);
  group.add(emitterPlate);

  const collectorPlate = new THREE.Mesh(new THREE.BoxGeometry(0.25, 2.2, 1.8), secondaryMat);
  collectorPlate.position.set(2.6, 1.5, 0);
  group.add(collectorPlate);

  // Wavefunction / Relativistic Vessel / Bohr Atom Rings
  const waveCount = 56;
  const wavePos = new Float32Array(waveCount * 3);
  const waveGeo = new THREE.BufferGeometry();
  waveGeo.setAttribute('position', new THREE.BufferAttribute(wavePos, 3));
  const waveLineMat = new THREE.LineBasicMaterial({ color: pal.primary });
  const waveLine = new THREE.Line(waveGeo, waveLineMat);
  group.add(waveLine);

  const particleCount = 60;
  const pGeo = new THREE.SphereGeometry(0.085, 10, 10);
  const particles = new THREE.InstancedMesh(pGeo, primaryMat, particleCount);
  group.add(particles);

  const dummy = new THREE.Object3D();
  let time = 0;
  let earthClock = 0;
  let shipClock = 0;

  return {
    group,
    draggables: [],
    step(dt, params, isLight): SimulationTelemetry {
      const p = getThemePalette(isLight);
      time += dt;

      // Photoelectric calculations
      const wl = numParam(params, 'wavelengthNm', 320);
      const phi = numParam(params, 'workFunction', 2.3);
      const intensity = numParam(params, 'intensity', 65);
      const stoppingV = numParam(params, 'stoppingV', 0);
      const photonEv = 1239.8 / wl;
      const kMaxEv = Math.max(0, photonEv - phi);
      const activeK = Math.max(0, kMaxEv - stoppingV);
      const photoCurrent = activeK > 0 ? intensity * 0.45 * Math.min(1, activeK) : 0;

      // Bohr Hydrogen
      const nI = Math.round(numParam(params, 'nInit', 4));
      const nF = Math.min(nI - 1, Math.round(numParam(params, 'nFinal', 2)));
      const deltaE = Math.abs(13.6 * (1 / (nF * nF) - 1 / (nI * nI)));
      const photonLambda = 1239.8 / Math.max(0.1, deltaE);

      // Radioactive Decay
      const halfLife = numParam(params, 'halfLife', 4.5);
      const n0 = numParam(params, 'initialN', 200);
      const decayLambda = Math.LN2 / halfLife;
      const remaining = n0 * Math.exp(-decayLambda * (time % (halfLife * 4.5)));

      // Quantum Tunneling & 1D Box & Heisenberg
      const particleE = numParam(params, 'particleE', 6.0);
      const barrierV = numParam(params, 'barrierV', 8.5);
      const barrierW = numParam(params, 'barrierWidth', 0.65);
      const kappa = Math.sqrt(Math.max(0, barrierV - particleE)) * 2.1;
      const transProb = particleE >= barrierV ? 0.92 : Math.exp(-2 * kappa * barrierW);
      const qN = Math.round(numParam(params, 'quantumN', 3));
      const boxW = numParam(params, 'boxWidth', 1.0);
      const boxEnergyEv = (qN * qN * 0.376) / (boxW * boxW);
      const deltaX = numParam(params, 'deltaX', 0.5);
      const deltaP = 0.5 / deltaX;

      // Special Relativity
      const beta = Math.max(-0.98, Math.min(0.99, numParam(params, 'beta', 0.8)));
      const gamma = 1 / Math.sqrt(Math.max(0.01, 1 - beta * beta));
      earthClock += dt;
      shipClock += dt / gamma;
      const restL = numParam(params, 'restLength', 8);
      const contractedL = restL / gamma;
      const massG = numParam(params, 'massGrams', 1.0);
      const totalEnergyPj = gamma * massG * 89.875 * 0.001;
      const kineticPj = (gamma - 1) * massG * 89.875 * 0.001;
      const restLam = numParam(params, 'restLambda', 550);
      const observedNm = restLam * Math.sqrt((1 - beta) / (1 + beta));
      const distLy = numParam(params, 'distanceLy', 8);
      const tripT = (2 * distLy) / Math.max(0.1, Math.abs(beta));
      const shipAge = tripT / gamma;

      // Franck-Hertz & Millikan & Compton & DeBroglie & Zeeman & Rutherford & Stern-Gerlach
      const accelV = numParam(params, 'accelVoltage', 9.8);
      const fhCurrent = Math.max(
        0.5,
        accelV * 2.4 * (1 - 0.68 * Math.pow(Math.sin((Math.PI * accelV) / 4.9), 12)),
      );
      const scatterAngle = numParam(params, 'scatterAngle', 90);
      const deltaLambdaPm = 2.426 * (1 - Math.cos((scatterAngle * Math.PI) / 180));
      const matterLambdaPm =
        1226 /
        Math.sqrt(Math.max(1, numParam(params, 'accelV', 100) * numParam(params, 'massFactor', 1)));

      // Update 3D geometry cleanly per kernel
      const showPlates =
        kernel === 'photoelectric' ||
        kernel === 'tunneling' ||
        kernel === 'box1d' ||
        kernel === 'millikan' ||
        kernel === 'franckHertz';
      emitterPlate.visible = showPlates;
      collectorPlate.visible = showPlates;

      if (kernel === 'lengthContraction' || kernel === 'timeDilation' || kernel === 'twinParadox') {
        emitterPlate.visible = true;
        emitterPlate.position.set(-2.5 + ((time * beta * 2.5) % 5), 1.5, 0);
        emitterPlate.scale.set(kernel === 'lengthContraction' ? 6 / gamma : 3.5, 0.35, 0.5);
        collectorPlate.visible = false;
      } else {
        emitterPlate.position.set(-2.6, 1.5, 0);
        emitterPlate.scale.set(1, 1, 1);
      }

      if (kernel === 'photoelectric') {
        const [r, g, b] = wavelengthNmToRgb(wl);
        primaryMat.color.setRGB(r, g, b);
        primaryMat.emissive.setRGB(r, g, b);
      } else {
        syncMaterialTheme(primaryMat, isLight, 'primary');
      }

      for (let i = 0; i < particleCount; i++) {
        if (kernel === 'photoelectric') {
          const active = photoCurrent > 0 && i < Math.round((intensity / 100) * particleCount);
          const prog = (time * (0.6 + activeK * 0.3) + i * 0.08) % 1;
          dummy.position.set(-2.4 + prog * 4.8, 0.7 + ((i % 9) - 4) * 0.18, ((i % 3) - 1) * 0.4);
          dummy.scale.setScalar(active ? 1 : 0);
        } else if (kernel === 'radioactiveDecay') {
          const alive = i < Math.round((remaining / n0) * particleCount);
          dummy.position.set(((i % 10) - 4.5) * 0.5, 0.7 + Math.floor(i / 10) * 0.45, 0);
          dummy.scale.setScalar(alive ? 1.15 : 0.35);
        } else if (kernel === 'bohr') {
          const rOrb = 0.45 * (i % 2 === 0 ? nI : nF);
          const ang = time * (2.5 / Math.max(1, rOrb)) + i;
          dummy.position.set(Math.cos(ang) * rOrb, 1.6, Math.sin(ang) * rOrb);
          dummy.scale.setScalar(i < 2 ? 1.4 : 0);
        } else if (kernel === 'sternGerlach') {
          const spinSign = i % 2 === 0 ? 1 : -1;
          const x = -2.8 + ((time * 2.2 + i * 0.15) % 5.6);
          const split = x > 0 ? spinSign * x * 0.35 : 0;
          dummy.position.set(x, 1.5 + split, 0);
          dummy.scale.setScalar(1);
        } else {
          const prog = (time * 1.1 + i * 0.09) % 1;
          dummy.position.set(-2.8 + prog * 5.6, 1.5 + Math.sin(prog * 8 + i) * 0.25, 0);
          dummy.scale.setScalar(0.9);
        }
        dummy.updateMatrix();
        particles.setMatrixAt(i, dummy.matrix);
      }
      particles.instanceMatrix.needsUpdate = true;

      // Update 1D wave curve
      waveLineMat.color.setHex(p.primary);
      for (let i = 0; i < waveCount; i++) {
        const u = i / (waveCount - 1);
        const x = -2.5 + u * 5.0;
        let y = 1.5;
        if (kernel === 'box1d') {
          y = 1.5 + 0.9 * Math.sin(qN * Math.PI * u) * Math.cos(time * qN * 2.2);
        } else if (kernel === 'tunneling') {
          const env = x > 0.3 ? Math.sqrt(transProb) : 1.0;
          y = 1.5 + 0.75 * env * Math.sin(u * 26 - time * 6);
        } else if (kernel === 'heisenberg') {
          const dxNorm = deltaX * 1.4;
          const gauss = Math.exp(-Math.pow(x / dxNorm, 2));
          y = 1.4 + gauss * 1.2 * Math.cos(x * numParam(params, 'k0', 5) - time * 4);
        } else {
          y = 1.5 + 0.4 * Math.sin(u * 18 - time * 5);
        }
        wavePos[i * 3] = x;
        wavePos[i * 3 + 1] = y;
        wavePos[i * 3 + 2] = 0;
      }
      waveGeo.attributes.position.needsUpdate = true;

      const spectrumBins =
        kernel === 'box1d'
          ? Array.from({ length: 24 }, (_, idx) => {
              const u = idx / 23;
              const prob = 2 * Math.pow(Math.sin(qN * Math.PI * u), 2);
              return {
                x: Number(u.toFixed(2)),
                y: Number(prob.toFixed(2)),
                color: isLight ? '#0066FF' : '#00E5FF',
              };
            })
          : kernel === 'franckHertz'
            ? Array.from({ length: 23 }, (_, v) => ({
                x: v,
                y: Number(
                  Math.max(
                    0.4,
                    v * 2.4 * (1 - 0.68 * Math.pow(Math.sin((Math.PI * v) / 4.9), 12)),
                  ).toFixed(2),
                ),
                color: isLight ? '#0066FF' : '#00E5FF',
              }))
            : kernel === 'zeeman'
              ? Array.from({ length: 15 }, (_, idx) => {
                  const off = (idx - 7) * 6;
                  const split = numParam(params, 'bField', 4) * 3.5;
                  const peak =
                    Math.exp(-Math.pow((off - split) / 3, 2)) +
                    Math.exp(-Math.pow(off / 3, 2)) +
                    Math.exp(-Math.pow((off + split) / 3, 2));
                  return {
                    x: off,
                    y: Number((peak * 80).toFixed(1)),
                    color: isLight ? '#E11D48' : '#FFB020',
                  };
                })
              : kernel === 'heisenberg'
                ? Array.from({ length: 19 }, (_, idx) => {
                    const pv = idx - 9;
                    const density = Math.exp(-(pv * pv) / (2 * deltaP * deltaP + 0.5)) * 100;
                    return {
                      x: pv,
                      y: Number(density.toFixed(1)),
                      color: isLight ? '#0066FF' : '#00E5FF',
                    };
                  })
                : kernel === 'bohr'
                  ? [
                      { x: 410, y: 35, color: '#8b5cf6' },
                      { x: 434, y: 55, color: '#3b82f6' },
                      { x: 486, y: 80, color: '#06b6d4' },
                      { x: 656, y: 100, color: '#ef4444' },
                    ]
                  : undefined;

      return {
        time,
        metrics: {
          time,
          kMaxEv,
          photoCurrent,
          photonEv,
          photonLambda,
          deltaE,
          remaining,
          activityBq: decayLambda * remaining,
          deltaLambdaPm,
          recoilEv: (numParam(params, 'photonKev', 120) * deltaLambdaPm) / 20,
          lambdaPm: matterLambdaPm,
          momentum: 6.626 / Math.max(1, matterLambdaPm),
          deltaP,
          product: deltaX * deltaP,
          transProbPct: transProb * 100,
          reflectPct: (1 - transProb) * 100,
          energyEv: boxEnergyEv,
          nodes: Math.max(0, qN - 1),
          splitDist: numParam(params, 'fieldGrad', 100) * 0.045,
          spinUpPct: 50,
          scatterDeg: (Math.sin(time * 2.5) * 45 + 65) % 180,
          minApproachFm:
            (1.44 * numParam(params, 'targetZ', 79) * 2) / numParam(params, 'alphaMev', 5.5),
          splitPm: numParam(params, 'bField', 4) * 5.2,
          deltaEuev: numParam(params, 'bField', 4) * 57.88,
          gamma,
          shipTime: shipClock,
          earthTime: earthClock,
          contractedL,
          totalEnergyPj,
          kineticPj,
          observedNm,
          redshiftZ: (observedNm - restLam) / restLam,
          earthAge: tripT,
          shipAge,
          ageGap: tripT - shipAge,
          fringeShift: 0,
          etherPrediction: 0.4 * Math.cos((2 * numParam(params, 'armAngle', 45) * Math.PI) / 180),
          measuredQ: numParam(params, 'electronCount', 3) * 1.602,
          quantumN: numParam(params, 'electronCount', 3),
          anodeCurrent: fhCurrent,
          inelasticHits: Math.floor(accelV / 4.9),
        },
        chartPoint:
          kernel === 'timeDilation'
            ? { x: earthClock, y: shipClock }
            : kernel === 'twinParadox'
              ? { x: tripT, y: shipAge }
              : {
                  x: time,
                  y:
                    kernel === 'photoelectric'
                      ? photoCurrent
                      : kernel === 'radioactiveDecay'
                        ? remaining
                        : kernel === 'tunneling'
                          ? transProb * 100
                          : kernel === 'lengthContraction'
                            ? contractedL
                            : kernel === 'massEnergy'
                              ? totalEnergyPj
                              : kernel === 'relDoppler'
                                ? observedNm
                                : kernel === 'compton'
                                  ? deltaLambdaPm
                                  : kernel === 'deBroglie'
                                    ? matterLambdaPm
                                    : kernel === 'millikan'
                                      ? numParam(params, 'electronCount', 3) * 1.602
                                      : kernel === 'michelsonMorley'
                                        ? 0
                                        : boxEnergyEv,
                },
        spectrumBins,
        verified: true,
      };
    },
    updateTheme(isLight) {
      syncMaterialTheme(primaryMat, isLight, 'primary');
      syncMaterialTheme(secondaryMat, isLight, 'secondary');
      syncMaterialTheme(massMat, isLight, 'mass', 0.3);
      waveLineMat.color.setHex(getThemePalette(isLight).primary);
    },
  };
}
