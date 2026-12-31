import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ApiService } from '../core/services/api.service';
import { PaintEngineService } from '../core/services/paint-engine.service';
import { PdfReportService } from '../core/services/pdf-report.service';
import { Project } from '../core/models/types';
import { BeforeAfterSliderComponent } from '../shared/components/before-after-slider/before-after-slider.component';

interface CompareSlot {
  label: string;
  src: string;
  hex?: string;
}

@Component({
  selector: 'app-compare',
  standalone: true,
  imports: [CommonModule, RouterLink, BeforeAfterSliderComponent],
  template: `
    <div class="compare-shell">
      <div class="compare-inner">
        @if (loading()) {
          <div class="sk-box">Loading comparison plate&hellip;</div>
        } @else if (project()) {
          <header class="compare-head">
            <div>
              <span class="mono-label light">Design Comparison &mdash; {{ project()!.roomType || 'Living Room' }}</span>
              <h1>{{ project()!.projectName }}</h1>
            </div>
            <div class="head-actions">
              <button type="button" class="plate-btn" [class.solid]="mode() === 'slider'" (click)="mode.set('slider')">Before / After</button>
              <button type="button" class="plate-btn" [class.solid]="mode() === 'grid'" (click)="mode.set('grid')">Compare 2–4</button>
              <a [routerLink]="['/editor', project()!._id]" class="plate-btn">Back to Studio</a>
              <button type="button" class="plate-btn" (click)="exportPdf()">PDF Report</button>
              <button type="button" class="plate-btn solid" (click)="downloadResult()">Export PNG</button>
            </div>
          </header>

          @if (mode() === 'slider') {
            <div class="stage-frame">
              <app-before-after-slider
                [beforeSrc]="beforeUrl()"
                [afterSrc]="afterUrl()"
                beforeLabel="Original Elevation"
                [afterLabel]="afterLabel()"
              />
            </div>
          } @else {
            <div class="grid-compare" [class.cols-4]="compareSlots().length >= 3">
              @for (slot of compareSlots().slice(0, 4); track slot.label) {
                <figure class="compare-tile">
                  <img [src]="slot.src" [alt]="slot.label" />
                  <figcaption>
                    @if (slot.hex) { <i [style.background]="slot.hex"></i> }
                    <span>{{ slot.label }}</span>
                  </figcaption>
                </figure>
              }
            </div>
          }

          <footer class="compare-meta">
            @if (project()!.selectedColors.length) {
              <div class="meta-swatches">
                @for (sc of project()!.selectedColors; track sc.hexCode + sc.regionId) {
                  <span class="meta-chip">
                    <i [style.background]="sc.hexCode"></i>
                    <span>{{ sc.name }} &middot; {{ sc.hexCode }}</span>
                  </span>
                }
              </div>
            }
            <p class="disclaimer">
              Digital previews preserve luminance under photographic light. Physical results vary with sheen, plaster grain, and daylight.
            </p>
          </footer>
        }
      </div>
    </div>
  `,
  styles: [`
    .compare-shell { min-height: calc(100vh - 60px); background: var(--espresso); color: var(--soft-white); padding: 40px clamp(16px, 4vw, 56px) 72px; }
    .compare-inner { max-width: 1320px; margin: 0 auto; }
    .compare-head { display: flex; justify-content: space-between; align-items: flex-end; flex-wrap: wrap; gap: 20px; padding-bottom: 22px; border-bottom: 1px solid rgba(250,249,246,0.16); margin-bottom: 28px; h1 { font-family: var(--font-display); font-weight: 400; font-size: clamp(2rem, 3.6vw, 3rem); color: var(--soft-white); margin: 8px 0 0; line-height: 1.05; } }
    .mono-label.light { color: var(--champagne); }
    .head-actions { display: flex; gap: 8px; flex-wrap: wrap; }
    .plate-btn { padding: 9px 15px; font-family: var(--font-mono); font-size: 0.72rem; letter-spacing: 0.08em; text-transform: uppercase; border: 1px solid rgba(250,249,246,0.34); background: transparent; color: var(--soft-white); cursor: pointer; transition: var(--transition); &:hover { border-color: var(--soft-white); background: rgba(250,249,246,0.08); } &.solid { background: var(--soft-white); color: var(--espresso); border-color: var(--soft-white); &:hover { background: var(--terracotta); border-color: var(--terracotta); color: var(--soft-white); } } }
    .stage-frame { border: 1px solid rgba(250,249,246,0.18); padding: 10px; background: #141512; }
    .grid-compare { display: grid; grid-template-columns: repeat(2, 1fr); gap: 16px; }
    .compare-tile { margin: 0; border: 1px solid rgba(250,249,246,0.2); background: #141512; img { width: 100%; height: 320px; object-fit: cover; display: block; } figcaption { display: flex; align-items: center; gap: 8px; padding: 10px 12px; font-size: 0.78rem; i { width: 14px; height: 14px; border: 1px solid rgba(255,255,255,0.3); } } }
    .sk-box { height: 460px; display: grid; place-items: center; border: 1px solid rgba(250,249,246,0.16); font-size: 0.8rem; letter-spacing: 0.1em; text-transform: uppercase; color: rgba(250,249,246,0.6); }
    .compare-meta { margin-top: 22px; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 16px; padding-top: 18px; border-top: 1px solid rgba(250,249,246,0.12); }
    .meta-swatches { display: flex; flex-wrap: wrap; gap: 10px; }
    .meta-chip { display: inline-flex; align-items: center; gap: 8px; padding: 6px 10px; border: 1px solid rgba(250,249,246,0.2); font-size: 0.74rem; color: rgba(250,249,246,0.88); i { width: 14px; height: 14px; border: 1px solid rgba(250,249,246,0.35); display: block; } }
    .disclaimer { margin: 0; font-size: 0.8rem; color: rgba(250,249,246,0.56); }
    @media (max-width: 760px) { .compare-shell { padding: 24px 14px 86px; } .grid-compare { grid-template-columns: 1fr; } .compare-tile img { height: 220px; } }
  `],
})
export class CompareComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private api = inject(ApiService);
  private paintEngine = inject(PaintEngineService);
  private pdf = inject(PdfReportService);

  project = signal<Project | null>(null);
  loading = signal(true);
  mode = signal<'slider' | 'grid'>('slider');
  beforeUrl = signal('');
  afterUrl = signal('');
  afterLabel = signal('Painted Preview');
  compareSlots = signal<CompareSlot[]>([]);

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) return;

    this.api.getProjectById(id).subscribe({
      next: async (res) => {
        const proj = res.data.project;
        this.project.set(proj);
        const orig = this.api.resolveAssetUrl(proj.originalImageUrl);
        this.beforeUrl.set(orig);

        const slots: CompareSlot[] = [{ label: 'Original Room', src: orig }];

        if (proj.selectedColors?.length) {
          this.afterLabel.set(`Painted (${proj.selectedColors[0].name})`);
        }

        if (proj.finalImageUrl) {
          const fin = this.api.resolveAssetUrl(proj.finalImageUrl);
          this.afterUrl.set(fin);
          slots.push({ label: this.afterLabel(), src: fin, hex: proj.selectedColors?.[0]?.hexCode });
        } else if (proj.wallMasks?.length && proj.selectedColors?.length) {
          const img = await this.paintEngine.loadImage(orig);
          const maskCanvas = await this.paintEngine.buildMaskCanvas(img.naturalWidth, img.naturalHeight, proj.wallMasks);
          const outCanvas = document.createElement('canvas');
          await this.paintEngine.renderPaintedRoom({
            sourceImage: img,
            maskCanvas,
            targetCanvas: outCanvas,
            hexColor: proj.selectedColors[0].hexCode,
            settings: proj.editorSettings,
            pattern: proj.appliedPatterns?.[0] || null,
            maxDimension: 1400,
            wallMasks: proj.wallMasks,
          });
          const dataUrl = outCanvas.toDataURL('image/png');
          this.afterUrl.set(dataUrl);
          slots.push({ label: this.afterLabel(), src: dataUrl, hex: proj.selectedColors[0].hexCode });
        } else {
          this.afterUrl.set(orig);
        }

        for (const v of (proj.versions || []).slice(-2)) {
          if (v.finalImageUrl) {
            slots.push({ label: `v${v.versionNumber} — ${v.label}`, src: this.api.resolveAssetUrl(v.finalImageUrl), hex: v.selectedColors?.[0]?.hexCode });
          }
        }
        for (const ai of (proj.aiDesigns || []).slice(-2)) {
          slots.push({ label: `AI: ${ai.designName}`, src: this.api.resolveAssetUrl(ai.generatedImageUrl) });
        }

        this.compareSlots.set(slots.slice(0, 4));
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  exportPdf(): void {
    const proj = this.project();
    if (proj) this.pdf.openPrintableReport(proj);
  }

  downloadResult(): void {
    const url = this.afterUrl();
    if (!url) return;
    const link = document.createElement('a');
    link.href = url;
    link.download = `${(this.project()?.projectName || 'smart-wall').toLowerCase().replace(/\s+/g, '-')}.png`;
    link.click();
  }
}
