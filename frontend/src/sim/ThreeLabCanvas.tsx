import React, { useEffect, useImperativeHandle, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { useLabTheme } from '../context/ThemeContext';
import type {
  ExperimentBlueprint,
  SimulationParams,
  SimulationTelemetry,
} from '../types/experiment';
import { sensoryEngine } from '../utils/sensoryEngine';
import { createSimulationController } from './engines/registry';
import type { DraggableBody, SimController } from './engines/types';

export interface ThreeLabCanvasHandle {
  captureSnapshotDataUrl: () => string | null;
}

interface ThreeLabCanvasProps {
  experiment: ExperimentBlueprint;
  params: SimulationParams;
  isPlaying: boolean;
  resetToken: number;
  onTelemetry: (telemetry: SimulationTelemetry) => void;
}

export const ThreeLabCanvas = React.forwardRef<ThreeLabCanvasHandle, ThreeLabCanvasProps>(
  ({ experiment, params, isPlaying, resetToken, onTelemetry }, ref) => {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
    const { isLight } = useLabTheme();

    const paramsRef = useRef(params);
    const isPlayingRef = useRef(isPlaying);
    const isLightRef = useRef(isLight);
    const onTelemetryRef = useRef(onTelemetry);

    paramsRef.current = params;
    isPlayingRef.current = isPlaying;
    isLightRef.current = isLight;
    onTelemetryRef.current = onTelemetry;

    const [cursorMode, setCursorMode] = useState<'default' | 'rigid' | 'soft'>('default');

    const sceneStateRef = useRef<{
      scene: THREE.Scene;
      ambient: THREE.AmbientLight;
      dirLight: THREE.DirectionalLight;
      bloomPass: UnrealBloomPass;
      grid: THREE.GridHelper | null;
      controller: SimController | null;
      targetBg: THREE.Color;
      bgFramesRemaining: number;
    } | null>(null);

    useImperativeHandle(ref, () => ({
      captureSnapshotDataUrl: () => {
        const renderer = rendererRef.current;
        if (!renderer) return null;
        return renderer.domElement.toDataURL('image/png');
      },
    }));

    // Initialize WebGLRenderer, OrbitControls, UnrealBloomPass, GridHelper, and Spring-Damper Pointer Raycaster
    useEffect(() => {
      const container = containerRef.current;
      if (!container) return;

      const width = container.clientWidth || 800;
      const height = container.clientHeight || 520;

      const scene = new THREE.Scene();
      const initBg = new THREE.Color(isLightRef.current ? 0xf8f9fa : 0x0b0f19);
      scene.background = initBg.clone();

      const camera = new THREE.PerspectiveCamera(48, width / height, 0.1, 100);
      camera.position.set(0, 3.1, 7.6);

      const renderer = new THREE.WebGLRenderer({
        antialias: true,
        preserveDrawingBuffer: true,
        powerPreference: 'high-performance',
      });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.setSize(width, height);
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      container.innerHTML = '';
      container.appendChild(renderer.domElement);
      rendererRef.current = renderer;

      const ambient = new THREE.AmbientLight(0xffffff, isLightRef.current ? 0.95 : 0.25);
      scene.add(ambient);

      const dirLight = new THREE.DirectionalLight(0xffffff, isLightRef.current ? 1.35 : 0.75);
      dirLight.position.set(5, 9, 6);
      dirLight.castShadow = true;
      dirLight.shadow.mapSize.set(1024, 1024);
      scene.add(dirLight);

      // Subtle floor plane to catch crisp directional shadows in Clinical Lab (Light Mode)
      const shadowPlane = new THREE.Mesh(
        new THREE.PlaneGeometry(20, 20),
        new THREE.ShadowMaterial({ opacity: 0.18 }),
      );
      shadowPlane.rotation.x = -Math.PI / 2;
      shadowPlane.position.y = -0.01;
      shadowPlane.receiveShadow = true;
      scene.add(shadowPlane);

      const gridColor = isLightRef.current ? 0xcbd5e1 : 0x3b475a;
      const grid = new THREE.GridHelper(14, 28, gridColor, gridColor);
      scene.add(grid);

      const composer = new EffectComposer(renderer);
      const renderPass = new RenderPass(scene, camera);
      composer.addPass(renderPass);

      const bloomPass = new UnrealBloomPass(
        new THREE.Vector2(width, height),
        isLightRef.current ? 0 : 0.55,
        0.38,
        0.22,
      );
      composer.addPass(bloomPass);

      const controls = new OrbitControls(camera, renderer.domElement);
      controls.enableDamping = true;
      controls.dampingFactor = 0.06;
      controls.target.set(0, 1.4, 0);

      sceneStateRef.current = {
        scene,
        ambient,
        dirLight,
        bloomPass,
        grid,
        controller: null,
        targetBg: initBg,
        bgFramesRemaining: 0,
      };

      // Spring-Damper 3D Interaction Physics State
      const raycaster = new THREE.Raycaster();
      const pointerNdc = new THREE.Vector2();
      const dragPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
      const cursorTarget = new THREE.Vector3();
      const springPos = new THREE.Vector3();
      const springVel = new THREE.Vector3();
      let activeDrag: DraggableBody | null = null;

      const updatePointer = (ev: PointerEvent) => {
        const rect = renderer.domElement.getBoundingClientRect();
        pointerNdc.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
        pointerNdc.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      };

      const onPointerDown = (ev: PointerEvent) => {
        const ctrl = sceneStateRef.current?.controller;
        if (!ctrl || ctrl.draggables.length === 0) return;
        updatePointer(ev);
        raycaster.setFromCamera(pointerNdc, camera);
        const meshes = ctrl.draggables.map((d) => d.mesh);
        const hits = raycaster.intersectObjects(meshes, false);
        if (hits.length > 0) {
          const matched = ctrl.draggables.find((d) => d.mesh === hits[0].object);
          if (matched) {
            activeDrag = matched;
            controls.enabled = false;
            springPos.copy(matched.mesh.position);
            springVel.set(0, 0, 0);
            dragPlane.setFromNormalAndCoplanarPoint(
              camera.getWorldDirection(new THREE.Vector3()).negate(),
              springPos,
            );
            cursorTarget.copy(springPos);
            setCursorMode(matched.isSoft ? 'soft' : 'rigid');
            sensoryEngine.playButtonClick();
          }
        }
      };

      const onPointerMove = (ev: PointerEvent) => {
        updatePointer(ev);
        if (activeDrag) {
          raycaster.setFromCamera(pointerNdc, camera);
          raycaster.ray.intersectPlane(dragPlane, cursorTarget);
          sensoryEngine.pulseFrictionDrag();
          return;
        }
        const ctrl = sceneStateRef.current?.controller;
        if (!ctrl || ctrl.draggables.length === 0) {
          setCursorMode('default');
          return;
        }
        raycaster.setFromCamera(pointerNdc, camera);
        const hits = raycaster.intersectObjects(
          ctrl.draggables.map((d) => d.mesh),
          false,
        );
        if (hits.length > 0) {
          const matched = ctrl.draggables.find((d) => d.mesh === hits[0].object);
          setCursorMode(matched?.isSoft ? 'soft' : 'rigid');
        } else {
          setCursorMode('default');
        }
      };

      const onPointerUp = () => {
        if (activeDrag) {
          activeDrag = null;
          controls.enabled = true;
          setCursorMode('default');
        }
      };

      renderer.domElement.addEventListener('pointerdown', onPointerDown);
      window.addEventListener('pointermove', onPointerMove);
      window.addEventListener('pointerup', onPointerUp);

      const handleResize = () => {
        const w = container.clientWidth || 800;
        const h = container.clientHeight || 520;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        composer.setSize(w, h);
      };
      const resizeObserver = new ResizeObserver(handleResize);
      resizeObserver.observe(container);

      let frameId = 0;
      let lastTime = performance.now();
      let telemetryThrottle = 0;

      const animate = (now: number) => {
        frameId = requestAnimationFrame(animate);
        const dt = Math.min(0.033, Math.max(0.004, (now - lastTime) / 1000));
        lastTime = now;

        const st = sceneStateRef.current;
        if (!st) return;

        // Smooth 15-frame background color interpolation on theme switch
        if (st.bgFramesRemaining > 0 && st.scene.background instanceof THREE.Color) {
          st.scene.background.lerp(st.targetBg, 1 / st.bgFramesRemaining);
          st.bgFramesRemaining -= 1;
        }

        // Mass-weighted spring-damper drag physics ("The Rubber Band Effect")
        if (activeDrag) {
          const kSpring = 140;
          const damping = 16;
          const mass = Math.max(0.8, activeDrag.mass);
          const displacement = cursorTarget.clone().sub(springPos);
          const accel = displacement
            .multiplyScalar(kSpring)
            .addScaledVector(springVel, -damping)
            .divideScalar(mass);
          springVel.addScaledVector(accel, dt);
          springPos.addScaledVector(springVel, dt);
          activeDrag.onDragOffset(springPos);
        }

        if (st.controller) {
          const stepDt = isPlayingRef.current && !activeDrag ? dt : 0;
          const telemetry = st.controller.step(stepDt, paramsRef.current, isLightRef.current);

          if (telemetry.collisionIntensity && telemetry.collisionIntensity > 0.25) {
            const objMass = Number(paramsRef.current.m1 ?? paramsRef.current.mass ?? 4);
            sensoryEngine.playCollision(telemetry.collisionIntensity, objMass);
          }

          telemetryThrottle += 1;
          if (telemetryThrottle % 3 === 0 || stepDt === 0) {
            onTelemetryRef.current(telemetry);
          }
        }

        controls.update();
        if (isLightRef.current) {
          renderer.render(scene, camera);
        } else {
          composer.render();
        }
      };

      frameId = requestAnimationFrame(animate);

      return () => {
        cancelAnimationFrame(frameId);
        resizeObserver.disconnect();
        renderer.domElement.removeEventListener('pointerdown', onPointerDown);
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerup', onPointerUp);
        controls.dispose();
        composer.dispose();
        renderer.dispose();
      };
    }, []);

    // Rebuild simulation controller whenever experiment or resetToken changes
    useEffect(() => {
      const st = sceneStateRef.current;
      if (!st) return;
      if (st.controller) {
        st.scene.remove(st.controller.group);
        st.controller.dispose?.();
      }
      const nextController = createSimulationController(
        experiment.kernel,
        paramsRef.current,
        isLightRef.current,
      );
      st.controller = nextController;
      st.scene.add(nextController.group);
      const initialTelemetry = nextController.step(0, paramsRef.current, isLightRef.current);
      onTelemetryRef.current(initialTelemetry);
    }, [experiment.id, experiment.kernel, resetToken]);

    // Synchronize DOM & Three.js lighting, bloom, GridHelper, and 15-frame background lerp on theme change
    useEffect(() => {
      const st = sceneStateRef.current;
      if (!st) return;

      st.targetBg = new THREE.Color(isLight ? 0xf8f9fa : 0x0b0f19);
      st.bgFramesRemaining = 15;
      st.ambient.intensity = isLight ? 0.95 : 0.25;
      st.dirLight.intensity = isLight ? 1.35 : 0.75;
      st.bloomPass.strength = isLight ? 0 : 0.55;

      if (st.grid) {
        st.scene.remove(st.grid);
      }
      const gridHex = isLight ? 0xcbd5e1 : 0x3b475a;
      const nextGrid = new THREE.GridHelper(14, 28, gridHex, gridHex);
      st.grid = nextGrid;
      st.scene.add(nextGrid);

      st.controller?.updateTheme(isLight);
    }, [isLight]);

    const cursorClass =
      cursorMode === 'soft'
        ? 'cursor-soft-compressed'
        : cursorMode === 'rigid'
          ? 'cursor-rigid-metal'
          : '';

    return (
      <div
        ref={containerRef}
        className={`w-full h-full min-h-[380px] rounded-xl overflow-hidden select-none ${cursorClass}`}
        aria-label={`3D physics simulation viewport for ${experiment.title}`}
      />
    );
  },
);

ThreeLabCanvas.displayName = 'ThreeLabCanvas';
