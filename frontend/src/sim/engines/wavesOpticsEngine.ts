import * as THREE from 'three';
import type { SimKernel, SimulationParams, SimulationTelemetry } from '../../types/experiment';
import {
  CHLADNI_FRAGMENT_SHADER,
  COMMON_VERTEX_SHADER,
  DOUBLE_SLIT_FRAGMENT_SHADER,
  RIPPLE_TANK_FRAGMENT_SHADER,
  THIN_FILM_FRAGMENT_SHADER,
} from '../shaders/opticsShaders';
import { wavelengthNmToRgb } from '../textures';
import {
  getThemePalette,
  makeGlowMaterial,
  makeMassMaterial,
  numParam,
  syncMaterialTheme,
  type SimController,
} from './types';

export function createWavesOpticsController(
  kernel: SimKernel,
  initialParams: SimulationParams,
  initialLight: boolean,
): SimController {
  const group = new THREE.Group();
  const pal = getThemePalette(initialLight);

  if (
    kernel === 'doubleSlitShader' ||
    kernel === 'rippleShader' ||
    kernel === 'chladniShader' ||
    kernel === 'thinFilmShader'
  ) {
    const uniforms: Record<string, THREE.IUniform> = {
      uTime: { value: 0 },
      uWavelengthNm: { value: numParam(initialParams, 'wavelengthNm', 490) },
      uSlitSepMm: { value: numParam(initialParams, 'slitSeparation', 0.25) },
      uSlitWidthMm: { value: numParam(initialParams, 'slitWidth', 0.04) },
      uScreenDistM: { value: numParam(initialParams, 'screenDist', 1.8) },
      uSlitCount: { value: numParam(initialParams, 'slitCount', 2) },
      uColor: { value: new THREE.Color(0x00e5ff) },
      uLightMode: { value: initialLight ? 1.0 : 0.0 },
      uSep: { value: numParam(initialParams, 'separation', 1.8) },
      uFreq: { value: numParam(initialParams, 'frequency', 3.5) },
      uPhase: { value: numParam(initialParams, 'phaseDiff', 0) },
      uPrimary: { value: new THREE.Color(pal.primary) },
      uBg: { value: new THREE.Color(initialLight ? 0xf8f9fa : 0x0b0f19) },
      uModeN: { value: numParam(initialParams, 'modeN', 3) },
      uModeM: { value: numParam(initialParams, 'modeM', 5) },
      uMix: { value: numParam(initialParams, 'mix', 1) },
      uSandColor: { value: new THREE.Color(pal.mass) },
      uPlateColor: { value: new THREE.Color(initialLight ? 0xcbd5e1 : 0x1a2332) },
      uThicknessNm: { value: numParam(initialParams, 'thicknessNm', 340) },
      uIndex: { value: numParam(initialParams, 'filmIndex', 1.38) },
      uAngleDeg: { value: numParam(initialParams, 'viewAngle', 15) },
    };

    const fragmentShader =
      kernel === 'doubleSlitShader'
        ? DOUBLE_SLIT_FRAGMENT_SHADER
        : kernel === 'rippleShader'
          ? RIPPLE_TANK_FRAGMENT_SHADER
          : kernel === 'chladniShader'
            ? CHLADNI_FRAGMENT_SHADER
            : THIN_FILM_FRAGMENT_SHADER;

    const shaderMat = new THREE.ShaderMaterial({
      uniforms,
      vertexShader: COMMON_VERTEX_SHADER,
      fragmentShader,
      transparent: kernel === 'thinFilmShader',
      side: THREE.DoubleSide,
    });

    const plane = new THREE.Mesh(
      kernel === 'doubleSlitShader'
        ? new THREE.PlaneGeometry(5.6, 3.2)
        : new THREE.PlaneGeometry(4.6, 4.6),
      shaderMat,
    );
    if (kernel === 'rippleShader' || kernel === 'chladniShader') {
      plane.rotation.x = -Math.PI / 2;
      plane.position.set(0, 0.25, 0);
    } else {
      plane.position.set(0.6, 1.75, 0);
    }
    group.add(plane);

    // Optical Slit Barrier + Laser Source Emitter for Double Slit / Grating
    const emitterMat = makeGlowMaterial(initialLight, 'primary');
    const emitter = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.65, 16), emitterMat);
    emitter.rotation.z = Math.PI / 2;
    emitter.position.set(-3.2, 1.75, 0);
    emitter.visible = kernel === 'doubleSlitShader';
    group.add(emitter);

    let time = 0;

    return {
      group,
      draggables: [
        {
          mesh: emitter,
          mass: 1,
          onDragOffset: (pos) => {
            emitter.position.y = Math.max(0.6, Math.min(2.9, pos.y));
          },
        },
      ],
      step(dt, params, isLight): SimulationTelemetry {
        time += dt;
        uniforms.uTime.value = time;
        uniforms.uLightMode.value = isLight ? 1.0 : 0.0;

        const wl = numParam(params, 'wavelengthNm', 490);
        const [r, g, b] = wavelengthNmToRgb(wl);
        (uniforms.uColor.value as THREE.Color).setRGB(r, g, b);
        emitterMat.color.setRGB(r, g, b);
        emitterMat.emissive.setRGB(r, g, b);

        const dMm = numParam(params, 'slitSeparation', 0.25);
        const aMm = numParam(params, 'slitWidth', 0.04);
        const L = numParam(params, 'screenDist', 1.8);
        const slitN = numParam(params, 'slitCount', 2);

        uniforms.uWavelengthNm.value = wl;
        uniforms.uSlitSepMm.value = dMm;
        uniforms.uSlitWidthMm.value = aMm;
        uniforms.uScreenDistM.value = L;
        uniforms.uSlitCount.value = slitN;

        uniforms.uSep.value = numParam(params, 'separation', 1.8);
        uniforms.uFreq.value = numParam(params, 'frequency', 3.5);
        uniforms.uPhase.value = numParam(params, 'phaseDiff', 0);

        uniforms.uModeN.value = numParam(params, 'modeN', 3);
        uniforms.uModeM.value = numParam(params, 'modeM', 5);
        uniforms.uMix.value = numParam(params, 'mix', 1);

        uniforms.uThicknessNm.value = numParam(params, 'thicknessNm', 340);
        uniforms.uIndex.value = numParam(params, 'filmIndex', 1.38);
        uniforms.uAngleDeg.value = numParam(params, 'viewAngle', 15);

        const fringeSpacing = (wl * 1e-6 * L * 1000) / Math.max(0.02, dMm);
        const opd =
          2 *
          numParam(params, 'filmIndex', 1.38) *
          numParam(params, 'thicknessNm', 340) *
          Math.cos((numParam(params, 'viewAngle', 15) * Math.PI) / 180);

        // Compute spectral profile points for live chart
        const spectrumBins =
          kernel === 'doubleSlitShader'
            ? Array.from({ length: 29 }, (_, idx) => {
                const yMm = (idx - 14) * 1.4;
                const sinT = yMm / (L * 1000);
                const lambdaMm = wl * 1e-6;
                const beta = (Math.PI * aMm * sinT) / lambdaMm;
                const sincVal = Math.abs(beta) < 1e-4 ? 1 : Math.sin(beta) / beta;
                let interf = 1;
                if (slitN > 1.5) {
                  const alpha = (Math.PI * dMm * sinT) / lambdaMm;
                  const den = Math.sin(alpha);
                  interf =
                    Math.abs(den) < 1e-4 ? 1 : Math.pow(Math.sin(slitN * alpha) / (slitN * den), 2);
                }
                const intensity = sincVal * sincVal * interf * 100;
                return {
                  x: Number(yMm.toFixed(1)),
                  y: Number(intensity.toFixed(1)),
                  color: `rgb(${Math.round(r * 255)},${Math.round(g * 255)},${Math.round(b * 255)})`,
                };
              })
            : kernel === 'thinFilmShader'
              ? Array.from({ length: 16 }, (_, idx) => {
                  const lam = 380 + idx * 22;
                  const refl = 0.5 + 0.5 * Math.cos((2 * Math.PI * opd) / lam + Math.PI);
                  const [cr, cg, cb] = wavelengthNmToRgb(lam);
                  return {
                    x: lam,
                    y: Number((refl * 100).toFixed(1)),
                    color: `rgb(${Math.round(cr * 255)},${Math.round(cg * 255)},${Math.round(cb * 255)})`,
                  };
                })
              : undefined;

        const modeN = numParam(params, 'modeN', 3);
        const modeM = numParam(params, 'modeM', 5);
        const resFreq = 120 * (modeN * modeN + modeM * modeM);

        return {
          time,
          metrics: {
            time,
            fringeSpacing,
            centralIntensity: 100,
            wavelength: (343 / numParam(params, 'frequency', 3.5)) * 0.1,
            nodalCount: Math.round(numParam(params, 'separation', 1.8) * 4),
            resFreq,
            modeSum: modeN * modeN + modeM * modeM,
            peakLambda: Math.round((2 * opd) / 3),
            opd,
          },
          chartPoint: {
            x: time,
            y:
              kernel === 'chladniShader'
                ? resFreq
                : kernel === 'rippleShader'
                  ? Math.round(numParam(params, 'separation', 1.8) * 4)
                  : fringeSpacing,
          },
          spectrumBins,
          verified: true,
        };
      },
      updateTheme(isLight) {
        const p = getThemePalette(isLight);
        (uniforms.uPrimary.value as THREE.Color).setHex(p.primary);
        (uniforms.uBg.value as THREE.Color).setHex(isLight ? 0xf8f9fa : 0x0b0f19);
        (uniforms.uSandColor.value as THREE.Color).setHex(p.mass);
        (uniforms.uPlateColor.value as THREE.Color).setHex(isLight ? 0xcbd5e1 : 0x1a2332);
      },
    };
  }

  // Optical Ray Tracing & Wave Oscillators (snell, mirrorLens, polarization, fiberOptics, prism, rayleigh, waveString, doppler, beats, resonanceTube, acousticLevitation)
  const rayMat = new THREE.LineBasicMaterial({ color: pal.primary });
  const raySecondaryMat = new THREE.LineBasicMaterial({ color: pal.secondary });
  const glassMat = new THREE.MeshStandardMaterial({
    color: pal.primary,
    transparent: true,
    opacity: 0.28,
    roughness: 0.1,
    metalness: 0.2,
  });

  const opticBlock = new THREE.Mesh(
    kernel === 'snell'
      ? new THREE.BoxGeometry(5.5, 1.4, 2.5)
      : kernel === 'prism'
        ? new THREE.CylinderGeometry(1.1, 1.1, 1.6, 3)
        : new THREE.CylinderGeometry(0.18, 0.18, 5.2, 20),
    glassMat,
  );
  opticBlock.position.set(0, 0.9, 0);
  if (kernel === 'fiberOptics') {
    opticBlock.rotation.z = Math.PI / 2;
    opticBlock.position.set(0, 1.5, 0);
  } else if (kernel === 'mirrorLens') {
    opticBlock.scale.set(0.55, 0.45, 0.55);
    opticBlock.position.set(0, 1.5, 0);
  }
  opticBlock.visible =
    kernel === 'snell' ||
    kernel === 'prism' ||
    kernel === 'fiberOptics' ||
    kernel === 'mirrorLens' ||
    kernel === 'polarization';
  group.add(opticBlock);

  // Dynamic ray / wave vertices buffer
  const maxVerts = 80;
  const linePos = new Float32Array(maxVerts * 3);
  const lineGeo = new THREE.BufferGeometry();
  lineGeo.setAttribute('position', new THREE.BufferAttribute(linePos, 3));
  const waveOrRayLine = new THREE.Line(lineGeo, rayMat);
  group.add(waveOrRayLine);

  const secondaryPos = new Float32Array(12 * 3);
  const secGeo = new THREE.BufferGeometry();
  secGeo.setAttribute('position', new THREE.BufferAttribute(secondaryPos, 3));
  const secLine = new THREE.Line(secGeo, raySecondaryMat);
  group.add(secLine);

  // Wave bead particles for string, longitudinal, acoustic levitation, doppler circles
  const beadCount = 36;
  const beadGeo = new THREE.SphereGeometry(0.085, 12, 12);
  const beadMat = makeMassMaterial(initialLight);
  const beads = new THREE.InstancedMesh(beadGeo, beadMat, beadCount);
  group.add(beads);

  const dummy = new THREE.Object3D();
  let time = 0;

  return {
    group,
    draggables: [],
    step(dt, params, isLight): SimulationTelemetry {
      const p = getThemePalette(isLight);
      time += dt;

      if (kernel === 'snell' || kernel === 'fiberOptics' || kernel === 'prism') {
        beads.visible = false;
        const th1Deg = numParam(params, 'incidentAngle', numParam(params, 'launchAngle', 38));
        const th1 = (th1Deg * Math.PI) / 180;
        const n1 = numParam(params, 'n1', numParam(params, 'nCore', 1.0));
        const n2 = numParam(params, 'n2', numParam(params, 'nClad', 1.5));
        const wl = numParam(params, 'wavelength', 495);
        const [r, g, b] = wavelengthNmToRgb(wl);
        rayMat.color.setRGB(r, g, b);

        const sin2 = (n1 / n2) * Math.sin(th1);
        const isTir = Math.abs(sin2) >= 1.0;
        const th2 = isTir ? Math.PI - th1 : Math.asin(sin2);
        const th2Deg = isTir ? th1Deg : (th2 * 180) / Math.PI;
        const criticalDeg = n1 > n2 ? (Math.asin(n2 / n1) * 180) / Math.PI : 90;

        if (kernel === 'fiberOptics') {
          const pts = 8;
          for (let i = 0; i < pts; i++) {
            const x = -2.4 + (i / (pts - 1)) * 4.8;
            const y = 1.5 + (i % 2 === 0 ? 0.14 : -0.14) * Math.min(1.5, Math.tan(th1) * 0.6);
            linePos[i * 3] = x;
            linePos[i * 3 + 1] = y;
            linePos[i * 3 + 2] = 0;
          }
          lineGeo.setDrawRange(0, pts);
        } else {
          // Incident ray -> Interface (0, 1.6, 0) -> Refracted / TIR ray
          linePos[0] = -Math.sin(th1) * 2.2;
          linePos[1] = 1.6 + Math.cos(th1) * 2.2;
          linePos[2] = 0;
          linePos[3] = 0;
          linePos[4] = 1.6;
          linePos[5] = 0;
          linePos[6] = isTir ? Math.sin(th1) * 2.2 : Math.sin(th2) * 2.2;
          linePos[7] = isTir ? 1.6 + Math.cos(th1) * 2.2 : 1.6 - Math.cos(th2) * 2.2;
          linePos[8] = 0;
          lineGeo.setDrawRange(0, 3);
        }
        lineGeo.attributes.position.needsUpdate = true;

        // Reflected faint secondary ray
        secondaryPos[0] = 0;
        secondaryPos[1] = 1.6;
        secondaryPos[2] = 0;
        secondaryPos[3] = Math.sin(th1) * 1.8;
        secondaryPos[4] = 1.6 + Math.cos(th1) * 1.8;
        secondaryPos[5] = 0;
        secGeo.setDrawRange(0, 2);
        secGeo.attributes.position.needsUpdate = true;

        return {
          time,
          metrics: {
            time,
            refractDeg: th2Deg,
            criticalDeg,
            reflectancePct: isTir ? 100 : Math.min(95, 4 + Math.pow(th1Deg / 90, 3) * 70),
            bounces: Math.round(5 / Math.max(0.2, Math.tan(th1))),
            numericalAp: Math.sqrt(Math.max(0, n1 * n1 - n2 * n2)),
            redDev: 38 + numParam(params, 'cauchyB', 0.014) * 150,
            violetDev: 42 + numParam(params, 'cauchyB', 0.014) * 320,
            angularSpread: numParam(params, 'cauchyB', 0.014) * 170,
          },
          chartPoint: {
            x: time,
            y: kernel === 'prism' ? numParam(params, 'cauchyB', 0.014) * 170 : th2Deg,
          },
          verified: true,
        };
      }

      if (kernel === 'mirrorLens' || kernel === 'polarization' || kernel === 'rayleigh') {
        beads.visible = kernel === 'rayleigh';
        const f = numParam(params, 'focalLength', 1.1);
        const doDist = numParam(params, 'objectDist', 2.2);
        const diDist = Math.abs(doDist - f) > 0.05 ? (f * doDist) / (doDist - f) : 99;
        const mag = -diDist / doDist;

        // Principal ray visual
        linePos[0] = -doDist;
        linePos[1] = 2.1;
        linePos[2] = 0;
        linePos[3] = 0;
        linePos[4] = 2.1;
        linePos[5] = 0;
        linePos[6] = Math.max(-4, Math.min(4, diDist));
        linePos[7] = 1.5 + 0.6 * mag;
        linePos[8] = 0;
        lineGeo.setDrawRange(0, 3);
        lineGeo.attributes.position.needsUpdate = true;

        const polAngle = (numParam(params, 'angleDeg', 45) * Math.PI) / 180;
        const i0 = numParam(params, 'inputIntensity', 100);
        const transmitted = Math.pow(Math.cos(polAngle), 2);
        opticBlock.rotation.z = polAngle;

        const airMass = numParam(params, 'atmDepth', 1.5);
        const spectrumBins =
          kernel === 'rayleigh'
            ? Array.from({ length: 14 }, (_, idx) => {
                const wl = 400 + idx * 22;
                const scat = Math.pow(450 / wl, 4) * 100 * numParam(params, 'particleSize', 1.0);
                const [cr, cg, cb] = wavelengthNmToRgb(wl);
                return {
                  x: wl,
                  y: Number(Math.min(120, scat).toFixed(1)),
                  color: `rgb(${Math.round(cr * 255)},${Math.round(cg * 255)},${Math.round(cb * 255)})`,
                };
              })
            : undefined;

        if (kernel === 'rayleigh') {
          for (let i = 0; i < beadCount; i++) {
            dummy.position.set(
              Math.sin(i * 1.7 + time * 0.5) * 2.2,
              1.4 + Math.cos(i * 2.3 + time * 0.4) * 0.9,
              Math.sin(i * 3.1) * 1.4,
            );
            dummy.scale.setScalar(0.8);
            dummy.updateMatrix();
            beads.setMatrixAt(i, dummy.matrix);
          }
          beads.instanceMatrix.needsUpdate = true;
        }

        return {
          time,
          metrics: {
            time,
            imageDist: diDist,
            magnification: mag,
            diopter: 1 / Math.max(0.1, Math.abs(f)),
            transmittedPct: transmitted * 100,
            intensity: i0 * transmitted,
            blueRatio: Math.pow(650 / 450, 4),
            transmittedRed: Math.exp(-0.18 * airMass) * 100,
          },
          chartPoint: {
            x: time,
            y: kernel === 'polarization' ? transmitted * 100 : diDist,
          },
          spectrumBins,
          verified: true,
        };
      }

      // Waves & Acoustics: waveString, doppler, beats, resonanceTube, acousticLevitation
      beads.visible = true;
      rayMat.color.setHex(p.primary);
      const freq = numParam(params, 'frequency', numParam(params, 'f1', 3.0));
      const amp = numParam(params, 'amplitude', 0.55);
      const harmonic = numParam(params, 'harmonic', 3);
      const waveMode = Math.round(numParam(params, 'waveMode', 0));
      const f1 = numParam(params, 'f1', 8.0);
      const f2 = numParam(params, 'f2', 9.2);
      const vs = numParam(params, 'sourceSpeed', 140);
      const vSound = numParam(params, 'soundSpeed', 343);
      const fSrc = numParam(params, 'sourceFreq', 340);

      for (let i = 0; i < beadCount; i++) {
        const u = i / (beadCount - 1);
        const xBase = -3.2 + u * 6.4;
        let x = xBase;
        let y = 1.5;

        if (kernel === 'waveString' && numParam(params, 'harmonic', 0) > 0) {
          y = 1.5 + amp * Math.sin(harmonic * Math.PI * u) * Math.cos(time * harmonic * 3.5);
        } else if (kernel === 'waveString' && waveMode === 1) {
          x = xBase + amp * 0.28 * Math.sin(u * 16 - time * freq * 3);
        } else if (kernel === 'beats') {
          y =
            1.5 +
            0.45 *
              (Math.sin(2 * Math.PI * f1 * 0.3 * (time - u)) +
                Math.sin(2 * Math.PI * f2 * 0.3 * (time - u)));
        } else if (kernel === 'acousticLevitation') {
          const nodeIdx = i % 5;
          y = 0.6 + nodeIdx * 0.55 + Math.sin(time * 8 + i) * 0.03;
          x = ((i % 7) - 3) * 0.45;
        } else {
          y = 1.5 + amp * Math.sin(u * 12 - time * freq * 3.2);
        }

        linePos[i * 3] = x;
        linePos[i * 3 + 1] = y;
        linePos[i * 3 + 2] = 0;

        dummy.position.set(x, y, 0);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        beads.setMatrixAt(i, dummy.matrix);
      }
      lineGeo.setDrawRange(0, beadCount);
      lineGeo.attributes.position.needsUpdate = true;
      beads.instanceMatrix.needsUpdate = true;

      const tension = numParam(params, 'tension', 80);
      const waveSpeed = Math.sqrt(tension * 18);
      const observedFreq = fSrc * (vSound / Math.max(15, vSound - vs * Math.cos(time * 0.7)));
      const tubeL = numParam(params, 'tubeLength', 0.85);
      const closed = Math.round(numParam(params, 'closedEnd', 1)) === 1;
      const resFreq = closed
        ? ((2 * harmonic - 1) * 343) / (4 * tubeL)
        : (harmonic * 343) / (2 * tubeL);
      const sumAmp = Math.sin(2 * Math.PI * f1 * time) + Math.sin(2 * Math.PI * f2 * time);

      return {
        time,
        metrics: {
          time,
          waveSpeed,
          wavelength: waveSpeed / Math.max(0.5, freq),
          midDisp: amp * Math.sin(time * freq * 3),
          harmonicN: harmonic,
          observedFreq,
          machNumber: vs / vSound,
          beatFreq: Math.abs(f1 - f2),
          sumAmp,
          resFreq,
          pressureAmp: Math.abs(Math.sin(time * 4) * 45) + 12,
          measuredV: 331.3 + 0.606 * numParam(params, 'airTemp', 20),
          trapForce: numParam(params, 'spl', 1.2) * 18.5,
          nodeSpacing: (343 / (numParam(params, 'frequencyKhz', 40) * 1000)) * 500,
        },
        chartPoint: {
          x: time,
          y:
            kernel === 'doppler'
              ? observedFreq
              : kernel === 'beats'
                ? sumAmp
                : kernel === 'resonanceTube'
                  ? resFreq
                  : amp * Math.sin(time * freq * 3),
        },
        verified: true,
      };
    },
    updateTheme(isLight) {
      const p = getThemePalette(isLight);
      rayMat.color.setHex(p.primary);
      raySecondaryMat.color.setHex(p.secondary);
      glassMat.color.setHex(p.primary);
      syncMaterialTheme(beadMat, isLight, 'mass', 0.3);
    },
  };
}
