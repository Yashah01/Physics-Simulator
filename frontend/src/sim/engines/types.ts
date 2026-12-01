import * as THREE from 'three';
import type { SimulationParams, SimulationTelemetry } from '../../types/experiment';
import { getProceduralNormalMap } from '../textures';

export interface DraggableBody {
  mesh: THREE.Object3D;
  mass: number;
  isSoft?: boolean;
  onDragOffset: (worldPos: THREE.Vector3) => void;
}

export interface SimController {
  group: THREE.Group;
  draggables: DraggableBody[];
  step: (dt: number, params: SimulationParams, isLight: boolean) => SimulationTelemetry;
  updateTheme: (isLight: boolean) => void;
  dispose?: () => void;
}

export interface ThemePaletteHex {
  primary: number;
  secondary: number;
  mass: number;
  neutral: number;
  wireframe: number;
}

export function getThemePalette(isLight: boolean): ThemePaletteHex {
  return isLight
    ? {
        primary: 0x0066ff, // Force Blue
        secondary: 0xe11d48, // Friction Crimson
        mass: 0xd97706, // Amber Mass
        neutral: 0x334155,
        wireframe: 0x64748b,
      }
    : {
        primary: 0x00e5ff, // Kinetic Cyan
        secondary: 0xff3366, // Thermal Red
        mass: 0xffb020, // Amber Mass
        neutral: 0x94a3b8,
        wireframe: 0x3b475a,
      };
}

export function numParam(params: SimulationParams, key: string, fallback: number): number {
  const val = params[key];
  return typeof val === 'number' && Number.isFinite(val) ? val : fallback;
}

export function boolParam(params: SimulationParams, key: string, fallback: boolean): boolean {
  const val = params[key];
  return typeof val === 'boolean' ? val : fallback;
}

export function makeMassMaterial(isLight: boolean, colorHex?: number): THREE.MeshStandardMaterial {
  const pal = getThemePalette(isLight);
  const c = colorHex ?? pal.mass;
  return new THREE.MeshStandardMaterial({
    color: c,
    emissive: isLight ? 0x000000 : c,
    emissiveIntensity: isLight ? 0 : 0.28,
    roughness: 0.42,
    metalness: 0.35,
    normalMap: getProceduralNormalMap(),
    normalScale: new THREE.Vector2(0.45, 0.45),
  });
}

export function makeGlowMaterial(
  isLight: boolean,
  role: 'primary' | 'secondary' | 'mass',
): THREE.MeshStandardMaterial {
  const pal = getThemePalette(isLight);
  const c = pal[role];
  return new THREE.MeshStandardMaterial({
    color: c,
    emissive: isLight ? 0x000000 : c,
    emissiveIntensity: isLight ? 0 : 0.72,
    roughness: 0.3,
    metalness: 0.25,
    normalMap: getProceduralNormalMap(),
    normalScale: new THREE.Vector2(0.3, 0.3),
  });
}

export function syncMaterialTheme(
  mat: THREE.MeshStandardMaterial,
  isLight: boolean,
  role: 'primary' | 'secondary' | 'mass',
  emissiveDark = 0.65,
): void {
  const c = getThemePalette(isLight)[role];
  mat.color.setHex(c);
  mat.emissive.setHex(isLight ? 0x000000 : c);
  mat.emissiveIntensity = isLight ? 0 : emissiveDark;
}

export function createVectorArrow(colorHex: number): THREE.ArrowHelper {
  const arrow = new THREE.ArrowHelper(
    new THREE.Vector3(1, 0, 0),
    new THREE.Vector3(0, 0, 0),
    1,
    colorHex,
    0.26,
    0.14,
  );
  return arrow;
}

export function updateVectorArrow(
  arrow: THREE.ArrowHelper,
  origin: THREE.Vector3,
  vec: THREE.Vector3,
  scale = 0.25,
  colorHex?: number,
  visible = true,
): void {
  const mag = vec.length();
  arrow.visible = visible && mag > 0.03;
  if (!arrow.visible) return;
  arrow.position.copy(origin);
  arrow.setDirection(vec.clone().normalize());
  const len = Math.min(3.5, Math.max(0.25, mag * scale));
  arrow.setLength(len, Math.min(0.3, len * 0.28), 0.14);
  if (colorHex !== undefined) {
    arrow.setColor(colorHex);
  }
}

export function createTrailBuffer(
  maxPoints: number,
  colorHex: number,
): {
  line: THREE.Line;
  push: (pt: THREE.Vector3, enabled: boolean) => void;
  reset: () => void;
  setColor: (hex: number) => void;
} {
  const positions = new Float32Array(maxPoints * 3);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setDrawRange(0, 0);
  const material = new THREE.LineBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0.72,
  });
  const line = new THREE.Line(geometry, material);
  let count = 0;

  return {
    line,
    push(pt: THREE.Vector3, enabled: boolean) {
      line.visible = enabled;
      if (!enabled) return;
      if (count < maxPoints) {
        positions[count * 3] = pt.x;
        positions[count * 3 + 1] = pt.y;
        positions[count * 3 + 2] = pt.z;
        count += 1;
      } else {
        positions.copyWithin(0, 3);
        positions[(maxPoints - 1) * 3] = pt.x;
        positions[(maxPoints - 1) * 3 + 1] = pt.y;
        positions[(maxPoints - 1) * 3 + 2] = pt.z;
      }
      geometry.setDrawRange(0, count);
      geometry.attributes.position.needsUpdate = true;
    },
    reset() {
      count = 0;
      geometry.setDrawRange(0, 0);
    },
    setColor(hex: number) {
      material.color.setHex(hex);
    },
  };
}
