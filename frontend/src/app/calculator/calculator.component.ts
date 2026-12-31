import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../core/services/api.service';
import { PdfReportService } from '../core/services/pdf-report.service';
import { ToastService } from '../core/services/toast.service';
import { PaintEstimate, Project } from '../core/models/types';

@Component({
  selector: 'app-calculator',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="calc-page">
      <header class="page-head">
        <div>
          <span class="mono-label">Smart Paint &amp; Budget Estimator</span>
          <h1>Estimate Paint &amp; Budget.</h1>
        </div>
        <div class="unit-toggle">
          <button type="button" [class.active]="unit() === 'ft'" (click)="unit.set('ft'); coverage.set(120)">Feet (sq.ft)</button>
          <button type="button" [class.active]="unit() === 'm'" (click)="unit.set('m'); coverage.set(11)">Meters (sq.m)</button>
        </div>
      </header>

      <div class="calc-grid">
        <section class="panel">
          <h3>Room &amp; Material Assumptions</h3>
          <div class="form-grid">
            <label class="form-group"><span class="form-label">Wall Width ({{ unit() }})</span><input type="number" class="form-control" min="1" [ngModel]="wallWidth()" (ngModelChange)="wallWidth.set(+$event || 0)" /></label>
            <label class="form-group"><span class="form-label">Wall Height ({{ unit() }})</span><input type="number" class="form-control" min="1" [ngModel]="wallHeight()" (ngModelChange)="wallHeight.set(+$event || 0)" /></label>
            <label class="form-group"><span class="form-label">Number of Walls</span><input type="number" class="form-control" min="1" max="12" [ngModel]="wallCount()" (ngModelChange)="wallCount.set(+$event || 1)" /></label>
            <label class="form-group"><span class="form-label">Doors</span><input type="number" class="form-control" min="0" [ngModel]="doors()" (ngModelChange)="doors.set(+$event || 0)" /></label>
            <label class="form-group"><span class="form-label">Windows</span><input type="number" class="form-control" min="0" [ngModel]="windows()" (ngModelChange)="windows.set(+$event || 0)" /></label>
            <label class="form-group"><span class="form-label">Paint Coats</span><input type="number" class="form-control" min="1" max="5" [ngModel]="coats()" (ngModelChange)="coats.set(+$event || 1)" /></label>
            <label class="form-group"><span class="form-label">Coverage (sq.{{ unit() }} / L)</span><input type="number" class="form-control" min="1" [ngModel]="coverage()" (ngModelChange)="coverage.set(+$event || 1)" /></label>
            <label class="form-group"><span class="form-label">Product Tier (Editable)</span>
              <select class="form-control" (change)="applyTier($any($event.target).value)">
                <option value="matte">Architectural Matte (Editable)</option>
                <option value="satin">Washable Satin (Editable)</option>
                <option value="luxury">Mineral Luxury (Editable)</option>
              </select>
            </label>
            <label class="form-group"><span class="form-label">Paint Price / L ({{ currency() }})</span><input type="number" class="form-control" min="0" [ngModel]="paintPrice()" (ngModelChange)="paintPrice.set(+$event || 0)" /></label>
            <label class="form-group"><span class="form-label">Primer Price / L ({{ currency() }})</span><input type="number" class="form-control" min="0" [ngModel]="primerPrice()" (ngModelChange)="primerPrice.set(+$event || 0)" /></label>
            <label class="form-group"><span class="form-label">Labour / sq.{{ unit() }} ({{ currency() }})</span><input type="number" class="form-control" min="0" [ngModel]="labourRate()" (ngModelChange)="labourRate.set(+$event || 0)" /></label>
            <label class="form-group"><span class="form-label">Currency</span>
              <select class="form-control" [ngModel]="currency()" (ngModelChange)="currency.set($event)">
                <option value="INR">INR</option>
                <option value="USD">USD</option>
              </select>
            </label>
          </div>
          <label class="check-row">
            <input type="checkbox" [ngModel]="includePrimer()" (ngModelChange)="includePrimer.set($event)" />
            <span>Include 1 bonding primer coat</span>
          </label>
        </section>

        <section class="panel result-panel">
          <span class="mono-label">Approximate Calculation</span>
          <div class="big-total">
            <small>Estimated Total Budget</small>
            <strong>{{ currency() }} {{ Math.round(estimate().totalBudget).toLocaleString() }}</strong>
          </div>

          <dl class="ledger">
            <div><dt>Total Wall Area</dt><dd>{{ estimate().totalWallArea.toFixed(1) }} sq.{{ unit() }}</dd></div>
            <div><dt>Excluded (Doors/Windows)</dt><dd>&minus; {{ estimate().excludedArea.toFixed(1) }} sq.{{ unit() }}</dd></div>
            <div><dt>Net Paintable Area</dt><dd><strong>{{ estimate().paintableArea.toFixed(1) }} sq.{{ unit() }}</strong></dd></div>
            <div><dt>Estimated Paint ({{ coats() }} coats)</dt><dd><strong>{{ estimate().paintLitres.toFixed(2) }} L</strong></dd></div>
            <div><dt>Estimated Primer</dt><dd>{{ includePrimer() ? (estimate().primerLitres.toFixed(2) + ' L') : 'Excluded' }}</dd></div>
            <div><dt>Material Cost</dt><dd>{{ currency() }} {{ Math.round(estimate().materialCost).toLocaleString() }}</dd></div>
            <div><dt>Labour Cost</dt><dd>{{ currency() }} {{ Math.round(estimate().labourCost).toLocaleString() }}</dd></div>
          </dl>

          @if (projects().length) {
            <div class="save-box">
              <label class="form-label">Attach to Project</label>
              <select class="form-control" [(ngModel)]="selectedProjectId">
                @for (p of projects(); track p._id) { <option [value]="p._id">{{ p.projectName }}</option> }
              </select>
              <div class="btn-row">
                <button type="button" class="btn btn-primary btn-sm" (click)="saveToProject()">Save Estimate</button>
                <button type="button" class="btn btn-secondary btn-sm" (click)="exportPdf()">Export PDF Report</button>
              </div>
            </div>
          }

          <p class="disclaimer">
            Estimates are approximate planning figures using editable assumptions and do not represent live retail manufacturer quotes.
          </p>
        </section>
      </div>
    </div>
  `,
  styles: [`
    .calc-page { max-width: 1240px; margin: 0 auto; padding: 32px 28px 80px; }
    .page-head { display: flex; justify-content: space-between; align-items: flex-end; flex-wrap: wrap; gap: 16px; border-bottom: 1px solid var(--charcoal); padding-bottom: 20px; margin-bottom: 24px; h1 { margin: 6px 0 0; font-size: clamp(2.1rem, 3.8vw, 3.1rem); } }
    .unit-toggle { display: inline-flex; border: 1px solid var(--rule-strong); button { padding: 8px 14px; border: none; background: transparent; font-size: 0.74rem; font-weight: 600; text-transform: uppercase; cursor: pointer; &.active { background: var(--charcoal); color: var(--soft-white); } } }
    .calc-grid { display: grid; grid-template-columns: 1.15fr 0.85fr; gap: 22px; }
    .panel { background: var(--soft-white); border: 1px solid var(--rule); padding: 26px; display: flex; flex-direction: column; gap: 16px; h3 { margin: 0; font-size: 1.5rem; } }
    .form-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
    .check-row { display: flex; align-items: center; gap: 10px; font-size: 0.9rem; cursor: pointer; }
    .result-panel { background: var(--charcoal); color: var(--soft-white); .mono-label { color: var(--champagne); } }
    .big-total { padding: 16px 0; border-top: 1px solid var(--rule-light); border-bottom: 1px solid var(--rule-light); small { display: block; font-size: 0.72rem; text-transform: uppercase; letter-spacing: 0.1em; color: rgba(250,249,246,0.65); } strong { font-family: var(--font-display); font-size: clamp(2.2rem, 3.8vw, 3.1rem); font-weight: 400; color: var(--soft-white); } }
    .ledger { margin: 0; div { display: flex; justify-content: space-between; padding: 9px 0; border-bottom: 1px solid var(--rule-light); font-size: 0.9rem; } dt { color: rgba(250,249,246,0.72); } dd { margin: 0; } }
    .save-box { display: flex; flex-direction: column; gap: 10px; padding-top: 8px; .form-label { color: var(--champagne); } select { background: #FAF9F6; } }
    .btn-row { display: flex; gap: 8px; flex-wrap: wrap; .btn-secondary { color: var(--soft-white); border-color: rgba(250,249,246,0.4); } .btn-primary { background: var(--terracotta); border-color: var(--terracotta); } }
    .disclaimer { font-size: 0.76rem; color: rgba(250,249,246,0.56); margin: 0; }
    @media (max-width: 900px) { .calc-page { padding: 20px 16px 86px; } .calc-grid, .form-grid { grid-template-columns: 1fr; } }
  `],
})
export class CalculatorComponent implements OnInit {
  private api = inject(ApiService);
  private pdf = inject(PdfReportService);
  private toast = inject(ToastService);

  Math = Math;
  unit = signal<'ft' | 'm'>('ft');
  wallWidth = signal(12);
  wallHeight = signal(10);
  wallCount = signal(4);
  doors = signal(1);
  windows = signal(2);
  coats = signal(2);
  coverage = signal(120);
  includePrimer = signal(true);
  paintPrice = signal(480);
  primerPrice = signal(260);
  labourRate = signal(12);
  currency = signal('INR');

  projects = signal<Project[]>([]);
  selectedProjectId = '';

  estimate = computed<PaintEstimate>(() => {
    const u = this.unit();
    const totalWallArea = Math.max(0, this.wallWidth() * this.wallHeight() * this.wallCount());
    const doorArea = u === 'ft' ? 21 : 1.95;
    const winArea = u === 'ft' ? 15 : 1.4;
    const excludedArea = Math.min(totalWallArea, this.doors() * doorArea + this.windows() * winArea);
    const paintableArea = Math.max(0, totalWallArea - excludedArea);
    const cov = Math.max(1, this.coverage());
    const paintLitres = (paintableArea * this.coats()) / cov;
    const primerLitres = this.includePrimer() ? paintableArea / (cov * 0.92) : 0;
    const materialCost = paintLitres * this.paintPrice() + primerLitres * this.primerPrice();
    const labourCost = paintableArea * this.labourRate();
    return {
      unit: u,
      wallWidth: this.wallWidth(),
      wallHeight: this.wallHeight(),
      wallCount: this.wallCount(),
      doors: this.doors(),
      windows: this.windows(),
      coats: this.coats(),
      coveragePerLitre: cov,
      includePrimer: this.includePrimer(),
      paintPricePerLitre: this.paintPrice(),
      primerPricePerLitre: this.primerPrice(),
      labourCostPerUnitArea: this.labourRate(),
      currency: this.currency(),
      totalWallArea,
      excludedArea,
      paintableArea,
      paintLitres,
      primerLitres,
      materialCost,
      labourCost,
      totalBudget: materialCost + labourCost,
    };
  });

  ngOnInit(): void {
    this.api.getProjects({ limit: 25 }).subscribe({
      next: (r) => {
        this.projects.set(r.data.projects);
        if (r.data.projects.length) this.selectedProjectId = r.data.projects[0]._id;
      },
      error: () => {},
    });
  }

  applyTier(tier: string): void {
    if (tier === 'matte') this.paintPrice.set(this.currency() === 'INR' ? 420 : 28);
    if (tier === 'satin') this.paintPrice.set(this.currency() === 'INR' ? 560 : 38);
    if (tier === 'luxury') this.paintPrice.set(this.currency() === 'INR' ? 840 : 58);
  }

  saveToProject(): void {
    if (!this.selectedProjectId) return;
    this.api.updateProject(this.selectedProjectId, { estimate: this.estimate() }).subscribe({
      next: () => this.toast.success('Paint estimate saved to project.'),
      error: () => this.toast.error('Failed to save estimate.'),
    });
  }

  exportPdf(): void {
    const proj = this.projects().find((p) => p._id === this.selectedProjectId);
    if (!proj) return;
    this.pdf.openPrintableReport(proj, this.estimate());
  }
}
