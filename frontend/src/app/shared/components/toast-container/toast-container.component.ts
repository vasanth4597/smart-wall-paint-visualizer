import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ToastService } from '../../../core/services/toast.service';

@Component({
  selector: 'app-toast-container',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="toast-stack" aria-live="polite">
      @for (toast of toastService.toasts(); track toast.id) {
        <div class="toast-item" [class]="'toast-' + toast.type" (click)="toastService.dismiss(toast.id)">
          <span class="toast-bar"></span>
          <span class="toast-msg">{{ toast.message }}</span>
          <button type="button" class="toast-close" aria-label="Dismiss">&times;</button>
        </div>
      }
    </div>
  `,
  styles: [`
    .toast-stack {
      position: fixed;
      bottom: 24px;
      left: 24px;
      z-index: 2000;
      display: flex;
      flex-direction: column;
      gap: 8px;
      max-width: 360px;
    }
    .toast-item {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 12px 14px;
      background: var(--espresso);
      color: var(--paper-bright);
      border: 1px solid rgba(250, 248, 243, 0.22);
      font-family: var(--font-mono);
      font-size: 0.8rem;
      letter-spacing: 0.04em;
      cursor: pointer;
      animation: slideUp 0.2s var(--ease);
    }
    .toast-bar {
      width: 3px;
      height: 18px;
      flex-shrink: 0;
      background: var(--paper-bright);
    }
    .toast-success .toast-bar { background: #5B8A72; }
    .toast-error .toast-bar { background: #C2524E; }
    .toast-warning .toast-bar { background: #C4934E; }
    .toast-msg { flex: 1; }
    .toast-close {
      background: none;
      border: none;
      color: rgba(250, 248, 243, 0.65);
      font-size: 1rem;
      cursor: pointer;
    }
    @keyframes slideUp {
      from { opacity: 0; transform: translateY(8px); }
      to { opacity: 1; transform: translateY(0); }
    }
    @media (max-width: 640px) {
      .toast-stack { left: 12px; right: 12px; bottom: 76px; max-width: none; }
    }
  `],
})
export class ToastContainerComponent {
  toastService = inject(ToastService);
}
