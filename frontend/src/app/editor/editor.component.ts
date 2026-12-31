import {
  Component,
  ElementRef,
  HostListener,
  OnDestroy,
  OnInit,
  ViewChild,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ApiService } from '../core/services/api.service';
import { ActiveColorService } from '../core/services/active-color.service';
import { PaintEngineService } from '../core/services/paint-engine.service';
import { PdfReportService } from '../core/services/pdf-report.service';
import { ToastService } from '../core/services/toast.service';
import {
  AppliedPatternConfig,
  EditorSettings,
  PaintColor,
  Point2D,
  Project,
  WallMask,
  WallPattern,
} from '../core/models/types';

type EditorTool = 'polygon' | 'brush' | 'eraser' | 'pan';

@Component({
  selector: 'app-editor',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <div class="studio-frame">

      <header class="draft-topbar">
        <div class="bar-group left">
          <a routerLink="/projects" class="back-link">&larr; Archive</a>
          <span class="rule-sep"></span>
          <input
            type="text"
            class="title-field"
            [(ngModel)]="projectName"
            placeholder="Untitled Room"
            aria-label="Project name"
          />
        </div>

        <div class="bar-group center">
          @if (usingAiImage()) {
            <button type="button" class="cmd-btn" (click)="returnToOriginalImage()">
              Original Photo
            </button>
          }
          <button
            type="button"
            class="cmd-btn"
            [class.active]="showOriginal()"
            (pointerdown)="showOriginal.set(true)"
            (pointerup)="showOriginal.set(false)"
            (pointerleave)="showOriginal.set(false)"
            (click)="showOriginal.set(!showOriginal())"
          >
            {{ showOriginal() ? 'Original' : 'Compare Hold' }}
          </button>
          <span class="zoom-readout">{{ Math.round(zoom() * 100) }}%</span>
        </div>

        <div class="bar-group right">
          @if (savedBadge()) {
            <span class="saved-tag">Saved</span>
          }
          <button type="button" class="cmd-btn" (click)="showGuide.set(true)">Guide</button>
          <button type="button" class="cmd-btn" (click)="toggleFullscreen()">Full</button>
          <button type="button" class="cmd-btn" (click)="saveProject()" [disabled]="saving()">
            {{ saving() ? 'Saving' : 'Save' }}
          </button>
          @if (project()) {
            <button type="button" class="cmd-btn" (click)="saveSnapshot()">Snapshot</button>
            <button type="button" class="cmd-btn" (click)="openPdfReport()">PDF</button>
            <a [routerLink]="['/compare', project()!._id]" class="cmd-btn">Split</a>
          }
          <button type="button" class="cmd-btn solid" (click)="exportPng()" [disabled]="exporting()">
            {{ exporting() ? 'Exporting' : 'Export PNG' }}
          </button>
        </div>
      </header>

      <div class="draft-body">
        <aside class="tool-rail" aria-label="Selection Tools">
          <button type="button" class="rail-btn" [class.active]="activeTool() === 'polygon'" (click)="setTool('polygon')" title="Polygon (P)">
            <span>&#9671;</span><small>Poly</small>
          </button>
          <button type="button" class="rail-btn" [class.active]="activeTool() === 'brush'" (click)="setTool('brush')" title="Brush (B)">
            <span>&#9998;</span><small>Brush</small>
          </button>
          <button type="button" class="rail-btn" [class.active]="activeTool() === 'eraser'" (click)="setTool('eraser')" title="Eraser (E)">
            <span>&#9003;</span><small>Erase</small>
          </button>
          <button type="button" class="rail-btn" [class.active]="activeTool() === 'pan'" (click)="setTool('pan')" title="Pan (H)">
            <span>&#9995;</span><small>Pan</small>
          </button>

          <hr />

          <button type="button" class="rail-btn" (click)="undo()" [disabled]="undoStack.length === 0" title="Undo (Ctrl+Z)">
            <span>&#8630;</span><small>Undo</small>
          </button>
          <button type="button" class="rail-btn" (click)="redo()" [disabled]="redoStack.length === 0" title="Redo (Ctrl+Y)">
            <span>&#8631;</span><small>Redo</small>
          </button>
          <button type="button" class="rail-btn" (click)="clearMasks()" [disabled]="wallMasks().length === 0" title="Clear All">
            <span>&#10005;</span><small>Clear</small>
          </button>

          <hr />

          <button type="button" class="rail-btn" (click)="adjustZoom(0.2)" title="Zoom In">
            <span>+</span><small>In</small>
          </button>
          <button type="button" class="rail-btn" (click)="adjustZoom(-0.2)" title="Zoom Out">
            <span>&minus;</span><small>Out</small>
          </button>
          <button type="button" class="rail-btn" (click)="fitToScreen()" title="Fit">
            <span>&#9713;</span><small>Fit</small>
          </button>
        </aside>

        <main class="canvas-stage" #stageRef>
          @if (loading()) {
            <div class="stage-loading">Loading architectural canvas&hellip;</div>
          }

          <div class="mode-strip">
            @if (activeTool() === 'polygon') {
              <div class="strip-inner">
                <span class="mono-label">Polygon Mode &mdash; Click wall corners to outline</span>
                @if (activePolyPoints().length >= 3) {
                  <button type="button" class="cmd-btn solid" (click)="closePolygon()">Close Polygon</button>
                  <button type="button" class="cmd-btn" (click)="activePolyPoints.set([])">Cancel</button>
                }
              </div>
            } @else if (activeTool() === 'brush' || activeTool() === 'eraser') {
              <div class="strip-inner">
                <span class="mono-label">{{ activeTool() === 'brush' ? 'Brush (Add)' : 'Eraser (Subtract)' }} &mdash; {{ brushSize }}px</span>
                <input type="range" min="8" max="120" [(ngModel)]="brushSize" class="thin-range" />
              </div>
            } @else {
              <span class="mono-label">Pan Mode &mdash; Drag to inspect zoomed detail</span>
            }
          </div>

          <div
            class="viewport-box"
            (pointerdown)="onCanvasPointerDown($event)"
            (pointermove)="onCanvasPointerMove($event)"
            (pointerup)="onCanvasPointerUp($event)"
            (pointerleave)="onCanvasPointerUp($event)"
          >
            <div
              class="canvas-transform"
              [style.transform]="'translate(' + panX() + 'px, ' + panY() + 'px) scale(' + zoom() + ')'"
            >
              <canvas #displayCanvas class="display-canvas"></canvas>
              <canvas #overlayCanvas class="overlay-canvas"></canvas>
            </div>

            @if ((activeTool() === 'brush' || activeTool() === 'eraser') && brushCursor().visible) {
              <div
                class="brush-cursor-ring"
                [style.left.px]="brushCursor().x"
                [style.top.px]="brushCursor().y"
                [style.width.px]="brushSize * zoom()"
                [style.height.px]="brushSize * zoom()"
              ></div>
            }
          </div>
        </main>
      </div>

      <section class="bottom-drawer" [class.collapsed]="panelCollapsed()">
        <div class="drawer-header">
          <div class="active-chip">
            <span class="chip-box" [style.background]="selectedColor().hexCode"></span>
            <strong>{{ selectedColor().name }}</strong>
            <span class="mono-label">{{ selectedColor().hexCode }} &middot; {{ settings.finish }} &middot; {{ Math.round(settings.opacity * 100) }}%</span>
          </div>

          <div class="drawer-tabs">
            <button type="button" [class.active]="rightTab() === 'paint' && !panelCollapsed()" (click)="rightTab.set('paint'); panelCollapsed.set(false)">
              Colour &amp; Finish
            </button>
            <button type="button" [class.active]="rightTab() === 'patterns' && !panelCollapsed()" (click)="rightTab.set('patterns'); panelCollapsed.set(false)">
              Textures
            </button>
            <button type="button" [class.active]="rightTab() === 'regions' && !panelCollapsed()" (click)="rightTab.set('regions'); panelCollapsed.set(false)">
              Walls ({{ wallMasks().length }})
            </button>
            <button type="button" class="toggle-drawer-btn" (click)="panelCollapsed.set(!panelCollapsed())">
              {{ panelCollapsed() ? 'Expand' : 'Collapse' }}
            </button>
          </div>
        </div>

        @if (!panelCollapsed()) {
          <div class="drawer-body">
            @if (rightTab() === 'paint') {
              <div class="paint-strip">
                <div class="paint-controls-col">
                  <div class="input-inline">
                    <input type="text" class="form-control" placeholder="Search colours or HEX..." [(ngModel)]="colorSearch" />
                    <label class="hex-box" title="Pick custom HEX">
                      <input type="color" [ngModel]="selectedColor().hexCode" (ngModelChange)="applyCustomHex($event)" />
                      <span>{{ selectedColor().hexCode }}</span>
                    </label>
                  </div>
                  <div class="cat-row">
                    @for (cat of colorCategories; track cat) {
                      <button type="button" [class.active]="colorCategory() === cat" (click)="colorCategory.set(cat)">
                        {{ cat }}
                      </button>
                    }
                  </div>
                  <div class="sliders-row">
                    <label>
                      <span>Finish</span>
                      <select class="form-control" [(ngModel)]="settings.finish" (ngModelChange)="scheduleRender()">
                        <option value="Matte">Matte</option>
                        <option value="Eggshell">Eggshell</option>
                        <option value="Satin">Satin</option>
                        <option value="Semi-Gloss">Semi-Gloss</option>
                      </select>
                    </label>
                    <label>
                      <span>Blend</span>
                      <select class="form-control" [(ngModel)]="settings.blendMode" (ngModelChange)="scheduleRender()">
                        <option value="color">Luminance</option>
                        <option value="multiply">Multiply</option>
                      </select>
                    </label>
                    <label>
                      <span>Opacity {{ Math.round(settings.opacity * 100) }}%</span>
                      <input type="range" min="0.1" max="1" step="0.02" [(ngModel)]="settings.opacity" (ngModelChange)="scheduleRender()" />
                    </label>
                    <label>
                      <span>Light {{ settings.brightness }}</span>
                      <input type="range" min="-40" max="40" step="1" [(ngModel)]="settings.brightness" (ngModelChange)="scheduleRender()" />
                    </label>
                    <label>
                      <span>Sat {{ settings.saturation }}</span>
                      <input type="range" min="-40" max="40" step="1" [(ngModel)]="settings.saturation" (ngModelChange)="scheduleRender()" />
                    </label>
                    <button type="button" class="cmd-btn" (click)="resetAdjustments()">Reset</button>
                  </div>
                </div>

                <div class="swatch-strip-wrap">
                  <div class="swatch-strip">
                    @for (c of filteredColors(); track c._id) {
                      <button
                        type="button"
                        class="swatch-tile"
                        [class.selected]="selectedColor().hexCode === c.hexCode"
                        [style.background]="c.hexCode"
                        [title]="c.name + ' (' + c.hexCode + ')'"
                        (click)="selectColor(c)"
                      ></button>
                    }
                  </div>
                  <small class="calibration-note">
                    Previews preserve wall luminance. Actual results vary with room lighting, texture, and screen calibration.
                  </small>
                </div>
              </div>
            }

            @if (rightTab() === 'patterns') {
              <div class="patterns-strip">
                <div class="pat-filters">
                  @for (cat of patternCategories; track cat) {
                    <button type="button" [class.active]="patternCategory() === cat" (click)="patternCategory.set(cat)">
                      {{ cat }}
                    </button>
                  }
                  @if (activePattern()) {
                    <div class="pat-sliders">
                      <label>Scale {{ activePattern()!.scale }}x <input type="range" min="0.3" max="3" step="0.1" [(ngModel)]="activePattern()!.scale" (ngModelChange)="scheduleRender()" /></label>
                      <label>Rot {{ activePattern()!.rotation }}&deg; <input type="range" min="0" max="360" step="5" [(ngModel)]="activePattern()!.rotation" (ngModelChange)="scheduleRender()" /></label>
                      <label>Alpha {{ Math.round(activePattern()!.opacity * 100) }}% <input type="range" min="0.1" max="1" step="0.05" [(ngModel)]="activePattern()!.opacity" (ngModelChange)="scheduleRender()" /></label>
                      <button type="button" class="cmd-btn" (click)="clearPattern()">Clear</button>
                    </div>
                  }
                </div>
                <div class="pat-row">
                  @for (p of filteredPatterns(); track p._id) {
                    <button type="button" class="pat-chip" [class.selected]="activePattern()?.patternId === p._id" (click)="selectPattern(p)">
                      <span class="pat-thumb" [style.backgroundImage]="'url(' + api.resolveAssetUrl(p.imageUrl) + ')'"></span>
                      <small>{{ p.name }}</small>
                    </button>
                  }
                </div>
              </div>
            }

            @if (rightTab() === 'regions') {
              <div class="regions-strip">
                @if (wallMasks().length === 0) {
                  <span class="mono-label">No wall regions yet. Trace with Polygon or paint with Brush on the left rail.</span>
                } @else {
                  <div class="regions-row">
                    @for (mask of wallMasks(); track mask.id; let i = $index) {
                      <div class="region-chip">
                        <div>
                          <strong>{{ mask.name || ('Region ' + (i + 1)) }}</strong>
                          <small>{{ mask.type }} &middot; {{ mask.mode }}@if (mask.colorHex) { &middot; {{ mask.colorHex }} }</small>
                        </div>
                        <div class="region-btns">
                          @if (mask.mode === 'add') {
                            <button type="button" class="cmd-btn" (click)="assignCurrentColorToRegion(mask.id)">Apply Shade</button>
                            @if (mask.colorHex) {
                              <button type="button" class="cmd-btn" (click)="clearRegionColor(mask.id)">Reset</button>
                            }
                          }
                          <button type="button" class="cmd-btn del" (click)="removeMask(mask.id)">Delete</button>
                        </div>
                      </div>
                    }
                  </div>
                }
              </div>
            }
          </div>
        }
      </section>

      @if (showGuide()) {
        <div class="modal-backdrop" (click)="showGuide.set(false)">
          <div class="modal-panel" (click)="$event.stopPropagation()">
            <span class="mono-label">Studio Guide</span>
            <h3 style="margin:8px 0 14px;font-size:1.8rem">How to Use the Paint Studio</h3>
            <ol class="guide-list">
              <li><strong>Outline Walls:</strong> Use <em>Polygon (P)</em> to trace corners or <em>Brush (B)</em> to paint freely.</li>
              <li><strong>Exclude Objects:</strong> Switch to <em>Eraser (E)</em> to carve out windows, doors, frames, and furniture.</li>
              <li><strong>Solid &amp; Dual-Tone Paint:</strong> Choose any shade or custom HEX in the bottom bar. In the <em>Walls</em> tab, click <em>Apply Shade</em> on individual walls for dual-tone designs.</li>
              <li><strong>Compare &amp; Export:</strong> Hold <em>Compare Hold</em> or open <em>Split</em>, save your project, and click <em>Export PNG</em>.</li>
            </ol>
            <div style="display:flex;justify-content:flex-end;margin-top:20px">
              <button type="button" class="btn btn-primary btn-sm" (click)="showGuide.set(false)">Close Guide</button>
            </div>
          </div>
        </div>
      }
    </div>
  `,
  styles: [`
    .studio-frame {
      display: flex;
      flex-direction: column;
      height: 100vh;
      background: var(--espresso);
      color: var(--ink);
      overflow: hidden;
    }
    .draft-topbar {
      height: 54px;
      background: var(--paper-bright);
      border-bottom: 1px solid var(--rule);
      padding: 0 18px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-shrink: 0;
    }
    .bar-group {
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .back-link {
      font-family: var(--font-mono);
      font-size: 0.7rem;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: var(--ink-soft);
      white-space: nowrap;
      &:hover { color: var(--ink); }
    }
    .rule-sep { width: 1px; height: 18px; background: var(--rule-strong); }
    .title-field {
      border: 1px solid transparent;
      background: transparent;
      font-family: var(--font-serif);
      font-size: 1.2rem;
      color: var(--ink);
      padding: 3px 6px;
      width: 210px;
      &:hover, &:focus { outline: none; border-color: var(--rule-strong); background: #FFFFFF; }
    }
    .zoom-readout {
      font-family: var(--font-mono);
      font-size: 0.68rem;
      color: var(--ink-muted);
      min-width: 42px;
      text-align: center;
    }
    .saved-tag {
      font-family: var(--font-mono);
      font-size: 0.66rem;
      letter-spacing: 0.1em;
      text-transform: uppercase;
      color: var(--verdigris);
    }
    .cmd-btn {
      padding: 6px 11px;
      background: transparent;
      border: 1px solid var(--rule-strong);
      color: var(--ink);
      font-family: var(--font-mono);
      font-size: 0.66rem;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      cursor: pointer;
      white-space: nowrap;
      transition: var(--transition);
      &:hover:not(:disabled), &.active { background: var(--stone); border-color: var(--ink); }
      &.solid { background: var(--ink); color: var(--paper-bright); border-color: var(--ink); &:hover:not(:disabled) { background: var(--sienna); border-color: var(--sienna); } }
      &.del { color: var(--danger); border-color: rgba(155,44,44,0.35); &:hover { background: var(--danger); color: #fff; } }
      &:disabled { opacity: 0.35; cursor: not-allowed; }
    }

    .draft-body {
      flex: 1;
      display: grid;
      grid-template-columns: 62px 1fr;
      min-height: 0;
    }
    .tool-rail {
      background: var(--paper-bright);
      border-right: 1px solid var(--rule);
      display: flex;
      flex-direction: column;
      align-items: center;
      padding: 10px 4px;
      gap: 4px;
      overflow-y: auto;
      hr { width: 64%; border: none; border-top: 1px solid var(--rule); margin: 6px 0; }
    }
    .rail-btn {
      width: 50px;
      padding: 7px 2px;
      background: transparent;
      border: 1px solid transparent;
      color: var(--ink-soft);
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 2px;
      cursor: pointer;
      span { font-size: 1rem; line-height: 1; }
      small { font-family: var(--font-mono); font-size: 0.56rem; text-transform: uppercase; letter-spacing: 0.04em; }
      &:hover:not(:disabled) { color: var(--ink); background: var(--stone); }
      &.active { background: var(--ink); color: var(--paper-bright); }
      &:disabled { opacity: 0.3; cursor: not-allowed; }
    }
    .canvas-stage {
      position: relative;
      display: flex;
      flex-direction: column;
      overflow: hidden;
      background: #171614;
      min-width: 0;
    }
    .stage-loading {
      position: absolute;
      inset: 0;
      display: grid;
      place-items: center;
      background: rgba(21, 20, 18, 0.86);
      color: var(--paper-bright);
      font-family: var(--font-mono);
      font-size: 0.78rem;
      letter-spacing: 0.1em;
      text-transform: uppercase;
      z-index: 20;
    }
    .mode-strip {
      height: 36px;
      padding: 0 16px;
      background: #1F1E1B;
      border-bottom: 1px solid rgba(250, 248, 243, 0.1);
      display: flex;
      align-items: center;
      color: var(--paper-bright);
      .mono-label { color: rgba(250, 248, 243, 0.78); }
    }
    .strip-inner { display: flex; align-items: center; gap: 12px; }
    .thin-range { width: 120px; accent-color: #C88C6B; }
    .viewport-box {
      flex: 1;
      position: relative;
      overflow: hidden;
      display: flex;
      align-items: center;
      justify-content: center;
      touch-action: none;
      cursor: crosshair;
    }
    .canvas-transform { position: relative; transform-origin: center center; }
    .display-canvas { display: block; max-width: 100%; }
    .overlay-canvas { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }
    .brush-cursor-ring {
      position: absolute;
      border-radius: 50%;
      border: 1.5px solid #FFFFFF;
      transform: translate(-50%, -50%);
      pointer-events: none;
      z-index: 15;
    }

    .bottom-drawer {
      background: var(--paper-bright);
      border-top: 1px solid var(--ink);
      flex-shrink: 0;
    }
    .drawer-header {
      height: 44px;
      padding: 0 18px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      border-bottom: 1px solid var(--rule);
    }
    .active-chip {
      display: flex;
      align-items: center;
      gap: 10px;
      min-width: 0;
      .chip-box { width: 20px; height: 20px; border: 1px solid rgba(26,25,22,0.25); flex-shrink: 0; }
      strong { font-size: 0.84rem; white-space: nowrap; }
    }
    .drawer-tabs {
      display: flex;
      align-items: center;
      gap: 6px;
      button {
        padding: 5px 12px;
        background: transparent;
        border: 1px solid transparent;
        font-family: var(--font-mono);
        font-size: 0.66rem;
        letter-spacing: 0.08em;
        text-transform: uppercase;
        color: var(--ink-soft);
        cursor: pointer;
        &.active { background: var(--ink); color: var(--paper-bright); }
        &.toggle-drawer-btn { border-color: var(--rule-strong); color: var(--ink); }
      }
    }
    .drawer-body {
      padding: 12px 18px;
      max-height: 196px;
      overflow-y: auto;
    }
    .paint-strip {
      display: grid;
      grid-template-columns: 1.05fr 1fr;
      gap: 20px;
      align-items: start;
    }
    .paint-controls-col { display: flex; flex-direction: column; gap: 10px; }
    .input-inline { display: flex; gap: 8px; align-items: center; .form-control { padding: 7px 10px; font-size: 0.84rem; } }
    .hex-box {
      display: flex;
      align-items: center;
      gap: 6px;
      border: 1px solid var(--border-medium);
      padding: 5px 8px;
      font-family: var(--font-mono);
      font-size: 0.78rem;
      cursor: pointer;
      input { width: 20px; height: 20px; border: none; padding: 0; background: none; cursor: pointer; }
    }
    .cat-row, .pat-filters {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 6px;
      button {
        padding: 4px 10px;
        background: transparent;
        border: 1px solid var(--rule);
        font-family: var(--font-mono);
        font-size: 0.7rem;
        letter-spacing: 0.05em;
        text-transform: uppercase;
        color: var(--ink-soft);
        cursor: pointer;
        &.active { background: var(--ink); color: var(--paper-bright); border-color: var(--ink); }
      }
    }
    .sliders-row {
      display: grid;
      grid-template-columns: repeat(5, 1fr) auto;
      gap: 8px;
      align-items: end;
      label {
        display: flex;
        flex-direction: column;
        gap: 3px;
        span { font-family: var(--font-mono); font-size: 0.68rem; text-transform: uppercase; color: var(--ink-muted); }
        select { padding: 5px 6px; font-size: 0.84rem; }
        input[type="range"] { width: 100%; accent-color: var(--ink); }
      }
    }
    .swatch-strip-wrap { display: flex; flex-direction: column; gap: 6px; }
    .swatch-strip {
      display: grid;
      grid-template-columns: repeat(12, 1fr);
      gap: 4px;
      max-height: 112px;
      overflow-y: auto;
    }
    .swatch-tile {
      aspect-ratio: 1;
      border: 1px solid rgba(26,25,22,0.16);
      cursor: pointer;
      padding: 0;
      &.selected { outline: 2px solid var(--ink); outline-offset: -2px; }
    }
    .calibration-note { font-size: 0.7rem; color: var(--ink-muted); }

    .patterns-strip { display: flex; flex-direction: column; gap: 10px; }
    .pat-sliders { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; label { font-family: var(--font-mono); font-size: 0.72rem; display: flex; align-items: center; gap: 6px; } }
    .pat-row { display: flex; gap: 8px; overflow-x: auto; padding-bottom: 4px; }
    .pat-chip {
      flex: 0 0 88px;
      padding: 0;
      border: 1px solid var(--rule);
      background: var(--paper);
      cursor: pointer;
      .pat-thumb { display: block; height: 48px; background-size: 32px 32px; }
      small { display: block; padding: 4px; font-family: var(--font-mono); font-size: 0.68rem; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      &.selected { border-color: var(--ink); }
    }

    .regions-row { display: flex; flex-wrap: wrap; gap: 10px; }
    .region-chip {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 8px 12px;
      border: 1px solid var(--rule-strong);
      background: var(--paper);
      strong { display: block; font-size: 0.82rem; }
      small { font-family: var(--font-mono); font-size: 0.72rem; color: var(--ink-muted); }
    }
    .region-btns { display: flex; gap: 6px; }
    .guide-list { padding-left: 18px; color: var(--ink-soft); font-size: 0.9rem; display: flex; flex-direction: column; gap: 8px; margin: 0; }

    @media (max-width: 960px) {
      .studio-frame { height: auto; min-height: 100svh; overflow: visible; }
      .draft-topbar { height: auto; flex-wrap: wrap; padding: 10px 12px; }
      .title-field { width: 140px; font-size: 1rem; }
      .draft-body { grid-template-columns: 1fr; }
      .tool-rail {
        flex-direction: row;
        overflow-x: auto;
        justify-content: flex-start;
        border-right: none;
        border-bottom: 1px solid var(--rule);
        padding: 6px;
        hr { display: none; }
      }
      .rail-btn { flex-shrink: 0; min-width: 52px; }
      .canvas-stage { height: 52vh; min-height: 300px; }
      .drawer-header { height: auto; flex-wrap: wrap; padding: 10px 12px; }
      .drawer-body { max-height: none; padding: 12px; }
      .paint-strip { grid-template-columns: 1fr; }
      .sliders-row { grid-template-columns: 1fr 1fr; }
      .swatch-strip { grid-template-columns: repeat(8, 1fr); }
    }
  `],
})
export class EditorComponent implements OnInit, OnDestroy {
  @ViewChild('displayCanvas') displayCanvasRef!: ElementRef<HTMLCanvasElement>;
  @ViewChild('overlayCanvas') overlayCanvasRef!: ElementRef<HTMLCanvasElement>;
  @ViewChild('stageRef') stageRef!: ElementRef<HTMLDivElement>;

  private route = inject(ActivatedRoute);
  private router = inject(Router);
  api = inject(ApiService);
  private activeColorService = inject(ActiveColorService);
  private paintEngine = inject(PaintEngineService);
  private pdfReport = inject(PdfReportService);
  private toast = inject(ToastService);

  private lastSyncedCount = 0;

  constructor() {
    effect(() => {
      const count = this.activeColorService.selectionCount();
      if (count > this.lastSyncedCount && count > 0) {
        this.lastSyncedCount = count;
        const hex = this.activeColorService.activeHex();
        const name = this.activeColorService.activeName();
        this.selectedColor.set({ name, hexCode: hex });
        if (!this.loading()) {
          this.scheduleRender();
        }
      }
    });
  }

  Math = Math;

  project = signal<Project | null>(null);
  projectName = 'Untitled Room';
  loading = signal(true);
  saving = signal(false);
  exporting = signal(false);
  showOriginal = signal(false);
  usingAiImage = signal(false);
  panelCollapsed = signal(false);
  savedBadge = signal(false);
  showGuide = signal(false);
  brushCursor = signal({ visible: false, x: 0, y: 0 });

  activeTool = signal<EditorTool>('polygon');
  rightTab = signal<'paint' | 'patterns' | 'regions'>('paint');
  zoom = signal(1);
  panX = signal(0);
  panY = signal(0);

  brushSize = 36;
  activePolyPoints = signal<Point2D[]>([]);
  wallMasks = signal<WallMask[]>([]);
  undoStack: WallMask[][] = [];
  redoStack: WallMask[][] = [];

  colors = signal<PaintColor[]>([]);
  patterns = signal<WallPattern[]>([]);
  colorCategory = signal('All');
  patternCategory = signal('All');
  colorSearch = '';
  colorCategories = ['All', 'Neutral', 'Warm', 'Cool', 'Pastel', 'Accent', 'Earth & Nature', 'Modern Minimalism', 'Coastal Serenity', 'Contemporary Luxury', 'Traditional Indian'];
  patternCategories = ['All', 'Floral', 'Geometric', 'Minimalist', 'Textured', 'Concrete', 'Wood', 'Stone', 'Metallic'];

  selectedColor = signal<{ colorId?: string; name: string; hexCode: string }>({
    name: 'Sage Sanctuary',
    hexCode: '#7E9686',
  });
  activePattern = signal<AppliedPatternConfig | null>(null);

  settings: EditorSettings = {
    blendMode: 'color',
    opacity: 0.85,
    brightness: 0,
    saturation: 0,
    finish: 'Matte',
  };

  filteredColors = computed(() => {
    const cat = this.colorCategory();
    const q = this.colorSearch.trim().toLowerCase();
    return this.colors().filter((c) => {
      const catOk = cat === 'All' || c.category === cat;
      const qOk = !q || c.name.toLowerCase().includes(q) || c.hexCode.toLowerCase().includes(q);
      return catOk && qOk;
    });
  });

  filteredPatterns = computed(() => {
    const cat = this.patternCategory();
    return this.patterns().filter((p) => cat === 'All' || p.category === cat);
  });

  private sourceImage: HTMLImageElement | null = null;
  private previewScale = 1;
  private liveBrushCanvas: HTMLCanvasElement | null = null;
  private isDrawing = false;
  private isPanning = false;
  private lastPan = { x: 0, y: 0 };
  private lastBrushPoint: Point2D | null = null;
  private renderTimer: ReturnType<typeof setTimeout> | null = null;

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    this.api.getColors().subscribe({ next: (res) => this.colors.set(res.data.colors) });
    this.api.getPatterns().subscribe({ next: (res) => this.patterns.set(res.data.patterns) });

    if (id) {
      this.api.getProjectById(id).subscribe({
        next: async (res) => {
          const proj = res.data.project;
          this.project.set(proj);
          this.projectName = proj.projectName;
          this.wallMasks.set(proj.wallMasks || []);
          if (proj.selectedColors?.length) {
            this.selectedColor.set({
              colorId: proj.selectedColors[0].colorId,
              name: proj.selectedColors[0].name,
              hexCode: proj.selectedColors[0].hexCode,
            });
          }
          if (proj.appliedPatterns?.length) {
            this.activePattern.set({ ...proj.appliedPatterns[0] });
          }
          if (proj.editorSettings) {
            this.settings = { ...this.settings, ...proj.editorSettings };
          }
          const aiImage = this.route.snapshot.queryParamMap.get('aiImage');
          const designName = this.route.snapshot.queryParamMap.get('designName');
          const suggestedHex = this.route.snapshot.queryParamMap.get('suggestedHex');
          const suggestedName = this.route.snapshot.queryParamMap.get('suggestedName');
          if (suggestedHex) {
            this.selectedColor.set({
              name: suggestedName || 'AI Recommended Shade',
              hexCode: suggestedHex.toUpperCase(),
            });
          }
          if (aiImage) {
            this.usingAiImage.set(true);
            if (designName) this.projectName = `${proj.projectName} (${designName})`;
            await this.initImage(this.api.resolveAssetUrl(aiImage));
            this.toast.info('AI-generated design loaded into editor. Original photo is preserved.');
          } else {
            await this.initImage(this.api.resolveAssetUrl(proj.originalImageUrl));
          }
          this.loading.set(false);
          this.route.queryParamMap.subscribe(async (params) => {
            const nextAi = params.get('aiImage');
            const nextName = params.get('designName');
            if (nextAi && this.sourceImage) {
              this.usingAiImage.set(true);
              if (nextName) this.projectName = `${proj.projectName} (${nextName})`;
              await this.initImage(this.api.resolveAssetUrl(nextAi));
            }
          });
        },
        error: () => {
          this.toast.error('Could not load project.');
          this.router.navigate(['/projects']);
        },
      });
    }
  }

  ngOnDestroy(): void {
    if (this.renderTimer) clearTimeout(this.renderTimer);
    this.sourceImage = null;
    this.liveBrushCanvas = null;
  }

  @HostListener('window:keydown', ['$event'])
  onKeyDown(e: KeyboardEvent): void {
    if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
    if (e.ctrlKey && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      this.undo();
    } else if (e.ctrlKey && e.key.toLowerCase() === 'y') {
      e.preventDefault();
      this.redo();
    } else if (e.key.toLowerCase() === 'p') {
      this.setTool('polygon');
    } else if (e.key.toLowerCase() === 'b') {
      this.setTool('brush');
    } else if (e.key.toLowerCase() === 'e') {
      this.setTool('eraser');
    } else if (e.key.toLowerCase() === 'h') {
      this.setTool('pan');
    }
  }

  private async initImage(url: string): Promise<void> {
    this.sourceImage = await this.paintEngine.loadImage(url);
    const natW = this.sourceImage.naturalWidth || this.sourceImage.width;
    const natH = this.sourceImage.naturalHeight || this.sourceImage.height;

    const maxPreview = 1280;
    this.previewScale = Math.max(natW, natH) > maxPreview ? maxPreview / Math.max(natW, natH) : 1;

    const disp = this.displayCanvasRef.nativeElement;
    const over = this.overlayCanvasRef.nativeElement;
    disp.width = Math.round(natW * this.previewScale);
    disp.height = Math.round(natH * this.previewScale);
    over.width = disp.width;
    over.height = disp.height;

    this.fitToScreen();
    await this.renderNow();
    this.drawOverlay();
  }

  setTool(tool: EditorTool): void {
    this.activeTool.set(tool);
    this.drawOverlay();
  }

  async returnToOriginalImage(): Promise<void> {
    const proj = this.project();
    if (!proj) return;
    this.usingAiImage.set(false);
    this.projectName = proj.projectName;
    await this.initImage(this.api.resolveAssetUrl(proj.originalImageUrl));
    this.toast.info('Returned to original uploaded room photograph.');
  }

  fitToScreen(): void {
    if (!this.stageRef || !this.displayCanvasRef) return;
    const stageRect = this.stageRef.nativeElement.getBoundingClientRect();
    const disp = this.displayCanvasRef.nativeElement;
    if (!disp.width || !disp.height) return;
    const scaleX = (stageRect.width - 48) / disp.width;
    const scaleY = (stageRect.height - 96) / disp.height;
    this.zoom.set(Math.max(0.2, Math.min(1.5, Math.min(scaleX, scaleY))));
    this.panX.set(0);
    this.panY.set(0);
  }

  adjustZoom(delta: number): void {
    this.zoom.update((z) => Math.max(0.25, Math.min(3.5, +(z + delta).toFixed(2))));
  }

  private screenToImageCoords(clientX: number, clientY: number): Point2D {
    const disp = this.displayCanvasRef.nativeElement;
    const rect = disp.getBoundingClientRect();
    const natW = this.sourceImage?.naturalWidth || disp.width;
    const natH = this.sourceImage?.naturalHeight || disp.height;

    const normX = (clientX - rect.left) / rect.width;
    const normY = (clientY - rect.top) / rect.height;

    return {
      x: Math.max(0, Math.min(natW, Math.round(normX * natW))),
      y: Math.max(0, Math.min(natH, Math.round(normY * natH))),
    };
  }

  onCanvasPointerDown(e: PointerEvent): void {
    if (!this.sourceImage) return;

    if (this.activeTool() === 'pan') {
      this.isPanning = true;
      this.lastPan = { x: e.clientX, y: e.clientY };
      return;
    }

    const pt = this.screenToImageCoords(e.clientX, e.clientY);

    if (this.activeTool() === 'polygon') {
      const pts = this.activePolyPoints();
      if (pts.length >= 3) {
        const first = pts[0];
        const dist = Math.hypot(pt.x - first.x, pt.y - first.y);
        if (dist < 24 / this.previewScale) {
          this.closePolygon();
          return;
        }
      }
      this.activePolyPoints.set([...pts, pt]);
      this.drawOverlay();
      return;
    }

    if (this.activeTool() === 'brush' || this.activeTool() === 'eraser') {
      this.isDrawing = true;
      this.lastBrushPoint = pt;
      this.liveBrushCanvas = document.createElement('canvas');
      this.liveBrushCanvas.width = this.sourceImage.naturalWidth;
      this.liveBrushCanvas.height = this.sourceImage.naturalHeight;
      this.paintBrushStroke(pt, pt);
    }
  }

  onCanvasPointerMove(e: PointerEvent): void {
    const vp = e.currentTarget as HTMLElement;
    const vpRect = vp.getBoundingClientRect();
    this.brushCursor.set({
      visible: this.activeTool() === 'brush' || this.activeTool() === 'eraser',
      x: e.clientX - vpRect.left,
      y: e.clientY - vpRect.top,
    });

    if (this.isPanning) {
      const dx = e.clientX - this.lastPan.x;
      const dy = e.clientY - this.lastPan.y;
      this.panX.update((v) => v + dx);
      this.panY.update((v) => v + dy);
      this.lastPan = { x: e.clientX, y: e.clientY };
      return;
    }

    if (this.isDrawing && this.lastBrushPoint) {
      const pt = this.screenToImageCoords(e.clientX, e.clientY);
      this.paintBrushStroke(this.lastBrushPoint, pt);
      this.lastBrushPoint = pt;
      this.drawBrushPreviewOverlay();
    }
  }

  onCanvasPointerUp(_e: PointerEvent): void {
    if (_e.type === 'pointerleave') {
      this.brushCursor.update((c) => ({ ...c, visible: false }));
    }
    if (this.isPanning) {
      this.isPanning = false;
    }
    if (this.isDrawing && this.liveBrushCanvas) {
      this.isDrawing = false;
      this.lastBrushPoint = null;
      const mode = this.activeTool() === 'eraser' ? 'subtract' : 'add';
      const dataUrl = this.liveBrushCanvas.toDataURL('image/png');
      this.liveBrushCanvas = null;

      this.pushHistory();
      const mask: WallMask = {
        id: `brush-${Date.now()}`,
        name: mode === 'add' ? `Brush Area ${this.wallMasks().length + 1}` : `Eraser Cutout ${this.wallMasks().length + 1}`,
        type: 'brush',
        mode,
        points: [],
        brushMaskDataUrl: dataUrl,
        brushSize: this.brushSize,
      };
      this.wallMasks.update((list) => [...list, mask]);
      this.drawOverlay();
      this.scheduleRender();
    }
  }

  private paintBrushStroke(from: Point2D, to: Point2D): void {
    if (!this.liveBrushCanvas) return;
    const ctx = this.liveBrushCanvas.getContext('2d')!;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = this.brushSize / this.previewScale;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.stroke();
  }

  private drawBrushPreviewOverlay(): void {
    this.drawOverlay();
    if (!this.liveBrushCanvas) return;
    const over = this.overlayCanvasRef.nativeElement;
    const ctx = over.getContext('2d')!;
    ctx.save();
    ctx.globalAlpha = 0.45;
    ctx.drawImage(this.liveBrushCanvas, 0, 0, over.width, over.height);
    ctx.restore();
  }

  closePolygon(): void {
    const pts = this.activePolyPoints();
    if (pts.length < 3) return;
    this.pushHistory();
    const mask: WallMask = {
      id: `poly-${Date.now()}`,
      name: `Wall Region ${this.wallMasks().length + 1}`,
      type: 'polygon',
      mode: 'add',
      points: pts,
      closed: true,
    };
    this.wallMasks.update((list) => [...list, mask]);
    this.activePolyPoints.set([]);
    this.drawOverlay();
    this.scheduleRender();
  }

  private drawOverlay(): void {
    if (!this.overlayCanvasRef) return;
    const over = this.overlayCanvasRef.nativeElement;
    const ctx = over.getContext('2d')!;
    ctx.clearRect(0, 0, over.width, over.height);

    for (const m of this.wallMasks()) {
      if (m.type === 'polygon' && m.points.length >= 3) {
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(m.points[0].x * this.previewScale, m.points[0].y * this.previewScale);
        for (let i = 1; i < m.points.length; i++) {
          ctx.lineTo(m.points[i].x * this.previewScale, m.points[i].y * this.previewScale);
        }
        ctx.closePath();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.restore();
      }
    }

    const pts = this.activePolyPoints();
    if (pts.length > 0) {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(pts[0].x * this.previewScale, pts[0].y * this.previewScale);
      for (let i = 1; i < pts.length; i++) {
        ctx.lineTo(pts[i].x * this.previewScale, pts[i].y * this.previewScale);
      }
      ctx.strokeStyle = '#88B09A';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      for (let i = 0; i < pts.length; i++) {
        ctx.beginPath();
        ctx.arc(pts[i].x * this.previewScale, pts[i].y * this.previewScale, i === 0 ? 7 : 5, 0, Math.PI * 2);
        ctx.fillStyle = i === 0 ? '#C59B48' : '#FFFFFF';
        ctx.fill();
        ctx.strokeStyle = '#1A2238';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  private pushHistory(): void {
    this.undoStack.push(JSON.parse(JSON.stringify(this.wallMasks())));
    this.redoStack = [];
  }

  undo(): void {
    const prev = this.undoStack.pop();
    if (!prev) return;
    this.redoStack.push(JSON.parse(JSON.stringify(this.wallMasks())));
    this.wallMasks.set(prev);
    this.drawOverlay();
    this.scheduleRender();
  }

  redo(): void {
    const next = this.redoStack.pop();
    if (!next) return;
    this.undoStack.push(JSON.parse(JSON.stringify(this.wallMasks())));
    this.wallMasks.set(next);
    this.drawOverlay();
    this.scheduleRender();
  }

  clearMasks(): void {
    this.pushHistory();
    this.wallMasks.set([]);
    this.activePolyPoints.set([]);
    this.drawOverlay();
    this.scheduleRender();
  }

  removeMask(id: string): void {
    this.pushHistory();
    this.wallMasks.update((list) => list.filter((m) => m.id !== id));
    this.drawOverlay();
    this.scheduleRender();
  }

  assignCurrentColorToRegion(id: string): void {
    this.pushHistory();
    const c = this.selectedColor();
    this.wallMasks.update((list) =>
      list.map((m) => (m.id === id ? { ...m, colorHex: c.hexCode, colorName: c.name } : m))
    );
    this.scheduleRender();
    this.toast.success(`Assigned ${c.name} to region (Dual-Tone).`);
  }

  clearRegionColor(id: string): void {
    this.pushHistory();
    this.wallMasks.update((list) =>
      list.map((m) => (m.id === id ? { ...m, colorHex: undefined, colorName: undefined } : m))
    );
    this.scheduleRender();
  }

  selectColor(color: PaintColor): void {
    this.selectedColor.set({
      colorId: color._id,
      name: color.name,
      hexCode: color.hexCode,
    });
    this.activeColorService.selectColor(color.hexCode, color.name);
    this.scheduleRender();
  }

  applyCustomHex(hex: string): void {
    const clean = hex.toUpperCase();
    this.selectedColor.set({
      name: 'Custom Shade',
      hexCode: clean,
    });
    this.activeColorService.selectColor(clean, 'Custom Shade');
    this.scheduleRender();
  }

  selectPattern(pattern: WallPattern): void {
    this.activePattern.set({
      regionId: 'all',
      patternId: pattern._id,
      name: pattern.name,
      imageUrl: this.api.resolveAssetUrl(pattern.imageUrl),
      scale: pattern.scale || 1,
      rotation: pattern.rotation || 0,
      opacity: pattern.opacity || 0.75,
    });
    this.scheduleRender();
  }

  clearPattern(): void {
    this.activePattern.set(null);
    this.scheduleRender();
  }

  resetAdjustments(): void {
    this.settings = {
      blendMode: 'color',
      opacity: 0.85,
      brightness: 0,
      saturation: 0,
      finish: 'Matte',
    };
    this.scheduleRender();
  }

  scheduleRender(): void {
    if (this.renderTimer) clearTimeout(this.renderTimer);
    this.renderTimer = setTimeout(() => this.renderNow(), 40);
  }

  private async renderNow(): Promise<void> {
    if (!this.sourceImage || !this.displayCanvasRef) return;
    const disp = this.displayCanvasRef.nativeElement;

    if (this.showOriginal() || this.wallMasks().length === 0) {
      const ctx = disp.getContext('2d')!;
      ctx.drawImage(this.sourceImage, 0, 0, disp.width, disp.height);
      return;
    }

    const maskCanvas = await this.paintEngine.buildMaskCanvas(
      this.sourceImage.naturalWidth,
      this.sourceImage.naturalHeight,
      this.wallMasks()
    );

    await this.paintEngine.renderPaintedRoom({
      sourceImage: this.sourceImage,
      maskCanvas,
      targetCanvas: disp,
      hexColor: this.selectedColor().hexCode,
      settings: this.settings,
      pattern: this.activePattern(),
      maxDimension: 1280,
      wallMasks: this.wallMasks(),
    });
  }

  saveProject(): void {
    const proj = this.project();
    if (!proj) return;
    this.saving.set(true);

    this.api
      .updateProject(proj._id, {
        projectName: this.projectName.trim() || 'Untitled Room',
        wallMasks: this.wallMasks(),
        selectedColors: [
          {
            regionId: 'all',
            colorId: this.selectedColor().colorId,
            name: this.selectedColor().name,
            hexCode: this.selectedColor().hexCode,
            finish: this.settings.finish,
            opacity: this.settings.opacity,
            blendMode: this.settings.blendMode,
          },
        ],
        appliedPatterns: this.activePattern() ? [this.activePattern()!] : [],
        editorSettings: this.settings,
      })
      .subscribe({
        next: (res) => {
          this.saving.set(false);
          this.project.set(res.data.project);
          this.savedBadge.set(true);
          setTimeout(() => this.savedBadge.set(false), 2600);
          this.toast.success('Project saved to your studio!');
        },
        error: (err) => {
          this.saving.set(false);
          this.toast.error(err.error?.message || 'Failed to save project.');
        },
      });
  }

  toggleFullscreen(): void {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }

  saveSnapshot(): void {
    const proj = this.project();
    if (!proj) return;
    const label = `${this.selectedColor().name} (${this.settings.finish})`;
    this.api.saveProjectVersion(proj._id, {
      label,
      finalImageUrl: proj.finalImageUrl,
      wallMasks: this.wallMasks(),
      selectedColors: [{
        regionId: 'all',
        colorId: this.selectedColor().colorId,
        name: this.selectedColor().name,
        hexCode: this.selectedColor().hexCode,
        finish: this.settings.finish,
        opacity: this.settings.opacity,
        blendMode: this.settings.blendMode,
      }],
      appliedPatterns: this.activePattern() ? [this.activePattern()!] : [],
      editorSettings: this.settings,
    }).subscribe({
      next: (res) => {
        this.project.set(res.data.project);
        this.toast.success(res.message);
      },
      error: () => this.toast.error('Failed to save snapshot.'),
    });
  }

  openPdfReport(): void {
    const proj = this.project();
    if (!proj) return;
    this.pdfReport.openPrintableReport({
      ...proj,
      projectName: this.projectName || proj.projectName,
      editorSettings: this.settings,
      selectedColors: [{
        regionId: 'primary',
        colorId: this.selectedColor().colorId,
        name: this.selectedColor().name,
        hexCode: this.selectedColor().hexCode,
        finish: this.settings.finish,
        opacity: this.settings.opacity,
        blendMode: this.settings.blendMode,
      }],
    });
  }

  async exportPng(): Promise<void> {
    const proj = this.project();
    if (!proj || !this.sourceImage) return;
    this.exporting.set(true);

    try {
      const exportCanvas = document.createElement('canvas');
      const maskCanvas = await this.paintEngine.buildMaskCanvas(
        this.sourceImage.naturalWidth,
        this.sourceImage.naturalHeight,
        this.wallMasks()
      );

      await this.paintEngine.renderPaintedRoom({
        sourceImage: this.sourceImage,
        maskCanvas,
        targetCanvas: exportCanvas,
        hexColor: this.selectedColor().hexCode,
        settings: this.settings,
        pattern: this.activePattern(),
        wallMasks: this.wallMasks(),
      });

      const dataUrl = exportCanvas.toDataURL('image/png');

      const link = document.createElement('a');
      link.download = `${(this.projectName || 'smart-wall-design').toLowerCase().replace(/\s+/g, '-')}.png`;
      link.href = dataUrl;
      link.click();

      this.api.exportProject(proj._id, dataUrl).subscribe({
        next: (res) => {
          this.exporting.set(false);
          this.project.set(res.data.project);
          this.toast.success('High-resolution PNG exported & saved!');
        },
        error: () => {
          this.exporting.set(false);
          this.toast.info('PNG downloaded locally.');
        },
      });
    } catch {
      this.exporting.set(false);
      this.toast.error('Failed to export PNG.');
    }
  }
}
