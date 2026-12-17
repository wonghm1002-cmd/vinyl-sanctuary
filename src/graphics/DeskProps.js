import * as THREE from 'three';

function makeGlowTexture(inner = 'rgba(255,214,150,1)', outer = 'rgba(255,170,70,0)') {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  g.addColorStop(0, inner);
  g.addColorStop(0.35, 'rgba(255,190,110,0.45)');
  g.addColorStop(1, outer);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// 桌面小擺設：復古銅製枱燈（燈泡會發光）＋冒煙熱咖啡
export class DeskProps {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    scene.add(this.group);
    this.steam = [];
    this._buildLamp();
    this._buildCoffeeCup();
  }

  _buildLamp() {
    const brass = new THREE.MeshStandardMaterial({ color: 0xd9b166, roughness: 0.3, metalness: 0.9 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x1a1612, roughness: 0.55, metalness: 0.55 });

    const lamp = new THREE.Group();
    lamp.position.set(6.1, 0, -2.9);

    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.74, 0.16, 32), brass);
    base.position.y = 0.08;
    base.castShadow = true;
    lamp.add(base);

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 2.5, 12), brass);
    pole.position.y = 1.4;
    pole.castShadow = true;
    lamp.add(pole);

    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.6, 12), brass);
    arm.position.set(-0.62, 2.62, 0);
    arm.rotation.z = Math.PI / 2 - 0.38;
    arm.castShadow = true;
    lamp.add(arm);

    const shadeGroup = new THREE.Group();
    shadeGroup.position.set(-1.38, 2.5, 0);
    shadeGroup.rotation.z = 0.42;
    lamp.add(shadeGroup);

    const shade = new THREE.Mesh(
      new THREE.ConeGeometry(0.74, 0.88, 36, 1, true),
      new THREE.MeshStandardMaterial({ color: 0x1f3a31, roughness: 0.45, metalness: 0.35, side: THREE.DoubleSide })
    );
    shade.position.y = 0.08;
    shade.castShadow = true;
    shadeGroup.add(shade);

    const inner = new THREE.Mesh(
      new THREE.ConeGeometry(0.7, 0.84, 36, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xffd9a0, side: THREE.BackSide })
    );
    inner.position.y = 0.08;
    shadeGroup.add(inner);

    this.bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.17, 18, 14),
      new THREE.MeshBasicMaterial({ color: 0xfff1d0 })
    );
    this.bulb.position.y = -0.12;
    shadeGroup.add(this.bulb);

    const glow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: makeGlowTexture(),
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    }));
    glow.scale.set(3.4, 3.4, 1);
    glow.position.set(0, -0.2, 0.15);
    shadeGroup.add(glow);
    this.lampGlow = glow;

    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.1, 14), dark);
    cap.position.y = 0.55;
    shadeGroup.add(cap);

    this.lampLight = new THREE.PointLight(0xffc98a, 9, 11, 1.6);
    this.lampLight.position.set(-1.38, 2.1, 0.5);
    lamp.add(this.lampLight);

    this.group.add(lamp);
  }

  _buildCoffeeCup() {
    const cupGroup = new THREE.Group();
    cupGroup.position.set(-3.5, 0, 3.0);

    const ceramic = new THREE.MeshStandardMaterial({ color: 0xf1e9dc, roughness: 0.28, metalness: 0.05 });
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.24, 0.42, 28, 1, true), ceramic);
    cup.position.y = 0.21;
    cup.castShadow = true;
    cupGroup.add(cup);

    const bottom = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.03, 24), ceramic);
    bottom.position.y = 0.02;
    cupGroup.add(bottom);

    const coffee = new THREE.Mesh(
      new THREE.CircleGeometry(0.3, 28),
      new THREE.MeshStandardMaterial({ color: 0x24140b, roughness: 0.12, metalness: 0.2 })
    );
    coffee.rotation.x = -Math.PI / 2;
    coffee.position.y = 0.37;
    cupGroup.add(coffee);

    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.03, 10, 20, Math.PI), ceramic);
    handle.position.set(0.34, 0.22, 0);
    handle.rotation.z = -Math.PI / 2;
    cupGroup.add(handle);

    const saucer = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.44, 0.05, 32), ceramic);
    saucer.position.y = 0.025;
    saucer.receiveShadow = true;
    cupGroup.add(saucer);

    // 蒸氣：12 片柔和白煙，慢慢升起、擴大、淡出
    const steamTex = makeGlowTexture('rgba(255,255,255,0.9)', 'rgba(255,255,255,0)');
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

    this.cup = cupGroup;
    this.group.add(cupGroup);
  }

  setTheme(theme) {
    const neon = theme === 'neon';
    this.lampLight.intensity = neon ? 3.2 : 9;
    this.lampGlow.material.opacity = neon ? 0.45 : 0.85;
  }

  update(dt, elapsed) {
    this.steam.forEach((s) => {
      const t = (elapsed * 0.16 + s.userData.phase) % 1;
      const sway = Math.sin(elapsed * 0.9 + s.userData.phase * 9) * 0.1 * t;
      s.position.set(sway, 0.44 + t * 1.7, sway * 0.6);
      const size = 0.28 + t * 0.85;
      s.scale.set(size, size, 1);
      s.material.opacity = Math.sin(t * Math.PI) * 0.22;
    });
    this.lampGlow.material.opacity += (Math.sin(elapsed * 6.3) * 0.015);
  }
}
