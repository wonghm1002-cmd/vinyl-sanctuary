import * as THREE from 'three';
import { createWoodPbrMaps, createSleeveMaps, createBrushedMetalMaps } from './PbrTextures.js';

// 背牆：胡桃木直紋吸音板＋兩排專輯唱片牆（可點擊切換）
export class RecordWall {
  constructor(scene, woodTexture, records, thumbTextures) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.group.position.set(-0.4, 0, -5.1);
    scene.add(this.group);

    this.slots = [];
    this.hoverIndex = -1;
    this.currentIndex = 0;
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2(9, 9);

    this._buildSlatPanel(woodTexture);
    this._buildShelfRails();
    this.rebuild(records, thumbTextures);
  }

  _buildSlatPanel(woodTexture) {
    const backing = new THREE.Mesh(
      new THREE.BoxGeometry(24, 7.2, 0.12),
      new THREE.MeshStandardMaterial({ color: 0x0d0b0a, roughness: 0.95 })
    );
    backing.position.set(0, 3.55, -0.12);
    backing.receiveShadow = true;
    this.group.add(backing);

    const slatTex = woodTexture.clone();
    slatTex.repeat.set(0.18, 2.4);
    slatTex.needsUpdate = true;
    const slatPbr = createWoodPbrMaps(woodTexture, 0.18, 2.4);
    this.slatMat = new THREE.MeshStandardMaterial({
      map: slatTex,
      bumpMap: slatPbr.bumpMap,
      bumpScale: 0.02,
      roughnessMap: slatPbr.roughnessMap,
      color: 0x765136,
      roughness: 0.66,
      metalness: 0.04
    });

    const count = 100;
    const slatGeo = new THREE.BoxGeometry(0.17, 7.2, 0.2);
    const slats = new THREE.InstancedMesh(slatGeo, this.slatMat, count);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < count; i++) {
      dummy.position.set(-11.9 + i * 0.24, 3.55, 0);
      dummy.updateMatrix();
      slats.setMatrixAt(i, dummy.matrix);
    }
    slats.receiveShadow = true;
    slats.castShadow = true;
    this.group.add(slats);
  }

  _buildShelfRails() {
    const metalPbr = createBrushedMetalMaps();
    const brass = new THREE.MeshStandardMaterial({
      color: 0xd4aa5c,
      bumpMap: metalPbr.bumpMap,
      bumpScale: 0.005,
      roughnessMap: metalPbr.roughnessMap,
      roughness: 0.34,
      metalness: 0.9
    });
    [0.26, 2.36].forEach((y) => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.07, 0.34), brass);
      rail.position.set(0, y, 0.22);
      rail.castShadow = true;
      this.group.add(rail);
    });
  }

  rebuild(records, thumbTextures) {
    this.slots.forEach((s) => {
      this.group.remove(s.group);
      s.cover.geometry.dispose();
      s.cover.material.dispose();
    });
    this.slots = [];

    const perRow = 6;
    const size = 1.55;
    const gapX = 2.0;
    const rowYs = [1.08, 3.18];
    const sleevePbr = createSleeveMaps();

    records.slice(0, perRow * 2).forEach((rec, i) => {
      const row = Math.floor(i / perRow);
      const col = i % perRow;
      const g = new THREE.Group();
      g.position.set((col - (perRow - 1) / 2) * gapX, rowYs[row], 0.3);
      g.rotation.x = -0.05;

      const frame = new THREE.Mesh(
        new THREE.BoxGeometry(size + 0.08, size + 0.08, 0.05),
        new THREE.MeshStandardMaterial({ color: 0x15120f, roughness: 0.65, metalness: 0.25 })
      );
      frame.position.z = -0.03;
      g.add(frame);

      // 實體暗房紙板唱片套（零自發光、唔會發白）
      const mat = new THREE.MeshPhysicalMaterial({
        map: thumbTextures[i] || null,
        color: 0xc8c0b4,
        roughnessMap: sleevePbr.roughnessMap,
        bumpMap: sleevePbr.bumpMap,
        bumpScale: 0.004,
        roughness: 0.76,
        metalness: 0.0,
        clearcoat: 0.12,
        clearcoatRoughness: 0.46,
        envMapIntensity: 0.3
      });
      const cover = new THREE.Mesh(new THREE.PlaneGeometry(size, size), mat);
      cover.userData.slotIndex = i;
      cover.castShadow = true;
      g.add(cover);

      this.group.add(g);
      this.slots.push({ group: g, cover, frame, baseY: g.position.y, mat });
    });
    this.setCurrent(Math.min(this.currentIndex, this.slots.length - 1));
  }

  setCurrent(index) {
    this.currentIndex = index;
  }

  updatePointer(clientX, clientY) {
    this.pointer.set((clientX / window.innerWidth) * 2 - 1, -(clientY / window.innerHeight) * 2 + 1);
  }

  clearPointer() {
    this.pointer.set(9, 9);
  }

  pick(camera) {
    this.raycaster.setFromCamera(this.pointer, camera);
    const hits = this.raycaster.intersectObjects(this.slots.map((s) => s.cover), false);
    return hits.length ? hits[0].object.userData.slotIndex : -1;
  }

  update(dt, camera, accentColor, allowHover) {
    this.hoverIndex = allowHover ? this.pick(camera) : -1;
    this.slots.forEach((slot, i) => {
      const isCurrent = i === this.currentIndex;
      const isHover = i === this.hoverIndex;
      const targetZ = isCurrent ? 0.55 : isHover ? 0.42 : 0.3;
      const targetScale = isCurrent ? 1.1 : isHover ? 1.06 : 1.0;
      slot.group.position.z = THREE.MathUtils.lerp(slot.group.position.z, targetZ, Math.min(1, dt * 8));
      const s = THREE.MathUtils.lerp(slot.group.scale.x, targetScale, Math.min(1, dt * 8));
      slot.group.scale.setScalar(s);

      slot.frame.material.color.lerp(isCurrent ? accentColor : new THREE.Color(0x15120f), Math.min(1, dt * 5));
    });
  }

  setTheme(theme) {
    this.slatMat.color.setHex(theme === 'neon' ? 0x2b2f3c : 0x7a5538);
  }
}
