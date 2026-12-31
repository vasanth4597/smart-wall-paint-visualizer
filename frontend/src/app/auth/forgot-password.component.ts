import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../core/services/auth.service';
import { ToastService } from '../core/services/toast.service';

@Component({
  selector: 'app-forgot-password',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  template: `
    <div class="split-auth">
      <div class="auth-plate">
        <img src="/assets/images/room-transformations/contemporary-living-midshot.jpg" alt="Architectural plaster wall study" />
        <div class="plate-overlay">
          <span class="mono-tag">SMART WALL &mdash; ACCOUNT RECOVERY</span>
          <p>&ldquo;Quiet architecture begins with clarity and light.&rdquo;</p>
        </div>
      </div>

      <div class="auth-form-col">
        <div class="form-wrap">
          <span class="mono-label">Access Recovery</span>
          <h1>Reset Password.</h1>
          <p class="auth-lead">Request a recovery token and assign a new password to your studio account.</p>

          @if (!stepReset()) {
            <form [formGroup]="requestForm" (ngSubmit)="onRequest()">
              <div class="form-group">
                <label class="form-label" for="rec-email">Email Address</label>
                <input id="rec-email" type="email" class="form-control" formControlName="email" placeholder="you@studio.com" />
              </div>
              <button type="submit" class="btn btn-primary full-btn" [disabled]="loading()">
                {{ loading() ? 'Generating Token...' : 'Send Reset Token →' }}
              </button>
            </form>
          } @else {
            @if (devToken()) {
              <div class="token-box">
                <span class="mono-label">Development Reset Token</span>
                <code>{{ devToken() }}</code>
              </div>
            }
            <form [formGroup]="resetForm" (ngSubmit)="onReset()">
              <div class="form-group">
                <label class="form-label" for="rec-token">Reset Token</label>
                <input id="rec-token" type="text" class="form-control" formControlName="token" placeholder="Paste reset token" />
              </div>
              <div class="form-group">
                <label class="form-label" for="rec-pass">New Password</label>
                <input id="rec-pass" type="password" class="form-control" formControlName="newPassword" placeholder="Minimum 6 characters" />
              </div>
              <button type="submit" class="btn btn-primary full-btn" [disabled]="loading()">
                {{ loading() ? 'Updating...' : 'Reset Password →' }}
              </button>
            </form>
          }

          <p class="switch-line">
            <a routerLink="/login">&larr; Back to Sign In</a>
          </p>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .split-auth {
      display: grid;
      grid-template-columns: 1.08fr 0.92fr;
      min-height: calc(100vh - 66px);
      background: var(--paper);
    }
    .auth-plate {
      position: relative;
      overflow: hidden;
      background: var(--espresso);
      img { width: 100%; height: 100%; object-fit: cover; display: block; }
    }
    .plate-overlay {
      position: absolute;
      inset: 0;
      padding: 40px;
      display: flex;
      flex-direction: column;
      justify-content: flex-end;
      background: linear-gradient(180deg, transparent 45%, rgba(20, 19, 17, 0.84) 100%);
      .mono-tag { font-family: var(--font-mono); font-size: 0.76rem; letter-spacing: 0.12em; color: rgba(250,248,243,0.72); margin-bottom: 10px; }
      p { font-family: var(--font-serif); font-style: italic; font-size: 1.7rem; line-height: 1.2; color: var(--paper-bright); margin: 0; max-width: 440px; }
    }
    .auth-form-col {
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 48px 36px;
      background: var(--paper-bright);
      border-left: 1px solid var(--rule);
    }
    .form-wrap {
      width: 100%;
      max-width: 390px;
      h1 { font-size: 2.6rem; margin: 10px 0 8px; }
    }
    .auth-lead { color: var(--ink-soft); font-size: 0.94rem; margin: 0 0 28px; }
    .token-box {
      padding: 12px 14px;
      border: 1px solid var(--rule-strong);
      background: var(--paper);
      margin-bottom: 18px;
      display: flex;
      flex-direction: column;
      gap: 6px;
      code { font-family: var(--font-mono); font-size: 0.78rem; color: var(--ink); word-break: break-all; }
    }
    .full-btn { width: 100%; }
    .switch-line {
      margin: 24px 0 0;
      font-size: 0.88rem;
      a { color: var(--ink); font-weight: 600; text-decoration: underline; text-underline-offset: 4px; }
    }
    @media (max-width: 900px) {
      .split-auth { grid-template-columns: 1fr; }
      .auth-plate { height: 220px; }
      .plate-overlay { padding: 20px; p { font-size: 1.25rem; } }
      .auth-form-col { border-left: none; padding: 32px 20px 60px; }
    }
  `],
})
export class ForgotPasswordComponent {
  private fb = inject(FormBuilder);
  private auth = inject(AuthService);
  private router = inject(Router);
  private toast = inject(ToastService);

  stepReset = signal(false);
  loading = signal(false);
  devToken = signal('');

  requestForm = this.fb.group({
    email: ['', [Validators.required, Validators.email]],
  });

  resetForm = this.fb.group({
    token: ['', [Validators.required]],
    newPassword: ['', [Validators.required, Validators.minLength(6)]],
  });

  onRequest(): void {
    if (this.requestForm.invalid) return;
    this.loading.set(true);
    this.auth.forgotPassword(this.requestForm.value.email!).subscribe({
      next: (res) => {
        this.loading.set(false);
        this.stepReset.set(true);
        if (res.data?.resetToken) {
          this.devToken.set(res.data.resetToken);
          this.resetForm.patchValue({ token: res.data.resetToken });
        }
        this.toast.info(res.message);
      },
      error: (err) => {
        this.loading.set(false);
        this.toast.error(err.error?.message || 'Request failed.');
      },
    });
  }

  onReset(): void {
    if (this.resetForm.invalid) return;
    this.loading.set(true);
    const { token, newPassword } = this.resetForm.getRawValue();
    this.auth.resetPassword({ token: token!, newPassword: newPassword! }).subscribe({
      next: (res) => {
        this.loading.set(false);
        this.toast.success(res.message);
        this.router.navigate(['/login']);
      },
      error: (err) => {
        this.loading.set(false);
        this.toast.error(err.error?.message || 'Reset failed.');
      },
    });
  }
}
