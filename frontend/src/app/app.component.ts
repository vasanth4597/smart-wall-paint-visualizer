import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { AuthService } from './core/services/auth.service';
import { NavbarComponent } from './shared/components/navbar/navbar.component';
import { ToastContainerComponent } from './shared/components/toast-container/toast-container.component';
import { SmartWallAiComponent } from './shared/components/smartwall-ai/smartwall-ai.component';
import { BrandLogoComponent } from './shared/components/brand-logo/brand-logo.component';
import { OpeningIntroComponent } from './shared/components/opening-intro/opening-intro.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    CommonModule,
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    NavbarComponent,
    ToastContainerComponent,
    SmartWallAiComponent,
    BrandLogoComponent,
    OpeningIntroComponent,
  ],
  template: `
    <app-opening-intro />
    @if (useWorkspaceShell()) {
      <div class="atelier-shell">

        @if (mobileDrawerOpen()) {
          <div class="drawer-backdrop" (click)="mobileDrawerOpen.set(false)"></div>
        }

        <aside class="index-rail" [class.mobile-open]="mobileDrawerOpen()">
          <div class="rail-head">
            <a routerLink="/" class="rail-wordmark" (click)="mobileDrawerOpen.set(false)">
              <app-brand-logo [size]="42" [lockup]="true" variant="dark" />
            </a>
          </div>

          <nav class="rail-nav" aria-label="Workspace Index">
            <a routerLink="/" [routerLinkActiveOptions]="{ exact: true }" routerLinkActive="active" (click)="mobileDrawerOpen.set(false)">
              <span class="idx-num">01</span><span>Explore 3D</span>
            </a>
            <a routerLink="/upload" routerLinkActive="active" (click)="mobileDrawerOpen.set(false)">
              <span class="idx-num">02</span><span>Room Visualizer</span>
            </a>
            <a routerLink="/ai-studio" routerLinkActive="active" (click)="mobileDrawerOpen.set(false)">
              <span class="idx-num">03</span><span>AI Design Studio</span>
            </a>
            <a routerLink="/studio-3d" routerLinkActive="active" (click)="mobileDrawerOpen.set(false)">
              <span class="idx-num">04</span><span>3D Interior Studio</span>
            </a>
            <a routerLink="/colors" routerLinkActive="active" (click)="mobileOpenClose()">
              <span class="idx-num">05</span><span>Colour Library</span>
            </a>
            <a routerLink="/projects" routerLinkActive="active" (click)="mobileDrawerOpen.set(false)">
              <span class="idx-num">06</span><span>Projects</span>
            </a>
            <a routerLink="/calculator" routerLinkActive="active" (click)="mobileDrawerOpen.set(false)">
              <span class="idx-num">07</span><span>Paint Calculator</span>
            </a>
            <a routerLink="/dashboard" routerLinkActive="active" (click)="mobileDrawerOpen.set(false)">
              <span class="idx-num">08</span><span>Overview</span>
            </a>
            <a routerLink="/profile" routerLinkActive="active" (click)="mobileDrawerOpen.set(false)">
              <span class="idx-num">09</span><span>Profile</span>
            </a>
            @if (auth.isAdmin()) {
              <a routerLink="/admin" routerLinkActive="active" (click)="mobileDrawerOpen.set(false)">
                <span class="idx-num">10</span><span>Admin</span>
              </a>
            }
          </nav>

          <div class="rail-foot">
            <div class="rail-user">
              <strong>{{ auth.currentUser()?.name }}</strong>
              <small>{{ auth.currentUser()?.role }}</small>
            </div>
            <button type="button" class="signout-btn" (click)="auth.logout()">Sign Out</button>
          </div>
        </aside>

        <div class="atelier-main">
          <header class="atelier-topbar">
            <div class="top-left">
              <button type="button" class="drawer-btn" (click)="mobileDrawerOpen.set(!mobileDrawerOpen())" aria-label="Menu">
                Index
              </button>
              <span class="mono-label">SMART WALL &nbsp;/&nbsp; {{ pageTitle() }}</span>
            </div>
            <div class="top-right">
              <a routerLink="/upload" class="new-btn">+ New Room</a>
              <div class="menu-wrap">
                <button type="button" class="user-btn" (click)="userMenuOpen.set(!userMenuOpen())">
                  <span>{{ userInitial() }}</span>
                </button>
                @if (userMenuOpen()) {
                  <div class="popover-menu" (click)="userMenuOpen.set(false)">
                    <a routerLink="/profile" class="pop-item">Profile &amp; Settings</a>
                    <a routerLink="/projects" class="pop-item">My Designs</a>
                    @if (auth.isAdmin()) {
                      <a routerLink="/admin" class="pop-item">Admin Dashboard</a>
                    }
                    <hr />
                    <button type="button" class="pop-item danger" (click)="auth.logout()">Sign Out</button>
                  </div>
                }
              </div>
            </div>
          </header>

          <main class="atelier-content">
            <router-outlet />
          </main>

          <nav class="mobile-bar" aria-label="Mobile Navigation">
            <a routerLink="/upload" routerLinkActive="active">Visual</a>
            <a routerLink="/ai-studio" routerLinkActive="active">AI</a>
            <a routerLink="/studio-3d" routerLinkActive="active">3D</a>
            <a routerLink="/colors" routerLinkActive="active">Colours</a>
            <a routerLink="/projects" routerLinkActive="active">Projects</a>
          </nav>
        </div>
      </div>
    } @else {
      @if (!isEditorRoute()) {
        <app-navbar />
      }
      <router-outlet />
    }
    <app-smartwall-ai />
    <app-toast-container />
  `,
  styles: [`
    .atelier-shell {
      display: grid;
      grid-template-columns: 224px 1fr;
      min-height: 100vh;
      background: var(--paper);
    }
    .index-rail {
      position: sticky;
      top: 0;
      height: 100vh;
      background: var(--paper-bright);
      border-right: 1px solid var(--rule);
      display: flex;
      flex-direction: column;
      padding: 26px 20px;
      z-index: 950;
    }
    .rail-head {
      padding-bottom: 24px;
      border-bottom: 1px solid var(--rule);
      margin-bottom: 24px;
    }
    .rail-wordmark {
      display: flex;
      align-items: center;
      gap: 11px;
      strong { display: block; font-size: 0.96rem; letter-spacing: 0.12em; color: var(--ink); font-weight: 700; }
      small { font-family: var(--font-serif); font-style: italic; font-size: 0.98rem; color: var(--ink-muted); }
    }
    .rail-nav {
      flex: 1;
      display: flex;
      flex-direction: column;
      gap: 2px;
      a {
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 12px 8px;
        border-bottom: 1px solid transparent;
        font-size: 0.96rem;
        font-weight: 500;
        color: var(--ink-soft);
        transition: var(--transition);
        .idx-num { font-family: var(--font-mono); font-size: 0.74rem; color: var(--ink-muted); }
        &:hover { color: var(--ink); }
        &.active {
          color: var(--ink);
          font-weight: 600;
          border-bottom-color: var(--ink);
          .idx-num { color: var(--sienna); }
        }
      }
    }
    .rail-foot {
      border-top: 1px solid var(--rule);
      padding-top: 16px;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .rail-user {
      strong { display: block; font-size: 0.92rem; color: var(--ink); }
      small { font-family: var(--font-mono); font-size: 0.72rem; letter-spacing: 0.08em; text-transform: uppercase; color: var(--ink-muted); }
    }
    .signout-btn {
      align-self: flex-start;
      background: none;
      border: none;
      padding: 0;
      font-family: var(--font-mono);
      font-size: 0.76rem;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: var(--ink-muted);
      text-decoration: underline;
      text-underline-offset: 4px;
      cursor: pointer;
      &:hover { color: var(--danger); }
    }
    .atelier-main { display: flex; flex-direction: column; min-width: 0; }
    .atelier-topbar {
      position: sticky;
      top: 0;
      z-index: 800;
      height: 60px;
      background: rgba(242, 239, 232, 0.94);
      backdrop-filter: blur(8px);
      border-bottom: 1px solid var(--rule);
      padding: 0 32px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
    }
    .top-left, .top-right { display: flex; align-items: center; gap: 14px; }
    .drawer-btn {
      display: none;
      background: none;
      border: 1px solid var(--rule-strong);
      padding: 6px 12px;
      font-family: var(--font-mono);
      font-size: 0.74rem;
      text-transform: uppercase;
      cursor: pointer;
    }
    .new-btn {
      font-family: var(--font-mono);
      font-size: 0.76rem;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      padding: 9px 16px;
      background: var(--ink);
      color: var(--paper-bright);
      transition: var(--transition);
      &:hover { background: var(--sienna); }
    }
    .menu-wrap { position: relative; }
    .user-btn {
      width: 34px;
      height: 34px;
      background: var(--paper-bright);
      border: 1px solid var(--rule-strong);
      font-family: var(--font-mono);
      font-size: 0.8rem;
      font-weight: 600;
      color: var(--ink);
      cursor: pointer;
    }
    .popover-menu {
      position: absolute;
      right: 0;
      top: calc(100% + 8px);
      width: 210px;
      background: var(--paper-bright);
      border: 1px solid var(--ink);
      padding: 6px;
      z-index: 980;
      hr { border: none; border-top: 1px solid var(--rule); margin: 6px 0; }
    }
    .pop-item {
      display: block;
      width: 100%;
      text-align: left;
      padding: 9px 10px;
      background: none;
      border: none;
      font-family: var(--font-mono);
      font-size: 0.7rem;
      letter-spacing: 0.06em;
      text-transform: uppercase;
      color: var(--ink-soft);
      cursor: pointer;
      &:hover { background: var(--stone); color: var(--ink); }
      &.danger { color: var(--danger); }
    }
    .atelier-content { flex: 1; min-width: 0; }
    .drawer-backdrop { display: none; position: fixed; inset: 0; background: rgba(21,20,18,0.45); z-index: 940; }
    .mobile-bar { display: none; }

    @media (max-width: 960px) {
      .atelier-shell { grid-template-columns: 1fr; }
      .index-rail {
        position: fixed;
        left: -250px;
        width: 240px;
        transition: left 0.24s var(--ease);
        &.mobile-open { left: 0; }
      }
      .drawer-backdrop { display: block; }
      .drawer-btn { display: inline-flex; }
      .atelier-topbar { padding: 0 16px; }
      .new-btn { display: none; }
      .atelier-content { padding-bottom: 62px; }
      .mobile-bar {
        position: fixed;
        left: 0;
        right: 0;
        bottom: 0;
        height: 54px;
        z-index: 920;
        display: grid;
        grid-template-columns: repeat(5, 1fr);
        background: var(--paper-bright);
        border-top: 1px solid var(--ink);
        a {
          display: grid;
          place-items: center;
          font-family: var(--font-mono);
          font-size: 0.7rem;
          letter-spacing: 0.05em;
          text-transform: uppercase;
          color: var(--ink-muted);
          &.active { color: var(--ink); font-weight: 600; border-top: 2px solid var(--sienna); margin-top: -1px; }
        }
      }
    }
  `],
})
export class AppComponent {
  auth = inject(AuthService);
  private router = inject(Router);

  mobileDrawerOpen = signal(false);
  userMenuOpen = signal(false);
  currentUrl = signal(this.router.url);

  constructor() {
    this.router.events
      .pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd))
      .subscribe((e) => this.currentUrl.set(e.urlAfterRedirects));
  }

  mobileOpenClose(): void {
    this.mobileDrawerOpen.set(false);
  }

  isEditorRoute = computed(() => this.currentUrl().startsWith('/editor'));

  useWorkspaceShell = computed(() => {
    if (!this.auth.isAuthenticated()) return false;
    const url = this.currentUrl();
    const publicPaths = ['/login', '/register', '/forgot-password', '/editor'];
    if (url === '/' || publicPaths.some((p) => url.startsWith(p))) {
      return false;
    }
    return true;
  });

  pageTitle = computed(() => {
    const url = this.currentUrl();
    if (url.startsWith('/dashboard')) return 'Overview';
    if (url.startsWith('/ai-studio')) return 'AI Design Studio';
    if (url.startsWith('/studio-3d')) return '3D Interior Studio';
    if (url.startsWith('/calculator')) return 'Paint Calculator';
    if (url.startsWith('/projects')) return 'Projects';
    if (url.startsWith('/upload')) return 'Room Visualizer';
    if (url.startsWith('/colors')) return 'Colour Library';
    if (url.startsWith('/compare')) return 'Comparison';
    if (url.startsWith('/profile')) return 'Profile';
    if (url.startsWith('/admin')) return 'Admin Ledger';
    return 'Studio';
  });

  userInitial(): string {
    return (this.auth.currentUser()?.name || 'U').charAt(0).toUpperCase();
  }
}
