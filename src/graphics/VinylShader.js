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
  uniform int uFinish;          // 0=classic jet-black, 1=kowloon neon, 2=wendy splatter, 3=amber warm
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

    // Center spindle hole
    if (r < 0.032) {
      gl_FragColor = vec4(0.02, 0.02, 0.025, 1.0);
      return;
    }

    vec3 N = normalize(vWorldNormal);
    vec3 V = normalize(uCameraPos - vWorldPos);
    vec3 L1 = normalize(vec3(0.55, 0.82, 0.42));   // 主暖光射燈
    vec3 L2 = normalize(vec3(-0.62, 0.72, -0.35)); // 左後輪廓輔光
    vec3 H1 = normalize(L1 + V);
    vec3 H2 = normalize(L2 + V);

    // 1. 實體印刷紙質碟心（r <= 0.345）
    if (r <= 0.345) {
      vec2 labelUv = centered / 0.69 + 0.5;
      vec3 texCol = texture2D(uLabelMap, labelUv).rgb;
      float paperGrain = (hash21(floor(vUv * 420.0)) - 0.5) * 0.035;
      float paperDiff = 0.42 + 0.56 * max(dot(N, L1), 0.0);
      // 真實黑膠碟心壓模環凹痕
      float pressRing = smoothstep(0.011, 0.0, abs(r - 0.145)) * 0.16;
      float outerRing = smoothstep(0.008, 0.0, abs(r - 0.338)) * 0.25;
      vec3 col = (texCol + paperGrain) * paperDiff * (1.0 - pressRing - outerRing);
      col *= smoothstep(0.346, 0.336, r);
      gl_FragColor = vec4(col, 1.0);
      return;
    }

    // 2. 高精細同心微坑紋黑膠面（0.345 < r <= 1.0）
    float angle = atan(centered.y, centered.x);
    float fineGroove = 0.5 + 0.5 * sin(r * 760.0 + sin(angle * 2.0) * 0.22);
    float medGroove = 0.5 + 0.5 * sin(r * 210.0);
    float microMod = 0.5 + 0.5 * sin(r * 58.0 + noise(vec2(r * 18.0, 1.0)) * 3.0);

    // 真實 4 首歌之間嘅光面靜音帶（Track Dividers）＋ 內圈 Run-out 光面帶
    float trackGap = 1.0;
    trackGap *= smoothstep(0.004, 0.011, abs(r - 0.51));
    trackGap *= smoothstep(0.004, 0.011, abs(r - 0.68));
    trackGap *= smoothstep(0.004, 0.011, abs(r - 0.84));
    float runOut = smoothstep(0.385, 0.415, r);
    float leadIn = smoothstep(0.992, 0.968, r);
    float grooveMask = runOut * leadIn * trackGap;

    // 經典漆黑底色（深邃黑曜石漆光，絕唔灰藍！）
    vec3 baseCol = vec3(0.012, 0.013, 0.016);
    float alpha = 1.0;

    if (uFinish == 1) {
      float swirl = noise(centered * 3.2 + vec2(sin(angle), cos(angle)) * 0.5);
      baseCol = mix(vec3(0.02, 0.09, 0.15), vec3(0.18, 0.04, 0.11), swirl);
      alpha = 0.96;
    } else if (uFinish == 2) {
      float n1 = noise(centered * 4.5);
      float n2 = noise(vec2(angle * 4.0, r * 6.0));
      float splatter = smoothstep(0.58, 0.80, n1 * 0.6 + n2 * 0.4);
      baseCol = mix(vec3(0.07, 0.04, 0.13), vec3(0.46, 0.22, 0.36), splatter);
      alpha = 0.96;
    } else if (uFinish == 3) {
      float grain = noise(centered * 5.0);
      baseCol = mix(vec3(0.14, 0.055, 0.012), vec3(0.45, 0.22, 0.05), r * 0.6 + grain * 0.4);
      alpha = 0.95;
    }

    // 雙光源各向異性蝴蝶翼高光（Anisotropic Hourglass Specular）
    float ca = cos(uSpinAngle);
    float sa = sin(uSpinAngle);
    vec3 radialDir = normalize(vec3(centered.x * ca - centered.y * sa, 0.0, centered.x * sa + centered.y * ca));
    float aniso1 = 1.0 - abs(dot(radialDir, normalize(vec3(H1.x, 0.0, H1.z) + 0.0005)));
    float aniso2 = 1.0 - abs(dot(radialDir, normalize(vec3(H2.x, 0.0, H2.z) + 0.0005)));

    float butterflyWarm = pow(clamp(aniso1, 0.0, 1.0), 14.0) * (0.35 + 0.65 * fineGroove) * (0.75 + 0.25 * microMod);
    float crispGlint1 = pow(clamp(aniso1, 0.0, 1.0), 54.0) * (0.4 + 0.6 * medGroove);
    float butterflyRim = pow(clamp(aniso2, 0.0, 1.0), 18.0) * (0.35 + 0.65 * fineGroove);

    // 靜音帶同內圈 Run-out 光面鏡面反光（比有坑紋位更銳利）
    float smoothLacquer = (1.0 - grooveMask) * pow(max(dot(N, H1), 0.0), 64.0) * 0.45;
    float fresnel = pow(1.0 - max(dot(N, V), 0.0), 4.2);

    // 左前橘紅測速燈映落黑膠邊緣嘅微弱暖紅反光
    float strobeProx = smoothstep(1.35, 0.2, length(vWorldPos.xz - vec2(-2.15, 1.45)));
    vec3 strobeReflect = vec3(1.0, 0.28, 0.08) * strobeProx * (0.14 + 0.12 * fineGroove);

    vec3 col = baseCol * (0.45 + 0.55 * max(dot(N, L1), 0.0));
    col += vec3(1.0, 0.91, 0.78) * butterflyWarm * (0.18 + grooveMask * 0.34);
    col += vec3(1.0, 0.96, 0.9) * crispGlint1 * (0.28 + grooveMask * 0.38);
    col += mix(vec3(0.75, 0.85, 1.0), uAccentColor, 0.4) * butterflyRim * 0.16;
    col += vec3(1.0, 0.92, 0.82) * smoothLacquer;
    col += mix(vec3(0.32, 0.28, 0.24), uAccentColor, 0.25) * fresnel * (0.16 + uAudioEnergy * 0.18);
    col += strobeReflect;

    // 外緣真實斜切亮邊
    float edgeHighlight = smoothstep(0.978, 0.997, r) * 0.18;
    col += vec3(0.55, 0.5, 0.44) * edgeHighlight;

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
      uLightDir: { value: new THREE.Vector3(0.55, 0.82, 0.42).normalize() },
      uCameraPos: { value: new THREE.Vector3(0, 6, 8) },
      uAudioEnergy: { value: 0 },
      uSpinAngle: { value: 0 }
    }
  });
}
