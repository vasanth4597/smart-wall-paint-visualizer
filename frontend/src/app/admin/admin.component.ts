import { AfterViewInit, Component, ElementRef, OnInit, ViewChild, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Chart, registerables } from 'chart.js';
import { ApiService } from '../core/services/api.service';
import { ToastService } from '../core/services/toast.service';
import { ActivityLog, PaintColor, User, WallPattern } from '../core/models/types';

Chart.register(...registerables);

@Component({
  selector: 'app-admin',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="admin-page">
      <header class="admin-head">
        <span class="mono-label">System Administration</span>
        <h1>Control Ledger.</h1>
        <p>Live metrics, registered accounts, pigment archive, and texture library.</p>
      </header>

      <section class="kpi-row">
        <div class="kpi"><span class="mono-label">Users</span><strong>{{ stats().totalUsers }}</strong></div>
        <div class="kpi"><span class="mono-label">Active</span><strong>{{ stats().activeUsers || stats().totalUsers }}</strong></div>
        <div class="kpi"><span class="mono-label">Uploads</span><strong>{{ stats().totalUploadedImages }}</strong></div>
        <div class="kpi"><span class="mono-label">Projects</span><strong>{{ stats().totalProjects }}</strong></div>
        <div class="kpi"><span class="mono-label">Colours</span><strong>{{ stats().activeColors }}</strong></div>
        <div class="kpi"><span class="mono-label">Materials</span><strong>{{ stats().totalPatterns }}</strong></div>
        <div class="kpi"><span class="mono-label">AI Sessions</span><strong>{{ stats().aiUsageCount || 0 }}</strong></div>
      </section>

      <div class="tabs-bar">
        <button type="button" [class.active]="tab() === 'overview'" (click)="tab.set('overview')">Analytics</button>
        <button type="button" [class.active]="tab() === 'users'" (click)="tab.set('users')">Users ({{ users().length }})</button>
        <button type="button" [class.active]="tab() === 'colors'" (click)="tab.set('colors')">Colours ({{ colors().length }})</button>
        <button type="button" [class.active]="tab() === 'patterns'" (click)="tab.set('patterns')">Patterns ({{ patterns().length }})</button>
      </div>

      @if (tab() === 'overview') {
        <div class="charts-grid">
          <div class="card panel">
            <span class="mono-label">Pigments by Category</span>
            <canvas #colorChart></canvas>
          </div>
          <div class="card panel">
            <span class="mono-label">Materials &amp; Patterns</span>
            <canvas #patternChart></canvas>
          </div>
        </div>

        <div class="charts-grid">
          <div class="card panel">
            <span class="mono-label">Popular Colours (Projects)</span>
            @if (popularColors().length === 0) {
              <p style="color:var(--warm-grey);font-size:0.88rem;margin:0">No colour usage recorded yet.</p>
            } @else {
              <div class="act-list">
                @for (pc of popularColors(); track pc._id) {
                  <div class="act-row">
                    <span class="swatch-sq" [style.background]="pc.hexCode"></span>
                    <span class="act-desc"><strong>{{ pc._id }}</strong> ({{ pc.hexCode }})</span>
                    <small>{{ pc.count }} uses</small>
                  </div>
                }
              </div>
            }
          </div>
          <div class="card panel">
            <span class="mono-label">Room Types &amp; Finishes</span>
            <div class="act-list">
              @for (rt of popularRoomTypes(); track rt._id) {
                <div class="act-row"><span class="badge">{{ rt._id }}</span><span class="act-desc">Room projects</span><small>{{ rt.count }}</small></div>
              }
              @for (fn of popularFinishes(); track fn._id) {
                <div class="act-row"><span class="badge badge-sage">{{ fn._id }}</span><span class="act-desc">Finish selected</span><small>{{ fn.count }}</small></div>
              }
            </div>
          </div>
        </div>

        <div class="card panel">
          <span class="mono-label">Recent Activity Ledger</span>
          <div class="act-list">
            @for (a of activities(); track a._id) {
              <div class="act-row">
                <span class="badge">{{ a.activityType }}</span>
                <span class="act-desc">{{ a.description }}</span>
                <small>{{ a.timestamp | date:'short' }}</small>
              </div>
            }
          </div>
        </div>
      }

      @if (tab() === 'users') {
        <div class="card panel">
          <div class="bar-head">
            <span class="mono-label">Registered Accounts</span>
            <input type="text" class="form-control search-sm" placeholder="Search users..." [(ngModel)]="userSearch" (ngModelChange)="loadUsers()" />
          </div>
          <div class="table-wrap">
            <table>
              <thead>
                <tr><th>Name</th><th>Email</th><th>Role</th><th>Projects</th><th>Status</th><th>Action</th></tr>
              </thead>
              <tbody>
                @for (u of users(); track u._id) {
                  <tr>
                    <td><strong>{{ u.name }}</strong></td>
                    <td>{{ u.email }}</td>
                    <td><span class="badge">{{ u.role }}</span></td>
                    <td>{{ u.projectCount || 0 }}</td>
                    <td><span class="badge" [class.badge-sage]="u.isActive">{{ u.isActive ? 'Active' : 'Inactive' }}</span></td>
                    <td>
                      @if (u.role !== 'admin') {
                        <button type="button" class="btn btn-secondary btn-sm" (click)="toggleUser(u)">
                          {{ u.isActive ? 'Deactivate' : 'Activate' }}
                        </button>
                      }
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      }

      @if (tab() === 'colors') {
        <div class="card panel">
          <span class="mono-label">Add New Pigment</span>
          <div class="inline-form">
            <input type="text" class="form-control" placeholder="Colour Name" [(ngModel)]="newColor.name" />
            <input type="text" class="form-control" placeholder="#RRGGBB" [(ngModel)]="newColor.hexCode" />
            <select class="form-control" [(ngModel)]="newColor.category">
              <option value="Neutral">Neutral</option>
              <option value="Warm">Warm</option>
              <option value="Cool">Cool</option>
              <option value="Pastel">Pastel</option>
              <option value="Accent">Accent</option>
              <option value="Earth & Nature">Earth &amp; Nature</option>
              <option value="Modern Minimalism">Modern Minimalism</option>
              <option value="Coastal Serenity">Coastal Serenity</option>
              <option value="Contemporary Luxury">Contemporary Luxury</option>
              <option value="Dark & Dramatic">Dark &amp; Dramatic</option>
              <option value="Traditional Indian">Traditional Indian</option>
            </select>
            <input type="text" class="form-control" placeholder="Sample Brand" [(ngModel)]="newColor.brand" />
            <button type="button" class="btn btn-primary btn-sm" (click)="addColor()">Add</button>
          </div>
          <div class="table-wrap">
            <table>
              <thead><tr><th>Swatch</th><th>Name</th><th>HEX</th><th>Category</th><th>Status</th><th>Actions</th></tr></thead>
              <tbody>
                @for (c of colors(); track c._id) {
                  <tr>
                    <td><span class="swatch-sq" [style.background]="c.hexCode"></span></td>
                    <td><strong>{{ c.name }}</strong></td>
                    <td><code>{{ c.hexCode }}</code></td>
                    <td>{{ c.category }}</td>
                    <td><span class="badge" [class.badge-sage]="c.isActive">{{ c.isActive ? 'Active' : 'Hidden' }}</span></td>
                    <td class="btn-group">
                      <button type="button" class="btn btn-secondary btn-sm" (click)="toggleColorActive(c)">{{ c.isActive ? 'Hide' : 'Show' }}</button>
                      <button type="button" class="btn btn-danger btn-sm" (click)="removeColor(c._id)">Delete</button>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      }

      @if (tab() === 'patterns') {
        <div class="card panel">
          <span class="mono-label">Add Wall Texture / Pattern</span>
          <div class="inline-form">
            <input type="text" class="form-control" placeholder="Pattern Name" [(ngModel)]="newPattern.name" />
            <select class="form-control" [(ngModel)]="newPattern.category">
              <option value="Geometric">Geometric</option>
              <option value="Floral">Floral</option>
              <option value="Minimalist">Minimalist</option>
              <option value="Textured">Textured</option>
              <option value="Concrete">Concrete</option>
              <option value="Wood">Wood</option>
              <option value="Stone">Stone</option>
              <option value="Metallic">Metallic</option>
              <option value="Decorative">Decorative</option>
            </select>
            <input type="text" class="form-control" placeholder="Texture Image URL" [(ngModel)]="newPattern.imageUrl" />
            <button type="button" class="btn btn-primary btn-sm" (click)="addPattern()">Add</button>
          </div>
          <div class="table-wrap">
            <table>
              <thead><tr><th>Preview</th><th>Name</th><th>Category</th><th>Actions</th></tr></thead>
              <tbody>
                @for (p of patterns(); track p._id) {
                  <tr>
                    <td><div class="pat-sq" [style.backgroundImage]="'url(' + api.resolveAssetUrl(p.imageUrl) + ')'"></div></td>
                    <td><strong>{{ p.name }}</strong></td>
                    <td>{{ p.category }}</td>
                    <td><button type="button" class="btn btn-danger btn-sm" (click)="removePattern(p._id)">Delete</button></td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      }
    </div>
  `,
  styles: [`
    .admin-page { max-width: 1320px; margin: 0 auto; padding: 38px 32px 80px; }
    .admin-head { padding-bottom: 22px; border-bottom: 1px solid var(--ink); margin-bottom: 0; h1 { font-size: clamp(2.1rem, 3.8vw, 3.2rem); margin: 6px 0 6px; } p { margin: 0; color: var(--ink-soft); } }
    .kpi-row { display: grid; grid-template-columns: repeat(7, 1fr); border-bottom: 1px solid var(--rule); margin-bottom: 28px; }
    .kpi { padding: 18px 16px 18px 0; border-right: 1px solid var(--rule); padding-left: 16px; &:first-child { padding-left: 0; } &:last-child { border-right: none; } strong { display: block; font-family: var(--font-serif); font-size: 2rem; font-weight: 500; margin-top: 4px; } }
    .tabs-bar { display: flex; gap: 4px; overflow-x: auto; border-bottom: 1px solid var(--rule); margin-bottom: 24px; button { padding: 11px 20px; background: transparent; border: none; border-bottom: 2px solid transparent; font-family: var(--font-mono); font-size: 0.8rem; letter-spacing: 0.07em; text-transform: uppercase; color: var(--ink-soft); cursor: pointer; white-space: nowrap; &.active { color: var(--ink); border-bottom-color: var(--ink); font-weight: 600; } } }
    .charts-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-bottom: 20px; }
    .panel { padding: 24px; .mono-label { display: block; margin-bottom: 14px; } }
    .act-list { display: flex; flex-direction: column; }
    .act-row { display: flex; align-items: center; gap: 12px; padding: 11px 0; border-bottom: 1px solid var(--rule); .act-desc { flex: 1; font-size: 0.96rem; } small { font-family: var(--font-mono); font-size: 0.76rem; color: var(--ink-muted); } }
    .bar-head { display: flex; justify-content: space-between; align-items: center; gap: 12px; margin-bottom: 16px; .search-sm { max-width: 240px; } }
    .inline-form { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 10px; margin-bottom: 20px; }
    .table-wrap { overflow-x: auto; }
    table { width: 100%; border-collapse: collapse; font-size: 0.96rem; th, td { padding: 12px 10px; text-align: left; border-bottom: 1px solid var(--rule); } th { font-family: var(--font-mono); font-size: 0.75rem; letter-spacing: 0.08em; text-transform: uppercase; color: var(--ink-muted); } }
    .swatch-sq { display: inline-block; width: 26px; height: 26px; border: 1px solid rgba(26,25,22,0.2); }
    .pat-sq { width: 34px; height: 34px; background-size: 24px 24px; border: 1px solid var(--rule); }
    .btn-group { display: flex; gap: 6px; }
    @media (max-width: 960px) { .admin-page { padding: 24px 18px 80px; } .kpi-row { grid-template-columns: repeat(2, 1fr); } .kpi { padding-left: 0; border-right: none; border-bottom: 1px solid var(--rule); } .charts-grid { grid-template-columns: 1fr; } }
    @media (max-width: 640px) { .bar-head { flex-direction: column; align-items: stretch; .search-sm { max-width: none; } } .act-row { flex-direction: column; align-items: flex-start; gap: 6px; } }
  `],
})
export class AdminComponent implements OnInit, AfterViewInit {
  @ViewChild('colorChart') colorChartRef?: ElementRef<HTMLCanvasElement>;
  @ViewChild('patternChart') patternChartRef?: ElementRef<HTMLCanvasElement>;

  api = inject(ApiService);
  private toast = inject(ToastService);

  tab = signal<'overview' | 'users' | 'colors' | 'patterns'>('overview');
  stats = signal<{ totalUsers: number; activeUsers?: number; totalUploadedImages: number; totalProjects: number; activeColors: number; totalPatterns: number; aiUsageCount?: number }>({ totalUsers: 0, activeUsers: 0, totalUploadedImages: 0, totalProjects: 0, activeColors: 0, totalPatterns: 0, aiUsageCount: 0 });
  popularColors = signal<{ _id: string; hexCode: string; count: number }[]>([]);
  popularRoomTypes = signal<{ _id: string; count: number }[]>([]);
  popularFinishes = signal<{ _id: string; count: number }[]>([]);
  activities = signal<ActivityLog[]>([]);
  users = signal<User[]>([]);
  colors = signal<PaintColor[]>([]);
  patterns = signal<WallPattern[]>([]);
  userSearch = '';

  newColor: Partial<PaintColor> = { name: '', hexCode: '#496357', category: 'Cool', brand: 'Atelier Pigments (Sample)' };
  newPattern: Partial<WallPattern> = { name: '', category: 'Geometric', imageUrl: '' };

  private charts: Chart[] = [];

  ngOnInit(): void {
    this.loadDashboard();
    this.loadUsers();
    this.loadColors();
    this.loadPatterns();
  }

  ngAfterViewInit(): void {
    this.loadAnalytics();
  }

  loadDashboard(): void {
    this.api.getAdminDashboard().subscribe({
      next: (res) => {
        this.stats.set(res.data.stats);
        this.activities.set(res.data.recentActivities);
      },
    });
  }

  loadUsers(): void {
    this.api.getAdminUsers(this.userSearch).subscribe({ next: (res) => this.users.set(res.data.users) });
  }

  loadColors(): void {
    this.api.getColors({ includeInactive: true }).subscribe({ next: (res) => this.colors.set(res.data.colors) });
  }

  loadPatterns(): void {
    this.api.getPatterns({ includeInactive: true }).subscribe({ next: (res) => this.patterns.set(res.data.patterns) });
  }

  loadAnalytics(): void {
    this.api.getAdminAnalytics().subscribe({
      next: (res) => {
        this.charts.forEach((c) => c.destroy());
        this.charts = [];

        if (this.colorChartRef) {
          this.charts.push(
            new Chart(this.colorChartRef.nativeElement, {
              type: 'doughnut',
              data: {
                labels: res.data.colorsByCategory.map((c) => c._id),
                datasets: [{ data: res.data.colorsByCategory.map((c) => c.count), backgroundColor: ['#242522', '#B86F50', '#777B60', '#C5AD8D', '#77746E', '#9B583B', '#5D6149', '#E7E0D5'] }],
              },
            })
          );
        }

        if (this.patternChartRef) {
          this.charts.push(
            new Chart(this.patternChartRef.nativeElement, {
              type: 'bar',
              data: {
                labels: res.data.patternsByCategory.map((p) => p._id),
                datasets: [{ label: 'Materials', data: res.data.patternsByCategory.map((p) => p.count), backgroundColor: '#242522', borderRadius: 0 }],
              },
            })
          );
        }

        this.popularColors.set(res.data.popularColors || []);
        this.popularRoomTypes.set(res.data.popularRoomTypes || []);
        this.popularFinishes.set(res.data.popularFinishes || []);
      },
    });
  }

  toggleUser(u: User): void {
    this.api.toggleUserStatus(u._id || u.id, !u.isActive).subscribe({
      next: () => {
        this.toast.success(`Updated ${u.name}'s status.`);
        this.loadUsers();
      },
    });
  }

  addColor(): void {
    if (!this.newColor.name || !this.newColor.hexCode) return;
    this.api.createColor(this.newColor).subscribe({
      next: () => {
        this.toast.success('Colour added.');
        this.newColor.name = '';
        this.loadColors();
        this.loadDashboard();
      },
      error: (err) => this.toast.error(err.error?.message || 'Failed to add colour.'),
    });
  }

  toggleColorActive(c: PaintColor): void {
    this.api.updateColor(c._id, { isActive: !c.isActive }).subscribe({
      next: () => {
        this.toast.success('Colour updated.');
        this.loadColors();
        this.loadDashboard();
      },
    });
  }

  removeColor(id: string): void {
    this.api.deleteColor(id).subscribe({
      next: () => {
        this.toast.success('Colour deleted.');
        this.loadColors();
        this.loadDashboard();
      },
    });
  }

  addPattern(): void {
    if (!this.newPattern.name || !this.newPattern.imageUrl) return;
    this.api.createPattern(this.newPattern).subscribe({
      next: () => {
        this.toast.success('Pattern added.');
        this.newPattern.name = '';
        this.newPattern.imageUrl = '';
        this.loadPatterns();
        this.loadDashboard();
      },
      error: (err) => this.toast.error(err.error?.message || 'Failed to add pattern.'),
    });
  }

  removePattern(id: string): void {
    this.api.deletePattern(id).subscribe({
      next: () => {
        this.toast.success('Pattern deleted.');
        this.loadPatterns();
        this.loadDashboard();
      },
    });
  }
}
