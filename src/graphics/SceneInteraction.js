import * as THREE from 'three';

// 3D 場景互動：滑鼠指向高亮＋點擊唱臂落針／枱燈搖擺開關／咖啡水波紋／唱片牆換碟
export function bindSceneInteractions(app, canvas) {
  if (!canvas) return;
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();

  const updateRay = (e) => {
    pointer.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
    raycaster.setFromCamera(pointer, app.camera);
  };

  canvas.addEventListener('pointermove', (e) => {
    app.mouseX = (e.clientX / window.innerWidth - 0.5) * 2;
    app.mouseY = (e.clientY / window.innerHeight - 0.5) * 2;
    app.wall?.updatePointer(e.clientX, e.clientY);
    if (!app.has3D) return;
    updateRay(e);
    const hit = app.turntable?.pickTonearm(raycaster)
      || app.props?.pickProp(raycaster)
      || (app.wall?.pick(app.camera) >= 0);
    canvas.style.cursor = hit ? 'pointer' : 'default';
  });

  canvas.addEventListener('pointerleave', () => {
    app.wall?.clearPointer();
    canvas.style.cursor = 'default';
  });

  canvas.addEventListener('click', (e) => {
    if (!app.has3D) return;
    updateRay(e);
    if (app.turntable?.pickTonearm(raycaster)) {
      const nextPlaying = !app.isPlaying;
      app.togglePlay();
      app.toast(nextPlaying ? '唱臂落針播放' : '唱臂抬起暫停', 1800);
      return;
    }
    const prop = app.props?.pickProp(raycaster);
    if (prop === 'lamp') {
      const on = app.props.toggleLamp();
      app.audio.playLampClick();
      app.toast(on ? '枱燈已開啟' : '枱燈已熄滅', 1600);
      return;
    }
    if (prop === 'coffee') {
      app.props.triggerCoffeeRipple();
      app.audio.playCoffeeClink();
      return;
    }
    app.wall?.updatePointer(e.clientX, e.clientY);
    const idx = app.wall?.pick(app.camera) ?? -1;
    if (idx >= 0 && idx !== app.currentIndex) app.selectRecord(idx, { userInitiated: true });
  });

  canvas.addEventListener('dblclick', () => app.doFullscreen());
}
