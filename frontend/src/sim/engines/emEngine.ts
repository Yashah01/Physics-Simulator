import * as THREE from 'three';
import type { SimKernel, SimulationParams, SimulationTelemetry } from '../../types/experiment';
import {
  boolParam,
  createTrailBuffer,
  createVectorArrow,
  getThemePalette,
  makeGlowMaterial,
  makeMassMaterial,
  numParam,
  syncMaterialTheme,
  updateVectorArrow,
  type SimController,
} from './types';

export function createEmController(
  kernel: SimKernel,
  initialParams: SimulationParams,
  initialLight: boolean,
): SimController {
  const group = new THREE.Group();
  const pal = getThemePalette(initialLight);

  if (kernel === 'lorentz') {
    // Glowing energetic charged particle aligning in magnetic & electric fields (bloom aura aesthetic)
    const particleMat = makeGlowMaterial(initialLight, 'primary');
    const particle = new THREE.Mesh(new THREE.SphereGeometry(0.24, 24, 24), particleMat);
    group.add(particle);

    const auraMat = new THREE.MeshBasicMaterial({
      color: pal.primary,
      transparent: true,
      opacity: 0.28,
      wireframe: true,
    });
    const aura = new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 16), auraMat);
    particle.add(aura);

    // Background field grid indicators (B-field vertical rods)
    const rodMat = new THREE.MeshBasicMaterial({
      color: pal.secondary,
      transparent: true,
      opacity: 0.35,
    });
    for (let ix = -2; ix <= 2; ix += 2) {
      for (let iz = -2; iz <= 2; iz += 2) {
        const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 3.6, 8), rodMat);
        rod.position.set(ix, 1.8, iz);
        group.add(rod);
      }
    }

    const trail = createTrailBuffer(320, pal.primary);
    group.add(trail.line);

    const velArrow = createVectorArrow(pal.primary);
    const forceArrow = createVectorArrow(pal.secondary);
    group.add(velArrow, forceArrow);

    let time = 0;
    const pos = new THREE.Vector3(1.5, 1.6, 0);
    const vel = new THREE.Vector3(0, 0.4, numParam(initialParams, 'vInit', 4.5));

    return {
      group,
      draggables: [
        {
          mesh: particle,
          mass: 1,
          onDragOffset: (p) => {
            pos.copy(p);
            particle.position.copy(p);
            trail.reset();
          },
        },
      ],
      step(dt, params, isLight): SimulationTelemetry {
        const p = getThemePalette(isLight);
        const q = numParam(params, 'charge', 2.0);
        const B = numParam(params, 'bField', 1.8);
        const E = numParam(params, 'eField', 0);
        const showVectors = boolParam(params, 'showVectors', true);
        const showTrails = boolParam(params, 'showTrails', true);

        time += dt;
        const m = 1.0;
        const substeps = 4;
        const h = dt / substeps;
        const Bvec = new THREE.Vector3(0, B, 0);
        const Evec = new THREE.Vector3(E, 0, 0);

        for (let s = 0; s < substeps; s++) {
          const lorentzF = new THREE.Vector3().crossVectors(vel, Bvec).add(Evec).multiplyScalar(q);
          vel.addScaledVector(lorentzF.divideScalar(m), h);
          pos.addScaledVector(vel, h * 0.45);
        }

        if (pos.length() > 5.5) {
          pos.set(1.4, 1.4, 0);
          vel.set(0, 0.4, numParam(params, 'vInit', 4.5));
          trail.reset();
        }

        particle.position.copy(pos);
        aura.rotation.y += dt * 4;
        trail.push(pos, showTrails);

        const lorentzF = new THREE.Vector3().crossVectors(vel, Bvec).add(Evec).multiplyScalar(q);
        updateVectorArrow(velArrow, pos, vel, 0.25, p.primary, showVectors);
        updateVectorArrow(forceArrow, pos, lorentzF, 0.16, p.secondary, showVectors);

        const vPerp = Math.hypot(vel.x, vel.z);
        const larmorRadius = (m * vPerp) / Math.max(0.1, Math.abs(q * B));
        const cyclotronFreq = (Math.abs(q) * B) / m;

        return {
          time,
          metrics: {
            time,
            larmorRadius,
            cyclotronFreq,
            speed: vel.length(),
          },
          chartPoint: { x: time, y: larmorRadius },
          verified: true,
        };
      },
      updateTheme(isLight) {
        const p = getThemePalette(isLight);
        syncMaterialTheme(particleMat, isLight, 'primary');
        auraMat.color.setHex(p.primary);
        rodMat.color.setHex(p.secondary);
        trail.setColor(p.primary);
      },
    };
  }

  // Unified Electromagnetism Kernel (dcCircuit, coulomb, gauss, capacitor, rcCircuit, biotSavart, faraday, rlcCircuit, acGenerator, hysteresis, hallEffect, solenoid)
  const primaryMat = makeGlowMaterial(initialLight, 'primary');
  const secondaryMat = makeGlowMaterial(initialLight, 'secondary');
  const massMat = makeMassMaterial(initialLight);

  const coreA = new THREE.Mesh(
    kernel === 'solenoid'
      ? new THREE.TorusGeometry(0.95, 0.08, 14, 36)
      : kernel === 'capacitor'
        ? new THREE.BoxGeometry(2.6, 0.14, 1.8)
        : new THREE.SphereGeometry(0.45, 24, 24),
    primaryMat,
  );
  coreA.position.set(-1.3, 1.5, 0);
  group.add(coreA);

  const coreB = new THREE.Mesh(
    kernel === 'capacitor'
      ? new THREE.BoxGeometry(2.6, 0.14, 1.8)
      : new THREE.SphereGeometry(0.45, 24, 24),
    secondaryMat,
  );
  coreB.position.set(1.3, 1.5, 0);
  group.add(coreB);

  const coilRings: THREE.Mesh[] = [];
  if (kernel === 'solenoid' || kernel === 'faraday') {
    for (let i = -3; i <= 3; i++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.06, 12, 32), massMat);
      ring.rotation.y = Math.PI / 2;
      ring.position.set(i * 0.42, 1.5, 0);
      group.add(ring);
      coilRings.push(ring);
    }
  }

  // Flowing electron / charge carriers along circuit loop or field lines
  const electronCount = 48;
  const eGeo = new THREE.SphereGeometry(0.08, 10, 10);
  const electrons = new THREE.InstancedMesh(eGeo, primaryMat, electronCount);
  group.add(electrons);

  const forceArrow = createVectorArrow(pal.secondary);
  const fieldArrow = createVectorArrow(pal.primary);
  group.add(forceArrow, fieldArrow);

  const dummy = new THREE.Object3D();
  let time = 0;

  return {
    group,
    draggables: [
      {
        mesh: coreA,
        mass: 2,
        onDragOffset: (pos) => {
          coreA.position.copy(pos);
        },
      },
    ],
    step(dt, params, isLight): SimulationTelemetry {
      const p = getThemePalette(isLight);
      const showVectors = boolParam(params, 'showVectors', true);
      time += dt;

      // Circuit & Field telemetry calculation
      const emf = numParam(params, 'emf', 12);
      const R = numParam(params, 'resistance', 20);
      const rInt = numParam(params, 'internalR', 1.5);
      const currentA = emf / (R + rInt);
      const terminalV = currentA * R;
      const powerW = currentA * currentA * R;

      // RC transient
      const rK = numParam(params, 'resistanceK', 20) * 1000;
      const cF = numParam(params, 'capacitanceUf', 150) * 1e-6;
      const tau = rK * cF;
      const disch = Math.round(numParam(params, 'discharging', 0)) === 1;
      const capVoltage = disch ? emf * Math.exp(-time / tau) : emf * (1 - Math.exp(-time / tau));

      // RLC resonance
      const driveF = numParam(params, 'driveFreq', 112);
      const Lh = numParam(params, 'inductanceMh', 50) * 1e-3;
      const cRlc = numParam(params, 'capacitanceUf', 40) * 1e-6;
      const omega = 2 * Math.PI * driveF;
      const xL = omega * Lh;
      const xC = 1 / Math.max(1e-9, omega * cRlc);
      const Z = Math.sqrt(R * R + Math.pow(xL - xC, 2));
      const resFreqHz = 1 / (2 * Math.PI * Math.sqrt(Lh * cRlc));
      const rlcCurrentMa = (12 / Z) * 1000 * Math.sin(time * 8);

      // Coulomb & Gauss
      const q1 = numParam(params, 'q1', 5);
      const q2 = numParam(params, 'q2', -5);
      const sep = numParam(params, 'separation', 2.0);
      const forceN = (8.988e9 * Math.abs(q1 * q2) * 1e-12) / (sep * sep);
      const fieldPeak =
        (8.988e9 * (Math.abs(q1) + Math.abs(q2)) * 1e-6) / ((sep * 0.5) ** 2 * 1000);
      const qEnc = numParam(params, 'qEnc', 4);
      const gaussR = numParam(params, 'gaussRadius', 1.6);
      const flux = (qEnc * 1e-9) / 8.854e-12;

      // Capacitor
      const capArea = numParam(params, 'area', 0.3);
      const gapM = numParam(params, 'gapMm', 10) * 1e-3;
      const kappa = numParam(params, 'dielectric', 1.0);
      const capV = numParam(params, 'voltage', 12);
      const capPf = ((kappa * 8.854e-12 * capArea) / gapM) * 1e12;
      const storedEnergy = 0.5 * capPf * 1e-12 * capV * capV * 1e9;

      // Faraday / Solenoid / Biot-Savart / AC Gen / Hall / Hysteresis
      const turns = numParam(params, 'turns', 120);
      const magFreq = numParam(params, 'magnetSpeed', 1.5);
      const bStr = numParam(params, 'magnetStrength', numParam(params, 'bField', 1.0));
      const inducedEmf = turns * bStr * 0.04 * magFreq * Math.cos(time * magFreq * 2 * Math.PI);

      const wireI = numParam(params, 'current', 8);
      const probeR = numParam(params, 'probeRadius', 0.8);
      const bFieldUt = ((4 * Math.PI * 1e-7 * Math.abs(wireI)) / (2 * Math.PI * probeR)) * 1e6;
      const solLen = numParam(params, 'length', 1.0);
      const axialB = 4 * Math.PI * 1e-7 * (turns / solLen) * wireI * 1000;

      const rpm = numParam(params, 'rpm', 5);
      const tRatio = numParam(params, 'turnsRatio', 2.0);
      const primaryV = 24 * bStr * (rpm / 5) * Math.sin(time * rpm);
      const secondaryV = primaryV * tRatio;

      const hDrive = numParam(params, 'driveAmp', 6);
      const hCoerc = numParam(params, 'coercivity', 1.4);
      const phaseH = time * 1.4;
      const hField = hDrive * Math.sin(phaseH);
      const bFlux = 1.6 * Math.tanh((hField + (Math.cos(phaseH) >= 0 ? -hCoerc : hCoerc)) * 0.45);

      const hallV = wireI * bStr * 1.8 * numParam(params, 'carrierPolarity', -1);

      // Update 3D visual positions cleanly per kernel
      if (kernel === 'capacitor') {
        coreA.position.set(0, 1.5 + gapM * 30, 0);
        coreB.position.set(0, 1.5 - gapM * 30, 0);
      } else if (kernel === 'faraday') {
        coreA.visible = true;
        coreB.visible = false;
        coreA.position.set(Math.sin(time * magFreq * 2 * Math.PI) * 2.1, 1.5, 0);
      } else if (kernel === 'gauss') {
        coreA.position.set(0, 1.5, 0);
        coreA.scale.setScalar(0.5);
        coreB.position.set(0, 1.5, 0);
        coreB.scale.setScalar(gaussR * 1.2);
        secondaryMat.wireframe = true;
      } else if (kernel === 'coulomb') {
        coreA.position.set(-sep * 0.5, 1.5, 0);
        coreB.position.set(sep * 0.5, 1.5, 0);
      } else {
        coreA.position.set(-1.3, 1.5, 0);
        coreB.position.set(1.3, 1.5, 0);
        coreA.rotation.z = time * rpm * 0.6;
      }

      // Animate electron / field flux carriers
      const carrierSpeed =
        kernel === 'dcCircuit'
          ? currentA * 2.2
          : kernel === 'rlcCircuit'
            ? rlcCurrentMa * 0.005
            : Math.max(0.8, Math.abs(wireI) * 0.25);

      for (let i = 0; i < electronCount; i++) {
        const theta = (i / electronCount) * Math.PI * 2 + time * carrierSpeed;
        dummy.position.set(
          Math.cos(theta) * 2.1,
          1.5 + Math.sin(theta) * 0.85,
          Math.sin(theta * 2) * 0.35,
        );
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        electrons.setMatrixAt(i, dummy.matrix);
      }
      electrons.instanceMatrix.needsUpdate = true;

      updateVectorArrow(
        fieldArrow,
        coreA.position,
        new THREE.Vector3(q1 >= 0 ? 1 : -1, 0, 0),
        1.1,
        p.primary,
        showVectors,
      );
      updateVectorArrow(
        forceArrow,
        coreB.position,
        new THREE.Vector3(q1 * q2 > 0 ? 1 : -1, 0, 0),
        1.1,
        p.secondary,
        showVectors,
      );

      return {
        time,
        metrics: {
          time,
          currentMa: kernel === 'rcCircuit' ? (capVoltage / rK) * 1000 : currentA * 1000,
          terminalV,
          powerW,
          forceN,
          fieldPeak,
          flux,
          surfaceE: flux / (4 * Math.PI * gaussR * gaussR),
          capacitancePf: capPf,
          storedEnergy,
          eField: capV / gapM,
          capVoltage,
          tau,
          bFieldUt,
          current: wireI,
          inducedEmf,
          fluxWb: bStr * Math.cos(time * magFreq * 2 * Math.PI) * 12,
          brakingForce: Math.abs(inducedEmf) * 0.4,
          currentAmp: rlcCurrentMa,
          resFreqHz,
          impedance: Z,
          primaryV,
          secondaryV,
          hField,
          bFlux,
          hallVoltageMv: hallV,
          driftSpeed: Math.abs(wireI) * 0.35,
          axialB,
          turnDensity: turns / solLen,
        },
        chartPoint:
          kernel === 'hysteresis'
            ? { x: hField, y: bFlux }
            : {
                x: time,
                y:
                  kernel === 'dcCircuit'
                    ? currentA * 1000
                    : kernel === 'rcCircuit'
                      ? capVoltage
                      : kernel === 'rlcCircuit'
                        ? rlcCurrentMa
                        : kernel === 'faraday'
                          ? inducedEmf
                          : kernel === 'acGenerator'
                            ? secondaryV
                            : kernel === 'gauss'
                              ? flux
                              : kernel === 'capacitor'
                                ? storedEnergy
                                : kernel === 'biotSavart'
                                  ? bFieldUt
                                  : kernel === 'solenoid'
                                    ? axialB
                                    : kernel === 'hallEffect'
                                      ? hallV
                                      : forceN,
              },
        verified: true,
      };
    },
    updateTheme(isLight) {
      syncMaterialTheme(primaryMat, isLight, 'primary');
      syncMaterialTheme(secondaryMat, isLight, 'secondary');
      syncMaterialTheme(massMat, isLight, 'mass', 0.3);
    },
  };
}
