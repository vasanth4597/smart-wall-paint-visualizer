import { Injectable, inject } from '@angular/core';
import { ApiService } from './api.service';
import { PaintEstimate, Project } from '../models/types';

@Injectable({ providedIn: 'root' })
export class PdfReportService {
  private api = inject(ApiService);

  openPrintableReport(project: Project, overrideEstimate?: PaintEstimate): void {
    const est = overrideEstimate || project.estimate;
    const origUrl = this.api.resolveAssetUrl(project.originalImageUrl);
    const finalUrl = project.finalImageUrl ? this.api.resolveAssetUrl(project.finalImageUrl) : '';
    const dateStr = new Date().toLocaleDateString('en-IN', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });

    const swatchesHtml = (project.selectedColors || [])
      .map(
        (c) => `
        <div class="swatch">
          <div class="chip" style="background:${this.esc(c.hexCode)}"></div>
          <div>
            <strong>${this.esc(c.name || 'Custom Shade')}</strong>
            <span>${this.esc(c.hexCode)} &middot; ${this.esc(c.finish || project.editorSettings?.finish || 'Matte')} &middot; Region: ${this.esc(c.regionId)}</span>
          </div>
        </div>`
      )
      .join('') || '<p class="muted">No colours assigned yet.</p>';

    const estimateHtml = est
      ? `
      <section class="block">
        <h2>Paint &amp; Budget Estimate (Approximate)</h2>
        <table>
          <tr><th>Room Dimensions</th><td>${est.wallCount} walls &times; ${est.wallWidth}${est.unit} &times; ${est.wallHeight}${est.unit}</td><th>Doors / Windows</th><td>${est.doors} / ${est.windows}</td></tr>
          <tr><th>Total Wall Area</th><td>${est.totalWallArea.toFixed(1)} sq.${est.unit}</td><th>Excluded Area</th><td>${est.excludedArea.toFixed(1)} sq.${est.unit}</td></tr>
          <tr><th>Paintable Area</th><td><strong>${est.paintableArea.toFixed(1)} sq.${est.unit}</strong></td><th>Coats / Coverage</th><td>${est.coats} coats &middot; ${est.coveragePerLitre} sq.${est.unit}/L</td></tr>
          <tr><th>Est. Paint Quantity</th><td><strong>${est.paintLitres.toFixed(2)} L</strong></td><th>Est. Primer Quantity</th><td>${est.includePrimer ? est.primerLitres.toFixed(2) + ' L' : 'Excluded'}</td></tr>
          <tr><th>Material Cost</th><td>${est.currency} ${Math.round(est.materialCost).toLocaleString()}</td><th>Labour Cost</th><td>${est.currency} ${Math.round(est.labourCost).toLocaleString()}</td></tr>
          <tr class="total"><th colspan="2">Estimated Total Budget</th><td colspan="2"><strong>${est.currency} ${Math.round(est.totalBudget).toLocaleString()}</strong></td></tr>
        </table>
      </section>`
      : '';

    const notesHtml = project.notes
      ? `<section class="block"><h2>Design Notes</h2><p>${this.esc(project.notes)}</p></section>`
      : '';

    const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${this.esc(project.projectName)} — SMART WALL Report</title>
  <style>
    @page { size: A4; margin: 14mm; }
    * { box-sizing: border-box; }
    body { font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif; color: #242522; background: #FAF9F6; margin: 0; padding: 28px; line-height: 1.5; }
    .toolbar { display: flex; justify-content: flex-end; gap: 10px; margin-bottom: 18px; }
    .toolbar button { background: #242522; color: #FAF9F6; border: none; padding: 10px 18px; font-size: 12px; letter-spacing: 0.08em; text-transform: uppercase; cursor: pointer; }
    header { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 2px solid #242522; padding-bottom: 16px; margin-bottom: 24px; }
    .brand { font-size: 11px; letter-spacing: 0.16em; text-transform: uppercase; color: #B86F50; font-weight: 700; }
    h1 { font-family: Georgia, serif; font-size: 32px; font-weight: 400; margin: 6px 0 2px; }
    h2 { font-family: Georgia, serif; font-size: 20px; font-weight: 400; margin: 0 0 12px; border-bottom: 1px solid rgba(36,37,34,0.18); padding-bottom: 6px; }
    .meta { text-align: right; font-size: 12px; color: #77746E; }
    .plates { display: grid; grid-template-columns: ${finalUrl ? '1fr 1fr' : '1fr'}; gap: 16px; margin-bottom: 24px; }
    figure { margin: 0; border: 1px solid rgba(36,37,34,0.18); background: #fff; padding: 8px; }
    figure img { width: 100%; height: 220px; object-fit: cover; display: block; }
    figcaption { font-size: 10px; letter-spacing: 0.1em; text-transform: uppercase; color: #77746E; margin-top: 6px; }
    .block { margin-bottom: 22px; }
    .swatches { display: grid; grid-template-columns: repeat(2, 1fr); gap: 10px; }
    .swatch { display: flex; align-items: center; gap: 12px; border: 1px solid rgba(36,37,34,0.14); background: #fff; padding: 10px; }
    .chip { width: 42px; height: 42px; border: 1px solid rgba(0,0,0,0.14); flex-shrink: 0; }
    .swatch strong { display: block; font-size: 13px; }
    .swatch span { font-size: 11px; color: #77746E; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; background: #fff; }
    th, td { border: 1px solid rgba(36,37,34,0.15); padding: 8px 10px; text-align: left; }
    th { background: #F5F1E9; font-size: 10px; letter-spacing: 0.08em; text-transform: uppercase; color: #52504A; }
    tr.total th, tr.total td { background: #242522; color: #FAF9F6; }
    .muted { color: #77746E; font-size: 12px; }
    footer { margin-top: 28px; padding-top: 12px; border-top: 1px solid rgba(36,37,34,0.2); font-size: 10px; color: #77746E; display: flex; justify-content: space-between; }
    @media print { .toolbar { display: none; } body { padding: 0; background: #fff; } }
  </style>
</head>
<body>
  <div class="toolbar">
    <button onclick="window.print()">Print / Save as PDF</button>
  </div>
  <header>
    <div>
      <img src="${window.location.origin}/assets/brand/smartwall-logo.png" alt="SMART WALL" style="height:40px;margin-bottom:8px;display:block" />
      <h1>${this.esc(project.projectName)}</h1>
      <div class="muted">Room Type: ${this.esc(project.roomType || 'Living Room')} &middot; Finish: ${this.esc(project.editorSettings?.finish || 'Matte')}</div>
    </div>
    <div class="meta">
      <div>Generated ${this.esc(dateStr)}</div>
      <div>Project ID: ${this.esc(project._id)}</div>
    </div>
  </header>
  <div class="plates">
    <figure><img src="${origUrl}" alt="Original room" /><figcaption>Original Room Photograph</figcaption></figure>
    ${finalUrl ? `<figure><img src="${finalUrl}" alt="Final painted design" /><figcaption>Visualized Design Result</figcaption></figure>` : ''}
  </div>
  <section class="block">
    <h2>Selected Colour Palette</h2>
    <div class="swatches">${swatchesHtml}</div>
  </section>
  ${estimateHtml}
  ${notesHtml}
  <footer>
    <span>Digital colour previews and paint budgets are approximate. Test physical sample swatches under actual room light before painting.</span>
    <span>SMART WALL Studio</span>
  </footer>
</body>
</html>`;

    const win = window.open('', '_blank', 'width=960,height=780');
    if (!win) {
      const blob = new Blob([html], { type: 'text/html' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `${(project.projectName || 'smart-wall-report').toLowerCase().replace(/\s+/g, '-')}.html`;
      a.click();
      return;
    }
    win.document.open();
    win.document.write(html);
    win.document.close();
  }

  private esc(val: string): string {
    return String(val || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }
}
