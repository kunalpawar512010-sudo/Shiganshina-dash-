import * as THREE from 'three';

export interface ProceduralTexturePack {
  cobbleMap: THREE.CanvasTexture;
  cobbleBump: THREE.CanvasTexture;
  facadeMap: THREE.CanvasTexture;
  wallStoneMap: THREE.CanvasTexture;
  wallStoneBump: THREE.CanvasTexture;
  contactShadowMap: THREE.CanvasTexture;
  dispose: () => void;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTexturePack {
  // 1. Cobblestone street color + bump
  const cobbleCanvas = document.createElement('canvas');
  cobbleCanvas.width = 512;
  cobbleCanvas.height = 512;
  const cCtx = cobbleCanvas.getContext('2d')!;

  const cobbleBumpCanvas = document.createElement('canvas');
  cobbleBumpCanvas.width = 512;
  cobbleBumpCanvas.height = 512;
  const bCtx = cobbleBumpCanvas.getContext('2d')!;

  cCtx.fillStyle = '#47403a';
  cCtx.fillRect(0, 0, 512, 512);
  bCtx.fillStyle = '#202020';
  bCtx.fillRect(0, 0, 512, 512);

  const rows = 12;
  const cols = 8;
  const rowH = 512 / rows;
  const colW = 512 / cols;

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (colW * 0.5);
    for (let c = -1; c <= cols; c++) {
      const x = c * colW + offset + 3;
      const y = r * rowH + 3;
      const w = colW - 6;
      const h = rowH - 6;
      const shade = 92 + ((r * 37 + c * 53) % 36);
      const warm = ((r * 19 + c * 29) % 14) - 7;
      cCtx.fillStyle = `rgb(${shade + 12 + warm}, ${shade + 4}, ${shade - 4})`;
      cCtx.beginPath();
      cCtx.roundRect(x, y, w, h, 7);
      cCtx.fill();

      const bumpVal = 175 + ((r * 41 + c * 17) % 65);
      bCtx.fillStyle = `rgb(${bumpVal}, ${bumpVal}, ${bumpVal})`;
      bCtx.beginPath();
      bCtx.roundRect(x + 2, y + 2, w - 4, h - 4, 6);
      bCtx.fill();
    }
  }

  // Subtle lane divider pavers in the street texture
  cCtx.fillStyle = 'rgba(218, 198, 165, 0.26)';
  cCtx.fillRect(168, 0, 10, 512);
  cCtx.fillRect(334, 0, 10, 512);

  const cobbleMap = new THREE.CanvasTexture(cobbleCanvas);
  cobbleMap.colorSpace = THREE.SRGBColorSpace;
  cobbleMap.wrapS = THREE.RepeatWrapping;
  cobbleMap.wrapT = THREE.RepeatWrapping;
  cobbleMap.repeat.set(1, 3.5);
  cobbleMap.anisotropy = maxAnisotropy;

  const cobbleBump = new THREE.CanvasTexture(cobbleBumpCanvas);
  cobbleBump.wrapS = THREE.RepeatWrapping;
  cobbleBump.wrapT = THREE.RepeatWrapping;
  cobbleBump.repeat.set(1, 3.5);
  cobbleBump.anisotropy = maxAnisotropy;

  // 2. Timber-and-plaster European house facade
  const facadeCanvas = document.createElement('canvas');
  facadeCanvas.width = 512;
  facadeCanvas.height = 512;
  const fCtx = facadeCanvas.getContext('2d')!;

  fCtx.fillStyle = '#dfd1bc';
  fCtx.fillRect(0, 0, 512, 512);

  // Subtle plaster grain
  for (let i = 0; i < 650; i++) {
    const px = (i * 73) % 512;
    const py = (i * 137) % 512;
    fCtx.fillStyle = i % 2 === 0 ? 'rgba(130,112,92,0.08)' : 'rgba(255,250,240,0.08)';
    fCtx.fillRect(px, py, 6, 4);
  }

  // Stone base plinth
  fCtx.fillStyle = '#6f655c';
  fCtx.fillRect(0, 390, 512, 122);

  // Dark oak timber framing
  fCtx.fillStyle = '#4a3222';
  fCtx.fillRect(0, 0, 512, 24);
  fCtx.fillRect(0, 190, 512, 22);
  fCtx.fillRect(0, 376, 512, 22);
  fCtx.fillRect(0, 0, 24, 390);
  fCtx.fillRect(244, 0, 24, 390);
  fCtx.fillRect(488, 0, 24, 390);

  // Diagonal bracing beams
  fCtx.strokeStyle = '#4a3222';
  fCtx.lineWidth = 16;
  fCtx.beginPath();
  fCtx.moveTo(24, 190);
  fCtx.lineTo(130, 24);
  fCtx.moveTo(488, 190);
  fCtx.lineTo(382, 24);
  fCtx.stroke();

  // Warm glowing shuttered windows
  const drawWindow = (wx: number, wy: number) => {
    fCtx.fillStyle = '#2f241c';
    fCtx.fillRect(wx - 4, wy - 4, 88, 108);
    fCtx.fillStyle = '#e7b368';
    fCtx.fillRect(wx + 4, wy + 4, 72, 92);
    fCtx.fillStyle = '#4a3222';
    fCtx.fillRect(wx + 37, wy, 6, 100);
    fCtx.fillRect(wx, wy + 47, 80, 6);
  };
  drawWindow(94, 58);
  drawWindow(338, 58);
  drawWindow(94, 242);
  drawWindow(338, 242);

  const facadeMap = new THREE.CanvasTexture(facadeCanvas);
  facadeMap.colorSpace = THREE.SRGBColorSpace;
  facadeMap.wrapS = THREE.RepeatWrapping;
  facadeMap.wrapT = THREE.RepeatWrapping;
  facadeMap.anisotropy = maxAnisotropy;

  // 3. Wall Maria ashlar stone texture + bump
  const wallCanvas = document.createElement('canvas');
  wallCanvas.width = 512;
  wallCanvas.height = 512;
  const wCtx = wallCanvas.getContext('2d')!;

  const wallBumpCanvas = document.createElement('canvas');
  wallBumpCanvas.width = 512;
  wallBumpCanvas.height = 512;
  const wbCtx = wallBumpCanvas.getContext('2d')!;

  wCtx.fillStyle = '#5c544d';
  wCtx.fillRect(0, 0, 512, 512);
  wbCtx.fillStyle = '#303030';
  wbCtx.fillRect(0, 0, 512, 512);

  for (let r = 0; r < 10; r++) {
    const off = (r % 2) * 64;
    for (let c = -1; c < 5; c++) {
      const bx = c * 128 + off + 3;
      const by = r * 51.2 + 3;
      const shade = 112 + ((r * 23 + c * 47) % 28);
      wCtx.fillStyle = `rgb(${shade + 8}, ${shade + 2}, ${shade - 6})`;
      wCtx.fillRect(bx, by, 122, 45);
      wbCtx.fillStyle = `rgb(${shade + 60}, ${shade + 60}, ${shade + 60})`;
      wbCtx.fillRect(bx + 2, by + 2, 118, 41);
    }
  }

  const wallStoneMap = new THREE.CanvasTexture(wallCanvas);
  wallStoneMap.colorSpace = THREE.SRGBColorSpace;
  wallStoneMap.wrapS = THREE.RepeatWrapping;
  wallStoneMap.wrapT = THREE.RepeatWrapping;
  wallStoneMap.repeat.set(4, 3);
  wallStoneMap.anisotropy = maxAnisotropy;

  const wallStoneBump = new THREE.CanvasTexture(wallBumpCanvas);
  wallStoneBump.wrapS = THREE.RepeatWrapping;
  wallStoneBump.wrapT = THREE.RepeatWrapping;
  wallStoneBump.repeat.set(4, 3);
  wallStoneBump.anisotropy = maxAnisotropy;

  // 4. Radial soft contact shadow disc texture
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 128;
  shadowCanvas.height = 128;
  const sCtx = shadowCanvas.getContext('2d')!;
  const grad = sCtx.createRadialGradient(64, 64, 6, 64, 64, 62);
  grad.addColorStop(0, 'rgba(12, 10, 8, 0.85)');
  grad.addColorStop(0.55, 'rgba(12, 10, 8, 0.35)');
  grad.addColorStop(1, 'rgba(12, 10, 8, 0)');
  sCtx.fillStyle = grad;
  sCtx.fillRect(0, 0, 128, 128);
  const contactShadowMap = new THREE.CanvasTexture(shadowCanvas);

  return {
    cobbleMap,
    cobbleBump,
    facadeMap,
    wallStoneMap,
    wallStoneBump,
    contactShadowMap,
    dispose: () => {
      cobbleMap.dispose();
      cobbleBump.dispose();
      facadeMap.dispose();
      wallStoneMap.dispose();
      wallStoneBump.dispose();
      contactShadowMap.dispose();
    },
  };
}
