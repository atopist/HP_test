import * as THREE from 'three';
import { SpatialWindowConfig } from '../types/portfolio';

function configureCanvasTexture(
  canvas: HTMLCanvasElement,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.max(1, maxAnisotropy);
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

/**
 * High-DPI luminous architectural glass inscription for the centerpiece "LEE TAE YONG".
 */
export function drawCenterTitleCanvas(canvas: HTMLCanvasElement): void {
  const width = canvas.width;
  const height = canvas.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.clearRect(0, 0, width, height);

  // Subtle crystalline sky-white horizontal glass sheen
  const bgGrad = ctx.createLinearGradient(0, 0, width, height);
  bgGrad.addColorStop(0, 'rgba(255, 255, 255, 0.34)');
  bgGrad.addColorStop(0.45, 'rgba(214, 240, 255, 0.16)');
  bgGrad.addColorStop(0.7, 'rgba(130, 206, 255, 0.18)');
  bgGrad.addColorStop(1, 'rgba(255, 255, 255, 0.30)');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // Diagonal light sweep like studio glass reflection
  const sheenGrad = ctx.createLinearGradient(width * 0.12, 0, width * 0.62, height);
  sheenGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
  sheenGrad.addColorStop(0.48, 'rgba(255, 255, 255, 0.24)');
  sheenGrad.addColorStop(0.54, 'rgba(255, 255, 255, 0.04)');
  sheenGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = sheenGrad;
  ctx.fillRect(0, 0, width, height);

  // Inner architectural hairline frame
  const pad = 42;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.62)';
  ctx.lineWidth = 2;
  ctx.strokeRect(pad, pad, width - pad * 2, height - pad * 2);

  // Delicate optical corner registration brackets
  const tick = 30;
  ctx.strokeStyle = 'rgba(15, 76, 129, 0.45)';
  ctx.lineWidth = 3;
  const drawCorner = (x: number, y: number, dx: number, dy: number) => {
    ctx.beginPath();
    ctx.moveTo(x + dx * tick, y);
    ctx.lineTo(x, y);
    ctx.lineTo(x, y + dy * tick);
    ctx.stroke();
  };
  drawCorner(pad - 10, pad - 10, 1, 1);
  drawCorner(width - pad + 10, pad - 10, -1, 1);
  drawCorner(pad - 10, height - pad + 10, 1, -1);
  drawCorner(width - pad + 10, height - pad + 10, -1, -1);

  // Subtle horizontal spatial centerlines extending from left and right edges
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(pad, height * 0.5);
  ctx.lineTo(pad + 64, height * 0.5);
  ctx.moveTo(width - pad - 64, height * 0.5);
  ctx.lineTo(width - pad, height * 0.5);
  ctx.stroke();

  // Top quiet gallery caption
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '500 24px "Outfit", "Noto Sans KR", sans-serif';
  ctx.fillStyle = 'rgba(13, 64, 112, 0.78)';
  const caption = 'CONTEMPORARY ART  ·  SPATIAL ARCHIVE';
  ctx.fillText(caption, width * 0.5, height * 0.245);

  // Main sculptural centerpiece typography: LEE TAE YONG (clean Gothic sans-serif)
  ctx.save();
  ctx.font = '600 132px "Outfit", "Plus Jakarta Sans", "Noto Sans KR", sans-serif';
  ctx.letterSpacing = '14px';
  // Soft luminous white outer aura for crystal legibility
  ctx.shadowColor = 'rgba(255, 255, 255, 0.92)';
  ctx.shadowBlur = 22;
  ctx.shadowOffsetY = 0;
  ctx.fillStyle = '#093158';
  ctx.fillText('LEE TAE YONG', width * 0.5, height * 0.525);
  // Crisp front ink pass
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#0b3966';
  ctx.fillText('LEE TAE YONG', width * 0.5, height * 0.525);
  ctx.restore();

  // Bottom minimal hairline rule and subtitle
  ctx.strokeStyle = 'rgba(15, 76, 129, 0.25)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(width * 0.36, height * 0.725);
  ctx.lineTo(width * 0.64, height * 0.725);
  ctx.stroke();

  ctx.font = '400 23px "Outfit", "Noto Sans KR", sans-serif';
  ctx.fillStyle = 'rgba(15, 72, 122, 0.72)';
  ctx.fillText('Artist Portfolio', width * 0.5, height * 0.805);
}

export function createCenterTitleTexture(maxAnisotropy: number): {
  canvas: HTMLCanvasElement;
  texture: THREE.CanvasTexture;
} {
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 640;
  drawCenterTitleCanvas(canvas);
  return {
    canvas,
    texture: configureCanvasTexture(canvas, maxAnisotropy),
  };
}

/**
 * Draws a translucent digital holographic HUD window (Minority Report–inspired)
 * with deep sapphire-cyan glass, fine scanlines, coordinate dot-matrix,
 * luminous Gothic typography, and glowing cyan framing — eliminating the whiteboard look.
 */
export function drawMenuWindowCanvas(
  canvas: HTMLCanvasElement,
  item: SpatialWindowConfig,
  highlighted = false,
): void {
  const width = canvas.width;
  const height = canvas.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.clearRect(0, 0, width, height);

  // 1. Deep translucent digital sapphire-cyan HUD glass base
  const grad = ctx.createLinearGradient(0, 0, width, height);
  if (highlighted) {
    grad.addColorStop(0, 'rgba(8, 48, 92, 0.88)');
    grad.addColorStop(0.5, 'rgba(13, 82, 146, 0.78)');
    grad.addColorStop(1, 'rgba(6, 40, 82, 0.88)');
  } else {
    grad.addColorStop(0, 'rgba(6, 35, 70, 0.80)');
    grad.addColorStop(0.52, 'rgba(11, 63, 116, 0.68)');
    grad.addColorStop(1, 'rgba(5, 31, 64, 0.82)');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Radial digital screen illumination bloom behind the title
  const bloom = ctx.createRadialGradient(
    width * 0.34,
    height * 0.48,
    24,
    width * 0.34,
    height * 0.48,
    width * 0.56,
  );
  bloom.addColorStop(
    0,
    highlighted ? 'rgba(84, 218, 255, 0.28)' : 'rgba(56, 188, 255, 0.16)',
  );
  bloom.addColorStop(1, 'rgba(8, 42, 82, 0)');
  ctx.fillStyle = bloom;
  ctx.fillRect(0, 0, width, height);

  // 2. Subtle digital coordinate grid + pixel dot-matrix
  ctx.strokeStyle = highlighted
    ? 'rgba(110, 224, 255, 0.14)'
    : 'rgba(90, 204, 255, 0.09)';
  ctx.lineWidth = 1;
  const gridStep = 48;
  for (let x = 28; x < width - 28; x += gridStep) {
    ctx.beginPath();
    ctx.moveTo(x, 28);
    ctx.lineTo(x, height - 28);
    ctx.stroke();
  }
  for (let y = 104; y < height - 28; y += gridStep) {
    ctx.beginPath();
    ctx.moveTo(28, y);
    ctx.lineTo(width - 28, y);
    ctx.stroke();
  }

  // Fine horizontal digital scanlines across the whole display
  ctx.fillStyle = 'rgba(190, 240, 255, 0.045)';
  for (let y = 0; y < height; y += 6) {
    ctx.fillRect(0, y, width, 2);
  }

  // Diagonal holographic optical reflection sweep
  const streak = ctx.createLinearGradient(0, 0, width * 0.72, height * 0.85);
  streak.addColorStop(0, 'rgba(130, 228, 255, 0)');
  streak.addColorStop(
    0.46,
    highlighted ? 'rgba(155, 236, 255, 0.18)' : 'rgba(130, 224, 255, 0.11)',
  );
  streak.addColorStop(0.52, 'rgba(130, 228, 255, 0.02)');
  streak.addColorStop(1, 'rgba(130, 228, 255, 0)');
  ctx.fillStyle = streak;
  ctx.fillRect(0, 0, width, height);

  // 3. Top digital HUD telemetry header strip
  ctx.fillStyle = highlighted
    ? 'rgba(72, 206, 255, 0.22)'
    : 'rgba(42, 162, 238, 0.15)';
  ctx.fillRect(28, 28, width - 56, 74);

  // Outer glowing digital hairline frame
  ctx.strokeStyle = highlighted
    ? 'rgba(128, 238, 255, 0.96)'
    : 'rgba(102, 214, 255, 0.64)';
  ctx.lineWidth = highlighted ? 3.5 : 2;
  ctx.strokeRect(28, 28, width - 56, height - 56);

  // Crisp inner divider under header strip
  ctx.strokeStyle = highlighted
    ? 'rgba(124, 232, 255, 0.65)'
    : 'rgba(92, 204, 255, 0.36)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(28, 102);
  ctx.lineTo(width - 28, 102);
  ctx.stroke();

  // Sharp glowing digital optical corner brackets
  const m = 16;
  const t = 30;
  ctx.strokeStyle = highlighted ? '#8ef2ff' : '#58d4ff';
  ctx.lineWidth = 4;
  const tickCorner = (x: number, y: number, dx: number, dy: number) => {
    ctx.beginPath();
    ctx.moveTo(x + dx * t, y);
    ctx.lineTo(x, y);
    ctx.lineTo(x, y + dy * t);
    ctx.stroke();
  };
  tickCorner(m, m, 1, 1);
  tickCorner(width - m, m, -1, 1);
  tickCorner(m, height - m, 1, -1);
  tickCorner(width - m, height - m, -1, -1);

  // Header left: Digital channel index
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.font = '600 24px "Outfit", "Noto Sans KR", sans-serif';
  ctx.letterSpacing = '3px';
  ctx.fillStyle = '#8ce8ff';
  ctx.fillText(`NODE // ${item.index}`, 56, 65);

  // Header right: Route destination + micro signal bars
  ctx.textAlign = 'right';
  ctx.font = '500 21px "Plus Jakarta Sans", "Noto Sans KR", sans-serif';
  ctx.letterSpacing = '1px';
  ctx.fillStyle = 'rgba(176, 236, 255, 0.85)';
  ctx.fillText(item.routePath.toUpperCase(), width - 118, 65);

  // Miniature digital equalizer/signal bars on top-right
  const barHeights = [10, 18, 14, 22, 16];
  for (let i = 0; i < barHeights.length; i++) {
    const bh = barHeights[i];
    ctx.fillStyle =
      i >= 3 && !highlighted
        ? 'rgba(114, 224, 255, 0.35)'
        : 'rgba(128, 238, 255, 0.92)';
    ctx.fillRect(width - 94 + i * 8, 76 - bh, 5, bh);
  }

  // Right-side decorative digital reticle & data visualization block
  const rx = width - 148;
  const ry = height * 0.48;
  ctx.save();
  ctx.strokeStyle = highlighted
    ? 'rgba(126, 236, 255, 0.45)'
    : 'rgba(98, 212, 255, 0.24)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(rx, ry, 62, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(rx, ry, 42, -Math.PI * 0.35, Math.PI * 1.15);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(rx - 76, ry);
  ctx.lineTo(rx - 48, ry);
  ctx.moveTo(rx + 48, ry);
  ctx.lineTo(rx + 76, ry);
  ctx.moveTo(rx, ry - 76);
  ctx.lineTo(rx, ry - 48);
  ctx.moveTo(rx, ry + 48);
  ctx.lineTo(rx, ry + 76);
  ctx.stroke();
  ctx.restore();

  // Subtle horizontal telemetry bar cluster in lower-right
  const codeIdx = Number(item.index) || 1;
  for (let i = 0; i < 4; i++) {
    const yLine = height - 186 + i * 16;
    const barW = 70 + ((codeIdx * 37 + i * 53) % 120);
    ctx.fillStyle = 'rgba(92, 212, 255, 0.18)';
    ctx.fillRect(width - 252, yLine, 194, 5);
    ctx.fillStyle = highlighted
      ? 'rgba(130, 238, 255, 0.72)'
      : 'rgba(96, 218, 255, 0.46)';
    ctx.fillRect(width - 252, yLine, barW, 5);
  }

  // 4. Primary Menu Window Label (Bio / Works / Statement / Contact) in luminous white Gothic
  ctx.save();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = '600 116px "Outfit", "Plus Jakarta Sans", "Noto Sans KR", sans-serif';
  ctx.letterSpacing = '2px';
  ctx.shadowColor = highlighted
    ? 'rgba(92, 232, 255, 0.95)'
    : 'rgba(64, 200, 255, 0.65)';
  ctx.shadowBlur = highlighted ? 28 : 16;
  ctx.fillStyle = '#ffffff';
  ctx.fillText(item.label, 60, height * 0.475);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#f2fbff';
  ctx.fillText(item.label, 60, height * 0.475);
  ctx.restore();

  // Digital cyan accent rule under main label
  ctx.fillStyle = highlighted ? '#7ef0ff' : 'rgba(104, 222, 255, 0.75)';
  ctx.fillRect(62, height * 0.61, highlighted ? 168 : 108, 3);

  // Subtitle below main title
  ctx.textAlign = 'left';
  ctx.font = '400 27px "Plus Jakarta Sans", "Noto Sans KR", sans-serif';
  ctx.letterSpacing = '0.5px';
  ctx.fillStyle = 'rgba(186, 238, 255, 0.88)';
  ctx.fillText(item.subtitle, 62, height * 0.69);

  // 5. Bottom digital footer row: Korean label + glowing interactive cue
  ctx.strokeStyle = 'rgba(102, 216, 255, 0.28)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(56, height - 102);
  ctx.lineTo(width - 56, height - 102);
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.font = '500 24px "Noto Sans KR", "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = 'rgba(195, 240, 255, 0.84)';
  ctx.fillText(item.koreanLabel, 62, height - 64);

  ctx.textAlign = 'right';
  ctx.font = '600 24px "Outfit", "Noto Sans KR", sans-serif';
  ctx.letterSpacing = '2px';
  ctx.fillStyle = highlighted ? '#8ef5ff' : 'rgba(128, 232, 255, 0.85)';
  ctx.fillText(highlighted ? 'ACCESS  →' : 'ENTER  →', width - 62, height - 64);
}

export function createMenuWindowTexture(
  item: SpatialWindowConfig,
  maxAnisotropy: number,
): {
  canvas: HTMLCanvasElement;
  texture: THREE.CanvasTexture;
} {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 640;
  drawMenuWindowCanvas(canvas, item, false);
  return {
    canvas,
    texture: configureCanvasTexture(canvas, maxAnisotropy),
  };
}

/**
 * Translucent digital holographic HUD fragment texture for distant background floating windows.
 */
export function createDistantWindowTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 192;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Translucent deep cobalt-cyan digital panel
    const grad = ctx.createLinearGradient(0, 0, 256, 192);
    grad.addColorStop(0, 'rgba(8, 48, 92, 0.72)');
    grad.addColorStop(0.55, 'rgba(14, 82, 146, 0.56)');
    grad.addColorStop(1, 'rgba(7, 42, 84, 0.72)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 192);

    // Subtle scanlines
    ctx.fillStyle = 'rgba(140, 232, 255, 0.08)';
    for (let y = 0; y < 192; y += 6) {
      ctx.fillRect(0, y, 256, 2);
    }

    // Glowing header strip
    ctx.fillStyle = 'rgba(78, 208, 255, 0.24)';
    ctx.fillRect(14, 14, 228, 22);

    // Crisp cyan digital perimeter
    ctx.strokeStyle = 'rgba(110, 226, 255, 0.78)';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(10, 10, 236, 172);

    // Abstract glowing digital interface data blocks & wireframe bars
    ctx.fillStyle = 'rgba(130, 236, 255, 0.45)';
    ctx.fillRect(24, 54, 118, 10);
    ctx.fillStyle = 'rgba(105, 222, 255, 0.28)';
    ctx.fillRect(24, 76, 188, 5);
    ctx.fillRect(24, 90, 152, 5);
    ctx.fillRect(24, 104, 168, 5);

    // Digital mini-frame preview block
    ctx.strokeStyle = 'rgba(122, 232, 255, 0.48)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(24, 122, 92, 42);
    ctx.fillStyle = 'rgba(84, 210, 255, 0.20)';
    ctx.fillRect(24, 122, 92, 42);

    // Mini signal bars on bottom right
    for (let i = 0; i < 6; i++) {
      const h = 10 + ((i * 11) % 28);
      ctx.fillStyle = 'rgba(128, 238, 255, 0.55)';
      ctx.fillRect(142 + i * 14, 164 - h, 8, h);
    }
  }
  return configureCanvasTexture(canvas, maxAnisotropy);
}

/**
 * Soft radial luminous glow texture for floating atmospheric sky motes.
 */
export function createSoftParticleTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
    grad.addColorStop(0.35, 'rgba(218, 243, 255, 0.55)');
    grad.addColorStop(1, 'rgba(175, 225, 255, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}
