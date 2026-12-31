import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { BrandLogoComponent } from '../brand-logo/brand-logo.component';

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [CommonModule, RouterLink, RouterLinkActive, BrandLogoComponent],
  template: `
    <header class="site-header" [class.over-hero]="isHome()">
      <div class="header-inner">
        <a routerLink="/" class="wordmark">
          <app-brand-logo [size]="40" [lockup]="true" variant="dark" />
        </a>

        <nav class="nav-row" [class.open]="mobileOpen()" aria-label="Main Navigation">
          <a routerLink="/" [routerLinkActiveOptions]="{ exact: true }" routerLinkActive="active" (click)="mobileOpen.set(false)">Explore</a>
          <a routerLink="/upload" routerLinkActive="active" (click)="mobileOpen.set(false)">Visualizer</a>
          <a routerLink="/ai-studio" routerLinkActive="active" (click)="mobileOpen.set(false)">AI Studio</a>
          <a routerLink="/studio-3d" routerLinkActive="active" (click)="mobileOpen.set(false)">3D Studio</a>
          <a routerLink="/colors" routerLinkActive="active" (click)="mobileOpen.set(false)">Colours</a>
          <a routerLink="/projects" routerLinkActive="active" (click)="mobileOpen.set(false)">Projects</a>
          <a routerLink="/calculator" routerLinkActive="active" (click)="mobileOpen.set(false)">Calculator</a>
        </nav>

        <div class="header-actions">
          @if (auth.isAuthenticated()) {
            <a routerLink="/dashboard" class="action-link">Enter Studio &rarr;</a>
          } @else {
            <a routerLink="/login" class="action-plain">Sign In</a>
            <a routerLink="/register" class="action-link">Start Project &rarr;</a>
          }

          <button
            type="button"
            class="menu-toggle"
            aria-label="Toggle Menu"
            (click)="mobileOpen.set(!mobileOpen())"
          >
            {{ mobileOpen() ? 'Close' : 'Menu' }}
          </button>
        </div>
      </div>
    </header>
  `,
  styles: [`
    .site-header {
      position: sticky;
      top: 0;
      z-index: 900;
      background: rgba(242, 239, 232, 0.94);
      backdrop-filter: blur(10px);
      border-bottom: 1px solid var(--rule);
      transition: background 0.25s ease, color 0.25s ease;
    }
    .header-inner {
      max-width: 1440px;
      margin: 0 auto;
      padding: 0 36px;
      height: 66px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 24px;
    }
    .wordmark {
      display: inline-flex;
      align-items: center;
      gap: 10px;
      strong {
        font-family: var(--font-sans);
        font-weight: 700;
        font-size: 1rem;
        letter-spacing: 0.14em;
        color: var(--ink);
      }
      .divider { color: var(--ink-muted); font-weight: 300; }
      .sub {
        font-family: var(--font-serif);
        font-style: italic;
        font-size: 1.08rem;
        color: var(--ink-soft);
      }
    }
    .nav-row {
      display: flex;
      align-items: center;
      gap: 20px;
      a {
        font-family: var(--font-mono);
        font-size: 0.72rem;
        font-weight: 600;
        letter-spacing: 0.08em;
        text-transform: uppercase;
        color: var(--ink-soft);
        padding: 4px 0;
        border-bottom: 1px solid transparent;
        transition: var(--transition);
        &:hover, &.active {
          color: var(--ink);
          border-bottom-color: var(--ink);
        }
      }
    }
    .header-actions {
      display: flex;
      align-items: center;
      gap: 20px;
    }
    .action-plain {
      font-family: var(--font-mono);
      font-size: 0.8rem;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: var(--ink-soft);
      &:hover { color: var(--ink); }
    }
    .action-link {
      font-family: var(--font-mono);
      font-size: 0.8rem;
      font-weight: 500;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      padding: 10px 18px;
      background: var(--ink);
      color: var(--paper-bright);
      transition: var(--transition);
      &:hover { background: var(--sienna); }
    }
    .menu-toggle {
      display: none;
      background: none;
      border: 1px solid var(--rule-strong);
      padding: 7px 14px;
      font-family: var(--font-mono);
      font-size: 0.76rem;
      letter-spacing: 0.1em;
      text-transform: uppercase;
      color: var(--ink);
      cursor: pointer;
    }
    @media (max-width: 900px) {
      .header-inner { padding: 0 18px; height: 60px; }
      .wordmark .divider, .wordmark .sub, .action-plain, .action-link { display: none; }
      .nav-row {
        display: none;
        position: absolute;
        top: 60px;
        left: 0;
        right: 0;
        background: var(--paper-bright);
        border-bottom: 1px solid var(--ink);
        flex-direction: column;
        align-items: flex-start;
        padding: 20px 18px;
        gap: 16px;
        &.open { display: flex; }
      }
      .menu-toggle { display: inline-flex; }
    }
  `],
})
export class NavbarComponent {
  auth = inject(AuthService);
  private router = inject(Router);
  mobileOpen = signal(false);

  isHome(): boolean {
    return this.router.url === '/';
  }
}
