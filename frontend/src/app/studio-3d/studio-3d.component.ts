import {
  AfterViewInit,
  Component,
  ElementRef,
  NgZone,
  OnDestroy,
  OnInit,
  ViewChild,
  inject,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import * as THREE from 'three';
import { ApiService } from '../core/services/api.service';
import { AuthService } from '../core/services/auth.service';
import { ToastService } from '../core/services/toast.service';
import { FurnitureItem3d, PaintColor, Scene3dConfig } from '../core/models/types';

type RoomTemplate = Scene3dConfig['template'];
type LightMode = Scene3dConfig['lightingMode'];
type FloorKey = Scene3dConfig['floorMaterial'];
type FinishKey = Scene3dConfig['wallFinish'];

const LIGHTING_PRESETS: Record<LightMode, { sunHex: number; sunInt: number; sunPos: [number, number, number]; hemiSky: number; hemiInt: number; lampInt: number; bg: number; temp: number; exposure: number }> = {
  Morning: { sunHex: 0xffe9ce, sunInt: 1.5, sunPos: [7, 5, 4], hemiSky: 0xd9e8f5, hemiInt: 0.85, lampInt: 0.15, bg: 0x41484d, temp: 4600, exposure: 1.05 },
  Noon: { sunHex: 0xffffff, sunInt: 2.2, sunPos: [1, 9, 3], hemiSky: 0xf4f8fc, hemiInt: 1.05, lampInt: 0.05, bg: 0x4d5257, temp: 5800, exposure: 1.12 },
  Afternoon: { sunHex: 0xfff1dc, sunInt: 1.9, sunPos: [-4, 6.5, 4], hemiSky: 0xeee8df, hemiInt: 0.9, lampInt: 0.2, bg: 0x44433f, temp: 5000, exposure: 1.08 },
  'Golden Hour': { sunHex: 0xffae66, sunInt: 2.1, sunPos: [-8, 3, 4], hemiSky: 0xf2c89d, hemiInt: 0.65, lampInt: 0.7, bg: 0x2c231c, temp: 3400, exposure: 1.06 },
  Evening: { sunHex: 0x7b92b5, sunInt: 0.6, sunPos: [-5, 4, -4], hemiSky: 0x3b485e, hemiInt: 0.38, lampInt: 2.2, bg: 0x1b1e24, temp: 3100, exposure: 0.98 },
  'Warm Indoor': { sunHex: 0xffc687, sunInt: 0.5, sunPos: [0, 5, 3], hemiSky: 0x8f7458, hemiInt: 0.45, lampInt: 3.0, bg: 0x221c16, temp: 2800, exposure: 1.02 },
  'Cool Indoor': { sunHex: 0xdbeeff, sunInt: 0.6, sunPos: [0, 5, 3], hemiSky: 0xa6c0d6, hemiInt: 0.6, lampInt: 2.6, bg: 0x1e252c, temp: 6200, exposure: 1.02 },
  Night: { sunHex: 0x3e516e, sunInt: 0.18, sunPos: [0, 6, -5], hemiSky: 0x1d232d, hemiInt: 0.22, lampInt: 3.2, bg: 0x111216, temp: 2900, exposure: 0.94 },
};

const FLOOR_COLORS: Record<FloorKey, { color: number; rough: number }> = {
  oak: { color: 0xa3825e, rough: 0.62 },
  walnut: { color: 0x5c402c, rough: 0.56 },
  kota: { color: 0x6f756e, rough: 0.74 },
  travertine: { color: 0xcbc2b2, rough: 0.66 },
  concrete: { color: 0x91908c, rough: 0.85 },
};

const FINISH_PARAMS: Record<FinishKey, { roughness: number; metalness: number; bumpScale: number }> = {
  Matte: { roughness: 0.94, metalness: 0.02, bumpScale: 0.02 },
  Satin: { roughness: 0.48, metalness: 0.05, bumpScale: 0.01 },
  Gloss: { roughness: 0.16, metalness: 0.08, bumpScale: 0.004 },
  Textured: { roughness: 0.9, metalness: 0.02, bumpScale: 0.075 },
  Metallic: { roughness: 0.28, metalness: 0.68, bumpScale: 0.01 },
  Concrete: { roughness: 0.86, metalness: 0.06, bumpScale: 0.065 },
};

@Component({
  selector: 'app-studio-3d',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="studio-page">
      <header class="studio-head">
        <div>
          <span class="mono-label">Interactive 3D Room Planner</span>
          <h1>3D Interior Studio.</h1>
        </div>
        <div class="head-actions">
          <input type="text" class="form-control name-input" [(ngModel)]="sceneName" placeholder="Scene title..." />
          <button type="button" class="btn btn-secondary btn-sm" (click)="resetScene()">Reset</button>
          <button type="button" class="btn btn-primary btn-sm" (click)="saveScene()">Save Scene</button>
        </div>
      </header>

      <div class="studio-grid">
        <div class="viewport-wrap" (pointerdown)="onOrbitDown($event)" (pointermove)="onOrbitMove($event)" (pointerup)="dragging = false" (pointerleave)="dragging = false" (wheel)="onWheel($event)">
          <canvas #canvasRef class="studio-canvas"></canvas>
          @if (webglFallback()) {
            <div class="fallback-box">WebGL is unavailable on this device. Switch to the photo-based Room Visualizer to paint your walls.</div>
          }
          <div class="tpl-bar">
            @for (tpl of templates; track tpl) {
              <button type="button" [class.active]="template() === tpl" (click)="selectTemplate(tpl); $event.stopPropagation()" (pointerdown)="$event.stopPropagation()">{{ tpl }}</button>
            }
          </div>
        </div>

        <aside class="inspector">
          <div class="tab-bar">
            <button type="button" [class.active]="panel() === 'surface'" (click)="panel.set('surface')">Surfaces</button>
            <button type="button" [class.active]="panel() === 'furniture'" (click)="panel.set('furniture')">Furniture</button>
            <button type="button" [class.active]="panel() === 'lighting'" (click)="panel.set('lighting')">Lighting</button>
            <button type="button" [class.active]="panel() === 'saved'" (click)="panel.set('saved')">Saved ({{ savedScenes().length }})</button>
          </div>

          <div class="panel-body">
            @if (panel() === 'surface') {
              <div class="ctrl-group">
                <label class="form-label">Primary Wall</label>
                <div class="color-line">
                  <input type="color" [ngModel]="primaryWallHex()" (ngModelChange)="primaryWallHex.set($event); syncMaterials()" />
                  <code>{{ primaryWallHex() }}</code>
                </div>
                <div class="mini-grid">
                  @for (c of palette().slice(0, 12); track c._id) {
                    <button type="button" class="sw" [style.background]="c.hexCode" [title]="c.name" (click)="primaryWallHex.set(c.hexCode); syncMaterials()"></button>
                  }
                </div>
              </div>

              <div class="ctrl-group">
                <label class="form-label">Accent Wall</label>
                <div class="color-line">
                  <input type="color" [ngModel]="accentWallHex()" (ngModelChange)="accentWallHex.set($event); syncMaterials()" />
                  <code>{{ accentWallHex() }}</code>
                </div>
              </div>

              <div class="ctrl-group">
                <label class="form-label">Ceiling Colour</label>
                <div class="color-line">
                  <input type="color" [ngModel]="ceilingHex()" (ngModelChange)="ceilingHex.set($event); syncMaterials()" />
                  <code>{{ ceilingHex() }}</code>
                </div>
              </div>

              <div class="ctrl-group">
                <label class="form-label">Wall Finish</label>
                <div class="chip-grid">
                  @for (f of finishKeys; track f) {
                    <button type="button" class="chip" [class.active]="wallFinish() === f" (click)="wallFinish.set(f); syncMaterials()">{{ f }}</button>
                  }
                </div>
              </div>

              <div class="ctrl-group">
                <label class="form-label">Floor Material</label>
                <div class="chip-grid">
                  @for (fl of floorKeys; track fl) {
                    <button type="button" class="chip" [class.active]="floorMaterial() === fl" (click)="floorMaterial.set(fl); syncMaterials()">{{ fl | titlecase }}</button>
                  }
                </div>
              </div>
            }

            @if (panel() === 'furniture') {
              <div class="ctrl-group">
                <label class="form-label">Add Piece</label>
                <div class="chip-grid">
                  @for (kind of furnitureTypes; track kind) {
                    <button type="button" class="chip" (click)="addFurniture(kind)">+ {{ kind | titlecase }}</button>
                  }
                </div>
              </div>

              <div class="ctrl-group">
                <label class="form-label">Placed Items ({{ furniture().length }})</label>
                <div class="item-list">
                  @for (item of furniture(); track item.id) {
                    <div class="furn-row" [class.selected]="selectedFurnitureId() === item.id" (click)="selectedFurnitureId.set(item.id)">
                      <span><i [style.background]="item.colorHex"></i> {{ item.label }}</span>
                      <button type="button" class="del-btn" (click)="removeFurniture(item.id); $event.stopPropagation()">&times;</button>
                    </div>
                  }
                </div>
              </div>

              @if (selectedFurniture(); as sel) {
                <div class="ctrl-group sel-box">
                  <label class="form-label">Edit {{ sel.label }}</label>
                  <label class="sl">Left / Right ({{ sel.x.toFixed(1) }}m) <input type="range" min="-3.2" max="3.2" step="0.1" [ngModel]="sel.x" (ngModelChange)="updateFurniture(sel.id, { x: $event })" /></label>
                  <label class="sl">Back / Front ({{ sel.z.toFixed(1) }}m) <input type="range" min="-2.6" max="2.6" step="0.1" [ngModel]="sel.z" (ngModelChange)="updateFurniture(sel.id, { z: $event })" /></label>
                  <label class="sl">Rotation ({{ sel.rotationY }}&deg;) <input type="range" min="0" max="360" step="15" [ngModel]="sel.rotationY" (ngModelChange)="updateFurniture(sel.id, { rotationY: $event })" /></label>
                  <div class="color-line">
                    <input type="color" [ngModel]="sel.colorHex" (ngModelChange)="updateFurniture(sel.id, { colorHex: $event })" />
                    <code>{{ sel.colorHex }}</code>
                  </div>
                </div>
              }
            }

            @if (panel() === 'lighting') {
              <div class="ctrl-group">
                <label class="form-label">Preset</label>
                <div class="chip-grid">
                  @for (lm of lightingModes; track lm) {
                    <button type="button" class="chip" [class.active]="lightingMode() === lm" (click)="applyLightingPreset(lm)">{{ lm }}</button>
                  }
                </div>
              </div>

              <div class="ctrl-group">
                <label class="sl">Light Intensity ({{ lightIntensity().toFixed(2) }}) <input type="range" min="0.1" max="3" step="0.05" [ngModel]="lightIntensity()" (ngModelChange)="lightIntensity.set($event); syncLighting()" /></label>
                <label class="sl">Colour Temp ({{ colorTemp() }}K) <input type="range" min="2400" max="7000" step="100" [ngModel]="colorTemp()" (ngModelChange)="colorTemp.set($event); syncLighting()" /></label>
                <label class="sl">Ambient Bounce ({{ ambientLevel().toFixed(2) }}) <input type="range" min="0.1" max="1.4" step="0.05" [ngModel]="ambientLevel()" (ngModelChange)="ambientLevel.set($event); syncLighting()" /></label>
                <label class="sl">Exposure ({{ exposure().toFixed(2) }}) <input type="range" min="0.6" max="1.5" step="0.02" [ngModel]="exposure()" (ngModelChange)="exposure.set($event); syncLighting()" /></label>
              </div>
            }

            @if (panel() === 'saved') {
              @if (savedScenes().length === 0) {
                <p class="empty-txt">No saved configurations yet. Click Save Scene above to store this setup.</p>
              } @else {
                <div class="item-list">
                  @for (s of savedScenes(); track s._id || s.name) {
                    <div class="saved-card">
                      <div>
                        <strong>{{ s.name }}</strong>
                        <small>{{ s.template }} &middot; {{ s.lightingMode }} &middot; {{ s.wallFinish }}</small>
                      </div>
                      <div class="saved-btns">
                        <button type="button" class="btn btn-secondary btn-sm" (click)="loadScene(s)">Load</button>
                        <button type="button" class="btn btn-danger btn-sm" (click)="deleteScene(s)">&times;</button>
                      </div>
                    </div>
                  }
                </div>
              }
            }
          </div>

          <p class="scope-note">
            Editable 3D room templates are separate from uploaded photo editing. Use Room Visualizer to paint your own room photograph.
          </p>
        </aside>
      </div>
    </div>
  `,
  styles: [`
    .studio-page { max-width: 1440px; margin: 0 auto; padding: 28px 28px 64px; }
    .studio-head { display: flex; justify-content: space-between; align-items: flex-end; flex-wrap: wrap; gap: 16px; border-bottom: 1px solid var(--charcoal); padding-bottom: 18px; margin-bottom: 22px; h1 { margin: 4px 0 0; font-size: clamp(2rem, 3.6vw, 3rem); } }
    .head-actions { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }
    .name-input { width: 210px; padding: 8px 10px; }
    .studio-grid { display: grid; grid-template-columns: 1fr 360px; border: 1px solid var(--rule-strong); background: var(--soft-white); min-height: 600px; }
    .viewport-wrap { position: relative; background: #1C1D1A; overflow: hidden; cursor: grab; min-height: 520px; &:active { cursor: grabbing; } }
    .studio-canvas { width: 100%; height: 100%; display: block; }
    .fallback-box { position: absolute; inset: 0; display: grid; place-items: center; padding: 24px; text-align: center; color: #FAF9F6; background: #242522; }
    .tpl-bar { position: absolute; left: 12px; right: 12px; bottom: 12px; display: flex; gap: 6px; flex-wrap: wrap; button { background: rgba(28,29,26,0.72); border: 1px solid rgba(250,249,246,0.22); color: rgba(250,249,246,0.82); padding: 6px 10px; font-size: 0.72rem; letter-spacing: 0.06em; text-transform: uppercase; cursor: pointer; &.active, &:hover { background: var(--terracotta); border-color: var(--terracotta); color: #FAF9F6; } } }
    .inspector { border-left: 1px solid var(--rule); display: flex; flex-direction: column; }
    .tab-bar { display: grid; grid-template-columns: repeat(4, 1fr); border-bottom: 1px solid var(--rule); button { padding: 11px 4px; background: transparent; border: none; border-bottom: 2px solid transparent; font-size: 0.7rem; font-weight: 600; letter-spacing: 0.06em; text-transform: uppercase; color: var(--warm-grey); cursor: pointer; &.active { color: var(--charcoal); border-bottom-color: var(--terracotta); } } }
    .panel-body { flex: 1; overflow-y: auto; max-height: 520px; padding: 16px; display: flex; flex-direction: column; gap: 16px; }
    .ctrl-group { display: flex; flex-direction: column; gap: 8px; padding-bottom: 14px; border-bottom: 1px solid var(--rule); }
    .color-line { display: flex; align-items: center; gap: 10px; input[type="color"] { width: 42px; height: 32px; border: 1px solid var(--border-medium); padding: 0; background: none; cursor: pointer; } code { font-size: 0.8rem; } }
    .mini-grid { display: grid; grid-template-columns: repeat(6, 1fr); gap: 4px; }
    .sw { height: 24px; border: 1px solid rgba(0,0,0,0.16); padding: 0; cursor: pointer; }
    .chip-grid { display: flex; flex-wrap: wrap; gap: 6px; }
    .chip { padding: 6px 10px; border: 1px solid var(--rule-strong); background: var(--ivory); color: var(--charcoal); font-size: 0.74rem; font-weight: 500; cursor: pointer; &.active, &:hover { background: var(--charcoal); color: var(--soft-white); border-color: var(--charcoal); } }
    .item-list { display: flex; flex-direction: column; gap: 6px; }
    .furn-row { display: flex; justify-content: space-between; align-items: center; padding: 7px 10px; border: 1px solid var(--rule); cursor: pointer; font-size: 0.84rem; i { display: inline-block; width: 11px; height: 11px; margin-right: 6px; border: 1px solid rgba(0,0,0,0.2); vertical-align: middle; } &.selected { border-color: var(--terracotta); background: var(--terracotta-soft); } }
    .del-btn { background: none; border: none; color: var(--danger); cursor: pointer; font-size: 1rem; }
    .sel-box { background: var(--ivory); padding: 10px; border: 1px solid var(--rule-strong); }
    .sl { display: flex; flex-direction: column; gap: 4px; font-size: 0.76rem; color: var(--ink-soft); input[type="range"] { width: 100%; accent-color: var(--terracotta); } }
    .saved-card { display: flex; justify-content: space-between; align-items: center; gap: 8px; padding: 10px; border: 1px solid var(--rule); strong { display: block; font-size: 0.86rem; } small { color: var(--warm-grey); font-size: 0.72rem; } }
    .saved-btns { display: flex; gap: 4px; }
    .empty-txt { font-size: 0.86rem; color: var(--warm-grey); margin: 0; }
    .scope-note { margin: 0; padding: 12px 16px; border-top: 1px solid var(--rule); font-size: 0.74rem; color: var(--warm-grey); background: var(--ivory); }
    @media (max-width: 980px) { .studio-page { padding: 18px 14px 86px; } .studio-grid { grid-template-columns: 1fr; } .viewport-wrap { min-height: 360px; } .inspector { border-left: none; border-top: 1px solid var(--rule); } }
  `],
})
export class Studio3dComponent implements OnInit, AfterViewInit, OnDestroy {
  @ViewChild('canvasRef', { static: true }) canvasRef!: ElementRef<HTMLCanvasElement>;
  private api = inject(ApiService);
  private auth = inject(AuthService);
  private toast = inject(ToastService);
  private ngZone = inject(NgZone);

  readonly templates: RoomTemplate[] = ['Living Room', 'Bedroom', 'Kitchen', 'Dining Room', 'Study Room', 'Office', 'Hallway'];
  readonly floorKeys: FloorKey[] = ['oak', 'walnut', 'kota', 'travertine', 'concrete'];
  readonly finishKeys: FinishKey[] = ['Matte', 'Satin', 'Gloss', 'Textured', 'Metallic', 'Concrete'];
  readonly lightingModes: LightMode[] = ['Morning', 'Noon', 'Afternoon', 'Golden Hour', 'Evening', 'Warm Indoor', 'Cool Indoor', 'Night'];
  readonly furnitureTypes: FurnitureItem3d['type'][] = ['sofa', 'chair', 'table', 'lamp', 'plant', 'bed', 'desk', 'bookshelf', 'cabinet'];

  sceneName = 'Living Room Study';
  template = signal<RoomTemplate>('Living Room');
  primaryWallHex = signal('#777B60');
  accentWallHex = signal('#B86F50');
  ceilingHex = signal('#FAF9F6');
  floorMaterial = signal<FloorKey>('oak');
  wallFinish = signal<FinishKey>('Matte');
  lightingMode = signal<LightMode>('Golden Hour');
  lightIntensity = signal(2.1);
  colorTemp = signal(3400);
  ambientLevel = signal(0.65);
  exposure = signal(1.06);
  furniture = signal<FurnitureItem3d[]>([]);
  selectedFurnitureId = signal<string | null>(null);
  panel = signal<'surface' | 'furniture' | 'lighting' | 'saved'>('surface');
  palette = signal<PaintColor[]>([]);
  savedScenes = signal<Scene3dConfig[]>([]);
  webglFallback = signal(false);

  private renderer?: THREE.WebGLRenderer;
  private scene?: THREE.Scene;
  private camera?: THREE.PerspectiveCamera;
  private sunLight?: THREE.DirectionalLight;
  private hemiLight?: THREE.HemisphereLight;
  private lampLight?: THREE.PointLight;
  private mainWallMat?: THREE.MeshStandardMaterial;
  private accentWallMat?: THREE.MeshStandardMaterial;
  private ceilingMat?: THREE.MeshStandardMaterial;
  private floorMat?: THREE.MeshStandardMaterial;
  private furnitureGroup?: THREE.Group;
  private rafId = 0;
  private disposed = false;

  dragging = false;
  private lastX = 0;
  private lastY = 0;
  private yaw = 0.55;
  private pitch = 0.34;
  private dist = 7.4;

  selectedFurniture(): FurnitureItem3d | null {
    const id = this.selectedFurnitureId();
    return this.furniture().find((f) => f.id === id) || null;
  }

  ngOnInit(): void {
    this.api.getColors().subscribe({ next: (r) => this.palette.set(r.data.colors), error: () => {} });
    this.furniture.set(this.defaultFurnitureFor('Living Room'));
    this.loadSavedList();
  }

  ngAfterViewInit(): void {
    this.ngZone.runOutsideAngular(() => this.initThree());
  }

  ngOnDestroy(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    this.scene?.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        (o as THREE.Mesh).geometry?.dispose();
        const m = (o as THREE.Mesh).material;
        (Array.isArray(m) ? m : [m]).forEach((x) => x?.dispose());
      }
    });
    this.renderer?.dispose();
  }

  selectTemplate(tpl: RoomTemplate): void {
    this.template.set(tpl);
    this.sceneName = `${tpl} Study`;
    this.furniture.set(this.defaultFurnitureFor(tpl));
    this.selectedFurnitureId.set(null);
    this.rebuildFurnitureMeshes();
  }

  resetScene(): void {
    this.primaryWallHex.set('#777B60');
    this.accentWallHex.set('#B86F50');
    this.ceilingHex.set('#FAF9F6');
    this.floorMaterial.set('oak');
    this.wallFinish.set('Matte');
    this.furniture.set(this.defaultFurnitureFor(this.template()));
    this.applyLightingPreset('Golden Hour');
    this.syncMaterials();
    this.rebuildFurnitureMeshes();
  }

  addFurniture(type: FurnitureItem3d['type']): void {
    const item: FurnitureItem3d = {
      id: `${type}-${Date.now()}`,
      type,
      label: type.charAt(0).toUpperCase() + type.slice(1),
      x: 0,
      z: 0,
      rotationY: 0,
      colorHex: type === 'plant' ? '#5C6D4F' : type === 'lamp' ? '#E9D6B5' : '#C5AD8D',
    };
    this.furniture.update((list) => [...list, item]);
    this.selectedFurnitureId.set(item.id);
    this.rebuildFurnitureMeshes();
  }

  updateFurniture(id: string, patch: Partial<FurnitureItem3d>): void {
    this.furniture.update((list) => list.map((f) => (f.id === id ? { ...f, ...patch } : f)));
    this.rebuildFurnitureMeshes();
  }

  removeFurniture(id: string): void {
    this.furniture.update((list) => list.filter((f) => f.id !== id));
    if (this.selectedFurnitureId() === id) this.selectedFurnitureId.set(null);
    this.rebuildFurnitureMeshes();
  }

  applyLightingPreset(mode: LightMode): void {
    this.lightingMode.set(mode);
    const p = LIGHTING_PRESETS[mode];
    this.lightIntensity.set(p.sunInt);
    this.colorTemp.set(p.temp);
    this.ambientLevel.set(p.hemiInt);
    this.exposure.set(p.exposure);
    if (this.sunLight && this.hemiLight && this.lampLight && this.scene) {
      this.sunLight.position.set(...p.sunPos);
      this.sunLight.color.setHex(p.sunHex);
      this.hemiLight.color.setHex(p.hemiSky);
      this.lampLight.intensity = p.lampInt;
      this.scene.background = new THREE.Color(p.bg);
    }
    this.syncLighting();
  }

  syncMaterials(): void {
    const fin = FINISH_PARAMS[this.wallFinish()];
    if (this.mainWallMat) {
      this.mainWallMat.color.set(this.primaryWallHex());
      Object.assign(this.mainWallMat, fin);
    }
    if (this.accentWallMat) {
      this.accentWallMat.color.set(this.accentWallHex());
      Object.assign(this.accentWallMat, fin);
    }
    if (this.ceilingMat) this.ceilingMat.color.set(this.ceilingHex());
    if (this.floorMat) {
      const fl = FLOOR_COLORS[this.floorMaterial()];
      this.floorMat.color.setHex(fl.color);
      this.floorMat.roughness = fl.rough;
    }
  }

  syncLighting(): void {
    if (this.sunLight) {
      this.sunLight.intensity = this.lightIntensity();
      const t = (this.colorTemp() - 2400) / (7000 - 2400);
      this.sunLight.color.setRGB(1.0, 0.72 + t * 0.25, 0.45 + t * 0.55);
    }
    if (this.hemiLight) this.hemiLight.intensity = this.ambientLevel();
    if (this.renderer) this.renderer.toneMappingExposure = this.exposure();
  }

  saveScene(): void {
    const cfg: Scene3dConfig = {
      name: this.sceneName.trim() || `${this.template()} Study`,
      template: this.template(),
      primaryWallHex: this.primaryWallHex(),
      accentWallHex: this.accentWallHex(),
      ceilingHex: this.ceilingHex(),
      floorMaterial: this.floorMaterial(),
      wallFinish: this.wallFinish(),
      lightingMode: this.lightingMode(),
      lightIntensity: this.lightIntensity(),
      colorTemp: this.colorTemp(),
      ambientLevel: this.ambientLevel(),
      exposure: this.exposure(),
      furniture: this.furniture(),
    };
    if (this.auth.isAuthenticated()) {
      this.api.createScene3d(cfg).subscribe({
        next: (r) => {
          this.savedScenes.update((l) => [r.data.scene, ...l]);
          this.toast.success('3D scene saved to your account.');
        },
        error: () => this.saveLocal(cfg),
      });
    } else {
      this.saveLocal(cfg);
    }
  }

  loadScene(s: Scene3dConfig): void {
    this.sceneName = s.name;
    this.template.set(s.template);
    this.primaryWallHex.set(s.primaryWallHex);
    this.accentWallHex.set(s.accentWallHex);
    this.ceilingHex.set(s.ceilingHex);
    this.floorMaterial.set(s.floorMaterial);
    this.wallFinish.set(s.wallFinish);
    this.lightingMode.set(s.lightingMode);
    this.lightIntensity.set(s.lightIntensity);
    this.colorTemp.set(s.colorTemp);
    this.ambientLevel.set(s.ambientLevel);
    this.exposure.set(s.exposure);
    this.furniture.set(s.furniture || []);
    this.syncMaterials();
    this.syncLighting();
    this.rebuildFurnitureMeshes();
    this.toast.info(`Loaded "${s.name}".`);
  }

  deleteScene(s: Scene3dConfig): void {
    if (s._id && this.auth.isAuthenticated()) {
      this.api.deleteScene3d(s._id).subscribe({
        next: () => this.savedScenes.update((l) => l.filter((x) => x._id !== s._id)),
      });
    } else {
      this.savedScenes.update((l) => l.filter((x) => x !== s));
      localStorage.setItem('sw_scenes_3d', JSON.stringify(this.savedScenes()));
    }
  }

  onOrbitDown(e: PointerEvent): void {
    this.dragging = true;
    this.lastX = e.clientX;
    this.lastY = e.clientY;
  }
  onOrbitMove(e: PointerEvent): void {
    if (!this.dragging) return;
    this.yaw -= (e.clientX - this.lastX) * 0.006;
    this.pitch = Math.max(0.08, Math.min(1.05, this.pitch + (e.clientY - this.lastY) * 0.005));
    this.lastX = e.clientX;
    this.lastY = e.clientY;
  }
  onWheel(e: WheelEvent): void {
    e.preventDefault();
    this.dist = Math.max(4.0, Math.min(12.0, this.dist + e.deltaY * 0.005));
  }

  private saveLocal(cfg: Scene3dConfig): void {
    const next = [{ ...cfg, updatedAt: new Date().toISOString() }, ...this.savedScenes()];
    this.savedScenes.set(next);
    localStorage.setItem('sw_scenes_3d', JSON.stringify(next));
    this.toast.success('Scene saved locally in this browser.');
  }

  private loadSavedList(): void {
    if (this.auth.isAuthenticated()) {
      this.api.getScenes3d().subscribe({ next: (r) => this.savedScenes.set(r.data.scenes), error: () => {} });
    } else {
      try {
        const raw = localStorage.getItem('sw_scenes_3d');
        if (raw) this.savedScenes.set(JSON.parse(raw));
      } catch {}
    }
  }

  private defaultFurnitureFor(tpl: RoomTemplate): FurnitureItem3d[] {
    if (tpl === 'Bedroom') return [
      { id: 'b1', type: 'bed', label: 'Platform Bed', x: 0, z: -1.4, rotationY: 0, colorHex: '#DDD5C7' },
      { id: 'b2', type: 'lamp', label: 'Bedside Lamp', x: 1.7, z: -1.9, rotationY: 0, colorHex: '#E9D6B5' },
      { id: 'b3', type: 'plant', label: 'Corner Plant', x: -2.6, z: -2.1, rotationY: 0, colorHex: '#5C6D4F' },
    ];
    if (tpl === 'Kitchen' || tpl === 'Dining Room') return [
      { id: 'd1', type: 'table', label: 'Dining Table', x: 0, z: -0.6, rotationY: 0, colorHex: '#8C6846' },
      { id: 'd2', type: 'chair', label: 'Chair Left', x: -1.3, z: -0.6, rotationY: 90, colorHex: '#C5AD8D' },
      { id: 'd3', type: 'chair', label: 'Chair Right', x: 1.3, z: -0.6, rotationY: 270, colorHex: '#C5AD8D' },
      { id: 'd4', type: 'cabinet', label: 'Sideboard', x: 0, z: -2.3, rotationY: 0, colorHex: '#4E4A43' },
    ];
    if (tpl === 'Study Room' || tpl === 'Office') return [
      { id: 'o1', type: 'desk', label: 'Studio Desk', x: 0, z: -1.4, rotationY: 0, colorHex: '#7A5B3E' },
      { id: 'o2', type: 'chair', label: 'Task Chair', x: 0, z: -0.2, rotationY: 180, colorHex: '#242522' },
      { id: 'o3', type: 'bookshelf', label: 'Bookshelf', x: -2.4, z: -2.2, rotationY: 0, colorHex: '#5C4633' },
    ];
    if (tpl === 'Hallway') return [
      { id: 'h1', type: 'cabinet', label: 'Console', x: 0, z: -2.2, rotationY: 0, colorHex: '#7A5B3E' },
      { id: 'h2', type: 'plant', label: 'Olive Planter', x: -2.2, z: -1.9, rotationY: 0, colorHex: '#5C6D4F' },
    ];
    return [
      { id: 'l1', type: 'sofa', label: 'Linen Sofa', x: 0.2, z: -1.6, rotationY: 0, colorHex: '#DFD7C8' },
      { id: 'l2', type: 'table', label: 'Coffee Table', x: 0.2, z: 0.1, rotationY: 0, colorHex: '#C5AD8D' },
      { id: 'l3', type: 'lamp', label: 'Floor Lamp', x: 2.3, z: -1.9, rotationY: 0, colorHex: '#F2E5C9' },
      { id: 'l4', type: 'plant', label: 'Planter', x: -2.5, z: -2.0, rotationY: 0, colorHex: '#5C6D4F' },
    ];
  }

  private initThree(): void {
    try {
      const canvas = this.canvasRef.nativeElement;
      const rect = canvas.parentElement?.getBoundingClientRect();
      const w = rect?.width || 800;
      const h = rect?.height || 560;

      this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.renderer.setSize(w, h);
      this.renderer.shadowMap.enabled = true;
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;

      this.scene = new THREE.Scene();
      this.scene.background = new THREE.Color(0x2c231c);
      this.camera = new THREE.PerspectiveCamera(45, w / Math.max(1, h), 0.1, 50);

      const texLoader = new THREE.TextureLoader();
      const plaster = texLoader.load('/assets/textures/plaster-albedo.jpg');
      plaster.wrapS = plaster.wrapT = THREE.RepeatWrapping;
      plaster.repeat.set(2, 1.5);

      this.hemiLight = new THREE.HemisphereLight(0xf2c89d, 0x4d4136, 0.65);
      this.sunLight = new THREE.DirectionalLight(0xffae66, 2.1);
      this.sunLight.position.set(-8, 3, 4);
      this.sunLight.castShadow = true;
      this.lampLight = new THREE.PointLight(0xffcf91, 0.7, 10);
      this.lampLight.position.set(2.3, 2.2, -1.9);
      this.scene.add(this.hemiLight, this.sunLight, this.lampLight);

      this.mainWallMat = new THREE.MeshStandardMaterial({ color: this.primaryWallHex(), roughness: 0.94, bumpMap: plaster, bumpScale: 0.02 });
      this.accentWallMat = new THREE.MeshStandardMaterial({ color: this.accentWallHex(), roughness: 0.94, bumpMap: plaster, bumpScale: 0.02 });
      this.ceilingMat = new THREE.MeshStandardMaterial({ color: this.ceilingHex(), roughness: 0.94 });
      this.floorMat = new THREE.MeshStandardMaterial({ color: FLOOR_COLORS[this.floorMaterial()].color, roughness: 0.62 });

      const floor = new THREE.Mesh(new THREE.PlaneGeometry(8.4, 7.2), this.floorMat);
      floor.rotation.x = -Math.PI / 2;
      floor.receiveShadow = true;
      const ceil = new THREE.Mesh(new THREE.PlaneGeometry(8.4, 7.2), this.ceilingMat);
      ceil.rotation.x = Math.PI / 2;
      ceil.position.y = 3.6;
      const backWall = new THREE.Mesh(new THREE.BoxGeometry(8.4, 3.6, 0.16), this.mainWallMat);
      backWall.position.set(0, 1.8, -3.0);
      backWall.receiveShadow = true;
      const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.16, 3.6, 6.2), this.accentWallMat);
      leftWall.position.set(-4.12, 1.8, 0.1);
      leftWall.receiveShadow = true;
      this.scene.add(floor, ceil, backWall, leftWall);

      this.furnitureGroup = new THREE.Group();
      this.scene.add(this.furnitureGroup);
      this.rebuildFurnitureMeshes();
      this.syncLighting();

      const tick = () => {
        if (this.disposed) return;
        this.rafId = requestAnimationFrame(tick);
        if (!this.camera || !this.renderer || !this.scene) return;
        const r = canvas.parentElement?.getBoundingClientRect();
        if (r && (Math.abs(canvas.width - r.width * this.renderer.getPixelRatio()) > 4)) {
          this.camera.aspect = r.width / Math.max(1, r.height);
          this.camera.updateProjectionMatrix();
          this.renderer.setSize(r.width, r.height);
        }
        this.camera.position.set(
          Math.sin(this.yaw) * Math.cos(this.pitch) * this.dist,
          Math.sin(this.pitch) * this.dist + 1.1,
          Math.cos(this.yaw) * Math.cos(this.pitch) * this.dist
        );
        this.camera.lookAt(0, 1.2, -1.0);
        this.renderer.render(this.scene, this.camera);
      };
      this.rafId = requestAnimationFrame(tick);
    } catch {
      this.ngZone.run(() => this.webglFallback.set(true));
    }
  }

  private rebuildFurnitureMeshes(): void {
    if (!this.furnitureGroup) return;
    while (this.furnitureGroup.children.length) {
      const ch = this.furnitureGroup.children.pop()!;
      ch.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).geometry?.dispose();
      });
    }
    for (const item of this.furniture()) {
      const grp = new THREE.Group();
      const mat = new THREE.MeshStandardMaterial({ color: item.colorHex, roughness: 0.78 });
      if (item.type === 'sofa') {
        const s = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.44, 1.05), mat); s.position.y = 0.36; s.castShadow = true;
        const b = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.65, 0.24), mat); b.position.set(0, 0.74, -0.4); b.castShadow = true;
        grp.add(s, b);
      } else if (item.type === 'bed') {
        const base = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.45, 2.3), mat); base.position.y = 0.28; base.castShadow = true;
        const hb = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.1, 0.16), mat); hb.position.set(0, 0.65, -1.12);
        grp.add(base, hb);
      } else if (item.type === 'chair') {
        const s = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.45, 0.7), mat); s.position.y = 0.32; s.castShadow = true;
        const b = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.55, 0.14), mat); b.position.set(0, 0.68, -0.28);
        grp.add(s, b);
      } else if (item.type === 'table' || item.type === 'desk') {
        const top = new THREE.Mesh(new THREE.BoxGeometry(item.type === 'desk' ? 1.8 : 1.4, 0.1, 0.85), mat); top.position.y = item.type === 'desk' ? 0.76 : 0.4; top.castShadow = true;
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, item.type === 'desk' ? 0.72 : 0.36, 0.65), mat); leg.position.set(-0.55, item.type === 'desk' ? 0.36 : 0.18, 0);
        const leg2 = leg.clone(); leg2.position.x = 0.55;
        grp.add(top, leg, leg2);
      } else if (item.type === 'bookshelf' || item.type === 'cabinet') {
        const body = new THREE.Mesh(new THREE.BoxGeometry(1.4, item.type === 'bookshelf' ? 2.1 : 0.86, 0.48), mat);
        body.position.y = item.type === 'bookshelf' ? 1.05 : 0.43; body.castShadow = true;
        grp.add(body);
      } else if (item.type === 'lamp') {
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 1.65, 12), new THREE.MeshStandardMaterial({ color: 0x3b352e })); stem.position.y = 0.82;
        const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 0.38, 16), new THREE.MeshStandardMaterial({ color: item.colorHex, emissive: 0xffc67d, emissiveIntensity: 0.45 })); shade.position.y = 1.7;
        grp.add(stem, shade);
      } else if (item.type === 'plant') {
        const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.18, 0.42, 14), new THREE.MeshStandardMaterial({ color: 0xb86f50, roughness: 0.8 })); pot.position.y = 0.21;
        const fol = new THREE.Mesh(new THREE.DodecahedronGeometry(0.38, 0), mat); fol.position.y = 0.78; fol.castShadow = true;
        grp.add(pot, fol);
      }
      grp.position.set(item.x, 0, item.z);
      grp.rotation.y = (item.rotationY * Math.PI) / 180;
      this.furnitureGroup.add(grp);
    }
  }
}
