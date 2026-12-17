import * as THREE from 'three';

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

    this.walnutDeskMat = new THREE.MeshStandardMaterial({
      map: deskTex,
      color: 0xa87c55,
      roughness: 0.5,
      metalness: 0.12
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
    this.hemi = new THREE.HemisphereLight(0xffe6cc, 0x151218, 0.55);
    this.scene.add(this.hemi);

    // Main warm architectural desk lamp spotlight
    this.keySpot = new THREE.SpotLight(0xffdfb8, 46, 28, Math.PI * 0.34, 0.65, 1.45);
    this.keySpot.position.set(4.6, 8.8, 4.2);
    this.keySpot.target.position.set(0.2, 0.8, 0);
    this.keySpot.castShadow = true;
    this.keySpot.shadow.mapSize.set(2048, 2048);
    this.keySpot.shadow.bias = -0.0004;
    this.scene.add(this.keySpot, this.keySpot.target);

    // Album-reactive primary back/rim wash light (illuminates backdrop & vinyl sheen)
    this.primaryWash = new THREE.PointLight(0xff9d5c, 18, 22, 1.5);
    this.primaryWash.position.set(-4.2, 4.6, -4.4);
    this.scene.add(this.primaryWash);

    // Secondary accent rim light on right side
    this.secondaryRim = new THREE.PointLight(0x5ec8ff, 12, 20, 1.5);
    this.secondaryRim.position.set(6.2, 3.8, -3.5);
    this.scene.add(this.secondaryRim);
  }

  _buildAudioHalo() {
    // Subtle glowing under-platter audio ring (softly breathes with music or gentle idle pulse)
    const ringGeo = new THREE.RingGeometry(2.44, 2.66, 96);
    ringGeo.rotateX(-Math.PI / 2);
    this.haloMat = new THREE.MeshBasicMaterial({
      color: 0xff9d5c,
      transparent: true,
      opacity: 0.25,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    this.haloMesh = new THREE.Mesh(ringGeo, this.haloMat);
    this.haloMesh.position.set(0.57, 0.905, 0.25);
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
      this.wallMat.color.setHex(0x07080f);
      this.keySpot.intensity = 22;
      this.keySpot.color.setHex(0xd6e6ff);
      this.hemi.intensity = 0.3;
      this.scene.fog.color.setHex(0x06070d);
      this.scene.background.setHex(0x06070d);
    } else {
      this.deskMesh.material = this.walnutDeskMat;
      this.wallMat.color.setHex(0x161210);
      this.keySpot.intensity = 46;
      this.keySpot.color.setHex(0xffdfb8);
      this.hemi.intensity = 0.55;
      this.scene.fog.color.setHex(0x100d0b);
      this.scene.background.setHex(0x100d0b);
    }
  }

  update(dt, elapsed, audioEnergy = 0) {
    this.currentPrimary.lerp(this.targetPrimary, Math.min(1, dt * 2.2));
    this.currentSecondary.lerp(this.targetSecondary, Math.min(1, dt * 2.2));

    const neonBoost = this.theme === 'neon' ? 1.85 : 1.0;
    this.primaryWash.color.copy(this.currentPrimary);
    this.primaryWash.intensity = (16 + audioEnergy * 18) * neonBoost;

    this.secondaryRim.color.copy(this.currentSecondary);
    this.secondaryRim.intensity = (10 + audioEnergy * 14) * neonBoost;

    this.haloMat.color.copy(this.currentPrimary);
    const breath = 0.5 + 0.5 * Math.sin(elapsed * 1.4);
    this.haloMat.opacity = (this.theme === 'neon' ? 0.34 : 0.14) + breath * 0.08 + audioEnergy * 0.55;
    this.haloMesh.scale.setScalar(1.0 + audioEnergy * 0.055);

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
