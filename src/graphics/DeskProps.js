import * as THREE from 'three';
import {
  createBrushedMetalMaps,
  createContactShadowTexture,
  createLatteArtTexture
} from './PbrTextures.js';

function makeGlowTexture(inner = 'rgba(255,214,150,1)', outer = 'rgba(255,170,70,0)') {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  g.addColorStop(0, inner);
  g.addColorStop(0.35, 'rgba(255,190,110,0.42)');
  g.addColorStop(1, outer);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const coffeeVert = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const coffeeFrag = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uTime;
  uniform float uRippleTime;
  uniform float uEnergy;
  varying vec2 vUv;

  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float r = length(p);
    if (r > 1.0) discard;

    // 點擊後由中心向外擴散嘅真實同心水波紋＋音樂微震波
    float dt = uTime - uRippleTime;
    float env = exp(-dt * 1.45) * step(0.0, dt) * step(dt, 4.5);
    float front = dt * 1.35;
    float ringEnv = exp(-pow((r - front) * 4.2, 2.0)) + 0.55 * exp(-pow((r - front + 0.28) * 5.0, 2.0));
    float wave = sin(r * 28.0 - dt * 16.0) * env * (0.35 + 0.65 * ringEnv);
    // 細微音樂低音共振微紋
    float micro = sin(r * 22.0 - uTime * 5.2) * uEnergy * 0.06;
    float totalWave = wave + micro;

    vec2 dir = r > 0.001 ? p / r : vec2(0.0);
    vec2 uv = clamp(vUv + dir * totalWave * 0.028, 0.02, 0.98);
    vec3 col = texture2D(uMap, uv).rgb;

    // 波峰捕捉暖色枱燈高光，令水波立體可見
    float spec = pow(max(0.0, totalWave * 0.85 + 0.15), 2.2) * env * 0.85;
    float rim = smoothstep(0.75, 1.0, r) * 0.25;
    col = col * (1.0 - rim) + vec3(1.0, 0.9, 0.72) * spec;

    gl_FragColor = vec4(col, 1.0);
  }
`;

// 桌面寫實互動擺設：可點擊搖擺開關嘅復古銅製枱燈 ＋ 點擊起水波紋嘅拉花陶瓷咖啡杯
export class DeskProps {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    scene.add(this.group);

    this.steam = [];
    this.lampHitMeshes = [];
    this.coffeeHitMeshes = [];
    this.lampOn = true;
    this.lampBrightness = 1.0;
    this.lampSwingAngle = 0;
    this.lampSwingVel = 0;
    this.steamBoost = 0;
    this.theme = 'walnut';
    this.elapsed = 0;

    this.contactShadowTex = createContactShadowTexture();
    this.metalPbr = createBrushedMetalMaps();

    this._buildLamp();
    this._buildCoffeeCup();
  }

  _addContactShadow(parent, size, x, y, z, opacity = 0.72) {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(size, size),
      new THREE.MeshBasicMaterial({
        map: this.contactShadowTex,
        transparent: true,
        opacity,
        depthWrite: false
      })
    );
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, y, z);
    parent.add(m);
  }

  _buildLamp() {
    const brass = new THREE.MeshStandardMaterial({
      color: 0xd6ad60,
      bumpMap: this.metalPbr.bumpMap,
      bumpScale: 0.005,
      roughnessMap: this.metalPbr.roughnessMap,
      roughness: 0.3,
      metalness: 0.92
    });
    const dark = new THREE.MeshStandardMaterial({ color: 0x1a1612, roughness: 0.55, metalness: 0.55 });

    const lamp = new THREE.Group();
    lamp.position.set(6.0, 0, -2.7);
    this._addContactShadow(lamp, 2.2, 0, 0.006, 0, 0.75);

    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.74, 0.18, 32), brass);
    base.position.y = 0.09;
    base.castShadow = true;
    lamp.add(base);

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 2.5, 14), brass);
    pole.position.y = 1.4;
    pole.castShadow = true;
    lamp.add(pole);

    // 活動擺動關節（點擊枱燈時燈臂同燈罩會真實物理擺動）
    this.lampPivot = new THREE.Group();
    this.lampPivot.position.set(0, 2.6, 0);
    lamp.add(this.lampPivot);

    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.55, 14), brass);
    arm.position.set(-0.62, 0.02, 0);
    arm.rotation.z = Math.PI / 2 - 0.36;
    arm.castShadow = true;
    this.lampPivot.add(arm);

    this.shadeGroup = new THREE.Group();
    this.shadeGroup.position.set(-1.34, -0.1, 0);
    this.shadeGroup.rotation.z = 0.38;
    this.lampPivot.add(this.shadeGroup);

    // 弧形車床造型復古綠釉金屬燈罩
    const shadePts = [
      new THREE.Vector2(0.1, 0.52),
      new THREE.Vector2(0.24, 0.48),
      new THREE.Vector2(0.46, 0.32),
      new THREE.Vector2(0.66, 0.04),
      new THREE.Vector2(0.76, -0.26),
      new THREE.Vector2(0.73, -0.28)
    ];
    const shadeMat = new THREE.MeshPhysicalMaterial({
      color: 0x19382d,
      roughness: 0.28,
      metalness: 0.35,
      clearcoat: 0.65,
      clearcoatRoughness: 0.18,
      side: THREE.DoubleSide
    });
    const shade = new THREE.Mesh(new THREE.LatheGeometry(shadePts, 36), shadeMat);
    shade.castShadow = true;
    this.shadeGroup.add(shade);

    this.innerShadeMat = new THREE.MeshBasicMaterial({ color: 0xffd79a, side: THREE.BackSide });
    const inner = new THREE.Mesh(new THREE.LatheGeometry(shadePts.map((p) => new THREE.Vector2(Math.max(0.05, p.x - 0.03), p.y - 0.01)), 32), this.innerShadeMat);
    this.shadeGroup.add(inner);

    // 復古黃銅拉鍊開關
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.52, 8), brass);
    chain.position.set(0.18, -0.42, 0.08);
    this.shadeGroup.add(chain);
    const pullBead = new THREE.Mesh(new THREE.SphereGeometry(0.042, 12, 10), brass);
    pullBead.position.set(0.18, -0.68, 0.08);
    this.shadeGroup.add(pullBead);

    this.bulbMat = new THREE.MeshStandardMaterial({
      color: 0xfff3d4,
      emissive: new THREE.Color(0xffc978),
      emissiveIntensity: 3.2,
      roughness: 0.2
    });
    this.bulb = new THREE.Mesh(new THREE.SphereGeometry(0.15, 18, 14), this.bulbMat);
    this.bulb.position.y = -0.05;
    this.shadeGroup.add(this.bulb);

    const glow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: makeGlowTexture(),
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    }));
    glow.scale.set(3.1, 3.1, 1);
    glow.position.set(0, -0.18, 0.14);
    this.shadeGroup.add(glow);
    this.lampGlow = glow;

    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.12, 16), dark);
    cap.position.y = 0.55;
    this.shadeGroup.add(cap);

    this.lampLight = new THREE.PointLight(0xffc782, 10, 13, 1.55);
    this.lampLight.position.set(0, -0.4, 0.35);
    this.shadeGroup.add(this.lampLight);

    // 寬鬆點擊區
    const lampHit = new THREE.Mesh(new THREE.SphereGeometry(1.1, 12, 10), new THREE.MeshBasicMaterial({ visible: false }));
    lampHit.position.set(0, 0.05, 0);
    this.shadeGroup.add(lampHit);
    this.lampHitMeshes = [lampHit, shade, base, pole];

    this.group.add(lamp);
  }

  _buildCoffeeCup() {
    const cupGroup = new THREE.Group();
    cupGroup.position.set(-3.45, 0, 2.95);
    this._addContactShadow(cupGroup, 1.48, 0, 0.006, 0, 0.78);

    // 真實上釉厚壁陶瓷材質（帶微暖白光澤）
    const ceramic = new THREE.MeshPhysicalMaterial({
      color: 0xeee4d5,
      roughness: 0.22,
      metalness: 0.02,
      clearcoat: 0.85,
      clearcoatRoughness: 0.14
    });

    // 車床弧形杯身（帶圓潤厚杯沿，徹底告別幾何圓筒假感）
    const cupPts = [
      new THREE.Vector2(0.0, 0.04),
      new THREE.Vector2(0.22, 0.04),
      new THREE.Vector2(0.27, 0.1),
      new THREE.Vector2(0.32, 0.24),
      new THREE.Vector2(0.35, 0.42),
      new THREE.Vector2(0.34, 0.45),
      new THREE.Vector2(0.31, 0.44),
      new THREE.Vector2(0.29, 0.25),
      new THREE.Vector2(0.23, 0.1),
      new THREE.Vector2(0.0, 0.09)
    ];
    const cup = new THREE.Mesh(new THREE.LatheGeometry(cupPts, 36), ceramic);
    cup.castShadow = true;
    cup.receiveShadow = true;
    cupGroup.add(cup);

    // 車床弧形咖啡碟
    const saucerPts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.36, 0.0),
      new THREE.Vector2(0.46, 0.025),
      new THREE.Vector2(0.56, 0.075),
      new THREE.Vector2(0.55, 0.092),
      new THREE.Vector2(0.42, 0.055),
      new THREE.Vector2(0.25, 0.042),
      new THREE.Vector2(0.0, 0.042)
    ];
    const saucer = new THREE.Mesh(new THREE.LatheGeometry(saucerPts, 36), ceramic);
    saucer.castShadow = true;
    saucer.receiveShadow = true;
    cupGroup.add(saucer);

    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.135, 0.032, 12, 24, Math.PI * 1.05), ceramic);
    handle.position.set(0.34, 0.25, 0);
    handle.rotation.z = -Math.PI / 2 - 0.08;
    handle.castShadow = true;
    cupGroup.add(handle);

    // 互動水波紋拉花咖啡液面
    this.coffeeMat = new THREE.ShaderMaterial({
      vertexShader: coffeeVert,
      fragmentShader: coffeeFrag,
      uniforms: {
        uMap: { value: createLatteArtTexture() },
        uTime: { value: 0 },
        uRippleTime: { value: -10 },
        uEnergy: { value: 0 }
      }
    });
    const coffee = new THREE.Mesh(new THREE.CircleGeometry(0.315, 36), this.coffeeMat);
    coffee.rotation.x = -Math.PI / 2;
    coffee.position.y = 0.39;
    cupGroup.add(coffee);

    // 幼細自然咖啡熱氣
    const steamTex = makeGlowTexture('rgba(255,248,238,0.75)', 'rgba(255,248,238,0)');
    for (let i = 0; i < 12; i++) {
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
        map: steamTex,
        transparent: true,
        opacity: 0,
        depthWrite: false
      }));
      sprite.userData.phase = i / 12;
      cupGroup.add(sprite);
      this.steam.push(sprite);
    }

    const cupHit = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.65, 16), new THREE.MeshBasicMaterial({ visible: false }));
    cupHit.position.y = 0.3;
    cupGroup.add(cupHit);
    this.coffeeHitMeshes = [cupHit, cup, saucer, coffee];

    this.cup = cupGroup;
    this.group.add(cupGroup);
  }

  pickProp(raycaster) {
    if (raycaster.intersectObjects(this.lampHitMeshes, false).length > 0) return 'lamp';
    if (raycaster.intersectObjects(this.coffeeHitMeshes, false).length > 0) return 'coffee';
    return null;
  }

  toggleLamp() {
    this.lampOn = !this.lampOn;
    // 施加真實物理擺動初速度，燈臂與燈罩輕輕搖曳回正
    this.lampSwingVel += (this.lampOn ? 1.55 : -1.55);
    return this.lampOn;
  }

  triggerCoffeeRipple() {
    this.coffeeMat.uniforms.uRippleTime.value = this.elapsed;
    this.steamBoost = 1.0;
  }

  setTheme(theme) {
    this.theme = theme;
  }

  update(dt, elapsed, audioEnergy = 0) {
    this.elapsed = elapsed;

    // 1. 枱燈物理彈簧擺動與開關平滑過渡
    const targetB = this.lampOn ? 1.0 : 0.0;
    this.lampBrightness = THREE.MathUtils.lerp(this.lampBrightness, targetB, Math.min(1, dt * 8));

    const k = 28.0;
    const damping = 3.2;
    this.lampSwingVel += (-k * this.lampSwingAngle - damping * this.lampSwingVel) * dt;
    this.lampSwingAngle += this.lampSwingVel * dt;
    this.lampPivot.rotation.z = this.lampSwingAngle * 0.16;
    this.shadeGroup.rotation.z = 0.38 + this.lampSwingAngle * 0.28;

    const baseIntensity = this.theme === 'neon' ? 2.5 : 6.8;
    this.lampLight.intensity = baseIntensity * this.lampBrightness;
    this.bulbMat.emissiveIntensity = 2.4 * this.lampBrightness;
    this.innerShadeMat.color.setHex(this.lampOn ? 0xffd79a : 0x26211c);
    const flicker = this.lampOn ? Math.sin(elapsed * 6.3) * 0.012 : 0;
    this.lampGlow.material.opacity = (this.theme === 'neon' ? 0.3 : 0.48) * this.lampBrightness + flicker;

    // 2. 咖啡水波紋與熱氣
    this.coffeeMat.uniforms.uTime.value = elapsed;
    this.coffeeMat.uniforms.uEnergy.value = audioEnergy;
    this.steamBoost = Math.max(0, this.steamBoost - dt * 0.45);

    this.steam.forEach((s) => {
      const t = (elapsed * 0.13 + s.userData.phase) % 1;
      const sway = Math.sin(elapsed * 0.8 + s.userData.phase * 9) * 0.08 * t;
      s.position.set(sway, 0.44 + t * 1.15, sway * 0.5);
      const size = 0.14 + t * 0.42;
      s.scale.set(size, size, 1);
      s.material.opacity = Math.sin(t * Math.PI) * (0.042 + this.steamBoost * 0.08);
    });
  }
}
