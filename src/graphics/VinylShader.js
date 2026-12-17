import * as THREE from 'three';

const vinylVertexShader = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;

  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const vinylFragmentShader = /* glsl */ `
  uniform sampler2D uLabelMap;
  uniform int uFinish;          // 0=classic black, 1=kowloon neon, 2=wendy splatter, 3=amber warm
  uniform vec3 uAccentColor;
  uniform vec3 uSecondaryColor;
  uniform vec3 uLightDir;
  uniform vec3 uCameraPos;
  uniform float uAudioEnergy;
  uniform float uSpinAngle;

  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;

  float hash21(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 34.5);
    return fract(p.x * p.y);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  void main() {
    vec2 centered = (vUv - 0.5) * 2.0;
    float r = length(centered);
    if (r > 1.0) discard;

    // Center steel spindle hole
    if (r < 0.036) {
      gl_FragColor = vec4(0.04, 0.04, 0.05, 1.0);
      return;
    }

    vec3 N = normalize(vWorldNormal);
    vec3 V = normalize(uCameraPos - vWorldPos);
    vec3 L = normalize(uLightDir);
    vec3 H = normalize(L + V);

    // 1. Center Paper Label (r <= 0.345)
    if (r <= 0.345) {
      vec2 labelUv = centered / 0.69 + 0.5;
      vec3 texCol = texture2D(uLabelMap, labelUv).rgb;
      float paperDiff = 0.48 + 0.62 * max(dot(N, L), 0.0);
      // Subtle pressed ring indentation on paper label
      float pressRing = smoothstep(0.012, 0.0, abs(r - 0.145)) * 0.12;
      vec3 col = texCol * paperDiff * (1.0 - pressRing);
      // Crisp border between label and run-out groove
      col *= smoothstep(0.345, 0.336, r);
      gl_FragColor = vec4(col, 1.0);
      return;
    }

    // 2. Grooved Vinyl Surface (0.345 < r <= 1.0)
    float angle = atan(centered.y, centered.x);

    // Realistic concentric micro-grooves + silent track dividers (4 songs per side)
    float fineGroove = 0.5 + 0.5 * sin(r * 520.0 + sin(angle * 2.0) * 0.3);
    float medGroove = 0.5 + 0.5 * sin(r * 135.0);
    float trackGap = 1.0;
    trackGap *= smoothstep(0.005, 0.012, abs(r - 0.52));
    trackGap *= smoothstep(0.005, 0.012, abs(r - 0.69));
    trackGap *= smoothstep(0.005, 0.012, abs(r - 0.85));
    float grooveMask = smoothstep(0.39, 0.42, r) * smoothstep(0.985, 0.96, r) * trackGap;

    // Base Vinyl Material Preset
    vec3 baseCol = vec3(0.025, 0.027, 0.033);
    float alpha = 1.0;

    if (uFinish == 1) {
      // Kowloon Neon Cyan-Rose Translucent Vinyl
      float swirl = noise(centered * 3.2 + vec2(sin(angle), cos(angle)) * 0.5);
      baseCol = mix(vec3(0.06, 0.24, 0.38), vec3(0.45, 0.12, 0.28), swirl);
      baseCol = mix(baseCol, uAccentColor * 0.45, 0.35);
      alpha = 0.92;
    } else if (uFinish == 2) {
      // Wendy Wander Dreamy Violet-Pink Marbled Splatter Vinyl
      float n1 = noise(centered * 4.5);
      float n2 = noise(vec2(angle * 4.0, r * 6.0));
      float splatter = smoothstep(0.56, 0.78, n1 * 0.6 + n2 * 0.4);
      baseCol = mix(vec3(0.16, 0.09, 0.28), vec3(0.82, 0.44, 0.68), splatter);
      baseCol += vec3(0.45, 0.62, 0.95) * smoothstep(0.72, 0.92, n2) * 0.45;
      alpha = 0.94;
    } else if (uFinish == 3) {
      // GoodBand Warm Honey-Amber Translucent Vinyl
      float grain = noise(centered * 5.0);
      baseCol = mix(vec3(0.32, 0.14, 0.03), vec3(0.78, 0.46, 0.12), r * 0.65 + grain * 0.35);
      alpha = 0.91;
    }

    // Authentic Anisotropic Butterfly-Wing Specular Reflection along radial tangent!
    vec3 radialDir = normalize(vec3(centered.x * cos(uSpinAngle) - centered.y * sin(uSpinAngle), 0.0, centered.x * sin(uSpinAngle) + centered.y * cos(uSpinAngle)));
    float aniso = 1.0 - abs(dot(radialDir, normalize(vec3(H.x, 0.0, H.z) + 0.001)));
    float butterflySheen = pow(clamp(aniso, 0.0, 1.0), 9.0) * (0.45 + 0.55 * fineGroove);
    float sharpGlint = pow(clamp(aniso, 0.0, 1.0), 34.0) * (0.5 + 0.5 * medGroove);

    // Fresnel rim reflection picking up ambient album palette
    float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.6);

    vec3 col = baseCol * (0.55 + 0.45 * max(dot(N, L), 0.0));
    col += mix(vec3(1.0, 0.94, 0.86), uAccentColor, 0.45) * butterflySheen * (0.32 + grooveMask * 0.36);
    col += mix(vec3(1.0), uSecondaryColor, 0.35) * sharpGlint * 0.55;
    col += uAccentColor * fresnel * (0.28 + uAudioEnergy * 0.55);

    // Subtle outer bevel highlight
    float edgeHighlight = smoothstep(0.965, 0.995, r) * 0.22;
    col += mix(vec3(0.6), uAccentColor, 0.5) * edgeHighlight;

    gl_FragColor = vec4(col, alpha);
  }
`;

export function createVinylMaterial(initialLabelTex) {
  return new THREE.ShaderMaterial({
    vertexShader: vinylVertexShader,
    fragmentShader: vinylFragmentShader,
    transparent: true,
    uniforms: {
      uLabelMap: { value: initialLabelTex },
      uFinish: { value: 0 },
      uAccentColor: { value: new THREE.Color('#ff9d5c') },
      uSecondaryColor: { value: new THREE.Color('#5ec8ff') },
      uLightDir: { value: new THREE.Vector3(0.5, 0.85, 0.45).normalize() },
      uCameraPos: { value: new THREE.Vector3(0, 6, 8) },
      uAudioEnergy: { value: 0 },
      uSpinAngle: { value: 0 }
    }
  });
}
