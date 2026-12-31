import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../core/services/auth.service';
import { ApiService } from '../core/services/api.service';
import { PaintColor, Project } from '../core/models/types';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <div class="ledger-page">

      <header class="ledger-head">
        <div>
          <span class="mono-label">Studio Overview</span>
          <h1>Welcome, {{ auth.currentUser()?.name }}.</h1>
        </div>
        <a routerLink="/upload" class="btn btn-primary">+ Upload Room Photo</a>
      </header>

      <section class="kpi-strip">
        <div class="kpi-cell">
          <span class="mono-label">Projects</span>
          <strong>{{ projects().length }}</strong>
        </div>
        <div class="kpi-cell">
          <span class="mono-label">Exported Designs</span>
          <strong>{{ exportedCount() }}</strong>
        </div>
        <div class="kpi-cell">
          <span class="mono-label">Starred Shades</span>
          <strong>{{ displayColors().length }}</strong>
        </div>
        <div class="kpi-cell">
          <span class="mono-label">Workspace</span>
          <strong>Active</strong>
        </div>
      </section>

      <div class="index-bar">
        <span class="mono-label">Recent Room Archive</span>
        <div class="controls-row">
          <input
            type="text"
            class="form-control search-field"
            placeholder="Filter projects..."
            [(ngModel)]="searchTerm"
            (ngModelChange)="loadProjects()"
          />
          <select class="form-control sort-field" [(ngModel)]="sortBy" (ngModelChange)="loadProjects()">
            <option value="newest">Newest</option>
            <option value="oldest">Oldest</option>
            <option value="name_asc">A &ndash; Z</option>
          </select>
        </div>
      </div>

      @if (loading()) {
        <div class="archive-grid">
          <div class="skeleton sk-plate"></div>
          <div class="skeleton sk-plate"></div>
          <div class="skeleton sk-plate"></div>
        </div>
      } @else if (projects().length === 0) {
        <div class="empty-ledger">
          <h2>No Room Projects Yet.</h2>
          <p>Upload an interior photograph to trace walls, test dual-tone pigments, and save high-resolution exports.</p>
          <a routerLink="/upload" class="btn btn-primary">Upload First Room</a>
        </div>
      } @else {
        <div class="archive-grid">
          @for (proj of projects().slice(0, 6); track proj._id) {
            <article class="card card-hover room-plate">
              <div class="plate-media">
                <img
                  [src]="api.resolveAssetUrl(proj.finalImageUrl || proj.originalImageUrl)"
                  [alt]="proj.projectName"
                />
                @if (proj.selectedColors.length) {
                  <span class="color-sq" [style.background]="proj.selectedColors[0].hexCode"></span>
                }
              </div>
              <div class="plate-body">
                <h3>{{ proj.projectName }}</h3>
                <span class="mono-label">Updated {{ proj.updatedAt | date:'mediumDate' }}</span>
                <div class="plate-actions">
                  <a [routerLink]="['/editor', proj._id]" class="btn btn-primary btn-sm">Open Studio</a>
                  <a [routerLink]="['/compare', proj._id]" class="btn btn-secondary btn-sm">Compare</a>
                </div>
              </div>
            </article>
          }
        </div>
      }

      <section class="shades-ledger">
        <div class="index-bar">
          <span class="mono-label">Saved &amp; Recent Pigments</span>
          <a routerLink="/colors" class="text-link">View All 50+ &rarr;</a>
        </div>
        @if (displayColors().length === 0) {
          <p class="muted-line">Star shades in the Colour Collection or paint a wall to index them here.</p>
        } @else {
          <div class="swatch-ledger-grid">
            @for (c of displayColors(); track c.hexCode) {
              <div class="sw-cell">
                <span class="sw-chip" [style.background]="c.hexCode"></span>
                <div>
                  <strong>{{ c.name }}</strong>
                  <small>{{ c.hexCode }}</small>
                </div>
              </div>
            }
          </div>
        }
      </section>
    </div>
  `,
  styles: [`
    .ledger-page { max-width: 1240px; margin: 0 auto; padding: 38px 32px 72px; }
    .ledger-head {
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      flex-wrap: wrap;
      gap: 20px;
      padding-bottom: 24px;
      border-bottom: 1px solid var(--ink);
      h1 { font-size: clamp(2.1rem, 3.8vw, 3.2rem); margin: 6px 0 0; }
    }
    .kpi-strip {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      border-bottom: 1px solid var(--rule);
      margin-bottom: 36px;
    }
    .kpi-cell {
      padding: 20px 18px 20px 0;
      border-right: 1px solid var(--rule);
      padding-left: 18px;
      &:first-child { padding-left: 0; }
      &:last-child { border-right: none; }
      strong { display: block; font-family: var(--font-serif); font-size: 2.2rem; font-weight: 500; margin-top: 4px; color: var(--ink); }
    }
    .index-bar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 14px;
      padding-bottom: 14px;
      border-bottom: 1px solid var(--rule);
      margin-bottom: 24px;
    }
    .controls-row { display: flex; gap: 10px; .search-field { width: 220px; } .sort-field { width: 130px; } }
    .archive-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 22px; margin-bottom: 48px; }
    .sk-plate { height: 280px; }
    .room-plate { overflow: hidden; }
    .plate-media {
      position: relative;
      height: 190px;
      background: var(--stone);
      overflow: hidden;
      img { width: 100%; height: 100%; object-fit: cover; display: block; }
      .color-sq { position: absolute; bottom: 10px; right: 10px; width: 22px; height: 22px; border: 1.5px solid #FAF8F3; }
    }
    .plate-body {
      padding: 16px;
      h3 { font-size: 1.35rem; margin: 0 0 4px; }
      .mono-label { display: block; font-size: 0.74rem; margin-bottom: 14px; }
    }
    .plate-actions { display: flex; gap: 8px; }
    .empty-ledger {
      padding: 64px 24px;
      border: 1px dashed var(--rule-strong);
      text-align: center;
      margin-bottom: 48px;
      h2 { font-size: 2rem; margin-bottom: 8px; }
      p { color: var(--ink-soft); max-width: 440px; margin: 0 auto 22px; }
    }
    .text-link { font-family: var(--font-mono); font-size: 0.7rem; letter-spacing: 0.08em; text-transform: uppercase; text-decoration: underline; text-underline-offset: 4px; }
    .muted-line { color: var(--ink-muted); font-size: 0.9rem; }
    .swatch-ledger-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; }
    .sw-cell {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 10px;
      border: 1px solid var(--rule);
      background: var(--paper-bright);
      .sw-chip { width: 32px; height: 32px; border: 1px solid rgba(26,25,22,0.18); flex-shrink: 0; }
      strong { display: block; font-size: 0.86rem; }
      small { font-family: var(--font-mono); font-size: 0.76rem; color: var(--ink-muted); }
    }
    @media (max-width: 960px) {
      .ledger-page { padding: 24px 18px 80px; }
      .kpi-strip { grid-template-columns: repeat(2, 1fr); }
      .kpi-cell { padding-left: 0; border-right: none; border-bottom: 1px solid var(--rule); }
      .archive-grid { grid-template-columns: 1fr; }
      .swatch-ledger-grid { grid-template-columns: 1fr 1fr; }
    }
    @media (max-width: 560px) {
      .controls-row { width: 100%; flex-direction: column; .search-field, .sort-field { width: 100%; } }
      .swatch-ledger-grid { grid-template-columns: 1fr; }
    }
  `],
})
export class DashboardComponent implements OnInit {
  auth = inject(AuthService);
  api = inject(ApiService);

  projects = signal<Project[]>([]);
  loading = signal(true);
  searchTerm = '';
  sortBy = 'newest';

  exportedCount = computed(() => this.projects().filter((p) => !!p.finalImageUrl).length);

  displayColors = computed<{ name: string; hexCode: string }[]>(() => {
    const favs = (this.auth.currentUser()?.favorites || []).filter(
      (f): f is PaintColor => typeof f === 'object' && f !== null && 'hexCode' in f
    );
    const fromProjects = this.projects()
      .flatMap((p) => p.selectedColors || [])
      .map((c) => ({ name: c.name, hexCode: c.hexCode }));

    const merged = [...favs.map((f) => ({ name: f.name, hexCode: f.hexCode })), ...fromProjects];
    const seen = new Set<string>();
    return merged.filter((c) => {
      if (seen.has(c.hexCode)) return false;
      seen.add(c.hexCode);
      return true;
    }).slice(0, 6);
  });

  ngOnInit(): void {
    this.auth.fetchProfile().subscribe({ error: () => {} });
    this.loadProjects();
  }

  loadProjects(): void {
    this.loading.set(true);
    this.api.getProjects({ search: this.searchTerm, sort: this.sortBy, limit: 12 }).subscribe({
      next: (res) => {
        this.projects.set(res.data.projects);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }
}
