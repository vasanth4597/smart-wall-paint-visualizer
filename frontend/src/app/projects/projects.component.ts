import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiService } from '../core/services/api.service';
import { PdfReportService } from '../core/services/pdf-report.service';
import { ToastService } from '../core/services/toast.service';
import { Project } from '../core/models/types';

@Component({
  selector: 'app-projects',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <div class="archive-page">
      <header class="archive-head">
        <div>
          <span class="mono-label">Saved Studio Archive</span>
          <h1>My Design Projects.</h1>
        </div>
        <div class="head-actions">
          <a routerLink="/calculator" class="btn btn-secondary btn-sm">Paint Calculator</a>
          <a routerLink="/upload" class="btn btn-primary btn-sm">+ Upload Room</a>
        </div>
      </header>

      <div class="toolbar-row">
        <input type="text" class="form-control search-field" placeholder="Search saved projects..." [(ngModel)]="search" (ngModelChange)="load()" />
        <select class="form-control sort-field" [(ngModel)]="sort" (ngModelChange)="load()">
          <option value="newest">Newest</option>
          <option value="oldest">Oldest</option>
          <option value="name_asc">Name (A-Z)</option>
          <option value="name_desc">Name (Z-A)</option>
        </select>
      </div>

      @if (loading()) {
        <div class="grid">
          <div class="skeleton sk"></div>
          <div class="skeleton sk"></div>
          <div class="skeleton sk"></div>
        </div>
      } @else if (projects().length === 0) {
        <div class="empty-box">
          <h2>Archive Empty.</h2>
          <p>Upload a room photograph to begin outlining walls and testing mineral finishes.</p>
          <a routerLink="/upload" class="btn btn-primary">Upload First Room</a>
        </div>
      } @else {
        <div class="grid">
          @for (p of projects(); track p._id) {
            <article class="card card-hover proj-card">
              <div class="thumb">
                <img [src]="api.resolveAssetUrl(p.finalImageUrl || p.originalImageUrl)" [alt]="p.projectName" />
                <span class="room-tag">{{ p.roomType || 'Living Room' }}</span>
                @if (p.selectedColors.length) {
                  <span class="color-sq" [style.background]="p.selectedColors[0].hexCode"></span>
                }
              </div>
              <div class="body">
                <h3>{{ p.projectName }}</h3>
                <span class="mono-label">
                  {{ p.updatedAt | date:'mediumDate' }}
                  @if (p.versions?.length) { &middot; {{ p.versions!.length }} Versions }
                  @if (p.moodboards?.length) { &middot; {{ p.moodboards!.length }} Moodboards }
                </span>
                <div class="actions">
                  <a [routerLink]="['/editor', p._id]" class="btn btn-primary btn-sm">Edit</a>
                  <a [routerLink]="['/compare', p._id]" class="btn btn-secondary btn-sm">Compare</a>
                  <button type="button" class="btn btn-ghost btn-sm" (click)="openHistory(p)">Versions</button>
                  <button type="button" class="btn btn-ghost btn-sm" (click)="openDetails(p)">Details</button>
                  <button type="button" class="btn btn-ghost btn-sm" (click)="exportPdf(p)">PDF Report</button>
                  <button type="button" class="btn btn-ghost btn-sm" (click)="duplicate(p)">Duplicate</button>
                  <button type="button" class="btn btn-danger btn-sm" (click)="confirmDelete.set(p)">Delete</button>
                </div>
              </div>
            </article>
          }
        </div>
      }

      @if (editing(); as proj) {
        <div class="modal-backdrop" (click)="editing.set(null)">
          <div class="modal-panel" (click)="$event.stopPropagation()">
            <span class="mono-label">Project Details</span>
            <h3 style="margin:6px 0 18px;font-size:1.8rem">Update Metadata</h3>
            <div class="form-group">
              <label class="form-label">Project Name</label>
              <input type="text" class="form-control" [(ngModel)]="editName" />
            </div>
            <div class="form-group">
              <label class="form-label">Room Type</label>
              <select class="form-control" [(ngModel)]="editRoomType">
                <option>Living Room</option><option>Bedroom</option><option>Kitchen</option><option>Dining Room</option><option>Study Room</option><option>Office</option><option>Hallway</option>
              </select>
            </div>
            <div class="form-group">
              <label class="form-label">Design Notes</label>
              <textarea rows="3" class="form-control" [(ngModel)]="editNotes" placeholder="Lighting observations, paint undertones, client feedback..."></textarea>
            </div>
            <div class="modal-actions">
              <button type="button" class="btn btn-secondary btn-sm" (click)="editing.set(null)">Cancel</button>
              <button type="button" class="btn btn-primary btn-sm" (click)="saveDetails(proj)">Save Changes</button>
            </div>
          </div>
        </div>
      }

      @if (historyProject(); as hp) {
        <div class="modal-backdrop" (click)="historyProject.set(null)">
          <div class="modal-panel" (click)="$event.stopPropagation()">
            <span class="mono-label">Version History</span>
            <h3 style="margin:6px 0 14px;font-size:1.8rem">{{ hp.projectName }}</h3>
            <div class="save-ver-row">
              <input type="text" class="form-control" [(ngModel)]="newVersionLabel" placeholder="Snapshot label..." />
              <button type="button" class="btn btn-primary btn-sm" (click)="saveSnapshot(hp)">Save Snapshot</button>
            </div>
            <div class="ver-list">
              @if (!hp.versions?.length) {
                <p class="muted">No saved snapshots yet. Capture one above to restore later.</p>
              } @else {
                @for (v of hp.versions; track v._id || v.versionNumber) {
                  <div class="ver-item">
                    <div>
                      <strong>v{{ v.versionNumber }} &mdash; {{ v.label }}</strong>
                      <small>{{ v.createdAt | date:'short' }}</small>
                    </div>
                    @if (v._id) {
                      <button type="button" class="btn btn-secondary btn-sm" (click)="restore(hp, v._id)">Restore</button>
                    }
                  </div>
                }
              }
            </div>
            <div class="modal-actions">
              <button type="button" class="btn btn-secondary btn-sm" (click)="historyProject.set(null)">Close</button>
            </div>
          </div>
        </div>
      }

      @if (confirmDelete()) {
        <div class="modal-backdrop" (click)="confirmDelete.set(null)">
          <div class="modal-panel" (click)="$event.stopPropagation()">
            <span class="mono-label">Confirm Deletion</span>
            <h3 style="margin:6px 0 12px;font-size:1.8rem">Delete &ldquo;{{ confirmDelete()!.projectName }}&rdquo;?</h3>
            <p class="muted">This removes the project and its saved wall mask data permanently.</p>
            <div class="modal-actions">
              <button type="button" class="btn btn-secondary btn-sm" (click)="confirmDelete.set(null)">Cancel</button>
              <button type="button" class="btn btn-danger btn-sm" (click)="executeDelete()">Delete</button>
            </div>
          </div>
        </div>
      }
    </div>
  `,
  styles: [`
    .archive-page { max-width: 1320px; margin: 0 auto; padding: 36px 28px 80px; }
    .archive-head { display: flex; justify-content: space-between; align-items: flex-end; flex-wrap: wrap; gap: 18px; padding-bottom: 22px; border-bottom: 1px solid var(--charcoal); margin-bottom: 22px; h1 { font-size: clamp(2.1rem, 3.8vw, 3.2rem); margin: 6px 0 0; } }
    .head-actions { display: flex; gap: 8px; flex-wrap: wrap; }
    .toolbar-row { display: flex; gap: 10px; flex-wrap: wrap; margin-bottom: 24px; .search-field { max-width: 280px; } .sort-field { max-width: 170px; } }
    .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 22px; }
    .sk { height: 290px; }
    .proj-card { overflow: hidden; }
    .thumb { position: relative; height: 200px; background: var(--sandstone); overflow: hidden; img { width: 100%; height: 100%; object-fit: cover; display: block; } .room-tag { position: absolute; top: 10px; left: 10px; padding: 3px 8px; font-size: 0.65rem; font-weight: 600; letter-spacing: 0.08em; text-transform: uppercase; background: rgba(28,29,26,0.78); color: #FAF9F6; } .color-sq { position: absolute; bottom: 10px; right: 10px; width: 22px; height: 22px; border: 1.5px solid #FAF9F6; } }
    .body { padding: 16px; h3 { font-size: 1.4rem; margin: 0 0 4px; } .mono-label { display: block; font-size: 0.7rem; margin-bottom: 12px; } }
    .actions { display: flex; flex-wrap: wrap; gap: 5px; }
    .empty-box { padding: 64px 24px; border: 1px dashed var(--rule-strong); text-align: center; h2 { font-size: 2rem; margin-bottom: 8px; } p { color: var(--ink-soft); margin: 0 0 20px; } }
    .save-ver-row { display: flex; gap: 8px; margin-bottom: 14px; }
    .ver-list { display: flex; flex-direction: column; gap: 8px; max-height: 280px; overflow-y: auto; }
    .ver-item { display: flex; justify-content: space-between; align-items: center; padding: 10px 12px; border: 1px solid var(--rule); background: var(--ivory); strong { display: block; font-size: 0.88rem; } small { color: var(--warm-grey); font-size: 0.72rem; } }
    .muted { color: var(--warm-grey); font-size: 0.9rem; margin: 0; }
    .modal-actions { display: flex; justify-content: flex-end; gap: 10px; margin-top: 18px; }
    @media (max-width: 960px) { .archive-page { padding: 24px 16px 86px; } .grid { grid-template-columns: repeat(2, 1fr); } }
    @media (max-width: 640px) { .grid { grid-template-columns: 1fr; } .toolbar-row { flex-direction: column; .search-field, .sort-field { max-width: none; width: 100%; } } }
  `],
})
export class ProjectsComponent implements OnInit {
  api = inject(ApiService);
  private pdf = inject(PdfReportService);
  private toast = inject(ToastService);

  projects = signal<Project[]>([]);
  loading = signal(true);
  search = '';
  sort = 'newest';

  editing = signal<Project | null>(null);
  editName = '';
  editRoomType = 'Living Room';
  editNotes = '';

  historyProject = signal<Project | null>(null);
  newVersionLabel = '';

  confirmDelete = signal<Project | null>(null);

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.api.getProjects({ search: this.search, sort: this.sort, limit: 30 }).subscribe({
      next: (res) => {
        this.projects.set(res.data.projects);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  openDetails(p: Project): void {
    this.editing.set(p);
    this.editName = p.projectName;
    this.editRoomType = p.roomType || 'Living Room';
    this.editNotes = p.notes || '';
  }

  saveDetails(p: Project): void {
    this.api.updateProject(p._id, {
      projectName: this.editName.trim() || p.projectName,
      roomType: this.editRoomType,
      notes: this.editNotes,
    }).subscribe({
      next: () => {
        this.toast.success('Project updated.');
        this.editing.set(null);
        this.load();
      },
      error: () => this.toast.error('Update failed.'),
    });
  }

  openHistory(p: Project): void {
    this.historyProject.set(p);
    this.newVersionLabel = `Snapshot ${(p.versions?.length || 0) + 1}`;
  }

  saveSnapshot(p: Project): void {
    this.api.saveProjectVersion(p._id, { label: this.newVersionLabel.trim() || 'Snapshot' }).subscribe({
      next: (res) => {
        this.historyProject.set(res.data.project);
        this.toast.success(res.message);
        this.load();
      },
      error: () => this.toast.error('Could not save version.'),
    });
  }

  restore(p: Project, versionId: string): void {
    this.api.restoreProjectVersion(p._id, versionId).subscribe({
      next: (res) => {
        this.historyProject.set(res.data.project);
        this.toast.success(res.message);
        this.load();
      },
      error: () => this.toast.error('Could not restore version.'),
    });
  }

  exportPdf(p: Project): void {
    this.pdf.openPrintableReport(p);
  }

  duplicate(p: Project): void {
    this.api.duplicateProject(p._id).subscribe({
      next: () => {
        this.toast.success('Project duplicated.');
        this.load();
      },
      error: () => this.toast.error('Could not duplicate project.'),
    });
  }

  executeDelete(): void {
    const target = this.confirmDelete();
    if (!target) return;
    this.api.deleteProject(target._id).subscribe({
      next: () => {
        this.toast.success('Project deleted.');
        this.confirmDelete.set(null);
        this.load();
      },
      error: () => this.toast.error('Could not delete project.'),
    });
  }
}
