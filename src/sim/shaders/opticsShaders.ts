// Custom GLSL Fragment Shaders for the Optic & Wave Interference Engine
// Calculates constructive/destructive interference patterns directly on the GPU.

export const COMMON_VERTEX_SHADER = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const DOUBLE_SLIT_FRAGMENT_SHADER = `
  uniform float uTime;
  uniform float uWavelengthNm;
  uniform float uSlitSepMm;
  uniform float uSlitWidthMm;
  uniform float uScreenDistM;
  uniform float uSlitCount;
  uniform vec3 uColor;
  uniform float uLightMode;
  varying vec2 vUv;

  float sinc(float x) {
    if (abs(x) < 0.0001) return 1.0;
    return sin(x) / x;
  }

  void main() {
    // Map UV.y -> transverse screen coordinate in mm (-24mm .. +24mm)
    float yMm = (vUv.y - 0.5) * 48.0;
    float sinTheta = yMm / (uScreenDistM * 1000.0);
    float lambdaMm = uWavelengthNm * 1e-6;
    float pi = 3.14159265;

    float beta = pi * uSlitWidthMm * sinTheta / lambdaMm;
    float env = sinc(beta);
    env = env * env;

    float interference = 1.0;
    if (uSlitCount > 1.5) {
      float alpha = pi * uSlitSepMm * sinTheta / lambdaMm;
      float denom = sin(alpha);
      if (abs(denom) < 0.0001) {
        interference = 1.0;
      } else {
        float num = sin(uSlitCount * alpha);
        interference = pow(num / (uSlitCount * denom), 2.0);
      }
    }

    float intensity = clamp(env * interference, 0.0, 1.0);
    float wavePulse = 0.88 + 0.12 * sin(uTime * 6.0 - abs(vUv.y - 0.5) * 32.0);
    float beamX = smoothstep(0.0, 0.14, vUv.x) * smoothstep(1.0, 0.86, vUv.x);

    vec3 bg = mix(vec3(0.043, 0.059, 0.098), vec3(0.95, 0.96, 0.98), uLightMode);
    vec3 glow = uColor * intensity * wavePulse * (1.25 - 0.35 * uLightMode);
    vec3 col = mix(bg, bg * 0.25 + glow, clamp(intensity * 0.95 + 0.08, 0.0, 1.0) * beamX);
    gl_FragColor = vec4(col, 1.0);
  }
`;

export const RIPPLE_TANK_FRAGMENT_SHADER = `
  uniform float uTime;
  uniform float uSep;
  uniform float uFreq;
  uniform float uPhase;
  uniform vec3 uPrimary;
  uniform vec3 uBg;
  varying vec2 vUv;

  void main() {
    vec2 p = (vUv - 0.5) * 8.0;
    vec2 s1 = vec2(-uSep * 0.5, 0.0);
    vec2 s2 = vec2(uSep * 0.5, 0.0);

    float d1 = length(p - s1);
    float d2 = length(p - s2);
    float k = uFreq * 2.4;
    float w = uFreq * 4.5;

    float psi1 = sin(k * d1 - w * uTime) / (1.0 + 0.35 * d1);
    float psi2 = sin(k * d2 - w * uTime + uPhase) / (1.0 + 0.35 * d2);
    float amp = 0.5 * (psi1 + psi2);
    float energy = clamp(amp * 0.5 + 0.5, 0.0, 1.0);

    vec3 crest = uPrimary * 1.15;
    vec3 trough = uBg * 0.5;
    vec3 col = mix(trough, crest, smoothstep(0.18, 0.92, energy));
    gl_FragColor = vec4(col, 1.0);
  }
`;

export const CHLADNI_FRAGMENT_SHADER = `
  uniform float uModeN;
  uniform float uModeM;
  uniform float uMix;
  uniform float uTime;
  uniform vec3 uSandColor;
  uniform vec3 uPlateColor;
  varying vec2 vUv;

  void main() {
    float pi = 3.14159265;
    vec2 p = vUv * 2.0 - 1.0;
    float f = cos(uModeN * pi * p.x) * cos(uModeM * pi * p.y)
            + uMix * cos(uModeM * pi * p.x) * cos(uModeN * pi * p.y);
    float nodal = 1.0 - smoothstep(0.0, 0.14, abs(f));
    float grain = fract(sin(dot(floor(vUv * 220.0), vec2(12.9898, 78.233))) * 43758.5453);
    float shimmer = 0.9 + 0.1 * sin(uTime * 14.0 + length(p) * 8.0);
    vec3 col = mix(uPlateColor, uSandColor * shimmer, nodal * (0.65 + 0.35 * grain));
    gl_FragColor = vec4(col, 1.0);
  }
`;

export const THIN_FILM_FRAGMENT_SHADER = `
  uniform float uThicknessNm;
  uniform float uIndex;
  uniform float uAngleDeg;
  uniform float uTime;
  varying vec2 vUv;

  vec3 spectralToRgb(float lambda) {
    float t = clamp((lambda - 380.0) / 320.0, 0.0, 1.0);
    vec3 c1 = vec3(0.35, 0.05, 0.95);
    vec3 c2 = vec3(0.0, 0.9, 1.0);
    vec3 c3 = vec3(0.2, 0.95, 0.35);
    vec3 c4 = vec3(1.0, 0.8, 0.1);
    vec3 c5 = vec3(1.0, 0.2, 0.35);
    if (t < 0.25) return mix(c1, c2, t / 0.25);
    if (t < 0.50) return mix(c2, c3, (t - 0.25) / 0.25);
    if (t < 0.75) return mix(c3, c4, (t - 0.50) / 0.25);
    return mix(c4, c5, (t - 0.75) / 0.25);
  }

  void main() {
    float swirl = 0.18 * sin(vUv.x * 6.0 + uTime * 0.9) * cos(vUv.y * 5.0 - uTime * 0.7);
    float localThick = uThicknessNm * (0.7 + 0.55 * vUv.y + swirl);
    float cosR = cos(radians(uAngleDeg) / uIndex);
    float opd = 2.0 * uIndex * localThick * cosR;

    // Evaluate constructive interference across visible R, G, B bands
    float r = 0.5 + 0.5 * cos(6.28318 * (opd / 640.0 + 0.5));
    float g = 0.5 + 0.5 * cos(6.28318 * (opd / 530.0 + 0.5));
    float b = 0.5 + 0.5 * cos(6.28318 * (opd / 450.0 + 0.5));

    float dist = length(vUv - 0.5) * 2.0;
    float edgeMask = smoothstep(1.0, 0.85, dist);
    vec3 soap = vec3(r, g, b) * (0.65 + 0.35 * dist);
    gl_FragColor = vec4(soap * edgeMask, edgeMask * 0.92);
  }
`;
