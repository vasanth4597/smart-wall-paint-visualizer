import { Component, HostListener, OnDestroy, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { BrandLogoComponent } from '../brand-logo/brand-logo.component';

@Component({
  selector: 'app-opening-intro',
  standalone: true,
  imports: [CommonModule, BrandLogoComponent],
  template: `
    @if (mounted()) {
      <div
        class="intro-curtain"
        [class.exiting]="exiting()"
        (click)="dismiss()"
        role="dialog"
        aria-label="SMART WALL opening screen"
      >
        <div class="intro-grid-lines" aria-hidden="true"></div>

        <div class="intro-center">
          <app-brand-logo [size]="148" [lockup]="true" variant="dark" [animated]="true" class="intro-lockup-desktop" />
          <app-brand-logo [size]="118" [lockup]="false" variant="dark" [animated]="true" class="intro-lockup-mobile" />

          <div class="intro-progress" aria-hidden="true">
            <span class="intro-progress-bar"></span>
          </div>
        </div>

        <button type="button" class="intro-skip" (click)="dismiss(); $event.stopPropagation()">
          Skip Intro &rarr;
        </button>
      </div>
    }
  `,
  styles: [`
    .intro-curtain {
      position: fixed;
      inset: 0;
      z-index: 3000;
      background: linear-gradient(155deg, #FAF9F6 0%, #F5F1E9 65%, #E7E0D5 100%);
      color: var(--charcoal);
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 28px;
      cursor: pointer;
      transform: translateY(0);
      opacity: 1;
      transition: transform 0.62s cubic-bezier(0.76, 0, 0.24, 1), opacity 0.45s ease;
      overflow: hidden;
      &.exiting {
        transform: translateY(-100%);
        opacity: 0.94;
        pointer-events: none;
      }
    }
    .intro-grid-lines {
      position: absolute;
      inset: 0;
      pointer-events: none;
      background-image:
        linear-gradient(to right, rgba(36, 37, 34, 0.04) 1px, transparent 1px),
        linear-gradient(to bottom, rgba(36, 37, 34, 0.04) 1px, transparent 1px);
      background-size: 96px 96px;
    }
    .intro-center {
      position: relative;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 28px;
      max-width: 92vw;
    }
    .intro-lockup-mobile { display: none; }
    .intro-progress {
      width: 210px;
      height: 2px;
      background: rgba(36, 37, 34, 0.14);
      overflow: hidden;
    }
    .intro-progress-bar {
      display: block;
      height: 100%;
      width: 0;
      background: linear-gradient(90deg, #1B9998, #E25E5B, #F09B4B, #304D9D);
      animation: progressFill 1.4s cubic-bezier(0.22, 1, 0.36, 1) forwards;
    }
    .intro-skip {
      position: absolute;
      bottom: 28px;
      right: 32px;
      background: transparent;
      border: 1px solid rgba(36, 37, 34, 0.28);
      color: var(--charcoal);
      font-family: var(--font-mono);
      font-size: 0.72rem;
      font-weight: 600;
      letter-spacing: 0.1em;
      text-transform: uppercase;
      padding: 8px 14px;
      cursor: pointer;
      transition: var(--transition);
      &:hover {
        background: var(--charcoal);
        color: var(--soft-white);
        border-color: var(--charcoal);
      }
    }
    @keyframes progressFill {
      to { width: 100%; }
    }
    @media (max-width: 640px) {
      .intro-lockup-desktop { display: none; }
      .intro-lockup-mobile { display: inline-flex; }
      .intro-skip { right: 50%; transform: translateX(50%); bottom: 24px; }
    }
    @media (prefers-reduced-motion: reduce) {
      .intro-curtain { transition: opacity 0.25s ease; &.exiting { transform: none; opacity: 0; } }
      .intro-progress-bar { animation: none; width: 100%; }
    }
  `],
})
export class OpeningIntroComponent implements OnInit, OnDestroy {
  mounted = signal(true);
  exiting = signal(false);

  private autoExitTimer?: ReturnType<typeof setTimeout>;
  private unmountTimer?: ReturnType<typeof setTimeout>;

  ngOnInit(): void {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const delay = prefersReduced ? 350 : 1450;
    this.autoExitTimer = setTimeout(() => this.dismiss(), delay);
  }

  ngOnDestroy(): void {
    if (this.autoExitTimer) clearTimeout(this.autoExitTimer);
    if (this.unmountTimer) clearTimeout(this.unmountTimer);
  }

  @HostListener('window:keydown.escape')
  dismiss(): void {
    if (this.exiting() || !this.mounted()) return;
    if (this.autoExitTimer) clearTimeout(this.autoExitTimer);
    this.exiting.set(true);
    this.unmountTimer = setTimeout(() => this.mounted.set(false), 660);
  }
}
