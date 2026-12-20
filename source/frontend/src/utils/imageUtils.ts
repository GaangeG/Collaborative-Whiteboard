export interface ProcessedImageResult {
  src: string;
  width: number;
  height: number;
  naturalWidth: number;
  naturalHeight: number;
}

const MAX_DIMENSION = 1400;
const MAX_DISPLAY_WIDTH = 420;
const MAX_DISPLAY_HEIGHT = 340;
const MAX_DATA_URL_LENGTH = 2_400_000;

function loadImageFromUrl(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new window.Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to decode image'));
    img.src = url;
  });
}

function encodeCanvas(canvas: HTMLCanvasElement, mimeType: string, quality: number): string {
  const webp = canvas.toDataURL('image/webp', quality);
  if (webp.startsWith('data:image/webp')) {
    return webp;
  }
  if (mimeType === 'image/png') {
    return canvas.toDataURL('image/png');
  }
  return canvas.toDataURL('image/jpeg', quality);
}

export async function processImageFile(file: File): Promise<ProcessedImageResult> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Unsupported file type');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImageFromUrl(objectUrl);
    const origW = img.naturalWidth || img.width || 1;
    const origH = img.naturalHeight || img.height || 1;

    let targetW = origW;
    let targetH = origH;
    const maxSide = Math.max(origW, origH);
    if (maxSide > MAX_DIMENSION) {
      const ratio = MAX_DIMENSION / maxSide;
      targetW = Math.max(1, Math.round(origW * ratio));
      targetH = Math.max(1, Math.round(origH * ratio));
    }

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas 2D context unavailable');
    }
    ctx.drawImage(img, 0, 0, targetW, targetH);

    let dataUrl = encodeCanvas(canvas, file.type, 0.86);

    if (dataUrl.length > MAX_DATA_URL_LENGTH) {
      dataUrl = encodeCanvas(canvas, file.type, 0.72);
    }

    if (dataUrl.length > MAX_DATA_URL_LENGTH) {
      const shrinkRatio = 0.7;
      targetW = Math.max(1, Math.round(targetW * shrinkRatio));
      targetH = Math.max(1, Math.round(targetH * shrinkRatio));
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx2 = canvas.getContext('2d');
      if (ctx2) {
        ctx2.drawImage(img, 0, 0, targetW, targetH);
        dataUrl = encodeCanvas(canvas, 'image/jpeg', 0.7);
      }
    }

    const fitRatio = Math.min(
      1,
      MAX_DISPLAY_WIDTH / targetW,
      MAX_DISPLAY_HEIGHT / targetH
    );
    const displayW = Math.max(80, Math.round(targetW * fitRatio));
    const displayH = Math.max(60, Math.round(targetH * fitRatio));

    return {
      src: dataUrl,
      width: displayW,
      height: displayH,
      naturalWidth: targetW,
      naturalHeight: targetH,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
