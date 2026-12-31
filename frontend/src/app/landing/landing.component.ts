import {
  AfterViewInit,
  Component,
  ElementRef,
  HostListener,
  NgZone,
  OnDestroy,
  OnInit,
  ViewChild,
  inject,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { AuthService } from '../core/services/auth.service';
import { ApiService } from '../core/services/api.service';
import { PaintColor } from '../core/models/types';
import { FooterComponent } from '../shared/components/footer/footer.component';

gsap.registerPlugin(ScrollTrigger);

interface ChapterDef {
  num: string;
  tag: string;
  title: string;
  body: string;
}

interface CollectionDef {
  name: string;
  hex: string;
  accent: string;
  desc: string;
}

interface FinishDef {
  name: string;
  roughness: number;
  metalness: number;
  bumpScale: number;
}

interface LightPreset {
  name: string;
  sunHex: number;
  sunInt: number;
  sunPos: [number, number, number];
  hemiSky: number;
  hemiGround: number;
  hemiInt: number;
  lampInt: number;
  bgHex: number;
  exposure: number;
}

@Component({
  selector: 'app-landing',
  standalone: true,
  imports: [CommonModule, RouterLink, FooterComponent],
  template: `
    <div class="exp-shell">
      <div class="webgl-stage" aria-hidden="true">
        <canvas #sceneCanvas class="scene-canvas"></canvas>
        @if (webglFallback()) {
          <img
            src="/assets/images/room-transformations/after-celadon-living.jpg"
            alt="Architectural living room interior"
            class="fallback-plate"
          />
        }
        <div class="stage-vignette"></div>
      </div>

      <div class="story-scroller">
        @for (ch of chapters; track ch.num; let i = $index) {
          <section class="chapter-band" [attr.data-chapter]="i" [id]="'ch-' + ch.num">
            <div class="chapter-inner" [class.align-right]="i % 2 === 1" [class.align-center]="i === 0 || i === 7 || i === 8">
              <div class="chapter-card" [class.hero-card]="i === 0" [class.final-card]="i === 8">
                <span class="ch-tag">{{ ch.num }} &mdash; {{ ch.tag }}</span>
                <h1 *ngIf="i === 0" class="ch-heading hero-h1">{{ ch.title }}</h1>
                <h2 *ngIf="i > 0" class="ch-heading">{{ ch.title }}</h2>
                <p class="ch-body">{{ ch.body }}</p>

                @if (i === 0) {
                  <div class="cta-row">
                    <a [routerLink]="auth.isAuthenticated() ? '/upload' : '/register'" class="btn btn-primary">
                      Start Designing Your Space &rarr;
                    </a>
                    <a routerLink="/studio-3d" class="btn btn-ghost-light">Open 3D Studio</a>
                  </div>
                }

                @if (i === 2) {
                  <ul class="layer-legend">
                    <li><span>01</span> Base Masonry Wall</li>
                    <li><span>02</span> Surface Preparation</li>
                    <li><span>03</span> Bonding Primer Coat</li>
                    <li><span>04</span> Primary Mineral Pigment</li>
                    <li><span>05</span> Protective Finish Glaze</li>
                    <li><span>06</span> Final Cured Surface</li>
                  </ul>
                }

                @if (i === 3) {
                  <div class="collections-grid">
                    @for (col of collections; track col.name) {
                      <button
                        type="button"
                        class="col-chip"
                        [class.active]="selectedWallHex() === col.hex"
                        (click)="applyWallColor(col.hex, col.accent, col.name)"
                      >
                        <i [style.background]="col.hex"></i>
                        <span>{{ col.name }}</span>
                      </button>
                    }
                  </div>
                  @if (catalogueColors().length) {
                    <div class="cat-swatches">
                      @for (c of catalogueColors(); track c._id) {
                        <button
                          type="button"
                          class="mini-sw"
                          [class.active]="selectedWallHex() === c.hexCode"
                          [style.background]="c.hexCode"
                          [title]="c.name + ' (' + c.hexCode + ')'"
                          (click)="applyWallColor(c.hexCode, selectedAccentHex(), c.name)"
                        ></button>
                      }
                    </div>
                  }
                }

                @if (i === 4) {
                  <div class="mode-row">
                    @for (m of transformModes; track m) {
                      <button
                        type="button"
                        class="pill-btn"
                        [class.active]="transformMode() === m"
                        (click)="setTransformMode(m)"
                      >
                        {{ m }}
                      </button>
                    }
                  </div>
                }

                @if (i === 5) {
                  <div class="mode-row">
                    @for (f of finishes; track f.name) {
                      <button
                        type="button"
                        class="pill-btn"
                        [class.active]="activeFinish() === f.name"
                        (click)="setFinish(f)"
                      >
                        {{ f.name }}
                      </button>
                    }
                  </div>
                }

                @if (i === 6) {
                  <div class="mode-row">
                    @for (lp of lightPresets; track lp.name) {
                      <button
                        type="button"
                        class="pill-btn"
                        [class.active]="activeLight() === lp.name"
                        (click)="setLighting(lp)"
                      >
                        {{ lp.name }}
                      </button>
                    }
                  </div>
                }

                @if (i === 7) {
                  <div class="reveal-spec">
                    <div><small>Wall Colour</small><strong>{{ selectedWallName() }}</strong></div>
                    <div><small>HEX</small><strong>{{ selectedWallHex() }}</strong></div>
                    <div><small>Finish</small><strong>{{ activeFinish() }}</strong></div>
                    <div><small>Lighting</small><strong>{{ activeLight() }}</strong></div>
                  </div>
                  <div class="cta-row center">
                    <a [routerLink]="auth.isAuthenticated() ? '/upload' : '/register'" class="btn btn-accent">
                      Start Designing Your Space &rarr;
                    </a>
                  </div>
                }

                @if (i === 8) {
                  <div class="studio-links">
                    <a routerLink="/upload" class="studio-tile">
                      <strong>Room Visualizer</strong>
                      <span>Upload your room photo &amp; paint walls</span>
                    </a>
                    <a routerLink="/ai-studio" class="studio-tile">
                      <strong>AI Design Studio</strong>
                      <span>Makeovers, consultant &amp; moodboards</span>
                    </a>
                    <a routerLink="/studio-3d" class="studio-tile">
                      <strong>3D Interior Studio</strong>
                      <span>7 room templates &amp; furniture planner</span>
                    </a>
                    <a routerLink="/calculator" class="studio-tile">
                      <strong>Paint Calculator</strong>
                      <span>Area, litres &amp; budget estimation</span>
                    </a>
                  </div>
                }
              </div>
            </div>
          </section>
        }
      </div>

      <div class="solid-footer-wrap">
        <app-footer />
      </div>
    </div>
  `,
  styles: [`
    :host { display: block; background: #1C1D1A; }
    .exp-shell { position: relative; }

    .webgl-stage {
      position: fixed;
      inset: 0;
      z-index: 0;
      background: #1C1D1A;
      overflow: hidden;
    }
    .scene-canvas, .fallback-plate {
      width: 100%;
      height: 100%;
      display: block;
      object-fit: cover;
    }
    .stage-vignette {
      position: absolute;
      inset: 0;
      pointer-events: none;
      background: linear-gradient(180deg, rgba(28,29,26,0.34) 0%, rgba(28,29,26,0.08) 45%, rgba(28,29,26,0.58) 100%);
    }

    .story-scroller { position: relative; z-index: 10; }
    .chapter-band {
      min-height: 100svh;
      display: flex;
      align-items: center;
      padding: 110px 36px 80px;
    }
    .chapter-inner {
      width: 100%;
      max-width: 1320px;
      margin: 0 auto;
      display: flex;
      justify-content: flex-start;
      &.align-right { justify-content: flex-end; }
      &.align-center { justify-content: center; text-align: center; }
    }
    .chapter-card {
      width: 100%;
      max-width: 470px;
      padding: 28px 30px;
      background: rgba(28, 29, 26, 0.72);
      border: 1px solid rgba(250, 249, 246, 0.2);
      backdrop-filter: blur(10px);
      color: var(--soft-white);
      &.hero-card { max-width: 720px; background: rgba(28, 29, 26, 0.48); border-color: rgba(250,249,246,0.16); }
      &.final-card { max-width: 820px; background: rgba(28, 29, 26, 0.84); }
    }
    .ch-tag {
      display: inline-block;
      font-size: 0.7rem;
      font-weight: 600;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      color: #C5AD8D;
      margin-bottom: 12px;
    }
    .ch-heading {
      font-family: var(--font-display);
      font-size: clamp(2rem, 3.8vw, 3.3rem);
      color: var(--soft-white);
      line-height: 1.04;
      margin: 0 0 14px;
      &.hero-h1 { font-size: clamp(3rem, 6.8vw, 5.8rem); }
    }
    .ch-body {
      margin: 0 0 20px;
      color: rgba(250, 249, 246, 0.84);
      font-size: 0.96rem;
      line-height: 1.62;
    }

    .cta-row {
      display: flex;
      gap: 12px;
      flex-wrap: wrap;
      justify-content: center;
    }
    .btn-ghost-light {
      background: transparent;
      color: var(--soft-white);
      border: 1px solid rgba(250,249,246,0.48);
      &:hover { background: var(--soft-white); color: var(--charcoal); }
    }

    .layer-legend {
      list-style: none;
      padding: 0;
      margin: 0;
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 8px;
      li {
        border: 1px solid rgba(250,249,246,0.16);
        padding: 8px 10px;
        font-size: 0.78rem;
        color: rgba(250,249,246,0.9);
        span { color: #C5AD8D; font-weight: 700; margin-right: 6px; }
      }
    }

    .collections-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 7px;
      margin-bottom: 12px;
    }
    .col-chip {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 7px 9px;
      background: rgba(250,249,246,0.06);
      border: 1px solid rgba(250,249,246,0.2);
      color: var(--soft-white);
      font-size: 0.74rem;
      cursor: pointer;
      text-align: left;
      i { width: 14px; height: 14px; flex-shrink: 0; border: 1px solid rgba(255,255,255,0.25); }
      &.active, &:hover { border-color: #C5AD8D; background: rgba(197,173,141,0.2); }
    }
    .cat-swatches { display: flex; flex-wrap: wrap; gap: 6px; }
    .mini-sw {
      width: 24px;
      height: 24px;
      border: 1px solid rgba(255,255,255,0.25);
      cursor: pointer;
      padding: 0;
      &.active { outline: 2px solid #FAF9F6; outline-offset: 2px; }
    }

    .mode-row { display: flex; flex-wrap: wrap; gap: 8px; }
    .pill-btn {
      padding: 8px 12px;
      border: 1px solid rgba(250,249,246,0.26);
      background: transparent;
      color: rgba(250,249,246,0.84);
      font-size: 0.74rem;
      font-weight: 600;
      letter-spacing: 0.06em;
      text-transform: uppercase;
      cursor: pointer;
      &.active, &:hover { background: var(--soft-white); color: var(--charcoal); border-color: var(--soft-white); }
    }

    .reveal-spec {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 10px;
      border-top: 1px solid rgba(250,249,246,0.2);
      border-bottom: 1px solid rgba(250,249,246,0.2);
      padding: 14px 0;
      margin-bottom: 20px;
      small { display: block; font-size: 0.68rem; text-transform: uppercase; letter-spacing: 0.1em; color: #C5AD8D; }
      strong { font-size: 0.9rem; color: var(--soft-white); }
    }

    .studio-links {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 12px;
      text-align: left;
    }
    .studio-tile {
      padding: 16px;
      border: 1px solid rgba(250,249,246,0.22);
      background: rgba(250,249,246,0.06);
      transition: var(--transition);
      strong { display: block; font-family: var(--font-display); font-size: 1.4rem; color: var(--soft-white); margin-bottom: 4px; }
      span { font-size: 0.82rem; color: rgba(250,249,246,0.74); }
      &:hover { background: var(--terracotta); border-color: var(--terracotta); }
    }

    .solid-footer-wrap { position: relative; z-index: 12; }

    @media (max-width: 900px) {
      .chapter-band { padding: 88px 16px 56px; align-items: flex-end; }
      .chapter-card { padding: 20px; max-width: 100%; }
      .reveal-spec, .studio-links { grid-template-columns: 1fr 1fr; }
    }
    @media (max-width: 560px) {
      .layer-legend, .collections-grid, .studio-links { grid-template-columns: 1fr; }
    }
  `],
})
export class LandingComponent implements OnInit, AfterViewInit, OnDestroy {
  @ViewChild('sceneCanvas', { static: true }) canvasRef!: ElementRef<HTMLCanvasElement>;

  auth = inject(AuthService);
  private api = inject(ApiService);
  private ngZone = inject(NgZone);

  readonly chapters: ChapterDef[] = [
    {
      num: '01',
      tag: 'Enter the Interior',
      title: 'Where Architecture Meets Living Colour.',
      body: 'A continuous 3D architectural residence crafted to experience pigment, material finish, and shifting daylight before you lift a brush.',
    },
    {
      num: '02',
      tag: 'Explore the Architecture',
      title: 'Every Plane Shapes the Atmosphere.',
      body: 'Traverse walls, glazed window reveals, timber joinery, ceiling planes, and plinth shadows to judge colour volume in real space.',
    },
    {
      num: '03',
      tag: 'Deconstruct the Wall',
      title: 'Six Engineered Layers Behind One Surface.',
      body: 'Scroll through our exploded wall cutaway — from raw masonry substrate and surface prep to bonding primer, pigment coats, glaze, and final cure.',
    },
    {
      num: '04',
      tag: 'Discover Colours',
      title: 'Interactive Mineral Swatches.',
      body: 'Select curated collections or live catalogue pigments below to repaint the 3D living room walls instantaneously.',
    },
    {
      num: '05',
      tag: 'Transform the Room',
      title: 'Original, Accent, or Dual-Tone Composition.',
      body: 'Shift seamlessly between bare plaster, full pigment saturation, statement accent walls, and balanced dual-tone architecture.',
    },
    {
      num: '06',
      tag: 'Explore Finishes',
      title: 'Feel the Surface Sheen.',
      body: 'Compare physically distinct PBR roughness and metallic response across Matte, Satin, Gloss, Textured, Metallic, and Concrete finishes.',
    },
    {
      num: '07',
      tag: 'Experience Lighting',
      title: 'Colour Shifts From Dawn to Night.',
      body: 'Watch real directional sun angle, ambient bounce, and warm indoor fixtures transform your selected undertone across five moments of day.',
    },
    {
      num: '08',
      tag: 'Final Reveal',
      title: 'Design With Total Clarity.',
      body: 'Review your tailored wall formulation, surface finish, and lighting response — then take your palette straight into the studio.',
    },
    {
      num: '09',
      tag: 'Enter the Design Studio',
      title: 'Step Into Your Workspace.',
      body: 'Upload your own room photograph, launch the AI consultant, plan in 3D, or generate an accurate paint quantity and budget dossier.',
    },
  ];

  readonly collections: CollectionDef[] = [
    { name: 'Earth and Nature', hex: '#777B60', accent: '#B86F50', desc: 'Olive & raw clay' },
    { name: 'Warm Minimalism', hex: '#E7E0D5', accent: '#C5AD8D', desc: 'Sandstone & lime' },
    { name: 'Modern Neutrals', hex: '#B9B2A8', accent: '#242522', desc: 'Architectural greige' },
    { name: 'Coastal Serenity', hex: '#8CA3AB', accent: '#EAE6DD', desc: 'Sea salt & mist' },
    { name: 'Contemporary Luxury', hex: '#2D3438', accent: '#C5AD8D', desc: 'Slate & champagne' },
    { name: 'Bold Expressions', hex: '#304963', accent: '#B86F50', desc: 'Indigo & terracotta' },
    { name: 'Indian Heritage', hex: '#B86F50', accent: '#5C6D4F', desc: 'Chettinad ochre' },
    { name: 'Soft Pastels', hex: '#DFD2C8', accent: '#9DAEA2', desc: 'Chalk rose & sage' },
  ];

  readonly transformModes = ['Original', 'Full Colour', 'Accent Wall', 'Dual-Tone'];

  readonly finishes: FinishDef[] = [
    { name: 'Matte', roughness: 0.94, metalness: 0.02, bumpScale: 0.02 },
    { name: 'Satin', roughness: 0.48, metalness: 0.05, bumpScale: 0.01 },
    { name: 'Gloss', roughness: 0.16, metalness: 0.08, bumpScale: 0.004 },
    { name: 'Textured', roughness: 0.9, metalness: 0.02, bumpScale: 0.08 },
    { name: 'Metallic', roughness: 0.28, metalness: 0.68, bumpScale: 0.012 },
    { name: 'Concrete', roughness: 0.86, metalness: 0.06, bumpScale: 0.065 },
  ];

  readonly lightPresets: LightPreset[] = [
    { name: 'Morning', sunHex: 0xffe8cc, sunInt: 1.5, sunPos: [7, 5, 5], hemiSky: 0xdce8f2, hemiGround: 0x6b6052, hemiInt: 0.85, lampInt: 0.2, bgHex: 0x3b4044, exposure: 1.05 },
    { name: 'Afternoon', sunHex: 0xffffff, sunInt: 2.0, sunPos: [2, 9, 4], hemiSky: 0xf4f7fa, hemiGround: 0x7a6c5a, hemiInt: 1.0, lampInt: 0.1, bgHex: 0x45494c, exposure: 1.12 },
    { name: 'Golden Hour', sunHex: 0xffb36c, sunInt: 2.2, sunPos: [-8, 3.2, 4.5], hemiSky: 0xf2cda8, hemiGround: 0x5c4738, hemiInt: 0.65, lampInt: 0.65, bgHex: 0x2c231c, exposure: 1.06 },
    { name: 'Evening', sunHex: 0x7c93b8, sunInt: 0.55, sunPos: [-5, 4, -4], hemiSky: 0x3f4c63, hemiGround: 0x2a2622, hemiInt: 0.4, lampInt: 2.1, bgHex: 0x1b1e24, exposure: 0.96 },
    { name: 'Night', sunHex: 0x495b78, sunInt: 0.2, sunPos: [0, 6, -5], hemiSky: 0x1e2530, hemiGround: 0x1a1714, hemiInt: 0.22, lampInt: 3.1, bgHex: 0x111216, exposure: 0.92 },
  ];

  catalogueColors = signal<PaintColor[]>([]);
  selectedWallHex = signal('#777B60');
  selectedAccentHex = signal('#B86F50');
  selectedWallName = signal('Earth and Nature');
  transformMode = signal('Dual-Tone');
  activeFinish = signal('Matte');
  activeLight = signal('Golden Hour');
  webglFallback = signal(false);

  private renderer?: THREE.WebGLRenderer;
  private scene?: THREE.Scene;
  private camera?: THREE.PerspectiveCamera;
  private sunLight?: THREE.DirectionalLight;
  private hemiLight?: THREE.HemisphereLight;
  private lampLight?: THREE.PointLight;
  private mainWallMat?: THREE.MeshStandardMaterial;
  private accentWallMat?: THREE.MeshStandardMaterial;
  private wallLayers: THREE.Mesh[] = [];
  private swatchGroup?: THREE.Group;
  private posCurve?: THREE.CatmullRomCurve3;
  private targetCurve?: THREE.CatmullRomCurve3;
  private lenis?: Lenis;
  private scrollTrigger?: ScrollTrigger;
  private rafId = 0;
  private disposed = false;

  private scrollProgress = 0;
  private smoothProgress = 0;
  private pointerX = 0;
  private pointerY = 0;
  private lookVec = new THREE.Vector3();
  private targetQuat = new THREE.Quaternion();
  private dummyCam = new THREE.PerspectiveCamera();

  ngOnInit(): void {
    this.api.getColors().subscribe({
      next: (res) => this.catalogueColors.set(res.data.colors.slice(0, 12)),
      error: () => {},
    });
  }

  ngAfterViewInit(): void {
    this.ngZone.runOutsideAngular(() => {
      this.initThree();
      this.initScrollSystem();
    });
  }

  ngOnDestroy(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    this.scrollTrigger?.kill();
    this.lenis?.destroy();
    this.disposeThree();
  }

  @HostListener('window:pointermove', ['$event'])
  onPointerMove(e: PointerEvent): void {
    this.pointerX = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
    this.pointerY = (e.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
  }

  @HostListener('window:resize')
  onResize(): void {
    if (!this.renderer || !this.camera) return;
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  applyWallColor(hex: string, accentHex: string, name: string): void {
    this.selectedWallHex.set(hex);
    this.selectedAccentHex.set(accentHex);
    this.selectedWallName.set(name);
    this.syncWallMaterials();
  }

  setTransformMode(mode: string): void {
    this.transformMode.set(mode);
    this.syncWallMaterials();
  }

  setFinish(fin: FinishDef): void {
    this.activeFinish.set(fin.name);
    for (const mat of [this.mainWallMat, this.accentWallMat]) {
      if (!mat) continue;
      mat.roughness = fin.roughness;
      mat.metalness = fin.metalness;
      mat.bumpScale = fin.bumpScale;
      mat.needsUpdate = true;
    }
  }

  setLighting(preset: LightPreset): void {
    this.activeLight.set(preset.name);
    if (!this.scene || !this.renderer || !this.sunLight || !this.hemiLight || !this.lampLight) return;
    gsap.to(this.sunLight, { intensity: preset.sunInt, duration: 0.7 });
    gsap.to(this.sunLight.position, { x: preset.sunPos[0], y: preset.sunPos[1], z: preset.sunPos[2], duration: 0.9 });
    this.sunLight.color.setHex(preset.sunHex);
    this.hemiLight.color.setHex(preset.hemiSky);
    this.hemiLight.groundColor.setHex(preset.hemiGround);
    gsap.to(this.hemiLight, { intensity: preset.hemiInt, duration: 0.7 });
    gsap.to(this.lampLight, { intensity: preset.lampInt, duration: 0.7 });
    this.scene.background = new THREE.Color(preset.bgHex);
    this.renderer.toneMappingExposure = preset.exposure;
  }

  private syncWallMaterials(): void {
    if (!this.mainWallMat || !this.accentWallMat) return;
    const mode = this.transformMode();
    if (mode === 'Original') {
      this.mainWallMat.color.set('#EAE4DA');
      this.accentWallMat.color.set('#EAE4DA');
    } else if (mode === 'Full Colour') {
      this.mainWallMat.color.set(this.selectedWallHex());
      this.accentWallMat.color.set(this.selectedWallHex());
    } else if (mode === 'Accent Wall') {
      this.mainWallMat.color.set('#EAE4DA');
      this.accentWallMat.color.set(this.selectedAccentHex());
    } else {
      this.mainWallMat.color.set(this.selectedWallHex());
      this.accentWallMat.color.set(this.selectedAccentHex());
    }
  }

  private initThree(): void {
    try {
      const canvas = this.canvasRef.nativeElement;
      const w = window.innerWidth;
      const h = window.innerHeight;
      const isMobile = w < 768;

      this.renderer = new THREE.WebGLRenderer({ canvas, antialias: !isMobile, powerPreference: 'high-performance' });
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2));
      this.renderer.setSize(w, h);
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.06;

      canvas.addEventListener('webglcontextlost', (e) => {
        e.preventDefault();
        this.ngZone.run(() => this.webglFallback.set(true));
      });

      this.scene = new THREE.Scene();
      this.scene.background = new THREE.Color(0x2c231c);
      this.scene.fog = new THREE.FogExp2(0x2c231c, 0.032);

      this.camera = new THREE.PerspectiveCamera(44, w / Math.max(1, h), 0.1, 60);

      const texLoader = new THREE.TextureLoader();
      const plasterTex = texLoader.load('/assets/textures/plaster-albedo.jpg');
      plasterTex.wrapS = plasterTex.wrapT = THREE.RepeatWrapping;
      plasterTex.repeat.set(2, 1.5);

      this.hemiLight = new THREE.HemisphereLight(0xf2cda8, 0x5c4738, 0.72);
      this.scene.add(this.hemiLight);

      this.sunLight = new THREE.DirectionalLight(0xffbe7b, 2.0);
      this.sunLight.position.set(-7, 4.2, 5);
      this.sunLight.castShadow = true;
      this.sunLight.shadow.mapSize.set(isMobile ? 512 : 1024, isMobile ? 512 : 1024);
      this.sunLight.shadow.camera.near = 1;
      this.sunLight.shadow.camera.far = 26;
      this.scene.add(this.sunLight);

      this.lampLight = new THREE.PointLight(0xffcc88, 1.1, 9);
      this.lampLight.position.set(2.4, 2.3, -1.6);
      this.scene.add(this.lampLight);

      const floor = new THREE.Mesh(
        new THREE.PlaneGeometry(11, 10),
        new THREE.MeshStandardMaterial({ color: 0x8d6e50, roughness: 0.62, metalness: 0.04 })
      );
      floor.rotation.x = -Math.PI / 2;
      floor.receiveShadow = true;
      this.scene.add(floor);

      const ceiling = new THREE.Mesh(
        new THREE.PlaneGeometry(11, 10),
        new THREE.MeshStandardMaterial({ color: 0xf4f0e8, roughness: 0.92 })
      );
      ceiling.rotation.x = Math.PI / 2;
      ceiling.position.y = 4.2;
      this.scene.add(ceiling);

      this.mainWallMat = new THREE.MeshStandardMaterial({
        color: this.selectedWallHex(),
        roughness: 0.92,
        metalness: 0.02,
        bumpMap: plasterTex,
        bumpScale: 0.022,
      });
      this.accentWallMat = new THREE.MeshStandardMaterial({
        color: this.selectedAccentHex(),
        roughness: 0.9,
        metalness: 0.02,
        bumpMap: plasterTex,
        bumpScale: 0.022,
      });

      const backWall = new THREE.Mesh(new THREE.BoxGeometry(10, 4.2, 0.2), this.mainWallMat);
      backWall.position.set(0, 2.1, -3.6);
      backWall.receiveShadow = true;
      this.scene.add(backWall);

      const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.2, 4.2, 8), this.accentWallMat);
      leftWall.position.set(-4.8, 2.1, 0.2);
      leftWall.receiveShadow = true;
      this.scene.add(leftWall);

      const trimMat = new THREE.MeshStandardMaterial({ color: 0xebe5da, roughness: 0.72 });
      const baseboardBack = new THREE.Mesh(new THREE.BoxGeometry(10, 0.16, 0.06), trimMat);
      baseboardBack.position.set(0, 0.08, -3.48);
      this.scene.add(baseboardBack);

      const windowGlow = new THREE.Mesh(
        new THREE.PlaneGeometry(2.6, 2.2),
        new THREE.MeshBasicMaterial({ color: 0xfff3dc })
      );
      windowGlow.position.set(-4.68, 2.35, -0.4);
      windowGlow.rotation.y = Math.PI / 2;
      this.scene.add(windowGlow);

      const sofaGroup = new THREE.Group();
      const fabric = new THREE.MeshStandardMaterial({ color: 0xdfd7c8, roughness: 0.95 });
      const oak = new THREE.MeshStandardMaterial({ color: 0x6f533a, roughness: 0.65 });
      const seat = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.44, 1.15), fabric);
      seat.position.set(0, 0.46, 0);
      seat.castShadow = true;
      seat.receiveShadow = true;
      const back = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.72, 0.26), fabric);
      back.position.set(0, 0.88, -0.46);
      back.castShadow = true;
      const armL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.62, 1.15), fabric);
      armL.position.set(-1.48, 0.56, 0);
      const armR = armL.clone();
      armR.position.x = 1.48;
      const base = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.12, 0.98), oak);
      base.position.set(0, 0.18, 0);
      sofaGroup.add(seat, back, armL, armR, base);
      sofaGroup.position.set(0.3, 0, -2.0);
      this.scene.add(sofaGroup);

      const coffeeTable = new THREE.Mesh(
        new THREE.BoxGeometry(1.5, 0.34, 0.86),
        new THREE.MeshStandardMaterial({ color: 0xd5cbb9, roughness: 0.52 })
      );
      coffeeTable.position.set(0.3, 0.17, -0.45);
      coffeeTable.castShadow = true;
      coffeeTable.receiveShadow = true;
      this.scene.add(coffeeTable);

      const artFrame = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.85, 0.06), oak);
      artFrame.position.set(0.3, 2.3, -3.46);
      artFrame.castShadow = true;
      const artCanvas = new THREE.Mesh(
        new THREE.PlaneGeometry(1.34, 1.68),
        new THREE.MeshStandardMaterial({ color: 0xf4eee3, roughness: 0.85 })
      );
      artCanvas.position.set(0.3, 2.3, -3.42);
      const artShape = new THREE.Mesh(
        new THREE.CircleGeometry(0.34, 24),
        new THREE.MeshStandardMaterial({ color: 0xb86f50, roughness: 0.8 })
      );
      artShape.position.set(0.24, 2.32, -3.41);
      this.scene.add(artFrame, artCanvas, artShape);

      const lampShade = new THREE.Mesh(
        new THREE.CylinderGeometry(0.22, 0.32, 0.42, 20),
        new THREE.MeshStandardMaterial({ color: 0xfff0d2, emissive: 0xffc87e, emissiveIntensity: 0.55, roughness: 0.5 })
      );
      lampShade.position.set(2.5, 1.9, -2.2);
      const lampStem = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 1.75, 12), oak);
      lampStem.position.set(2.5, 0.88, -2.2);
      this.scene.add(lampShade, lampStem);

      const layerColors = [0x6e6a63, 0x9b958b, 0xdfd8cc, 0x777b60, 0xc5ad8d, 0xf5f1e9];
      this.wallLayers = layerColors.map((hex, i) => {
        const mesh = new THREE.Mesh(
          new THREE.BoxGeometry(1.8, 2.3, 0.06),
          new THREE.MeshStandardMaterial({ color: hex, roughness: 0.78 })
        );
        mesh.position.set(-2.3, 2.0, -3.32 + i * 0.02);
        mesh.visible = false;
        this.scene!.add(mesh);
        return mesh;
      });

      this.swatchGroup = new THREE.Group();
      this.collections.forEach((col, i) => {
        const tile = new THREE.Mesh(
          new THREE.BoxGeometry(0.36, 0.52, 0.04),
          new THREE.MeshStandardMaterial({ color: col.hex, roughness: 0.55 })
        );
        const angle = (i / this.collections.length) * Math.PI * 1.15 - Math.PI * 0.58;
        tile.position.set(Math.sin(angle) * 2.15 + 0.3, 2.05 + Math.cos(i) * 0.25, -1.5 + Math.cos(angle) * 0.8);
        tile.rotation.y = -angle * 0.45;
        this.swatchGroup!.add(tile);
      });
      this.swatchGroup.visible = false;
      this.scene.add(this.swatchGroup);

      this.posCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(3.4, 2.25, 5.2),
        new THREE.Vector3(2.1, 2.0, 3.0),
        new THREE.Vector3(-0.9, 2.1, 1.4),
        new THREE.Vector3(0.4, 2.2, 2.8),
        new THREE.Vector3(3.6, 2.1, 3.4),
        new THREE.Vector3(-1.8, 2.0, 2.6),
        new THREE.Vector3(2.4, 2.4, 4.4),
        new THREE.Vector3(0.6, 2.1, 4.8),
        new THREE.Vector3(0.3, 2.5, 6.2),
      ]);
      this.targetCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.2, 1.5, -2.5),
        new THREE.Vector3(-1.6, 1.6, -2.1),
        new THREE.Vector3(-2.3, 2.0, -3.2),
        new THREE.Vector3(0.3, 1.9, -1.8),
        new THREE.Vector3(-0.2, 1.6, -2.6),
        new THREE.Vector3(0.6, 1.8, -3.1),
        new THREE.Vector3(-0.6, 1.7, -2.4),
        new THREE.Vector3(0.3, 1.6, -2.4),
        new THREE.Vector3(0.3, 1.8, -3.0),
      ]);

      this.startLoop();
    } catch {
      this.ngZone.run(() => this.webglFallback.set(true));
    }
  }

  private initScrollSystem(): void {
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (!reduced) {
      this.lenis = new Lenis({ duration: 1.05, smoothWheel: true });
      this.lenis.on('scroll', ScrollTrigger.update);
      const lenisRaf = (time: number) => {
        if (this.disposed) return;
        this.lenis?.raf(time);
        requestAnimationFrame(lenisRaf);
      };
      requestAnimationFrame(lenisRaf);
    }

    const scroller = document.querySelector('.story-scroller');
    if (scroller) {
      this.scrollTrigger = ScrollTrigger.create({
        trigger: scroller,
        start: 'top top',
        end: 'bottom bottom',
        scrub: true,
        onUpdate: (self) => {
          this.scrollProgress = self.progress;
        },
      });
    }
  }

  private smootherstep(t: number): number {
    const x = Math.max(0, Math.min(1, t));
    return x * x * x * (x * (x * 6 - 15) + 10);
  }

  private startLoop(): void {
    const tick = (t: number) => {
      if (this.disposed) return;
      this.rafId = requestAnimationFrame(tick);
      if (!this.renderer || !this.scene || !this.camera || !this.posCurve || !this.targetCurve) return;

      this.smoothProgress += (this.scrollProgress - this.smoothProgress) * 0.085;
      const p = Math.max(0, Math.min(1, this.smoothProgress));

      const camPos = this.posCurve.getPoint(p);
      camPos.x += this.pointerX * 0.28;
      camPos.y -= this.pointerY * 0.14;
      this.camera.position.lerp(camPos, 0.12);

      this.targetCurve.getPoint(p, this.lookVec);
      this.dummyCam.position.copy(this.camera.position);
      this.dummyCam.lookAt(this.lookVec);
      this.targetQuat.copy(this.dummyCam.quaternion);
      this.camera.quaternion.slerp(this.targetQuat, 0.1);

      const ch3Factor = Math.max(0, 1 - Math.abs(p - 0.25) / 0.13);
      const explode = this.smootherstep(ch3Factor);
      this.wallLayers.forEach((mesh, i) => {
        mesh.visible = ch3Factor > 0.04;
        mesh.position.z = -3.28 + i * (0.04 + explode * 0.48);
        mesh.position.x = -2.3 + (i - 2.5) * explode * 0.22;
      });

      if (this.swatchGroup) {
        const ch4Factor = Math.max(0, 1 - Math.abs(p - 0.375) / 0.12);
        this.swatchGroup.visible = ch4Factor > 0.05;
        this.swatchGroup.position.y = Math.sin(t * 0.0014) * 0.06;
        this.swatchGroup.rotation.y = Math.sin(t * 0.0005) * 0.1;
      }

      this.renderer.render(this.scene, this.camera);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private disposeThree(): void {
    this.scene?.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.geometry?.dispose();
        const mats = Array.isArray(m.material) ? m.material : [m.material];
        mats.forEach((mt) => mt?.dispose());
      }
    });
    this.renderer?.dispose();
  }
}
