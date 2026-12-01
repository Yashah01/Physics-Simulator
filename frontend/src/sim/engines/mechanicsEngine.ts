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

export function createMechanicsController(
  kernel: SimKernel,
  initialParams: SimulationParams,
  initialLight: boolean,
): SimController {
  const group = new THREE.Group();
  const pal = getThemePalette(initialLight);

  if (kernel === 'pendulum' || kernel === 'foucault' || kernel === 'ballistic') {
    const pivotY = 3.2;
    const pivot = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 16, 16),
      makeGlowMaterial(initialLight, 'primary'),
    );
    pivot.position.set(0, pivotY, 0);
    group.add(pivot);

    const rodGeo = new THREE.CylinderGeometry(0.03, 0.03, 1, 12);
    rodGeo.translate(0, -0.5, 0);
    const rodMat = new THREE.MeshStandardMaterial({
      color: pal.neutral,
      metalness: 0.6,
      roughness: 0.35,
    });
    const rod = new THREE.Mesh(rodGeo, rodMat);
    rod.position.set(0, pivotY, 0);
    group.add(rod);

    const bobMat = makeMassMaterial(initialLight);
    const bob = new THREE.Mesh(new THREE.SphereGeometry(0.32, 24, 24), bobMat);
    bob.castShadow = true;
    group.add(bob);

    const bulletMat = makeGlowMaterial(initialLight, 'secondary');
    const bullet = new THREE.Mesh(new THREE.SphereGeometry(0.12, 16, 16), bulletMat);
    bullet.visible = kernel === 'ballistic';
    group.add(bullet);

    const velArrow = createVectorArrow(pal.primary);
    const forceArrow = createVectorArrow(pal.secondary);
    group.add(velArrow, forceArrow);

    const trail = createTrailBuffer(180, pal.primary);
    group.add(trail.line);

    let time = 0;
    let theta = (numParam(initialParams, 'initialAngle', 32) * Math.PI) / 180;
    let omega = 0;
    let foucaultAzimuth = 0;
    let bulletFired = false;
    let bulletX = -4.2;

    if (kernel === 'ballistic') {
      theta = 0;
      omega = 0;
    }

    const draggables = [
      {
        mesh: bob,
        mass: numParam(initialParams, 'mass', 5),
        isSoft: false,
        onDragOffset: (worldPos: THREE.Vector3) => {
          const L = numParam(initialParams, 'length', 2.2);
          const dx = worldPos.x;
          const dy = pivotY - worldPos.y;
          theta = Math.max(-1.45, Math.min(1.45, Math.atan2(dx, Math.max(0.2, dy))));
          omega = 0;
          bob.position.set(Math.sin(theta) * L, pivotY - Math.cos(theta) * L, 0);
        },
      },
    ];

    return {
      group,
      draggables,
      step(dt, params, isLight): SimulationTelemetry {
        const p = getThemePalette(isLight);
        const L = numParam(params, 'length', 2.2);
        const m = numParam(
          params,
          'mass',
          kernel === 'ballistic' ? numParam(params, 'blockMass', 4) : 5,
        );
        const g = numParam(params, 'gravity', 9.81);
        const ideal = boolParam(params, 'absoluteZero', true);
        const damping = ideal ? 0 : numParam(params, 'damping', 0.05);
        const showVectors = boolParam(params, 'showVectors', true);
        const showTrails = boolParam(params, 'showTrails', true);

        draggables[0].mass = m;
        time += dt;

        if (kernel === 'ballistic') {
          const bm = numParam(params, 'bulletMass', 0.25);
          const bs = numParam(params, 'bulletSpeed', 35);
          const M = numParam(params, 'blockMass', 4);
          if (!bulletFired) {
            bulletX += Math.min(18, bs * 0.3) * dt;
            bullet.position.set(bulletX, pivotY - L, 0);
            if (bulletX >= 0) {
              bulletFired = true;
              bullet.visible = false;
              const capturedV = (bm * bs) / (bm + M);
              omega = capturedV / L;
            }
          }
        }

        // RK4 integration step for accurate pendulum conservation
        const deriv = (th: number, om: number): [number, number] => [
          om,
          -(g / L) * Math.sin(th) - damping * om,
        ];
        const [k1t, k1o] = deriv(theta, omega);
        const [k2t, k2o] = deriv(theta + 0.5 * dt * k1t, omega + 0.5 * dt * k1o);
        const [k3t, k3o] = deriv(theta + 0.5 * dt * k2t, omega + 0.5 * dt * k2o);
        const [k4t, k4o] = deriv(theta + dt * k3t, omega + dt * k3o);
        theta += (dt / 6) * (k1t + 2 * k2t + 2 * k3t + k4t);
        omega += (dt / 6) * (k1o + 2 * k2o + 2 * k3o + k4o);

        if (kernel === 'foucault') {
          const lat = (numParam(params, 'latitude', 48) * Math.PI) / 180;
          const warp = numParam(params, 'timeWarp', 15);
          foucaultAzimuth += -0.028 * warp * Math.sin(lat) * dt;
        }

        const scaleR = Math.min(2.6, Math.max(0.9, L * 0.75));
        const planarX = Math.sin(theta) * scaleR;
        const y = pivotY - Math.cos(theta) * scaleR;
        const x = planarX * Math.cos(foucaultAzimuth);
        const z = planarX * Math.sin(foucaultAzimuth);

        bob.position.set(x, y, z);
        const radiusScale = 0.75 + Math.cbrt(m) * 0.16;
        bob.scale.setScalar(radiusScale);

        rod.scale.set(1, scaleR, 1);
        rod.rotation.set(0, -foucaultAzimuth, theta);

        trail.push(bob.position, showTrails);

        const speed = omega * L;
        const vx = Math.cos(theta) * speed * Math.cos(foucaultAzimuth);
        const vy = Math.sin(theta) * speed;
        const vz = Math.cos(theta) * speed * Math.sin(foucaultAzimuth);
        updateVectorArrow(
          velArrow,
          bob.position,
          new THREE.Vector3(vx, vy, vz),
          0.35,
          p.primary,
          showVectors,
        );

        const gravRestore = -m * g * Math.sin(theta);
        updateVectorArrow(
          forceArrow,
          bob.position,
          new THREE.Vector3(
            Math.cos(theta) * gravRestore * 0.05 * Math.cos(foucaultAzimuth),
            Math.sin(theta) * gravRestore * 0.05,
            0,
          ),
          0.6,
          p.secondary,
          showVectors,
        );

        const period = 2 * Math.PI * Math.sqrt(L / g);
        const angleDeg = (theta * 180) / Math.PI;
        const height = L * (1 - Math.cos(theta));
        const energyTotal = 0.5 * m * speed * speed + m * g * height;

        const bm = numParam(params, 'bulletMass', 0.25);
        const bs = numParam(params, 'bulletSpeed', 35);
        const M = numParam(params, 'blockMass', 4);
        const capturedV = (bm * bs) / (bm + M);
        const maxAngleDeg =
          (Math.acos(Math.max(-1, 1 - (capturedV * capturedV) / (2 * g * L))) * 180) / Math.PI;

        const precessDeg = (foucaultAzimuth * 180) / Math.PI;
        const coriolisRate = -15.04 * Math.sin((numParam(params, 'latitude', 48) * Math.PI) / 180);

        return {
          time,
          metrics: {
            time,
            angleDeg,
            omega,
            period,
            energyTotal,
            precessAngleDeg: precessDeg,
            coriolisRate,
            swingDeg: angleDeg,
            maxAngleDeg,
            capturedSpeed: capturedV,
          },
          chartPoint: {
            x: time,
            y: kernel === 'foucault' ? precessDeg : angleDeg,
          },
          verified: period > 0,
        };
      },
      updateTheme(isLight) {
        const p = getThemePalette(isLight);
        syncMaterialTheme(pivot.material, isLight, 'primary');
        syncMaterialTheme(bobMat, isLight, 'mass', 0.28);
        syncMaterialTheme(bulletMat, isLight, 'secondary');
        rodMat.color.setHex(p.neutral);
        trail.setColor(p.primary);
      },
    };
  }

  if (kernel === 'projectile' || kernel === 'freefall') {
    const bodyMat = makeMassMaterial(initialLight);
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.28, 24, 24), bodyMat);
    body.castShadow = true;
    group.add(body);

    const velArrow = createVectorArrow(pal.primary);
    const forceArrow = createVectorArrow(pal.secondary);
    group.add(velArrow, forceArrow);

    const trail = createTrailBuffer(220, pal.primary);
    group.add(trail.line);

    let time = 0;
    let x = kernel === 'projectile' ? -4.5 : 0;
    let y = kernel === 'projectile' ? 0.3 : 4.2;
    let vx = 0;
    let vy = 0;
    let launched = false;

    const resetFlight = (params: SimulationParams) => {
      time = 0;
      trail.reset();
      if (kernel === 'projectile') {
        const v0 = numParam(params, 'v0', 22);
        const rad = (numParam(params, 'angle', 45) * Math.PI) / 180;
        x = -4.5;
        y = 0.3;
        vx = v0 * Math.cos(rad);
        vy = v0 * Math.sin(rad);
      } else {
        x = 0;
        y = 4.2;
        vx = 0;
        vy = 0;
      }
      launched = true;
    };

    resetFlight(initialParams);

    return {
      group,
      draggables: [
        {
          mesh: body,
          mass: numParam(initialParams, 'mass', 8),
          onDragOffset: (pos) => {
            x = Math.max(-5, Math.min(5, pos.x));
            y = Math.max(0.3, Math.min(5, pos.y));
            vx = 0;
            vy = 0;
            body.position.set(x, y, 0);
          },
        },
      ],
      step(dt, params, isLight): SimulationTelemetry {
        const p = getThemePalette(isLight);
        if (!launched) resetFlight(params);

        const g = numParam(params, 'gravity', 9.81);
        const ideal = boolParam(params, 'absoluteZero', true);
        const showVectors = boolParam(params, 'showVectors', true);
        const showTrails = boolParam(params, 'showTrails', true);

        const simScale = kernel === 'projectile' ? 0.16 : 0.22;
        let collisionIntensity = 0;

        if (kernel === 'projectile') {
          const dragK = ideal ? 0 : numParam(params, 'drag', 0);
          const spd = Math.hypot(vx, vy);
          const ax = -dragK * spd * vx;
          const ay = -g - dragK * spd * vy;
          vx += ax * dt;
          vy += ay * dt;
          x += vx * simScale * dt;
          y += vy * simScale * dt;

          if (y <= 0.28) {
            y = 0.28;
            collisionIntensity = Math.abs(vy);
            // Loop clean flight automatically after brief pause
            if (time > 0.3) {
              resetFlight(params);
            }
          }
        } else {
          const m = numParam(params, 'mass', 8);
          const area = numParam(params, 'area', 0.35);
          const rho = ideal ? 0 : numParam(params, 'airDensity', 1.225);
          const dragF = 0.5 * rho * vy * Math.abs(vy) * 0.47 * area;
          const ay = -g - dragF / m;
          vy += ay * dt;
          y += vy * simScale * dt;
          if (y <= 0.3) {
            collisionIntensity = Math.abs(vy);
            resetFlight(params);
          }
        }

        time += dt;
        body.position.set(x, y, 0);
        trail.push(body.position, showTrails);

        const speed = Math.hypot(vx, vy);
        updateVectorArrow(
          velArrow,
          body.position,
          new THREE.Vector3(vx, vy, 0),
          0.08,
          p.primary,
          showVectors,
        );
        updateVectorArrow(
          forceArrow,
          body.position,
          new THREE.Vector3(0, -g, 0),
          0.1,
          p.secondary,
          showVectors,
        );

        const m = numParam(params, 'mass', 8);
        const area = numParam(params, 'area', 0.35);
        const rho = numParam(params, 'airDensity', 1.225);
        const terminalV = rho > 0.01 ? Math.sqrt((2 * m * g) / (rho * 0.47 * area)) : 999;
        const dragForce = 0.5 * rho * vy * vy * 0.47 * area;
        const rangeX = (x + 4.5) / simScale;
        const heightY = (y - 0.3) / simScale;

        return {
          time,
          collisionIntensity,
          metrics: {
            time,
            rangeX,
            heightY,
            speed,
            velocity: Math.abs(vy),
            terminalV,
            dragForce,
          },
          chartPoint:
            kernel === 'projectile'
              ? { x: rangeX, y: Math.max(0, heightY) }
              : { x: time, y: Math.abs(vy) },
          verified: true,
        };
      },
      updateTheme(isLight) {
        const p = getThemePalette(isLight);
        syncMaterialTheme(bodyMat, isLight, 'mass', 0.28);
        trail.setColor(p.primary);
      },
    };
  }

  if (kernel === 'spring') {
    const wall = new THREE.Mesh(
      new THREE.BoxGeometry(0.25, 2.2, 1.4),
      new THREE.MeshStandardMaterial({ color: pal.neutral, metalness: 0.5, roughness: 0.5 }),
    );
    wall.position.set(-3.5, 1.2, 0);
    group.add(wall);

    const springPoints = 40;
    const springPositions = new Float32Array(springPoints * 3);
    const springGeo = new THREE.BufferGeometry();
    springGeo.setAttribute('position', new THREE.BufferAttribute(springPositions, 3));
    const springMat = new THREE.LineBasicMaterial({ color: pal.primary });
    const springLine = new THREE.Line(springGeo, springMat);
    group.add(springLine);

    const blockMat = makeMassMaterial(initialLight);
    const block = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.95, 0.95), blockMat);
    block.castShadow = true;
    group.add(block);

    const velArrow = createVectorArrow(pal.primary);
    const forceArrow = createVectorArrow(pal.secondary);
    group.add(velArrow, forceArrow);

    let time = 0;
    let x = numParam(initialParams, 'amplitude', 1.4);
    let v = 0;

    return {
      group,
      draggables: [
        {
          mesh: block,
          mass: numParam(initialParams, 'mass', 4),
          isSoft: true,
          onDragOffset: (pos) => {
            x = Math.max(-2.4, Math.min(2.8, pos.x));
            v = 0;
            block.position.set(x, 0.65, 0);
          },
        },
      ],
      step(dt, params, isLight): SimulationTelemetry {
        const p = getThemePalette(isLight);
        const k = numParam(params, 'k', 35);
        const m = numParam(params, 'mass', 4);
        const ideal = boolParam(params, 'absoluteZero', true);
        const c = ideal ? 0 : numParam(params, 'damping', 0);
        const driveAmp = numParam(params, 'driveAmp', 0);
        const driveFreq = numParam(params, 'driveFreq', 4.4);
        const showVectors = boolParam(params, 'showVectors', true);

        time += dt;
        const accel = (-k * x - c * v + driveAmp * Math.cos(driveFreq * time)) / m;
        v += accel * dt;
        x += v * dt;

        block.position.set(x, 0.65, 0);
        const sScale = 0.8 + Math.cbrt(m) * 0.14;
        block.scale.setScalar(sScale);

        const startX = -3.35;
        const endX = x - 0.48 * sScale;
        for (let i = 0; i < springPoints; i++) {
          const t = i / (springPoints - 1);
          const px = startX + (endX - startX) * t;
          const coil = i > 1 && i < springPoints - 2 ? Math.sin(t * Math.PI * 12) * 0.25 : 0;
          const py = 0.65 + coil;
          const pz = i > 1 && i < springPoints - 2 ? Math.cos(t * Math.PI * 12) * 0.25 : 0;
          springPositions[i * 3] = px;
          springPositions[i * 3 + 1] = py;
          springPositions[i * 3 + 2] = pz;
        }
        springGeo.attributes.position.needsUpdate = true;

        updateVectorArrow(
          velArrow,
          block.position,
          new THREE.Vector3(v, 0, 0),
          0.25,
          p.primary,
          showVectors,
        );
        updateVectorArrow(
          forceArrow,
          block.position,
          new THREE.Vector3(-k * x * 0.04, 0, 0),
          0.5,
          p.secondary,
          showVectors,
        );

        const omega0 = Math.sqrt(k / m);
        const period = (2 * Math.PI) / omega0;

        return {
          time,
          metrics: {
            time,
            displacement: x,
            velocity: v,
            restoringForce: -k * x,
            period,
            resonanceRatio: driveFreq / omega0,
          },
          chartPoint: { x: time, y: x },
          verified: true,
        };
      },
      updateTheme(isLight) {
        const p = getThemePalette(isLight);
        syncMaterialTheme(blockMat, isLight, 'mass', 0.28);
        springMat.color.setHex(p.primary);
      },
    };
  }

  if (kernel === 'collision1d' || kernel === 'collision2d') {
    const m1Mat = makeMassMaterial(initialLight);
    const m2Mat = makeGlowMaterial(initialLight, 'primary');
    const b1 = new THREE.Mesh(
      kernel === 'collision1d'
        ? new THREE.BoxGeometry(0.85, 0.65, 0.7)
        : new THREE.SphereGeometry(0.42, 24, 24),
      m1Mat,
    );
    const b2 = new THREE.Mesh(
      kernel === 'collision1d'
        ? new THREE.BoxGeometry(0.95, 0.72, 0.7)
        : new THREE.SphereGeometry(0.45, 24, 24),
      m2Mat,
    );
    b1.castShadow = true;
    b2.castShadow = true;
    group.add(b1, b2);

    const v1Arrow = createVectorArrow(pal.primary);
    const v2Arrow = createVectorArrow(pal.secondary);
    group.add(v1Arrow, v2Arrow);

    let time = 0;
    const p1 = new THREE.Vector3(-2.8, 0.5, 0);
    const p2 = new THREE.Vector3(
      2.4,
      0.5,
      kernel === 'collision2d' ? numParam(initialParams, 'impactParam', 0.55) : 0,
    );
    const v1 = new THREE.Vector3(numParam(initialParams, 'v1Init', 5.5), 0, 0);
    const v2 = new THREE.Vector3(numParam(initialParams, 'v2Init', -2.0), 0, 0);
    if (kernel === 'collision2d') {
      v1.set(numParam(initialParams, 'speed', 7) * 0.5, 0, 0);
      v2.set(0, 0, 0);
      p1.set(-3.2, 0.5, 0);
      p2.set(0.4, 0.5, numParam(initialParams, 'impactParam', 0.55));
    }

    return {
      group,
      draggables: [
        {
          mesh: b1,
          mass: numParam(initialParams, 'm1', 4),
          onDragOffset: (pos) => {
            p1.x = pos.x;
            p1.z = kernel === 'collision2d' ? pos.z : 0;
            b1.position.copy(p1);
          },
        },
        {
          mesh: b2,
          mass: numParam(initialParams, 'm2', 6),
          onDragOffset: (pos) => {
            p2.x = pos.x;
            p2.z = kernel === 'collision2d' ? pos.z : 0;
            b2.position.copy(p2);
          },
        },
      ],
      step(dt, params, isLight): SimulationTelemetry {
        const p = getThemePalette(isLight);
        const m1 = numParam(params, 'm1', 4);
        const m2 = numParam(params, 'm2', 6);
        const e = numParam(params, 'restitution', 1.0);
        const showVectors = boolParam(params, 'showVectors', true);

        time += dt;
        const speedScale = 0.45;
        p1.addScaledVector(v1, dt * speedScale);
        p2.addScaledVector(v2, dt * speedScale);

        const r1 = 0.45;
        const r2 = 0.45;
        const delta = p2.clone().sub(p1);
        const dist = delta.length();
        let collisionIntensity = 0;

        if (dist <= r1 + r2 && dist > 0.001) {
          const n = delta.clone().divideScalar(dist);
          const relVel = v1.clone().sub(v2);
          const velAlongN = relVel.dot(n);
          if (velAlongN > 0) {
            const j = (-(1 + e) * velAlongN) / (1 / m1 + 1 / m2);
            const impulse = n.clone().multiplyScalar(j);
            v1.sub(impulse.clone().divideScalar(m1));
            v2.add(impulse.clone().divideScalar(m2));
            collisionIntensity = Math.abs(velAlongN);
          }
          const overlap = r1 + r2 - dist;
          p1.addScaledVector(n, -overlap * 0.5);
          p2.addScaledVector(n, overlap * 0.5);
        }

        // Elastic wall bounce or clean reset loop when off track
        if (
          Math.abs(p1.x) > 4.6 ||
          Math.abs(p2.x) > 4.6 ||
          Math.abs(p1.z) > 4.2 ||
          Math.abs(p2.z) > 4.2
        ) {
          if (kernel === 'collision1d') {
            p1.set(-2.8, 0.5, 0);
            p2.set(2.4, 0.5, 0);
            v1.set(numParam(params, 'v1Init', 5.5), 0, 0);
            v2.set(numParam(params, 'v2Init', -2.0), 0, 0);
          } else {
            p1.set(-3.2, 0.5, 0);
            p2.set(0.4, 0.5, numParam(params, 'impactParam', 0.55));
            v1.set(numParam(params, 'speed', 7) * 0.55, 0, 0);
            v2.set(0, 0, 0);
          }
        }

        b1.position.copy(p1);
        b2.position.copy(p2);
        b1.scale.setScalar(0.8 + Math.cbrt(m1) * 0.14);
        b2.scale.setScalar(0.8 + Math.cbrt(m2) * 0.14);

        updateVectorArrow(v1Arrow, p1, v1, 0.25, p.primary, showVectors);
        updateVectorArrow(v2Arrow, p2, v2, 0.25, p.secondary, showVectors);

        const totalP = v1.clone().multiplyScalar(m1).add(v2.clone().multiplyScalar(m2));
        const ke = 0.5 * m1 * v1.lengthSq() + 0.5 * m2 * v2.lengthSq();
        const scatterAngle = (Math.atan2(v1.z, v1.x) * 180) / Math.PI;

        return {
          time,
          collisionIntensity,
          metrics: {
            time,
            totalMomentum: kernel === 'collision1d' ? totalP.x : totalP.length(),
            kineticEnergy: ke,
            v1: v1.x,
            scatterAngle,
          },
          chartPoint: {
            x: time,
            y: kernel === 'collision1d' ? totalP.x : ke,
          },
          verified: true,
        };
      },
      updateTheme(isLight) {
        syncMaterialTheme(m1Mat, isLight, 'mass', 0.28);
        syncMaterialTheme(m2Mat, isLight, 'primary', 0.45);
      },
    };
  }

  if (kernel === 'kepler' || kernel === 'gravitation') {
    const starMat = makeMassMaterial(initialLight);
    const star = new THREE.Mesh(new THREE.SphereGeometry(0.65, 28, 28), starMat);
    group.add(star);

    const planetMat = makeGlowMaterial(initialLight, 'primary');
    const planet = new THREE.Mesh(new THREE.SphereGeometry(0.28, 24, 24), planetMat);
    group.add(planet);

    const trail = createTrailBuffer(260, pal.primary);
    group.add(trail.line);

    const velArrow = createVectorArrow(pal.primary);
    const forceArrow = createVectorArrow(pal.secondary);
    group.add(velArrow, forceArrow);

    let time = 0;
    const pos = new THREE.Vector3(2.4, 0, 0);
    const vel = new THREE.Vector3(0, 0, 2.2);

    const initOrbit = (params: SimulationParams) => {
      time = 0;
      trail.reset();
      if (kernel === 'kepler') {
        const a = numParam(params, 'semiMajor', 1.8) * 1.4;
        const e = Math.min(0.85, numParam(params, 'eccentricity', 0.45));
        const M = numParam(params, 'starMass', 1.0);
        const launchRatio = numParam(params, 'launchRatio', 0);
        const mu = 9.0 * M;
        const rPeri = a * (1 - e);
        const vPeri =
          launchRatio > 0
            ? Math.sqrt((2 * mu) / rPeri) * (launchRatio / 1.0) * 0.72
            : Math.sqrt((mu * (1 + e)) / rPeri);
        pos.set(rPeri, 0.3, 0);
        vel.set(0, 0, vPeri);
      } else {
        const sep = numParam(params, 'separation', 3.2);
        pos.set(sep, 0.3, 0);
        vel.set(0, 0, 0.9);
      }
    };

    initOrbit(initialParams);

    return {
      group,
      draggables: [
        {
          mesh: planet,
          mass: 2,
          onDragOffset: (p) => {
            pos.set(p.x, 0.3, p.z);
            planet.position.copy(pos);
          },
        },
      ],
      step(dt, params, isLight): SimulationTelemetry {
        const p = getThemePalette(isLight);
        const M =
          kernel === 'kepler'
            ? numParam(params, 'starMass', 1.0)
            : (numParam(params, 'm1', 20) + numParam(params, 'm2', 8)) * 0.06;
        const mu = 9.0 * M;
        const showVectors = boolParam(params, 'showVectors', true);
        const showTrails = boolParam(params, 'showTrails', true);

        time += dt;
        const substeps = 4;
        const h = dt / substeps;
        for (let s = 0; s < substeps; s++) {
          const rVec = new THREE.Vector3(pos.x, 0, pos.z);
          const r = Math.max(0.55, rVec.length());
          const accel = rVec.multiplyScalar(-mu / (r * r * r));
          vel.addScaledVector(accel, h);
          pos.addScaledVector(vel, h);
        }

        if (pos.length() > 14 || pos.length() < 0.55) {
          initOrbit(params);
        }

        planet.position.copy(pos);
        trail.push(pos, showTrails);

        const rDist = Math.hypot(pos.x, pos.z);
        const speed = vel.length() * 14;
        const forceMag = (mu * 12) / (rDist * rDist);
        const arealRate = Math.abs(pos.x * vel.z - pos.z * vel.x) * 0.5;

        updateVectorArrow(velArrow, pos, vel, 0.35, p.primary, showVectors);
        updateVectorArrow(
          forceArrow,
          pos,
          new THREE.Vector3(-pos.x, 0, -pos.z),
          0.35,
          p.secondary,
          showVectors,
        );

        return {
          time,
          metrics: {
            time,
            radius: rDist,
            speed,
            arealRate,
            force: forceMag,
            distance: rDist,
            potentialU: -mu / rDist,
            escapeRatio: vel.length() / Math.sqrt((2 * mu) / rDist),
          },
          chartPoint: {
            x: time,
            y:
              kernel === 'gravitation'
                ? forceMag
                : numParam(params, 'launchRatio', 0) > 0
                  ? rDist
                  : speed,
          },
          verified: true,
        };
      },
      updateTheme(isLight) {
        const p = getThemePalette(isLight);
        syncMaterialTheme(starMat, isLight, 'mass', 0.45);
        syncMaterialTheme(planetMat, isLight, 'primary');
        trail.setColor(p.primary);
      },
    };
  }

  // Unified Parametric Mechanics Kernel covering:
  // incline, circular, torque, inertia, angularMomentum, atwood, gyroscope, centerOfMass, rollingVsSliding
  const primaryMat = makeGlowMaterial(initialLight, 'primary');
  const massMat = makeMassMaterial(initialLight);
  const secondaryMat = makeGlowMaterial(initialLight, 'secondary');

  const mainMesh = new THREE.Mesh(
    kernel === 'circular' || kernel === 'rollingVsSliding'
      ? new THREE.SphereGeometry(0.42, 24, 24)
      : kernel === 'inertia' || kernel === 'gyroscope'
        ? new THREE.CylinderGeometry(0.9, 0.9, 0.25, 28)
        : new THREE.BoxGeometry(1.1, 0.7, 0.8),
    massMat,
  );
  mainMesh.castShadow = true;
  group.add(mainMesh);

  const auxMesh = new THREE.Mesh(new THREE.SphereGeometry(0.32, 20, 20), primaryMat);
  const auxMesh2 = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.65, 0.65), secondaryMat);
  group.add(auxMesh, auxMesh2);

  // Support ramp / lever beam / pulley frame
  const beamMat = new THREE.MeshStandardMaterial({
    color: pal.neutral,
    metalness: 0.45,
    roughness: 0.5,
  });
  const beam = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.14, 1.2), beamMat);
  group.add(beam);

  const velArrow = createVectorArrow(pal.primary);
  const forceArrow = createVectorArrow(pal.secondary);
  group.add(velArrow, forceArrow);

  let time = 0;
  let angle = 0;
  let slideS = -2.2;
  let slideV = 0;

  return {
    group,
    draggables: [
      {
        mesh: mainMesh,
        mass: numParam(initialParams, 'mass', 5),
        onDragOffset: (pos) => {
          mainMesh.position.copy(pos);
        },
      },
    ],
    step(dt, params, isLight): SimulationTelemetry {
      const p = getThemePalette(isLight);
      const showVectors = boolParam(params, 'showVectors', true);
      time += dt;

      if (kernel === 'incline' || kernel === 'rollingVsSliding') {
        const thetaDeg = numParam(params, 'angle', 25);
        const rad = (thetaDeg * Math.PI) / 180;
        const mu = kernel === 'rollingVsSliding' ? 0 : numParam(params, 'mu', 0.35);
        const g = numParam(params, 'gravity', 9.81);
        const m = numParam(params, 'mass', 6);

        beam.visible = true;
        beam.position.set(0, 1.3, 0);
        beam.rotation.set(0, 0, -rad);

        const netA = Math.max(0, g * (Math.sin(rad) - mu * Math.cos(rad)));
        slideV += netA * 0.45 * dt;
        slideS += slideV * dt;
        if (slideS > 2.4) {
          slideS = -2.3;
          slideV = 0;
        }

        const bx = slideS * Math.cos(rad);
        const by = 1.3 - slideS * Math.sin(rad) + 0.42;
        mainMesh.position.set(bx, by, kernel === 'rollingVsSliding' ? -0.4 : 0);
        mainMesh.rotation.z -= slideV * dt * 1.8;

        auxMesh.visible = kernel === 'rollingVsSliding';
        auxMesh2.visible = kernel === 'rollingVsSliding';
        if (kernel === 'rollingVsSliding') {
          const diskS = -2.3 + (slideS + 2.3) * 0.66;
          const ringS = -2.3 + (slideS + 2.3) * 0.5;
          auxMesh.position.set(diskS * Math.cos(rad), 1.3 - diskS * Math.sin(rad) + 0.4, 0.35);
          auxMesh2.position.set(ringS * Math.cos(rad), 1.3 - ringS * Math.sin(rad) + 0.4, 0.75);
        }

        const frictionF = mu * m * g * Math.cos(rad);
        const normalF = m * g * Math.cos(rad);
        updateVectorArrow(
          velArrow,
          mainMesh.position,
          new THREE.Vector3(Math.cos(rad), -Math.sin(rad), 0).multiplyScalar(Math.max(0.4, slideV)),
          0.3,
          p.primary,
          showVectors,
        );
        updateVectorArrow(
          forceArrow,
          mainMesh.position,
          new THREE.Vector3(-Math.cos(rad) * frictionF * 0.05, Math.sin(rad) * frictionF * 0.05, 0),
          0.6,
          p.secondary,
          showVectors,
        );

        return {
          time,
          metrics: {
            time,
            acceleration: netA,
            frictionForce: frictionF,
            normalForce: normalF,
            sliderSpeed: slideV,
            diskSpeed: slideV * 0.816,
            ringSpeed: slideV * 0.707,
          },
          chartPoint: { x: time, y: kernel === 'incline' ? netA : slideV * 0.816 },
          verified: true,
        };
      }

      if (
        kernel === 'circular' ||
        kernel === 'angularMomentum' ||
        kernel === 'inertia' ||
        kernel === 'gyroscope'
      ) {
        beam.visible = false;
        const m = numParam(params, 'mass', 2.5);
        const r = numParam(params, 'radius', numParam(params, 'armRadius', 1.8));
        let omega = numParam(params, 'omega', 2.5);

        if (kernel === 'angularMomentum') {
          const L = numParam(params, 'initialL', 12);
          const I = 0.6 + 2 * m * r * r;
          omega = L / I;
          angle += omega * dt;
          mainMesh.position.set(0, 1.0, 0);
          mainMesh.rotation.y = angle;
          auxMesh.visible = true;
          auxMesh2.visible = true;
          auxMesh.position.set(Math.cos(angle) * r, 1.0, Math.sin(angle) * r);
          auxMesh2.position.set(-Math.cos(angle) * r, 1.0, -Math.sin(angle) * r);
          updateVectorArrow(
            velArrow,
            auxMesh.position,
            new THREE.Vector3(-Math.sin(angle), 0, Math.cos(angle)).multiplyScalar(omega * r),
            0.25,
            p.primary,
            showVectors,
          );
          return {
            time,
            metrics: {
              time,
              angularMom: L,
              omega,
              rotEnergy: 0.5 * L * omega,
            },
            chartPoint: { x: time, y: omega },
            verified: true,
          };
        }

        if (kernel === 'gyroscope') {
          const spin = numParam(params, 'spinRate', 25);
          const arm = numParam(params, 'leverArm', 1.2);
          const I = 0.5 * m * 0.8 * 0.8;
          const precession = (m * 9.81 * arm) / Math.max(1, I * spin);
          angle += precession * dt;
          mainMesh.position.set(Math.cos(angle) * arm, 1.3, Math.sin(angle) * arm);
          mainMesh.rotation.set(Math.PI / 2, angle, time * spin * 0.3);
          auxMesh.visible = true;
          auxMesh.position.set(0, 1.3, 0);
          auxMesh2.visible = false;
          updateVectorArrow(
            velArrow,
            mainMesh.position,
            new THREE.Vector3(0, 1, 0),
            1.4,
            p.primary,
            showVectors,
          );
          return {
            time,
            metrics: {
              time,
              precessionRate: precession,
              spinMom: I * spin,
              nutationDeg: 90 - Math.min(25, precession * 6),
            },
            chartPoint: { x: time, y: precession },
            verified: true,
          };
        }

        if (kernel === 'inertia') {
          const shape = Math.round(numParam(params, 'shapeIndex', 2));
          const rad = numParam(params, 'radius', 1.0);
          const tau = numParam(params, 'appliedTorque', 4);
          const factor = shape === 1 ? 0.4 : shape === 2 ? 0.5 : 1.0;
          const I = factor * m * rad * rad;
          const alpha = tau / I;
          const angV = Math.min(18, alpha * (time % 6));
          angle += angV * dt;
          mainMesh.position.set(0, 1.2, 0);
          mainMesh.rotation.y = angle;
          auxMesh.visible = false;
          auxMesh2.visible = false;
          return {
            time,
            metrics: {
              time,
              inertia: I,
              alpha,
              rotEnergy: 0.5 * I * angV * angV,
            },
            chartPoint: { x: time, y: 0.5 * I * angV * angV },
            verified: true,
          };
        }

        // Circular motion
        angle += omega * dt;
        mainMesh.position.set(Math.cos(angle) * r, 0.7, Math.sin(angle) * r);
        auxMesh.visible = true;
        auxMesh.position.set(0, 0.7, 0);
        auxMesh2.visible = false;
        const speed = omega * r;
        const fc = (m * speed * speed) / r;
        updateVectorArrow(
          velArrow,
          mainMesh.position,
          new THREE.Vector3(-Math.sin(angle), 0, Math.cos(angle)).multiplyScalar(speed),
          0.25,
          p.primary,
          showVectors,
        );
        updateVectorArrow(
          forceArrow,
          mainMesh.position,
          new THREE.Vector3(-Math.cos(angle), 0, -Math.sin(angle)).multiplyScalar(fc * 0.1),
          0.3,
          p.secondary,
          showVectors,
        );
        return {
          time,
          metrics: { time, centripetalForce: fc, centripetalAccel: (speed * speed) / r, speed },
          chartPoint: { x: time, y: fc },
          verified: true,
        };
      }

      if (kernel === 'torque' || kernel === 'centerOfMass') {
        const m1 = numParam(params, 'leftMass', numParam(params, 'm1', 6));
        const r1 = numParam(params, 'leftDist', numParam(params, 'spread', 2.0));
        const m2 = numParam(params, 'rightMass', numParam(params, 'm2', 4));
        const r2 = numParam(params, 'rightDist', numParam(params, 'spread', 2.0));

        if (kernel === 'torque') {
          const netTau = m1 * 9.81 * r1 - m2 * 9.81 * r2;
          const tilt = Math.max(-0.4, Math.min(0.4, netTau * 0.008));
          beam.visible = true;
          beam.position.set(0, 1.4, 0);
          beam.rotation.set(0, 0, tilt);
          mainMesh.visible = false;
          auxMesh.visible = true;
          auxMesh2.visible = true;
          auxMesh.position.set(-r1 * Math.cos(tilt), 1.7 - r1 * Math.sin(tilt), 0);
          auxMesh2.position.set(r2 * Math.cos(tilt), 1.7 + r2 * Math.sin(tilt), 0);
          return {
            time,
            metrics: {
              time,
              netTorque: netTau,
              tiltDeg: (tilt * 180) / Math.PI,
              alpha: netTau * 0.05,
            },
            chartPoint: { x: time, y: (tilt * 180) / Math.PI },
            verified: true,
          };
        }

        // Center of Mass
        beam.visible = false;
        const m3 = numParam(params, 'm3', 3);
        const sp = numParam(params, 'spread', 1.5);
        const p1 = new THREE.Vector3(-sp, 0.8 + 0.3 * Math.sin(time), -0.6);
        const p2 = new THREE.Vector3(sp, 0.8 + 0.3 * Math.cos(time), 0.7);
        const p3 = new THREE.Vector3(0.2 * Math.sin(time * 0.7), 1.8, -0.4);
        const totM = m1 + m2 + m3;
        const cm = new THREE.Vector3()
          .addScaledVector(p1, m1)
          .addScaledVector(p2, m2)
          .addScaledVector(p3, m3)
          .divideScalar(totM);
        mainMesh.position.copy(cm);
        auxMesh.position.copy(p1);
        auxMesh2.position.copy(p2);
        return {
          time,
          metrics: { time, cmX: cm.x, cmY: cm.y, totalMass: totM },
          chartPoint: { x: time, y: cm.x },
          verified: true,
        };
      }

      // Atwood Machine
      beam.visible = true;
      beam.position.set(0, 3.2, 0);
      beam.scale.set(0.35, 1, 1);
      const m1 = numParam(params, 'm1', 4);
      const m2 = numParam(params, 'm2', 6);
      const g = numParam(params, 'gravity', 9.81);
      const a = (g * (m2 - m1)) / (m1 + m2);
      const tension = (2 * m1 * m2 * g) / (m1 + m2);
      slideV += a * 0.25 * dt;
      slideS += slideV * dt;
      if (Math.abs(slideS) > 1.3) {
        slideS = 0;
        slideV = 0;
      }
      mainMesh.visible = false;
      auxMesh.visible = true;
      auxMesh2.visible = true;
      auxMesh.position.set(-1.0, 1.8 + slideS, 0);
      auxMesh2.position.set(1.0, 1.8 - slideS, 0);

      return {
        time,
        metrics: { time, acceleration: a, tension, velocity: Math.abs(slideV) },
        chartPoint: { x: time, y: slideV },
        verified: true,
      };
    },
    updateTheme(isLight) {
      const p = getThemePalette(isLight);
      syncMaterialTheme(massMat, isLight, 'mass', 0.28);
      syncMaterialTheme(primaryMat, isLight, 'primary');
      syncMaterialTheme(secondaryMat, isLight, 'secondary');
      beamMat.color.setHex(p.neutral);
    },
  };
}
