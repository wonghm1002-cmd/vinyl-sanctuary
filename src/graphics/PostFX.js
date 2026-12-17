import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

// 4× MSAA 硬件抗鋸齒＋極克制 HDR 電影微光（邊緣刀鋒銳利，零狗牙鋸齒）
export class PostFX {
  constructor(renderer, scene, camera) {
    this.renderer = renderer;
    this.scene = scene;
    this.camera = camera;
    this.enabled = true;

    try {
      const pr = renderer.getPixelRatio();
      const w = window.innerWidth;
      const h = window.innerHeight;
      const rt = new THREE.WebGLRenderTarget(Math.max(1, Math.floor(w * pr)), Math.max(1, Math.floor(h * pr)), {
        type: THREE.HalfFloatType,
        samples: 4
      });
      this.composer = new EffectComposer(renderer, rt);
      this.composer.setPixelRatio(pr);
      this.composer.setSize(w, h);
      this.composer.addPass(new RenderPass(scene, camera));
      this.bloomPass = new UnrealBloomPass(
        new THREE.Vector2(w, h),
        0.16, // 克制柔和光暈
        0.45,
        1.6   // 門檻極高：只影響枱燈燈泡與紅燈，唱片與金屬零泛白
      );
      this.composer.addPass(this.bloomPass);
      this.composer.addPass(new OutputPass());
    } catch {
      this.composer = null;
      this.enabled = false;
    }
  }

  setEnabled(flag) {
    this.enabled = Boolean(flag) && Boolean(this.composer);
  }

  setSize(w, h) {
    if (!this.composer) return;
    this.composer.setPixelRatio(this.renderer.getPixelRatio());
    this.composer.setSize(w, h);
    this.bloomPass?.resolution?.set(w, h);
  }

  render() {
    if (this.enabled && this.composer) this.composer.render();
    else this.renderer.render(this.scene, this.camera);
  }
}
