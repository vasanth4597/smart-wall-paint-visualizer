import { Injectable } from '@angular/core';
import { AppliedPatternConfig, EditorSettings, WallMask } from '../models/types';

@Injectable({ providedIn: 'root' })
export class PaintEngineService {
  hexToRgb(hex: string): { r: number; g: number; b: number } {
    const clean = hex.replace('#', '');
    const full =
      clean.length === 3
        ? clean
            .split('')
            .map((c) => c + c)
            .join('')
        : clean;
    return {
      r: parseInt(full.substring(0, 2), 16) || 0,
      g: parseInt(full.substring(2, 4), 16) || 0,
      b: parseInt(full.substring(4, 6), 16) || 0,
    };
  }

  private rgbToHsl(r: number, g: number, b: number): [number, number, number] {
    r /= 255;
    g /= 255;
    b /= 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    let h = 0;
    let s = 0;
    const l = (max + min) / 2;

    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      switch (max) {
        case r:
          h = (g - b) / d + (g < b ? 6 : 0);
          break;
        case g:
          h = (b - r) / d + 2;
          break;
        case b:
          h = (r - g) / d + 4;
          break;
      }
      h /= 6;
    }
    return [h, s, l];
  }

  private hslToRgb(h: number, s: number, l: number): [number, number, number] {
    if (s === 0) {
      const val = Math.round(l * 255);
      return [val, val, val];
    }
    const hue2rgb = (p: number, q: number, t: number) => {
      if (t < 0) t += 1;
      if (t > 1) t -= 1;
      if (t < 1 / 6) return p + (q - p) * 6 * t;
      if (t < 1 / 2) return q;
      if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
      return p;
    };
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    return [
      Math.round(hue2rgb(p, q, h + 1 / 3) * 255),
      Math.round(hue2rgb(p, q, h) * 255),
      Math.round(hue2rgb(p, q, h - 1 / 3) * 255),
    ];
  }

  async buildMaskCanvas(
    width: number,
    height: number,
    wallMasks: WallMask[],
    liveBrushCanvas?: HTMLCanvasElement | null
  ): Promise<HTMLCanvasElement> {
    const maskCanvas = document.createElement('canvas');
    maskCanvas.width = width;
    maskCanvas.height = height;
    const ctx = maskCanvas.getContext('2d')!;
    ctx.clearRect(0, 0, width, height);

    for (const mask of wallMasks) {
      ctx.save();
      ctx.globalCompositeOperation = mask.mode === 'subtract' ? 'destination-out' : 'source-over';

      if (mask.type === 'polygon' && mask.points && mask.points.length >= 3) {
        ctx.beginPath();
        ctx.moveTo(mask.points[0].x, mask.points[0].y);
        for (let i = 1; i < mask.points.length; i++) {
          ctx.lineTo(mask.points[i].x, mask.points[i].y);
        }
        ctx.closePath();
        ctx.fillStyle = '#ffffff';
        ctx.fill();
      } else if (mask.type === 'brush' && mask.brushMaskDataUrl) {
        const img = await this.loadImage(mask.brushMaskDataUrl);
        ctx.drawImage(img, 0, 0, width, height);
      }
      ctx.restore();
    }

    if (liveBrushCanvas) {
      ctx.save();
      ctx.globalCompositeOperation = 'source-over';
      ctx.drawImage(liveBrushCanvas, 0, 0, width, height);
      ctx.restore();
    }

    return maskCanvas;
  }

  loadImage(src: string): Promise<HTMLImageElement> {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = (err) => reject(err);
      img.src = src;
    });
  }

  private refineMaskByWallTone(
    pixels: Uint8ClampedArray,
    maskData: Uint8ClampedArray,
    width: number,
    height: number
  ): Uint8ClampedArray {

    const rSamples: number[] = [];
    const gSamples: number[] = [];
    const bSamples: number[] = [];
    const sampleMaxY = Math.floor(height * 0.48);

    for (let y = 0; y < sampleMaxY; y += 2) {
      for (let x = 0; x < width; x += 2) {
        const idx = (y * width + x) * 4;
        if (maskData[idx + 3] > 128) {
          rSamples.push(pixels[idx]);
          gSamples.push(pixels[idx + 1]);
          bSamples.push(pixels[idx + 2]);
        }
      }
    }

    if (rSamples.length < 20) return maskData;

    rSamples.sort((a, b) => a - b);
    gSamples.sort((a, b) => a - b);
    bSamples.sort((a, b) => a - b);
    const mid = Math.floor(rSamples.length / 2);
    const baseR = rSamples[mid];
    const baseG = gSamples[mid];
    const baseB = bSamples[mid];
    const baseSum = Math.max(1, baseR + baseG + baseB);
    const baseNr = baseR / baseSum;
    const baseNg = baseG / baseSum;
    const baseNb = baseB / baseSum;
    const baseL = (baseR + baseG + baseB) / 3;

    const refined = new Uint8ClampedArray(maskData.length);

    for (let i = 0; i < pixels.length; i += 4) {
      const mAlpha = maskData[i + 3];
      if (mAlpha === 0) continue;

      const r = pixels[i];
      const g = pixels[i + 1];
      const b = pixels[i + 2];
      const sum = Math.max(1, r + g + b);
      const l = sum / 3;

      const chromaDiff =
        Math.abs(r / sum - baseNr) +
        Math.abs(g / sum - baseNg) +
        Math.abs(b / sum - baseNb);

      const lumDiff = Math.abs(l - baseL);

      if (chromaDiff < 0.14 && lumDiff < 95) {
        const edgeFade = Math.max(0, Math.min(1, 1 - (chromaDiff - 0.08) / 0.06));
        refined[i + 3] = Math.round(mAlpha * (chromaDiff <= 0.08 ? 1 : edgeFade));
      } else {
        refined[i + 3] = 0;
      }
    }

    const smoothed = new Uint8ClampedArray(refined.length);
    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        const idx = (y * width + x) * 4;
        if (maskData[idx + 3] === 0) continue;
        let sumA = 0;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            sumA += refined[((y + dy) * width + (x + dx)) * 4 + 3];
          }
        }
        smoothed[idx + 3] = Math.round(sumA / 9);
      }
    }

    return smoothed;
  }

  async renderPaintedRoom(params: {
    sourceImage: HTMLImageElement;
    maskCanvas: HTMLCanvasElement;
    targetCanvas: HTMLCanvasElement;
    hexColor: string;
    settings: EditorSettings;
    pattern?: AppliedPatternConfig | null;
    maxDimension?: number;
    smartEdgeRefine?: boolean;
    wallMasks?: WallMask[];
  }): Promise<void> {
    const {
      sourceImage,
      maskCanvas,
      targetCanvas,
      hexColor,
      settings,
      pattern,
      maxDimension,
      smartEdgeRefine,
      wallMasks,
    } = params;

    let renderW = sourceImage.naturalWidth || sourceImage.width;
    let renderH = sourceImage.naturalHeight || sourceImage.height;

    if (maxDimension && Math.max(renderW, renderH) > maxDimension) {
      const scale = maxDimension / Math.max(renderW, renderH);
      renderW = Math.round(renderW * scale);
      renderH = Math.round(renderH * scale);
    }

    targetCanvas.width = renderW;
    targetCanvas.height = renderH;
    const ctx = targetCanvas.getContext('2d', { willReadFrequently: true })!;
    ctx.drawImage(sourceImage, 0, 0, renderW, renderH);

    const hasPerRegionColors = wallMasks?.some((m) => m.mode === 'add' && !!m.colorHex);
    const layerGroups: { hex: string; mask: HTMLCanvasElement }[] = [];

    if (hasPerRegionColors && wallMasks) {
      const subtractMasks = wallMasks.filter((m) => m.mode === 'subtract');
      const addMasks = wallMasks.filter((m) => m.mode === 'add');
      const byColor = new Map<string, WallMask[]>();
      for (const m of addMasks) {
        const key = (m.colorHex || hexColor).toUpperCase();
        const arr = byColor.get(key) || [];
        arr.push(m);
        byColor.set(key, arr);
      }
      for (const [colorHex, groupAdds] of byColor.entries()) {
        const groupCanvas = await this.buildMaskCanvas(
          sourceImage.naturalWidth || renderW,
          sourceImage.naturalHeight || renderH,
          [...groupAdds, ...subtractMasks]
        );
        layerGroups.push({ hex: colorHex, mask: groupCanvas });
      }
    } else {
      layerGroups.push({ hex: hexColor, mask: maskCanvas });
    }

    const scaledMask = document.createElement('canvas');
    scaledMask.width = renderW;
    scaledMask.height = renderH;
    const mCtx = scaledMask.getContext('2d', { willReadFrequently: true })!;

    const imgData = ctx.getImageData(0, 0, renderW, renderH);
    const pixels = imgData.data;
    const origPixels = new Uint8ClampedArray(pixels);

    const satFactor = 1 + (settings.saturation || 0) / 100;
    const brightOffset = (settings.brightness || 0) / 200;
    const opacity = Math.max(0, Math.min(1, settings.opacity ?? 0.85));

    const finishContrastMap: Record<string, number> = {
      Matte: 0.96,
      Eggshell: 1.0,
      Satin: 1.05,
      'Semi-Gloss': 1.1,
    };
    const sheenContrast = finishContrastMap[settings.finish] || 1.0;

    for (const layer of layerGroups) {
      mCtx.clearRect(0, 0, renderW, renderH);
      mCtx.drawImage(layer.mask, 0, 0, renderW, renderH);
      const rawMaskData = mCtx.getImageData(0, 0, renderW, renderH).data;
      const maskData = smartEdgeRefine
        ? this.refineMaskByWallTone(origPixels, rawMaskData, renderW, renderH)
        : rawMaskData;

      const targetRgb = this.hexToRgb(layer.hex);
      const [targetH, baseTargetS, targetL] = this.rgbToHsl(
        targetRgb.r,
        targetRgb.g,
        targetRgb.b
      );
      const adjTargetS = Math.max(0, Math.min(1, baseTargetS * satFactor));

      for (let i = 0; i < pixels.length; i += 4) {
        const maskAlpha = maskData[i + 3];
        if (maskAlpha === 0) continue;

        const origR = origPixels[i];
        const origG = origPixels[i + 1];
        const origB = origPixels[i + 2];

        let paintedR = origR;
        let paintedG = origG;
        let paintedB = origB;

        if (settings.blendMode === 'multiply') {
          const multR = (origR * targetRgb.r) / 255;
          const multG = (origG * targetRgb.g) / 255;
          const multB = (origB * targetRgb.b) / 255;
          const lift = 1 + brightOffset;
          paintedR = Math.min(255, Math.max(0, multR * lift * sheenContrast));
          paintedG = Math.min(255, Math.max(0, multG * lift * sheenContrast));
          paintedB = Math.min(255, Math.max(0, multB * lift * sheenContrast));
        } else {
          const [, , origL] = this.rgbToHsl(origR, origG, origB);
          const blendedL = origL * 0.72 + targetL * 0.28;
          const finalL = Math.min(
            0.98,
            Math.max(0.02, (blendedL - 0.5) * sheenContrast + 0.5 + brightOffset)
          );
          [paintedR, paintedG, paintedB] = this.hslToRgb(targetH, adjTargetS, finalL);
        }

        const blendWeight = (maskAlpha / 255) * opacity;
        pixels[i] = Math.round(origR * (1 - blendWeight) + paintedR * blendWeight);
        pixels[i + 1] = Math.round(origG * (1 - blendWeight) + paintedG * blendWeight);
        pixels[i + 2] = Math.round(origB * (1 - blendWeight) + paintedB * blendWeight);
      }
    }

    mCtx.clearRect(0, 0, renderW, renderH);
    mCtx.drawImage(maskCanvas, 0, 0, renderW, renderH);
    ctx.putImageData(imgData, 0, 0);

    if (pattern && pattern.imageUrl) {
      try {
        const patImg = await this.loadImage(pattern.imageUrl);
        const patLayer = document.createElement('canvas');
        patLayer.width = renderW;
        patLayer.height = renderH;
        const pCtx = patLayer.getContext('2d')!;

        const canvasPattern = pCtx.createPattern(patImg, 'repeat');
        if (canvasPattern) {
          const matrix = new DOMMatrix();
          const scale = pattern.scale || 1;
          const rot = pattern.rotation || 0;
          matrix.scaleSelf(scale, scale);
          matrix.rotateSelf(rot);
          canvasPattern.setTransform(matrix);

          pCtx.fillStyle = canvasPattern;
          pCtx.fillRect(0, 0, renderW, renderH);

          pCtx.globalCompositeOperation = 'destination-in';
          pCtx.drawImage(scaledMask, 0, 0);

          ctx.save();
          ctx.globalAlpha = pattern.opacity ?? 0.75;
          ctx.globalCompositeOperation = 'multiply';
          ctx.drawImage(patLayer, 0, 0);
          ctx.restore();
        }
      } catch {

      }
    }
  }
}
