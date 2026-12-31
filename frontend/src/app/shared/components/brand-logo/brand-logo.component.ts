import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-brand-logo',
  standalone: true,
  imports: [CommonModule],
  template: `
    <span
      class="sw-brand"
      [class.animated]="animated"
      [class.on-dark]="variant === 'light'"
      [class.is-lockup]="lockup"
    >
      <img
        [src]="lockup ? '/assets/brand/smartwall-logo.png' : '/assets/brand/smartwall-icon.png'"
        alt="SMART WALL Paint Visualizer logo"
        [style.height.px]="size"
        [style.width]="lockup ? 'auto' : size + 'px'"
        class="sw-brand-img"
      />
    </span>
  `,
  styles: [`
    :host {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      line-height: 0;
      flex-shrink: 0;
    }
    .sw-brand {
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }
    .sw-brand.on-dark {
      background: #FAF9F6;
      padding: 6px 12px;
      border-radius: 4px;
      box-shadow: 0 8px 24px rgba(0, 0, 0, 0.24);
    }
    .sw-brand.on-dark:not(.is-lockup) {
      padding: 4px;
      border-radius: 6px;
    }
    .sw-brand-img {
      display: block;
      object-fit: contain;
      user-select: none;
    }
    .sw-brand.animated .sw-brand-img {
      opacity: 0;
      transform: scale(0.88) translateY(10px);
      animation: brandPop 0.72s cubic-bezier(0.22, 1, 0.36, 1) forwards;
    }
    @keyframes brandPop {
      to {
        opacity: 1;
        transform: scale(1) translateY(0);
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .sw-brand.animated .sw-brand-img {
        animation: none;
        opacity: 1;
        transform: none;
      }
    }
  `],
})
export class BrandLogoComponent {
  @Input() size = 34;
  @Input() variant: 'dark' | 'light' = 'dark';
  @Input() animated = false;
  @Input() lockup = false;
}
