export const GRAV_LENSING_FRAGMENT_SHADER = `
  uniform float uTime;
  uniform float uMass;
  uniform float uOffset;
  uniform vec3 uAccent;
  varying vec2 vUv;

  void main() {
    vec2 p = (vUv - 0.5) * 3.4;
    float r = length(p) + 0.001;
    float einsteinR = 0.42 * sqrt(uMass);

    // Gravitational deflection map: beta = theta - einsteinR^2 / theta
    vec2 deflected = p * (1.0 - (einsteinR * einsteinR) / (r * r + 0.035));
    vec2 srcPos = vec2(uOffset, 0.08 * sin(uTime * 0.8));

    float dSrc = length(deflected - srcPos);
    float starCore = exp(-dSrc * dSrc * 110.0);
    float halo = exp(-dSrc * dSrc * 16.0) * 0.65;

    // Background field stars
    vec2 cell = floor((deflected + 2.0) * 18.0);
    float rnd = fract(sin(dot(cell, vec2(127.1, 311.7))) * 43758.5453);
    float bgStars = step(0.985, rnd) * 0.55;

    // Event shadow at center lens galaxy
    float shadow = smoothstep(0.14, 0.25, r);
    vec3 ringColor = mix(uAccent, vec3(1.0, 0.72, 0.25), 0.35);
    vec3 col = (ringColor * (starCore * 1.5 + halo) + vec3(0.8, 0.9, 1.0) * bgStars) * shadow;
    gl_FragColor = vec4(col, 1.0);
  }
`;
