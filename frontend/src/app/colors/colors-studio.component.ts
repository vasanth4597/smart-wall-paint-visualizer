import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../core/services/api.service';
import { AuthService } from '../core/services/auth.service';
import { ToastService } from '../core/services/toast.service';
import { PaintColor, WallPattern } from '../core/models/types';

@Component({
  selector: 'app-colors-studio',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="archive-page">
      <header class="archive-head">
        <div>
          <span class="mono-label">Colour &amp; Material Intelligence</span>
          <h1>Colour &amp; Material Library.</h1>
          <p>Browse mineral tones, regional Indian inspiration palettes, and architectural wall finishes.</p>
        </div>

        <div class="hex-specimen">
          <div class="hex-block" [style.background]="customHex"></div>
          <div class="hex-meta">
            <label class="form-label" for="customHex">HEX Lookup</label>
            <input id="customHex" type="text" class="form-control hex-input" [(ngModel)]="customHex" maxlength="7" placeholder="#777B60" />
          </div>
        </div>
      </header>

      <div class="view-tabs">
        <button type="button" [class.active]="mode() === 'colours'" (click)="mode.set('colours')">Colours ({{ filteredColors().length }})</button>
        <button type="button" [class.active]="mode() === 'materials'" (click)="mode.set('materials')">Materials &amp; Finishes ({{ filteredPatterns().length }})</button>
      </div>

      @if (mode() === 'colours') {
        <div class="filter-strip">
          <div class="cat-tabs">
            @for (cat of categories; track cat) {
              <button type="button" [class.active]="activeCategory() === cat" (click)="activeCategory.set(cat)">
                {{ cat }}
              </button>
            }
          </div>
          <input
            type="text"
            class="form-control search-field"
            placeholder="Search name, HEX, shade code, or collection..."
            [(ngModel)]="searchQuery"
          />
        </div>

        <p class="regional-note">
          Regional Indian, Kerala, and Chettinad entries are curated inspiration palettes (sample data), not official manufacturer SKUs.
        </p>

        <div class="fan-grid">
          @for (c of filteredColors(); track c._id) {
            <article class="specimen-card">
              <div class="swatch-tall" [style.background]="c.hexCode">
                @if (c.collectionTag) {
                  <span class="col-pill">{{ c.collectionTag }}</span>
                }
                @if (auth.isAuthenticated()) {
                  <button
                    type="button"
                    class="star-btn"
                    [class.saved]="isFavorite(c._id)"
                    (click)="toggleFavorite(c)"
                    [title]="isFavorite(c._id) ? 'Remove from favourites' : 'Save to favourites'"
                  >
                    {{ isFavorite(c._id) ? '&#9733;' : '&#9734;' }}
                  </button>
                }
              </div>
              <div class="specimen-body">
                <div class="spec-row">
                  <strong>{{ c.name }}</strong>
                  <span class="spec-cat">{{ c.category }}</span>
                </div>
                <div class="spec-codes">
                  <code>{{ c.hexCode }}@if (c.shadeCode) { &middot; {{ c.shadeCode }} }</code>
                  <span>RGB {{ c.rgb.r }},{{ c.rgb.g }},{{ c.rgb.b }}</span>
                </div>
                <p class="spec-desc">{{ c.description }}</p>
                <div class="spec-foot">
                  <span>{{ c.brand }}</span>
                  <span>{{ c.finishes.slice(0, 3).join(' / ') }}</span>
                </div>
              </div>
            </article>
          }
        </div>
      } @else {
        <div class="filter-strip">
          <div class="cat-tabs">
            @for (cat of materialCategories; track cat) {
              <button type="button" [class.active]="activeMatCategory() === cat" (click)="activeMatCategory.set(cat)">
                {{ cat }}
              </button>
            }
          </div>
        </div>

        <div class="fan-grid">
          @for (p of filteredPatterns(); track p._id) {
            <article class="specimen-card">
              <div class="mat-swatch" [style.backgroundImage]="'url(' + api.resolveAssetUrl(p.imageUrl) + ')'"></div>
              <div class="specimen-body">
                <div class="spec-row">
                  <strong>{{ p.name }}</strong>
                  <span class="spec-cat">{{ p.category }}</span>
                </div>
                <p class="spec-desc">{{ p.description }}</p>
                <div class="spec-foot">
                  <span>Finish: {{ p.finishType || 'Matte' }}</span>
                  <span>Scale {{ p.scale }}x</span>
                </div>
              </div>
            </article>
          }
        </div>
      }
    </div>
  `,
  styles: [`
    .archive-page { max-width: 1380px; margin: 0 auto; padding: 36px 28px 84px; }
    .archive-head { display: flex; justify-content: space-between; align-items: flex-end; flex-wrap: wrap; gap: 22px; padding-bottom: 22px; border-bottom: 1px solid var(--charcoal); margin-bottom: 20px; h1 { font-size: clamp(2.1rem, 3.8vw, 3.3rem); margin: 6px 0 8px; } p { margin: 0; color: var(--ink-soft); max-width: 560px; } }
    .hex-specimen { display: flex; align-items: center; gap: 14px; border: 1px solid var(--rule); padding: 10px 14px; background: var(--soft-white); .hex-block { width: 46px; height: 46px; border: 1px solid rgba(36,37,34,0.2); flex-shrink: 0; } .hex-input { width: 128px; padding: 7px 9px; font-size: 0.9rem; } }
    .view-tabs { display: flex; gap: 4px; border-bottom: 1px solid var(--rule); margin-bottom: 16px; button { padding: 10px 18px; background: none; border: none; border-bottom: 2px solid transparent; font-size: 0.78rem; font-weight: 600; letter-spacing: 0.08em; text-transform: uppercase; color: var(--warm-grey); cursor: pointer; &.active { color: var(--charcoal); border-bottom-color: var(--terracotta); } } }
    .filter-strip { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px; padding-bottom: 14px; border-bottom: 1px solid var(--rule); margin-bottom: 16px; }
    .cat-tabs { display: flex; gap: 4px; overflow-x: auto; max-width: 100%; button { padding: 6px 12px; background: transparent; border: 1px solid transparent; font-size: 0.72rem; font-weight: 600; letter-spacing: 0.06em; text-transform: uppercase; color: var(--ink-soft); cursor: pointer; white-space: nowrap; &.active { background: var(--charcoal); color: var(--soft-white); } &:hover:not(.active) { border-color: var(--rule-strong); } } }
    .search-field { width: 290px; }
    .regional-note { margin: 0 0 18px; font-size: 0.78rem; color: var(--warm-grey); }
    .fan-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 18px; }
    .specimen-card { background: var(--soft-white); border: 1px solid var(--rule); transition: var(--transition); &:hover { border-color: var(--charcoal); } }
    .swatch-tall { position: relative; height: 170px; }
    .mat-swatch { height: 170px; background-size: 76px 76px; border-bottom: 1px solid var(--rule); }
    .col-pill { position: absolute; bottom: 8px; left: 8px; padding: 3px 7px; font-size: 0.62rem; font-weight: 600; letter-spacing: 0.06em; text-transform: uppercase; background: rgba(28,29,26,0.72); color: #FAF9F6; }
    .star-btn { position: absolute; top: 10px; right: 10px; width: 30px; height: 30px; border: 1px solid rgba(36,37,34,0.2); background: rgba(250,249,246,0.92); color: var(--ink-soft); font-size: 1rem; cursor: pointer; display: grid; place-items: center; &.saved { color: var(--terracotta); border-color: var(--terracotta); } }
    .specimen-body { padding: 14px; }
    .spec-row { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; margin-bottom: 6px; strong { font-size: 0.94rem; } }
    .spec-cat { font-size: 0.68rem; font-weight: 600; letter-spacing: 0.06em; text-transform: uppercase; color: var(--warm-grey); white-space: nowrap; }
    .spec-codes { display: flex; justify-content: space-between; font-size: 0.72rem; color: var(--ink-soft); margin-bottom: 8px; }
    .spec-desc { font-size: 0.82rem; color: var(--ink-soft); margin: 0 0 10px; min-height: 36px; }
    .spec-foot { border-top: 1px solid var(--rule); padding-top: 8px; display: flex; justify-content: space-between; font-size: 0.7rem; color: var(--warm-grey); gap: 8px; }
    @media (max-width: 1120px) { .fan-grid { grid-template-columns: repeat(3, 1fr); } }
    @media (max-width: 768px) { .archive-page { padding: 22px 16px 86px; } .fan-grid { grid-template-columns: repeat(2, 1fr); gap: 12px; } .search-field { width: 100%; } .swatch-tall, .mat-swatch { height: 126px; } }
  `],
})
export class ColorsStudioComponent implements OnInit {
  api = inject(ApiService);
  auth = inject(AuthService);
  private toast = inject(ToastService);

  mode = signal<'colours' | 'materials'>('colours');
  colors = signal<PaintColor[]>([]);
  patterns = signal<WallPattern[]>([]);
  activeCategory = signal('All');
  activeMatCategory = signal('All');
  searchQuery = '';
  customHex = '#777B60';

  categories = [
    'All',
    'Neutral',
    'Warm',
    'Cool',
    'Pastel',
    'Accent',
    'Earth & Nature',
    'Modern Minimalism',
    'Coastal Serenity',
    'Contemporary Luxury',
    'Dark & Dramatic',
    'Traditional Indian',
  ];
  materialCategories = ['All', 'Textured', 'Concrete', 'Wood', 'Stone', 'Metallic', 'Minimalist', 'Geometric', 'Floral'];

  filteredColors = computed(() => {
    const cat = this.activeCategory();
    const q = this.searchQuery.trim().toLowerCase();
    return this.colors().filter((c) => {
      const catOk = cat === 'All' || c.category === cat;
      const qOk =
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.hexCode.toLowerCase().includes(q) ||
        (c.shadeCode || '').toLowerCase().includes(q) ||
        (c.collectionTag || '').toLowerCase().includes(q) ||
        c.brand.toLowerCase().includes(q);
      return catOk && qOk;
    });
  });

  filteredPatterns = computed(() => {
    const cat = this.activeMatCategory();
    return this.patterns().filter((p) => cat === 'All' || p.category === cat);
  });

  ngOnInit(): void {
    this.api.getColors().subscribe({ next: (res) => this.colors.set(res.data.colors) });
    this.api.getPatterns().subscribe({ next: (res) => this.patterns.set(res.data.patterns) });
  }

  isFavorite(colorId: string): boolean {
    const favs = this.auth.currentUser()?.favorites || [];
    return favs.some((f) => (typeof f === 'string' ? f === colorId : f._id === colorId));
  }

  toggleFavorite(color: PaintColor): void {
    this.auth.updateProfile({ favoriteColorId: color._id }).subscribe({
      next: () => this.toast.success(`Updated favourite: ${color.name}`),
      error: () => this.toast.error('Please sign in to save favourites.'),
    });
  }
}
