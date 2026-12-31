import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BrandLogoComponent } from '../brand-logo/brand-logo.component';

@Component({
  selector: 'app-footer',
  standalone: true,
  imports: [RouterLink, BrandLogoComponent],
  template: `
    <footer class="monograph-footer">
      <div class="container">
        <div class="footer-top">
          <div class="footer-statement">
            <div class="footer-brand-row">
              <app-brand-logo [size]="44" [lockup]="true" variant="light" />
            </div>
            <p class="footer-big">Spaces Begin With Colour.</p>
          </div>
          <a routerLink="/upload" class="footer-cta">Open Paint Studio &rarr;</a>
        </div>

        <div class="footer-grid">
          <div class="col-note">
            <p>
              An architectural wall visualization studio for testing mineral pigments, dual-tone
              walls, and lighting shifts on your own room photographs before painting.
            </p>
            <small>
              Digital colour previews are approximate. Real-world results vary with lighting,
              substrate texture, sheen, and screen calibration.
            </small>
          </div>

          <div class="col-links">
            <span class="mono-tag">Index</span>
            <a routerLink="/colors">Pigment Collection</a>
            <a routerLink="/upload">Room Upload</a>
            <a routerLink="/projects">My Designs</a>
            <a routerLink="/dashboard">Studio Ledger</a>
          </div>

          <div class="col-links">
            <span class="mono-tag">Account</span>
            <a routerLink="/login">Sign In</a>
            <a routerLink="/register">Create Account</a>
            <a routerLink="/profile">Preferences</a>
          </div>
        </div>

        <div class="footer-bottom">
          <span>&copy; 2026 SMART WALL Studio</span>
          <span>Architectural Colour Visualization</span>
        </div>
      </div>
    </footer>
  `,
  styles: [`
    .monograph-footer {
      background: var(--espresso);
      color: var(--paper-bright);
      padding: 72px 0 36px;
    }
    .footer-top {
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      flex-wrap: wrap;
      gap: 24px;
      padding-bottom: 44px;
      border-bottom: 1px solid var(--rule-light);
      margin-bottom: 44px;
    }
    .footer-brand-row {
      display: flex;
      align-items: center;
      gap: 12px;
      margin-bottom: 16px;
      .mono-tag { margin-bottom: 0; }
    }
    .mono-tag {
      display: block;
      font-family: var(--font-mono);
      font-size: 0.76rem;
      letter-spacing: 0.12em;
      text-transform: uppercase;
      color: rgba(250, 248, 243, 0.54);
      margin-bottom: 12px;
    }
    .footer-big {
      font-family: var(--font-serif);
      font-size: clamp(2.2rem, 4.4vw, 3.8rem);
      line-height: 1.04;
      margin: 0;
      color: var(--paper-bright);
    }
    .footer-cta {
      font-family: var(--font-mono);
      font-size: 0.82rem;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      padding: 14px 24px;
      border: 1px solid rgba(250, 248, 243, 0.45);
      color: var(--paper-bright);
      transition: var(--transition);
      &:hover { background: var(--paper-bright); color: var(--espresso); }
    }
    .footer-grid {
      display: grid;
      grid-template-columns: 1.8fr 1fr 1fr;
      gap: 48px;
      margin-bottom: 48px;
    }
    .col-note {
      p { margin: 0 0 14px; font-size: 1rem; color: rgba(250, 248, 243, 0.82); max-width: 440px; }
      small { font-size: 0.86rem; color: rgba(250, 248, 243, 0.54); display: block; max-width: 440px; }
    }
    .col-links {
      display: flex;
      flex-direction: column;
      gap: 10px;
      a {
        font-size: 1rem;
        color: rgba(250, 248, 243, 0.8);
        transition: var(--transition);
        &:hover { color: var(--paper-bright); }
      }
    }
    .footer-bottom {
      display: flex;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 12px;
      padding-top: 22px;
      border-top: 1px solid var(--rule-light);
      font-family: var(--font-mono);
      font-size: 0.76rem;
      letter-spacing: 0.1em;
      text-transform: uppercase;
      color: rgba(250, 248, 243, 0.46);
    }
    @media (max-width: 768px) {
      .monograph-footer { padding: 48px 0 90px; }
      .footer-grid { grid-template-columns: 1fr; gap: 32px; }
    }
  `],
})
export class FooterComponent {}
