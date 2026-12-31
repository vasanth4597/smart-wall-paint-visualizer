import { Component, Input, signal } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-before-after-slider',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="compare-wrapper" [class.fullscreen]="isFullscreen()">
      <div class="compare-toolbar">
        <div class="mode-tabs">
          <button type="button" [class.active]="mode() === 'slider'" (click)="mode.set('slider')">
            Split View
          </button>
          <button type="button" [class.active]="mode() === 'side'" (click)="mode.set('side')">
            Side by Side
          </button>
        </div>
        <button type="button" class="util-btn" (click)="isFullscreen.set(!isFullscreen())">
          {{ isFullscreen() ? 'Close Fullscreen' : 'Expand' }}
        </button>
      </div>

      @if (mode() === 'slider') {
        <div
          class="slider-stage"
          (pointerdown)="startDrag($event)"
          (pointermove)="onDrag($event)"
          (pointerup)="stopDrag()"
          (pointerleave)="stopDrag()"
        >
          <img [src]="afterSrc" [alt]="afterLabel" class="stage-img" draggable="false" />
          <div class="before-clip" [style.clip-path]="'inset(0 ' + (100 - position()) + '% 0 0)'">
            <img [src]="beforeSrc" [alt]="beforeLabel" class="stage-img" draggable="false" />
          </div>

          <span class="plate-tag tag-left">{{ beforeLabel }}</span>
          <span class="plate-tag tag-right">{{ afterLabel }}</span>

          <div class="divider-line" [style.left.%]="position()">
            <div class="divider-handle">&harr;</div>
          </div>
        </div>
      } @else {
        <div class="side-grid">
          <div class="side-card">
            <span class="plate-tag tag-left">{{ beforeLabel }}</span>
            <img [src]="beforeSrc" [alt]="beforeLabel" />
          </div>
          <div class="side-card">
            <span class="plate-tag tag-right">{{ afterLabel }}</span>
            <img [src]="afterSrc" [alt]="afterLabel" />
          </div>
        </div>
      }
    </div>
  `,
  styles: [`
    .compare-wrapper {
      display: flex;
      flex-direction: column;
      gap: 10px;
      &.fullscreen {
        position: fixed;
        inset: 0;
        z-index: 1500;
        background: var(--espresso);
        padding: 24px;
        justify-content: center;
      }
    }
    .compare-toolbar {
      display: flex;
      align-items: center;
      justify-content: space-between;
    }
    .mode-tabs {
      display: inline-flex;
      border: 1px solid var(--rule-strong);
      button {
        border: none;
        background: transparent;
        padding: 7px 15px;
        font-family: var(--font-mono);
        font-size: 0.76rem;
        letter-spacing: 0.08em;
        text-transform: uppercase;
        color: var(--ink-soft);
        cursor: pointer;
        &.active {
          background: var(--ink);
          color: var(--paper-bright);
        }
      }
    }
    .util-btn {
      background: transparent;
      border: 1px solid var(--rule-strong);
      padding: 7px 14px;
      font-family: var(--font-mono);
      font-size: 0.76rem;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: var(--ink);
      cursor: pointer;
      .fullscreen & { color: var(--paper-bright); border-color: var(--rule-light); }
    }
    .slider-stage {
      position: relative;
      width: 100%;
      aspect-ratio: 16 / 10;
      overflow: hidden;
      background: var(--stone);
      border: 1px solid var(--rule);
      cursor: ew-resize;
      user-select: none;
      touch-action: none;
    }
    .stage-img {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
    .before-clip { position: absolute; inset: 0; }
    .divider-line {
      position: absolute;
      top: 0;
      bottom: 0;
      width: 1.5px;
      background: #FAF8F3;
      transform: translateX(-50%);
      pointer-events: none;
    }
    .divider-handle {
      position: absolute;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
      width: 36px;
      height: 36px;
      background: var(--ink);
      color: var(--paper-bright);
      border: 1px solid var(--paper-bright);
      display: grid;
      place-items: center;
      font-size: 0.9rem;
    }
    .plate-tag {
      position: absolute;
      bottom: 12px;
      padding: 4px 10px;
      background: rgba(21, 20, 18, 0.8);
      color: var(--paper-bright);
      font-family: var(--font-mono);
      font-size: 0.74rem;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      z-index: 3;
    }
    .tag-left { left: 12px; }
    .tag-right { right: 12px; }
    .side-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 12px;
    }
    .side-card {
      position: relative;
      aspect-ratio: 16 / 10;
      border: 1px solid var(--rule);
      overflow: hidden;
      img { width: 100%; height: 100%; object-fit: cover; display: block; }
    }
    @media (max-width: 640px) {
      .side-grid { grid-template-columns: 1fr; }
    }
  `],
})
export class BeforeAfterSliderComponent {
  @Input({ required: true }) beforeSrc = '';
  @Input({ required: true }) afterSrc = '';
  @Input() beforeLabel = 'Before';
  @Input() afterLabel = 'After';

  position = signal(50);
  mode = signal<'slider' | 'side'>('slider');
  isFullscreen = signal(false);

  private dragging = false;

  startDrag(e: PointerEvent): void {
    this.dragging = true;
    this.updatePosition(e);
  }

  onDrag(e: PointerEvent): void {
    if (!this.dragging) return;
    this.updatePosition(e);
  }

  stopDrag(): void {
    this.dragging = false;
  }

  private updatePosition(e: PointerEvent): void {
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const pct = ((e.clientX - rect.left) / rect.width) * 100;
    this.position.set(Math.max(0, Math.min(100, pct)));
  }
}
