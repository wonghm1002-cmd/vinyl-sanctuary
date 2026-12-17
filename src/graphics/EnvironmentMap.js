import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// 柔和攝影棚環境反射：令鋁合金唱盤、黃銅唱臂、金屬邊框有真實高光，而唔係死黑
export function applyStudioEnvironment(renderer, scene, intensity = 0.62) {
  try {
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envScene = new RoomEnvironment();
    const target = pmrem.fromScene(envScene, 0.04);
    scene.environment = target.texture;
    scene.environmentIntensity = intensity;
    envScene.traverse((o) => {
      o.geometry?.dispose?.();
      o.material?.dispose?.();
    });
    pmrem.dispose();
    return true;
  } catch {
    return false;
  }
}

export function setEnvironmentIntensity(scene, value) {
  scene.environmentIntensity = value;
}
