import * as THREE from 'three';

let cachedNormalMap: THREE.CanvasTexture | null = null;

// Procedural micro-grain normal map so 3D masses, metal fixtures, and surfaces exhibit tactile grain rather than flat plastic.
export function getProceduralNormalMap(): THREE.CanvasTexture {
  if (cachedNormalMap) return cachedNormalMap;

  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const img = ctx.createImageData(size, size);
    for (let i = 0; i < img.data.length; i += 4) {
      const dx = (Math.random() - 0.5) * 44;
      const dy = (Math.random() - 0.5) * 44;
      img.data[i] = Math.max(0, Math.min(255, 128 + dx));
      img.data[i + 1] = Math.max(0, Math.min(255, 128 + dy));
      img.data[i + 2] = 240;
      img.data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(3, 3);
  cachedNormalMap = texture;
  return texture;
}

export function wavelengthNmToRgb(nm: number): [number, number, number] {
  let r = 0;
  let g = 0;
  let b = 0;
  if (nm >= 380 && nm < 440) {
    r = -(nm - 440) / (440 - 380);
    g = 0;
    b = 1;
  } else if (nm >= 440 && nm < 490) {
    r = 0;
    g = (nm - 440) / (490 - 440);
    b = 1;
  } else if (nm >= 490 && nm < 510) {
    r = 0;
    g = 1;
    b = -(nm - 510) / (510 - 490);
  } else if (nm >= 510 && nm < 580) {
    r = (nm - 510) / (580 - 510);
    g = 1;
    b = 0;
  } else if (nm >= 580 && nm < 645) {
    r = 1;
    g = -(nm - 645) / (645 - 580);
    b = 0;
  } else if (nm >= 645 && nm <= 750) {
    r = 1;
    g = 0;
    b = 0;
  } else {
    r = 0.55;
    g = 0.25;
    b = 1.0;
  }
  return [r, g, b];
}
