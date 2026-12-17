import * as THREE from 'three';
import { createWoodPbrMaps } from './PbrTextures.js';

export class RoomAmbience {
  constructor(scene, woodTex) {
    this.scene = scene;
    this.theme = 'walnut'; // 'walnut' | 'neon'
    this.targetPrimary = new THREE.Color('#ff9d5c');
    this.targetSecondary = new THREE.Color('#5ec8ff');
    this.currentPrimary = this.targetPrimary.clone();
    this.currentSecondary = this.targetSecondary.clone();

    this._buildDeskAndBackdrop(woodTex);
    this._buildLighting();
    this._buildAudioHalo();
    this._buildDustMotes();
  }

  _buildDeskAndBackdrop(woodTex) {
    const deskTex = woodTex.clone();
    deskTex.repeat.set(6, 4);
    deskTex.needsUpdate = true;
    const deskPbr = createWoodPbrMaps(woodTex, 6, 4);

    this.walnutDeskMat = new THREE.MeshStandardMaterial({
      map: deskTex,
      bumpMap: deskPbr.bumpMap,
      bumpScale: 0.024,
      roughnessMap: deskPbr.roughnessMap,
      color: 0x9b714d,
      roughness: 0.62,
      metalness: 0.08
    });

    this.neonDeskMat = new THREE.MeshStandardMaterial({
      color: 0x090b12,
      roughness: 0.16,
      metalness: 0.72
    });

    this.deskMesh = new THREE.Mesh(new THREE.PlaneGeometry(46, 32), this.walnutDeskMat);
    this.deskMesh.rotation.x = -Math.PI / 2;
    this.deskMesh.receiveShadow = true;
    this.scene.add(this.deskMesh);

    // Soft curved studio cyclorama wall behind desk catching ambient album color wash
    const wallGeo = new THREE.PlaneGeometry(46, 22);
    this.wallMat = new THREE.MeshStandardMaterial({
      color: 0x161210,
      roughness: 0.88,
      metalness: 0.05
    });
    this.wallMesh = new THREE.Mesh(wallGeo, this.wallMat);
    this.wallMesh.position.set(0, 8, -7.8);
    this.wallMesh.receiveShadow = true;
    this.scene.add(this.wallMesh);
  }

  _buildLighting() {
    this.hemi = new THREE.HemisphereLight(0xffdfc0, 0x0c0a0e, 0.22);
    this.scene.add(this.hemi);

    // 深夜聚光主燈：收窄光錐，只溫柔打亮唱盤與桌面，唔照爆背牆唱片
    this.keySpot = new THREE.SpotLight(0xffd7a8, 22, 26, Math.PI * 0.27, 0.85, 1.55);
    this.keySpot.position.set(4.6, 8.6, 4.4);
    this.keySpot.target.position.set(0.1, 0.7, 0.2);
    this.keySpot.castShadow = true;
    this.keySpot.shadow.mapSize.set(2048, 2048);
    this.keySpot.shadow.bias = -0.0004;
    this.scene.add(this.keySpot, this.keySpot.target);

    // 克制氣氛洗牆微光
    this.primaryWash = new THREE.PointLight(0xff9d5c, 6.5, 20, 1.6);
    this.primaryWash.position.set(-4.2, 4.4, -4.4);
    this.scene.add(this.primaryWash);

    this.secondaryRim = new THREE.PointLight(0x5ec8ff, 4.5, 18, 1.6);
    this.secondaryRim.position.set(6.2, 3.6, -3.5);
    this.scene.add(this.secondaryRim);
  }

  _buildAudioHalo() {
    // 柔和無硬邊嘅唱盤底縫隙微光（徹底取代原本硬邊藍色圓環）
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(128, 128, 86, 128, 128, 126);
    g.addColorStop(0.0, 'rgba(255,255,255,0.0)');
    g.addColorStop(0.42, 'rgba(255,255,255,0.55)');
    g.addColorStop(0.72, 'rgba(255,255,255,0.16)');
    g.addColorStop(1.0, 'rgba(255,255,255,0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;

    const ringGeo = new THREE.PlaneGeometry(5.65, 5.65);
    ringGeo.rotateX(-Math.PI / 2);
    this.haloMat = new THREE.MeshBasicMaterial({
      map: tex,
      color: 0xffb36b,
      transparent: true,
      opacity: 0.14,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    this.haloMesh = new THREE.Mesh(ringGeo, this.haloMat);
    this.haloMesh.position.set(0.57, 0.904, 0.25);
    this.scene.add(this.haloMesh);
  }

  _buildDustMotes() {
    // 140 cozy golden dust motes floating slowly through the desk lamp beam
    const count = 140;
    const positions = new Float32Array(count * 3);
    this.motePhases = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 14;
      positions[i * 3 + 1] = 0.4 + Math.random() * 6.5;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 9;
      this.motePhases[i] = Math.random() * Math.PI * 2;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.moteMat = new THREE.PointsMaterial({
      color: 0xffdfb8,
      size: 0.045,
      transparent: true,
      opacity: 0.48,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    this.motes = new THREE.Points(geo, this.moteMat);
    this.scene.add(this.motes);
  }

  setShadows(enabled) {
    this.keySpot.castShadow = enabled;
  }

  setPalette(palette) {
    if (!palette) return;
    this.targetPrimary.copy(palette.primary);
    this.targetSecondary.copy(palette.secondary);
  }

  setTheme(theme) {
    this.theme = theme;
    if (theme === 'neon') {
      this.deskMesh.material = this.neonDeskMat;
      this.wallMat.color.setHex(0x05060b);
      this.keySpot.intensity = 12;
      this.keySpot.color.setHex(0xd6e6ff);
      this.hemi.intensity = 0.14;
      this.scene.fog.color.setHex(0x05060b);
      this.scene.background.setHex(0x05060b);
    } else {
      this.deskMesh.material = this.walnutDeskMat;
      this.wallMat.color.setHex(0x100d0b);
      this.keySpot.intensity = 22;
      this.keySpot.color.setHex(0xffd7a8);
      this.hemi.intensity = 0.22;
      this.scene.fog.color.setHex(0x0b0908);
      this.scene.background.setHex(0x0b0908);
    }
  }

  update(dt, elapsed, audioEnergy = 0) {
    this.currentPrimary.lerp(this.targetPrimary, Math.min(1, dt * 2.2));
    this.currentSecondary.lerp(this.targetSecondary, Math.min(1, dt * 2.2));

    const neonBoost = this.theme === 'neon' ? 1.55 : 1.0;
    this.primaryWash.color.copy(this.currentPrimary);
    this.primaryWash.intensity = (6.0 + audioEnergy * 7.0) * neonBoost;

    this.secondaryRim.color.copy(this.currentSecondary);
    this.secondaryRim.intensity = (4.2 + audioEnergy * 5.0) * neonBoost;

    this.haloMat.color.copy(this.theme === 'neon' ? this.currentPrimary : new THREE.Color(0xffb56e));
    const breath = 0.5 + 0.5 * Math.sin(elapsed * 1.4);
    this.haloMat.opacity = (this.theme === 'neon' ? 0.26 : 0.08) + breath * 0.04 + audioEnergy * 0.22;
    this.haloMesh.scale.setScalar(1.0 + audioEnergy * 0.03);

    this.moteMat.color.copy(this.theme === 'neon' ? this.currentPrimary : new THREE.Color(0xffe0b2));

    // Gentle upward & lateral floating drift of dust motes
    const pos = this.motes.geometry.attributes.position;
    for (let i = 0; i < this.motePhases.length; i++) {
      let y = pos.getY(i) + dt * 0.08;
      if (y > 7.0) y = 0.4;
      const x = pos.getX(i) + Math.sin(elapsed * 0.4 + this.motePhases[i]) * dt * 0.04;
      pos.setXY(i, x, y);
    }
    pos.needsUpdate = true;
  }
}
