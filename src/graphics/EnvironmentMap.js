import * as THREE from 'three';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// 真實深夜暖光室內 HDRI（Poly Haven CC0 warm_bar_1k.hdr）
// 令鋁盤、黃銅唱臂、陶瓷杯同透明唱片套反射出真實暖燈書房光影，徹底消除冷白 CG 膠感
export function applyStudioEnvironment(renderer, scene, intensity = 0.72) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  return new Promise((resolve) => {
    const loader = new RGBELoader();
    loader.load(
      './assets/env_warm_bar_1k.hdr',
      (hdrTex) => {
        const envRT = pmrem.fromEquirectangular(hdrTex);
        scene.environment = envRT.texture;
        scene.environmentIntensity = intensity;
        hdrTex.dispose();
        pmrem.dispose();
        resolve(true);
      },
      undefined,
      () => {
        try {
          const envScene = new RoomEnvironment();
          const target = pmrem.fromScene(envScene, 0.04);
          scene.environment = target.texture;
          scene.environmentIntensity = intensity * 0.75;
          envScene.traverse((o) => {
            o.geometry?.dispose?.();
            o.material?.dispose?.();
          });
        } catch {
          // 忽略低階裝置不支援
        }
        pmrem.dispose();
        resolve(false);
      }
    );
  });
}

export function setEnvironmentIntensity(scene, value) {
  scene.environmentIntensity = value;
}
