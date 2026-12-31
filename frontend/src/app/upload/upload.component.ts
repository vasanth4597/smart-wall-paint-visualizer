import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpEventType } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ApiService } from '../core/services/api.service';
import { ToastService } from '../core/services/toast.service';

@Component({
  selector: 'app-upload',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="intake-page">
      <header class="intake-head">
        <span class="mono-label">Step 01 &mdash; Photographic Intake</span>
        <h1>Upload Room Photograph.</h1>
        <p>Select a clear, evenly lit interior image (JPG, JPEG, PNG, or WebP &mdash; max 10 MB).</p>
      </header>

      <div class="intake-frame">
        @if (!previewUrl()) {
          <div
            class="drop-plate"
            [class.drag-over]="isDragging()"
            (dragover)="onDragOver($event)"
            (dragleave)="isDragging.set(false)"
            (drop)="onDrop($event)"
            (click)="fileInput.click()"
          >
            <span class="mono-label">Drop Zone</span>
            <h2>Drag interior photograph here</h2>
            <p>or click to browse local files</p>
            <span class="format-tag">JPG &middot; JPEG &middot; PNG &middot; WebP &mdash; MAX 10 MB</span>
            <input
              #fileInput
              type="file"
              accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
              hidden
              (change)="onFileSelected($event)"
            />
          </div>
        } @else {
          <div class="preview-block">
            <img [src]="previewUrl()" alt="Uploaded room preview" class="preview-img" />
            <div class="preview-bar">
              <div>
                <strong>{{ selectedFile()?.name }}</strong>
                <span class="mono-label">{{ formatBytes(selectedFile()?.size || 0) }} &middot; {{ naturalWidth() }} &times; {{ naturalHeight() }} px</span>
              </div>
              <div class="bar-btns">
                <button type="button" class="btn btn-secondary btn-sm" (click)="fileInput2.click()" [disabled]="uploading()">Replace</button>
                <button type="button" class="btn btn-danger btn-sm" (click)="clearSelection()" [disabled]="uploading()">Remove</button>
                <input #fileInput2 type="file" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" hidden (change)="onFileSelected($event)" />
              </div>
            </div>

            <div class="form-group name-field">
              <label class="form-label" for="projectName">Project Title</label>
              <input id="projectName" type="text" class="form-control" [(ngModel)]="projectName" placeholder="Living Room Study" />
            </div>

            @if (uploading()) {
              <div class="progress-line">
                <div class="fill" [style.width.%]="progress()"></div>
              </div>
              <span class="mono-label">Uploading &amp; preparing drafting canvas&hellip; {{ progress() }}%</span>
            }

            <div class="continue-bar">
              <button type="button" class="btn btn-primary" (click)="uploadAndContinue()" [disabled]="uploading()">
                {{ uploading() ? 'Preparing Studio...' : 'Continue to Studio →' }}
              </button>
            </div>
          </div>
        }

        @if (errorMsg()) {
          <div class="err-strip">{{ errorMsg() }}</div>
        }

        <p class="privacy-line">
          <strong>Privacy Notice:</strong> Only upload photographs you own or have permission to edit. Images remain private to your authenticated workspace.
        </p>
      </div>
    </div>
  `,
  styles: [`
    .intake-page { max-width: 920px; margin: 0 auto; padding: 42px 32px 80px; }
    .intake-head {
      padding-bottom: 24px;
      border-bottom: 1px solid var(--ink);
      margin-bottom: 32px;
      h1 { font-size: clamp(2.1rem, 3.8vw, 3.1rem); margin: 8px 0 8px; }
      p { margin: 0; color: var(--ink-soft); }
    }
    .intake-frame {
      background: var(--paper-bright);
      border: 1px solid var(--rule);
      padding: 28px;
    }
    .drop-plate {
      border: 1px dashed var(--rule-strong);
      padding: 76px 24px;
      text-align: center;
      cursor: pointer;
      transition: var(--transition);
      &:hover, &.drag-over { border-color: var(--ink); background: var(--stone); }
      h2 { font-size: 2rem; margin: 12px 0 6px; }
      p { margin: 0 0 18px; color: var(--ink-soft); }
    }
    .format-tag { font-family: var(--font-mono); font-size: 0.76rem; letter-spacing: 0.08em; color: var(--ink-muted); }
    .preview-img { width: 100%; max-height: 440px; object-fit: contain; background: var(--espresso); display: block; margin-bottom: 18px; }
    .preview-bar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 12px;
      padding-bottom: 18px;
      border-bottom: 1px solid var(--rule);
      margin-bottom: 20px;
      strong { display: block; }
    }
    .bar-btns { display: flex; gap: 8px; }
    .name-field { max-width: 420px; }
    .progress-line { height: 2px; background: var(--stone); margin: 12px 0 6px; .fill { height: 100%; background: var(--ink); transition: width 0.2s ease; } }
    .continue-bar { display: flex; justify-content: flex-end; margin-top: 16px; }
    .err-strip { margin-top: 16px; padding: 12px 14px; border: 1px solid var(--danger); color: var(--danger); font-size: 0.88rem; }
    .privacy-line { margin: 22px 0 0; padding-top: 16px; border-top: 1px solid var(--rule); font-size: 0.8rem; color: var(--ink-muted); }
    @media (max-width: 640px) {
      .intake-page { padding: 24px 18px 80px; }
      .intake-frame { padding: 16px; }
      .drop-plate { padding: 48px 16px; }
      .continue-bar .btn { width: 100%; }
    }
  `],
})
export class UploadComponent {
  private api = inject(ApiService);
  private router = inject(Router);
  private toast = inject(ToastService);

  isDragging = signal(false);
  selectedFile = signal<File | null>(null);
  previewUrl = signal<string>('');
  naturalWidth = signal(0);
  naturalHeight = signal(0);
  errorMsg = signal('');
  uploading = signal(false);
  progress = signal(0);
  projectName = 'Living Room Study';

  private readonly MAX_BYTES = 10 * 1024 * 1024;
  private readonly ALLOWED_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];

  onDragOver(e: DragEvent): void {
    e.preventDefault();
    this.isDragging.set(true);
  }

  onDrop(e: DragEvent): void {
    e.preventDefault();
    this.isDragging.set(false);
    const file = e.dataTransfer?.files?.[0];
    if (file) this.processFile(file);
  }

  onFileSelected(e: Event): void {
    const input = e.target as HTMLInputElement;
    const file = input.files?.[0];
    if (file) this.processFile(file);
  }

  private processFile(file: File): void {
    this.errorMsg.set('');
    if (!this.ALLOWED_TYPES.includes(file.type)) {
      this.errorMsg.set('Unsupported file format. Please select a JPG, JPEG, PNG, or WebP image.');
      return;
    }
    if (file.size > this.MAX_BYTES) {
      this.errorMsg.set('File is too large. Maximum allowed size is 10 MB.');
      return;
    }

    this.selectedFile.set(file);
    this.projectName = file.name.replace(/\.[^/.]+$/, '').replace(/[-_]/g, ' ');

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result as string;
      const img = new Image();
      img.onload = () => {
        this.naturalWidth.set(img.naturalWidth);
        this.naturalHeight.set(img.naturalHeight);
        this.previewUrl.set(dataUrl);
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  }

  clearSelection(): void {
    this.selectedFile.set(null);
    this.previewUrl.set('');
    this.errorMsg.set('');
    this.progress.set(0);
  }

  uploadAndContinue(): void {
    const file = this.selectedFile();
    if (!file) return;
    this.uploading.set(true);
    this.errorMsg.set('');
    this.progress.set(10);

    this.api.uploadRoomImage(file).subscribe({
      next: (event) => {
        if (event.type === HttpEventType.UploadProgress && event.total) {
          this.progress.set(Math.round((event.loaded / event.total) * 70));
        } else if (event.type === HttpEventType.Response && event.body?.data) {
          this.progress.set(85);
          const { imageUrl } = event.body.data;
          this.api
            .createProject({
              projectName: this.projectName.trim() || 'Untitled Room',
              originalImageUrl: imageUrl,
              originalWidth: this.naturalWidth(),
              originalHeight: this.naturalHeight(),
            })
            .subscribe({
              next: (projRes) => {
                this.progress.set(100);
                this.uploading.set(false);
                this.toast.success('Room uploaded! Opening studio.');
                this.router.navigate(['/editor', projRes.data.project._id]);
              },
              error: (err) => {
                this.uploading.set(false);
                this.errorMsg.set(err.error?.message || 'Could not create project.');
              },
            });
        }
      },
      error: (err) => {
        this.uploading.set(false);
        this.errorMsg.set(err.error?.message || 'Upload failed.');
      },
    });
  }

  formatBytes(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }
}
