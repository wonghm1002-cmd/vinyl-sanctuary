import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createVinylMaterial } from './VinylShader.js';
import {
  createWoodPbrMaps,
  createBrushedMetalMaps,
  createSleeveMaps,
  createContactShadowTexture
} from './PbrTextures.js';

export class TurntableBuilder {
  constructor(scene, woodTexture, initialCoverTex) {
    this.scene = scene;
    this.root = new THREE.Group();
    this.root.position.set(0.05, 0, 0.1);
    scene.add(this.root);

    this.spinAngle = 0;
    this.spinVelocity = 0;
    this.targetRpm = 33.33;
    this.playing = true;
    this.armProgress = 0.0; // 0 = parked on rest, 1 = needle dropped on groove
    this.swapAnimTimer = 0;
    this.tonearmHitMeshes = [];

    this._initMaterials(woodTexture, initialCoverTex);
    this._buildPlinth();
    this._buildPlatterAndVinyl(initialCoverTex);
    this._buildTonearm();
    this._buildAlbumDisplayStand(initialCoverTex);
  }

  _initMaterials(woodTex, initialCoverTex) {
    const woodPbr = createWoodPbrMaps(woodTex, 1, 1);
    const metalPbr = createBrushedMetalMaps();
    const sleevePbr = createSleeveMaps();
    this.contactShadowTex = createContactShadowTexture();

    this.walnutMat = new THREE.MeshStandardMaterial({
      map: woodTex,
      bumpMap: woodPbr.bumpMap,
      bumpScale: 0.022,
      roughnessMap: woodPbr.roughnessMap,
      color: 0x8a6142,
      roughness: 0.62,
      metalness: 0.06
    });

    this.obsidianPlinthMat = new THREE.MeshPhysicalMaterial({
      color: 0x11141b,
      roughness: 0.22,
      metalness: 0.55,
      clearcoat: 0.5,
      clearcoatRoughness: 0.18
    });

    this.brushedMetalMat = new THREE.MeshStandardMaterial({
      color: 0xd5dae2,
      bumpMap: metalPbr.bumpMap,
      bumpScale: 0.008,
      roughnessMap: metalPbr.roughnessMap,
      roughness: 0.34,
      metalness: 0.92
    });

    this.brassMat = new THREE.MeshStandardMaterial({
      color: 0xd6ad60,
      bumpMap: metalPbr.bumpMap,
      bumpScale: 0.006,
      roughnessMap: metalPbr.roughnessMap,
      roughness: 0.32,
      metalness: 0.9
    });

    this.matteBlackMat = new THREE.MeshStandardMaterial({
      color: 0x15171c,
      roughness: 0.68,
      metalness: 0.28
    });

    this.strobeLedMat = new THREE.MeshStandardMaterial({
      color: 0xff5a28,
      emissive: new THREE.Color(0xff4214),
      emissiveIntensity: 3.6
    });

    // 實體啞面紙板＋極淡保護套微光（零自發光、暗房唔過曝）
    this.albumFrontMat = new THREE.MeshPhysicalMaterial({
      map: initialCoverTex,
      color: 0xd0c9be,
      roughnessMap: sleevePbr.roughnessMap,
      bumpMap: sleevePbr.bumpMap,
      bumpScale: 0.005,
      roughness: 0.72,
      metalness: 0.0,
      clearcoat: 0.14,
      clearcoatRoughness: 0.42,
      envMapIntensity: 0.35
    });
  }

  _addContactShadow(parent, w, d, x, y, z, opacity = 0.72) {
    const plane = new THREE.Mesh(
      new THREE.PlaneGeometry(w, d),
      new THREE.MeshBasicMaterial({
        map: this.contactShadowTex,
        transparent: true,
        opacity,
        depthWrite: false
      })
    );
    plane.rotation.x = -Math.PI / 2;
    plane.position.set(x, y, z);
    parent.add(plane);
    return plane;
  }

  _buildPlinth() {
    // 接地軟陰影，令成部唱盤實淨壓喺張木枱上
    this._addContactShadow(this.root, 8.2, 6.8, 0, 0.006, 0, 0.78);

    // 圓角倒角實木唱盤機身（消除生硬 90° CG 銳角）
    this.plinthMesh = new THREE.Mesh(new RoundedBoxGeometry(6.8, 0.72, 5.4, 4, 0.075), this.walnutMat);
    this.plinthMesh.position.y = 0.52;
    this.plinthMesh.castShadow = true;
    this.plinthMesh.receiveShadow = true;
    this.root.add(this.plinthMesh);

    // 機身腰線黃銅嵌條
    const trim = new THREE.Mesh(new RoundedBoxGeometry(6.85, 0.048, 5.45, 2, 0.015), this.brassMat);
    trim.position.y = 0.24;
    this.root.add(trim);

    // 4 隻金屬避震腳＋腳底深色接觸影
    [[-2.9, -2.2], [2.9, -2.2], [-2.9, 2.2], [2.9, 2.2]].forEach(([fx, fz]) => {
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.26, 0.22, 24), this.brassMat);
      foot.position.set(fx, 0.11, fz);
      foot.castShadow = true;
      this.root.add(foot);
      this._addContactShadow(this.root, 0.92, 0.92, fx, 0.008, fz, 0.82);
    });

    // 左前電源旋鈕＋頻閃測速紅燈
    const powerKnob = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.27, 0.18, 24), this.matteBlackMat);
    powerKnob.position.set(-2.75, 0.94, 2.05);
    this.root.add(powerKnob);
    const powerCap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.2, 0.2, 0.02, 24),
      new THREE.MeshStandardMaterial({ color: 0x3b3f47, roughness: 0.45, metalness: 0.75 })
    );
    powerCap.position.set(-2.75, 1.035, 2.05);
    this.root.add(powerCap);

    const strobeHousing = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.24, 16), this.brushedMetalMat);
    strobeHousing.position.set(-2.45, 0.98, 1.55);
    this.root.add(strobeHousing);

    const strobeBulb = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 10), this.strobeLedMat);
    strobeBulb.position.set(-2.36, 1.03, 1.48);
    this.root.add(strobeBulb);

    this.strobeLight = new THREE.PointLight(0xff4a1c, 1.6, 3.2, 2);
    this.strobeLight.position.set(-2.2, 1.15, 1.35);
    this.root.add(this.strobeLight);

    // 右前調速滑桿
    const pitchTrack = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.03, 1.45), this.matteBlackMat);
    pitchTrack.position.set(2.85, 0.89, 1.45);
    this.root.add(pitchTrack);

    const pitchKnob = new THREE.Mesh(new RoundedBoxGeometry(0.28, 0.14, 0.22, 2, 0.02), this.brushedMetalMat);
    pitchKnob.position.set(2.85, 0.96, 1.45);
    this.root.add(pitchKnob);
  }

  _buildPlatterAndVinyl(initialCoverTex) {
    this.platterGroup = new THREE.Group();
    this.platterGroup.position.set(-0.58, 0.9, 0.0);
    this.root.add(this.platterGroup);

    // 重型拉絲鋁合金轉盤
    const platter = new THREE.Mesh(new THREE.CylinderGeometry(2.38, 2.46, 0.22, 64), this.brushedMetalMat);
    platter.position.y = 0.11;
    platter.castShadow = true;
    platter.receiveShadow = true;
    this.platterGroup.add(platter);

    // 外圈頻閃測速點
    const dotGeo = new THREE.SphereGeometry(0.025, 6, 6);
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      const dot = new THREE.Mesh(dotGeo, this.matteBlackMat);
      dot.position.set(Math.cos(a) * 2.42, 0.11, Math.sin(a) * 2.42);
      this.platterGroup.add(dot);
    }

    // 黑色發燒避震膠墊
    const mat = new THREE.Mesh(new THREE.CylinderGeometry(2.32, 2.32, 0.03, 64), this.matteBlackMat);
    mat.position.y = 0.23;
    this.platterGroup.add(mat);

    // 12 吋黑膠碟（自訂各向異性微坑紋 Shader）
    this.vinylMaterial = createVinylMaterial(initialCoverTex);
    const discGeo = new THREE.CircleGeometry(2.28, 96);
    discGeo.rotateX(-Math.PI / 2);
    this.vinylMesh = new THREE.Mesh(discGeo, this.vinylMaterial);
    this.vinylMesh.position.y = 0.262;
    this.platterGroup.add(this.vinylMesh);

    const vinylRim = new THREE.Mesh(new THREE.CylinderGeometry(2.28, 2.28, 0.024, 72, 1, true), this.matteBlackMat);
    vinylRim.position.y = 0.25;
    this.platterGroup.add(vinylRim);

    // 精緻不鏽鋼中心軸＋低矮細銅環（完全唔遮住碟心封面相）
    const spindleCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.095, 0.028, 24), this.brassMat);
    spindleCollar.position.y = 0.276;
    this.platterGroup.add(spindleCollar);

    const spindle = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.038, 0.24, 18), this.brushedMetalMat);
    spindle.position.y = 0.36;
    this.platterGroup.add(spindle);
  }

  _buildTonearm() {
    this.tonearmBase = new THREE.Group();
    this.tonearmBase.position.set(2.38, 0.88, -1.55);
    this.root.add(this.tonearmBase);

    const ringBase = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.68, 0.14, 32), this.matteBlackMat);
    ringBase.position.y = 0.07;
    this.tonearmBase.add(ringBase);

    // 黃銅防滑轉盤（Anti-skate dial）
    const antiSkate = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.12, 18), this.brassMat);
    antiSkate.position.set(0.46, 0.16, 0.24);
    this.tonearmBase.add(antiSkate);

    // 精密 Technics 風格雙軸唱臂軸承座（取代原本浮空大圓環）
    const vtaRing = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.5, 0.1, 32), this.brushedMetalMat);
    vtaRing.position.y = 0.18;
    this.tonearmBase.add(vtaRing);

    const gimbalBlock = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.34, 24), this.matteBlackMat);
    gimbalBlock.position.y = 0.36;
    gimbalBlock.castShadow = true;
    this.tonearmBase.add(gimbalBlock);

    [-0.19, 0.19].forEach((px) => {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.3, 0.12), this.brushedMetalMat);
      pillar.position.set(px, 0.44, 0);
      this.tonearmBase.add(pillar);
    });
    const bridgeCap = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.055, 0.14), this.brushedMetalMat);
    bridgeCap.position.set(0, 0.59, 0);
    this.tonearmBase.add(bridgeCap);
    const pivotScrew = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.04, 16), this.brassMat);
    pivotScrew.position.set(0, 0.63, 0);
    this.tonearmBase.add(pivotScrew);

    // 右側唱臂支撐座（停機時承托唱臂）
    const restPost = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.34, 14), this.matteBlackMat);
    restPost.position.set(0.24, 0.17, 1.45);
    this.tonearmBase.add(restPost);

    const restCradle = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.022, 8, 16, Math.PI), this.brushedMetalMat);
    restCradle.position.set(0.24, 0.36, 1.45);
    restCradle.rotation.z = Math.PI;
    this.tonearmBase.add(restCradle);

    this.tonearmYawPivot = new THREE.Group();
    this.tonearmYawPivot.position.y = 0.42;
    this.tonearmBase.add(this.tonearmYawPivot);

    this.tonearmLiftPivot = new THREE.Group();
    this.tonearmYawPivot.add(this.tonearmLiftPivot);

    // 黃銅尾錘＋黑色針壓刻度環
    const counterweight = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.34, 24), this.brassMat);
    counterweight.rotation.x = Math.PI / 2;
    counterweight.position.z = -0.58;
    this.tonearmLiftPivot.add(counterweight);

    const dialRing = new THREE.Mesh(new THREE.CylinderGeometry(0.158, 0.158, 0.08, 24), this.matteBlackMat);
    dialRing.rotation.x = Math.PI / 2;
    dialRing.position.z = -0.43;
    this.tonearmLiftPivot.add(dialRing);

    // S 形拉絲鉻金屬唱臂
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, -0.5),
      new THREE.Vector3(0, 0, 0.8),
      new THREE.Vector3(0.08, 0, 1.85),
      new THREE.Vector3(-0.22, -0.02, 2.75),
      new THREE.Vector3(-0.48, -0.04, 3.35)
    ]);
    const tubeGeo = new THREE.TubeGeometry(curve, 36, 0.036, 12, false);
    const tube = new THREE.Mesh(tubeGeo, this.brushedMetalMat);
    tube.castShadow = true;
    this.tonearmLiftPivot.add(tube);

    // 唱頭蓋＋黃銅唱頭＋鑽石唱針尖＋指撥桿
    const headshell = new THREE.Mesh(new RoundedBoxGeometry(0.2, 0.075, 0.44, 2, 0.015), this.matteBlackMat);
    headshell.position.set(-0.56, -0.04, 3.55);
    headshell.rotation.y = -0.42;
    headshell.castShadow = true;
    this.tonearmLiftPivot.add(headshell);

    const fingerLift = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.22, 8), this.brushedMetalMat);
    fingerLift.position.set(-0.42, -0.03, 3.58);
    fingerLift.rotation.z = Math.PI / 2 - 0.2;
    this.tonearmLiftPivot.add(fingerLift);

    const cartridge = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.24), this.brassMat);
    cartridge.position.set(-0.56, -0.095, 3.55);
    cartridge.rotation.y = -0.42;
    this.tonearmLiftPivot.add(cartridge);

    const stylus = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.055, 8), this.brushedMetalMat);
    stylus.position.set(-0.58, -0.148, 3.58);
    stylus.rotation.x = Math.PI;
    this.tonearmLiftPivot.add(stylus);

    // 較寬鬆嘅透明點擊感應盒（方便直接點擊唱臂／唱頭落針與抬針）
    const hitBox = new THREE.Mesh(
      new THREE.BoxGeometry(1.15, 0.55, 4.3),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitBox.position.set(-0.22, -0.04, 1.85);
    this.tonearmLiftPivot.add(hitBox);
    this.tonearmHitMeshes = [hitBox, tube, headshell, cartridge, ringBase];
  }

  _buildAlbumDisplayStand(initialCoverTex) {
    this.sleeveGroup = new THREE.Group();
    this.sleeveGroup.position.set(-5.5, 0, 0.7);
    this.sleeveGroup.rotation.y = 0.5;
    this.sleeveGroup.scale.setScalar(0.7);
    this.scene.add(this.sleeveGroup);

    this._addContactShadow(this.sleeveGroup, 4.4, 2.2, 0, 0.007, 0.05, 0.78);

    const easelBase = new THREE.Mesh(new RoundedBoxGeometry(3.5, 0.22, 1.05, 3, 0.04), this.walnutMat);
    easelBase.position.y = 0.11;
    easelBase.castShadow = true;
    easelBase.receiveShadow = true;
    this.sleeveGroup.add(easelBase);

    const brassLip = new THREE.Mesh(new RoundedBoxGeometry(3.45, 0.08, 0.08, 2, 0.015), this.brassMat);
    brassLip.position.set(0, 0.25, 0.36);
    this.sleeveGroup.add(brassLip);

    this.jacketPivot = new THREE.Group();
    this.jacketPivot.position.set(0, 2.02, 0.05);
    this.jacketPivot.rotation.x = -0.16;
    this.sleeveGroup.add(this.jacketPivot);

    const sideMat = new THREE.MeshStandardMaterial({ color: 0x1c1b1a, roughness: 0.78 });
    const jacketMats = [sideMat, sideMat, sideMat, sideMat, this.albumFrontMat, sideMat];
    this.jacketMesh = new THREE.Mesh(new THREE.BoxGeometry(3.65, 3.65, 0.085), jacketMats);
    this.jacketMesh.castShadow = true;
    this.jacketMesh.receiveShadow = true;
    this.jacketPivot.add(this.jacketMesh);

    const innerSleeve = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 3.5, 0.04),
      new THREE.MeshStandardMaterial({ color: 0xe6decb, roughness: 0.88 })
    );
    innerSleeve.position.set(1.86, 0, 0);
    this.jacketPivot.add(innerSleeve);
  }

  pickTonearm(raycaster) {
    return raycaster.intersectObjects(this.tonearmHitMeshes, false).length > 0;
  }

  setRoomTheme(theme) {
    this.plinthMesh.material = theme === 'neon' ? this.obsidianPlinthMat : this.walnutMat;
  }

  setVinylFinish(finishIndex) {
    this.vinylMaterial.uniforms.uFinish.value = finishIndex;
  }

  setAlbumTexture(texture, palette) {
    this.vinylMaterial.uniforms.uLabelMap.value = texture;
    this.albumFrontMat.map = texture;
    this.albumFrontMat.needsUpdate = true;

    if (palette) {
      this.vinylMaterial.uniforms.uAccentColor.value.copy(palette.primary);
      this.vinylMaterial.uniforms.uSecondaryColor.value.copy(palette.secondary);
    }
    this.swapAnimTimer = 0.65;
  }

  setPlaying(isPlaying) {
    this.playing = isPlaying;
  }

  setRpm(rpm) {
    this.targetRpm = rpm;
  }

  update(dt, elapsed, cameraPos, audioEnergy = 0) {
    const targetRadPerSec = this.playing ? (this.targetRpm / 60) * Math.PI * 2 : 0;
    this.spinVelocity = THREE.MathUtils.lerp(this.spinVelocity, targetRadPerSec, Math.min(1, dt * 2.8));
    this.spinAngle = (this.spinAngle + this.spinVelocity * dt) % (Math.PI * 200);
    this.platterGroup.rotation.y = -this.spinAngle;

    if (this.swapAnimTimer > 0) {
      this.swapAnimTimer = Math.max(0, this.swapAnimTimer - dt);
      const lift = Math.sin((this.swapAnimTimer / 0.65) * Math.PI);
      this.vinylMesh.position.y = 0.262 + lift * 0.35;
      this.jacketPivot.position.y = 2.02 + lift * 0.22;
    } else {
      this.vinylMesh.position.y = 0.262;
      this.jacketPivot.position.y = 2.02;
    }

    // 唱臂由右側支架 (+0.16) 順滑擺入黑膠坑紋 (-0.46) 落針
    const wantDrop = this.playing && this.swapAnimTimer <= 0.12 ? 1 : 0;
    this.armProgress = THREE.MathUtils.lerp(this.armProgress, wantDrop, Math.min(1, dt * 3.0));
    const trackSweep = Math.sin(elapsed * 0.04) * 0.04;
    this.tonearmYawPivot.rotation.y = THREE.MathUtils.lerp(0.16, -0.46 + trackSweep, this.armProgress);
    const arcLift = Math.sin(this.armProgress * Math.PI) * 0.14;
    this.tonearmLiftPivot.rotation.x = -(arcLift + (1 - this.armProgress) * 0.05);

    this.vinylMaterial.uniforms.uCameraPos.value.copy(cameraPos);
    this.vinylMaterial.uniforms.uSpinAngle.value = this.spinAngle;
    this.vinylMaterial.uniforms.uAudioEnergy.value = audioEnergy;
  }
}
