import { TestBed } from '@angular/core/testing';
import { PaintEngineService } from './paint-engine.service';

describe('PaintEngineService', () => {
  let service: PaintEngineService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(PaintEngineService);
  });

  it('should convert 6-digit and 3-digit hex codes to RGB', () => {
    expect(service.hexToRgb('#7E9686')).toEqual({ r: 126, g: 150, b: 134 });
    expect(service.hexToRgb('#FFF')).toEqual({ r: 255, g: 255, b: 255 });
  });

  it('should build a polygon wall mask canvas with subtract support', async () => {
    const maskCanvas = await service.buildMaskCanvas(200, 200, [
      {
        id: 'wall-1',
        name: 'Wall',
        type: 'polygon',
        mode: 'add',
        points: [
          { x: 20, y: 20 },
          { x: 180, y: 20 },
          { x: 180, y: 180 },
          { x: 20, y: 180 },
        ],
      },
      {
        id: 'cut-1',
        name: 'Window',
        type: 'polygon',
        mode: 'subtract',
        points: [
          { x: 60, y: 60 },
          { x: 120, y: 60 },
          { x: 120, y: 120 },
          { x: 60, y: 120 },
        ],
      },
    ]);

    const ctx = maskCanvas.getContext('2d')!;
    const insideWall = ctx.getImageData(30, 30, 1, 1).data[3];
    const insideCutout = ctx.getImageData(90, 90, 1, 1).data[3];
    const outsideWall = ctx.getImageData(5, 5, 1, 1).data[3];

    expect(insideWall).toBeGreaterThan(200);
    expect(insideCutout).toBe(0);
    expect(outsideWall).toBe(0);
  });
});
