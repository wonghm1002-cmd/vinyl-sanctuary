import * as THREE from 'three';
import { createVinylMaterial } from './VinylShader.js';

export class TurntableBuilder {
  constructor(scene, woodTexture, initialCoverTex) {
    this.scene = scene;
    this.root = new THREE.Group();
    // Slight offset to the right so standing album jacket on the left creates balanced gallery framing
    this.root.position.set(0.05, 0, 0.1);
    scene.add(this.root);

    this.spinAngle = 0;
    this.spinVelocity = 0;
    this.targetRpm = 33.33;
    this.playing = true;
    this.armProgress = 1.0; // 0 = parked on rest, 1 = needle dropped on groove
    this.swapAnimTimer = 0;

    this._initMaterials(woodTexture, initialCoverTex);
    this._buildPlinth();
    this._buildPlatterAndVinyl(initialCoverTex);
    this._buildTonearm();
    this._buildAlbumDisplayStand(initialCoverTex);
  }

  _initMaterials(woodTex, initialCoverTex) {
    this.walnutMat = new THREE.MeshStandardMaterial({
      map: woodTex,
      color: 0x8f6647,
      roughness: 0.46,
      metalness: 0.08
    });

    this.obsidianPlinthMat = new THREE.MeshStandardMaterial({
      color: 0x13161d,
      roughness: 0.28,
      metalness: 0.65
    });

    this.brushedMetalMat = new THREE.MeshStandardMaterial({
      color: 0xd8dce4,
      roughness: 0.26,
      metalness: 0.9
    });

    this.brassMat = new THREE.MeshStandardMaterial({
      color: 0xd9b166,
      roughness: 0.28,
      metalness: 0.88
    });

    this.matteBlackMat = new THREE.MeshStandardMaterial({
      color: 0x16181e,
      roughness: 0.65,
      metalness: 0.35
    });

    this.strobeLedMat = new THREE.MeshStandardMaterial({
      color: 0xff5424,
      emissive: new THREE.Color(0xff4218),
      emissiveIntensity: 3.4
    });

    this.albumFrontMat = new THREE.MeshStandardMaterial({
      map: initialCoverTex,
      roughness: 0.42,
      metalness: 0.04
    });
  }

  _buildPlinth() {
    // Audiophile heavy plinth chassis (6.8 x 0.72 x 5.4)
    this.plinthMesh = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.72, 5.4), this.walnutMat);
    this.plinthMesh.position.y = 0.52;
    this.plinthMesh.castShadow = true;
    this.plinthMesh.receiveShadow = true;
    this.root.add(this.plinthMesh);

    // Subtle brass inlay accent line around plinth waist
    const trim = new THREE.Mesh(new THREE.BoxGeometry(6.84, 0.045, 5.44), this.brassMat);
    trim.position.y = 0.24;
    this.root.add(trim);

    // 4 machined isolation feet
    [[-2.9, -2.2], [2.9, -2.2], [-2.9, 2.2], [2.9, 2.2]].forEach(([fx, fz]) => {
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.28, 0.22, 20), this.brassMat);
      foot.position.set(fx, 0.11, fz);
      foot.castShadow = true;
      this.root.add(foot);
    });

    // Front-left power knob + iconic orange strobe speed lamp
    const powerKnob = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.18, 20), this.matteBlackMat);
    powerKnob.position.set(-2.75, 0.94, 2.05);
    this.root.add(powerKnob);

    const strobeHousing = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.24, 14), this.brushedMetalMat);
    strobeHousing.position.set(-2.45, 0.98, 1.55);
    this.root.add(strobeHousing);

    const strobeBulb = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 10), this.strobeLedMat);
    strobeBulb.position.set(-2.36, 1.03, 1.48);
    this.root.add(strobeBulb);

    this.strobeLight = new THREE.PointLight(0xff4a1c, 1.6, 3.2, 2);
    this.strobeLight.position.set(-2.2, 1.15, 1.35);
    this.root.add(this.strobeLight);

    // Front-right pitch control fader groove & slider
    const pitchTrack = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.03, 1.45), this.matteBlackMat);
    pitchTrack.position.set(2.85, 0.89, 1.45);
    this.root.add(pitchTrack);

    const pitchKnob = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.22), this.brushedMetalMat);
    pitchKnob.position.set(2.85, 0.96, 1.45);
    this.root.add(pitchKnob);
  }

  _buildPlatterAndVinyl(initialCoverTex) {
    this.platterGroup = new THREE.Group();
    this.platterGroup.position.set(-0.58, 0.9, 0.0);
    this.root.add(this.platterGroup);

    // Heavy machined aluminum platter
    const platter = new THREE.Mesh(new THREE.CylinderGeometry(2.38, 2.46, 0.22, 64), this.brushedMetalMat);
    platter.position.y = 0.11;
    platter.castShadow = true;
    platter.receiveShadow = true;
    this.platterGroup.add(platter);

    // Strobe timing dots along outer aluminum bevel
    const dotGeo = new THREE.SphereGeometry(0.025, 6, 6);
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      const dot = new THREE.Mesh(dotGeo, this.matteBlackMat);
      dot.position.set(Math.cos(a) * 2.42, 0.11, Math.sin(a) * 2.42);
      this.platterGroup.add(dot);
    }

    // Black rubber audiophile mat
    const mat = new THREE.Mesh(new THREE.CylinderGeometry(2.32, 2.32, 0.03, 64), this.matteBlackMat);
    mat.position.y = 0.23;
    this.platterGroup.add(mat);

    // 12-inch Vinyl LP Disc using custom Anisotropic Micro-Groove Shader
    this.vinylMaterial = createVinylMaterial(initialCoverTex);
    const discGeo = new THREE.CircleGeometry(2.28, 96);
    discGeo.rotateX(-Math.PI / 2);
    this.vinylMesh = new THREE.Mesh(discGeo, this.vinylMaterial);
    this.vinylMesh.position.y = 0.262;
    this.platterGroup.add(this.vinylMesh);

    // Subtle vinyl outer thickness rim
    const vinylRim = new THREE.Mesh(new THREE.CylinderGeometry(2.28, 2.28, 0.024, 72, 1, true), this.matteBlackMat);
    vinylRim.position.y = 0.25;
    this.platterGroup.add(vinylRim);

    // Stainless steel center spindle pin
    const spindle = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.34, 16), this.brushedMetalMat);
    spindle.position.y = 0.32;
    this.platterGroup.add(spindle);
  }

  _buildTonearm() {
    // Tonearm gimbal base at rear-right corner of plinth
    this.tonearmBase = new THREE.Group();
    this.tonearmBase.position.set(2.38, 0.88, -1.55);
    this.root.add(this.tonearmBase);

    const ringBase = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.68, 0.14, 32), this.matteBlackMat);
    ringBase.position.y = 0.07;
    this.tonearmBase.add(ringBase);

    const gimbalRing = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.045, 10, 24), this.brushedMetalMat);
    gimbalRing.position.y = 0.42;
    this.tonearmBase.add(gimbalRing);

    // Rotating yaw + lift pivot for the S-shaped tonearm
    this.tonearmYawPivot = new THREE.Group();
    this.tonearmYawPivot.position.y = 0.42;
    this.tonearmBase.add(this.tonearmYawPivot);

    this.tonearmLiftPivot = new THREE.Group();
    this.tonearmYawPivot.add(this.tonearmLiftPivot);

    // Rear brass counterweight
    const counterweight = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.38, 20), this.brassMat);
    counterweight.rotation.x = Math.PI / 2;
    counterweight.position.z = -0.58;
    this.tonearmLiftPivot.add(counterweight);

    // Curved S-shaped brushed chrome arm tube
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, -0.5),
      new THREE.Vector3(0, 0, 0.8),
      new THREE.Vector3(0.08, 0, 1.85),
      new THREE.Vector3(-0.22, -0.02, 2.75),
      new THREE.Vector3(-0.48, -0.04, 3.35)
    ]);
    const tubeGeo = new THREE.TubeGeometry(curve, 32, 0.036, 12, false);
    const tube = new THREE.Mesh(tubeGeo, this.brushedMetalMat);
    tube.castShadow = true;
    this.tonearmLiftPivot.add(tube);

    // Matte black headshell + gold audiophile cartridge
    const headshell = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.09, 0.44), this.matteBlackMat);
    headshell.position.set(-0.56, -0.05, 3.55);
    headshell.rotation.y = -0.44;
    headshell.castShadow = true;
    this.tonearmLiftPivot.add(headshell);

    const cartridge = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.24), this.brassMat);
    cartridge.position.set(-0.56, -0.14, 3.55);
    cartridge.rotation.y = -0.44;
    this.tonearmLiftPivot.add(cartridge);
  }

  _buildAlbumDisplayStand(initialCoverTex) {
    // Standing 3D LP Jacket displayed on minimalist brass easel behind-left of turntable!
    this.sleeveGroup = new THREE.Group();
    this.sleeveGroup.position.set(-5.5, 0, 0.7);
    this.sleeveGroup.rotation.y = 0.5;
    this.sleeveGroup.scale.setScalar(0.7);
    this.scene.add(this.sleeveGroup);

    // Walnut & brass gallery easel base
    const easelBase = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.22, 1.05), this.walnutMat);
    easelBase.position.y = 0.11;
    easelBase.castShadow = true;
    easelBase.receiveShadow = true;
    this.sleeveGroup.add(easelBase);

    const brassLip = new THREE.Mesh(new THREE.BoxGeometry(3.45, 0.08, 0.08), this.brassMat);
    brassLip.position.set(0, 0.25, 0.36);
    this.sleeveGroup.add(brassLip);

    // Physical 12" Cardboard Album Jacket (3.65 x 3.65 x 0.09)
    this.jacketPivot = new THREE.Group();
    this.jacketPivot.position.set(0, 2.02, 0.05);
    this.jacketPivot.rotation.x = -0.16;
    this.sleeveGroup.add(this.jacketPivot);

    const sideMat = new THREE.MeshStandardMaterial({ color: 0x1c1b1a, roughness: 0.75 });
    const jacketMats = [sideMat, sideMat, sideMat, sideMat, this.albumFrontMat, sideMat];
    this.jacketMesh = new THREE.Mesh(new THREE.BoxGeometry(3.65, 3.65, 0.085), jacketMats);
    this.jacketMesh.castShadow = true;
    this.jacketMesh.receiveShadow = true;
    this.jacketPivot.add(this.jacketMesh);

    // Subtle ivory inner paper sleeve peeking 2.5% out of right edge for realism
    const innerSleeve = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 3.5, 0.04),
      new THREE.MeshStandardMaterial({ color: 0xebe4d4, roughness: 0.85 })
    );
    innerSleeve.position.set(1.86, 0, 0);
    this.jacketPivot.add(innerSleeve);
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
    // Trigger subtle tactile lift-and-drop record swap animation
    this.swapAnimTimer = 0.65;
  }

  setPlaying(isPlaying) {
    this.playing = isPlaying;
  }

  setRpm(rpm) {
    this.targetRpm = rpm;
  }

  update(dt, elapsed, cameraPos, audioEnergy = 0) {
    // 1. Smoothly accelerate / brake platter rotation (33⅓ RPM = 3.49 rad/s, 45 RPM = 4.71 rad/s)
    const targetRadPerSec = this.playing ? (this.targetRpm / 60) * Math.PI * 2 : 0;
    this.spinVelocity = THREE.MathUtils.lerp(this.spinVelocity, targetRadPerSec, Math.min(1, dt * 2.8));
    this.spinAngle = (this.spinAngle + this.spinVelocity * dt) % (Math.PI * 200);
    this.platterGroup.rotation.y = -this.spinAngle;

    // 2. Smooth swap lift animation when switching records
    if (this.swapAnimTimer > 0) {
      this.swapAnimTimer = Math.max(0, this.swapAnimTimer - dt);
      const lift = Math.sin((this.swapAnimTimer / 0.65) * Math.PI);
      this.vinylMesh.position.y = 0.262 + lift * 0.35;
      this.jacketPivot.position.y = 2.02 + lift * 0.22;
    } else {
      this.vinylMesh.position.y = 0.262;
      this.jacketPivot.position.y = 2.02;
    }

    // 3. Articulated Tonearm swing & needle drop animation
    const wantDrop = this.playing && this.swapAnimTimer <= 0.12 ? 1 : 0;
    this.armProgress = THREE.MathUtils.lerp(this.armProgress, wantDrop, Math.min(1, dt * 3.2));

    // Rest yaw = 0.08 rad (parked on right), Playing yaw = 0.44..0.52 rad (tracking grooves!)
    const trackSweep = Math.sin(elapsed * 0.04) * 0.04;
    this.tonearmYawPivot.rotation.y = THREE.MathUtils.lerp(0.06, 0.46 + trackSweep, this.armProgress);
    // Lift arm slightly when moving between rest and groove, drop cleanly onto vinyl at 1.0
    const arcLift = Math.sin(this.armProgress * Math.PI) * 0.14;
    this.tonearmLiftPivot.rotation.x = -(arcLift + (1 - this.armProgress) * 0.06);

    // 4. Update Vinyl Shader uniforms
    this.vinylMaterial.uniforms.uCameraPos.value.copy(cameraPos);
    this.vinylMaterial.uniforms.uSpinAngle.value = this.spinAngle;
    this.vinylMaterial.uniforms.uAudioEnergy.value = audioEnergy;
  }
}
