import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../core/services/auth.service';
import { ToastService } from '../core/services/toast.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  template: `
    <div class="split-auth">
      <div class="auth-plate">
        <img src="/assets/images/room-transformations/after-celadon-living.jpg" alt="Architectural painted interior" />
        <div class="plate-overlay">
          <span class="mono-tag">SMART WALL — STUDIO ACCESS</span>
          <p>&ldquo;Colour is an architectural material before it is a decoration.&rdquo;</p>
        </div>
      </div>

      <div class="auth-form-col">
        <div class="form-wrap">
          <span class="mono-label">Member Sign In</span>
          <h1>Enter the Studio.</h1>
          <p class="auth-lead">Resume your saved room elevations, mineral palettes, and exported designs.</p>

          <form [formGroup]="form" (ngSubmit)="onSubmit()">
            <div class="form-group">
              <label class="form-label" for="email">Email Address</label>
              <input id="email" type="email" class="form-control" formControlName="email" placeholder="you@studio.com" />
              @if (form.get('email')?.touched && form.get('email')?.invalid) {
                <span class="form-error">Please enter a valid email address.</span>
              }
            </div>

            <div class="form-group">
              <label class="form-label" for="password">Password</label>
              <div class="pw-wrap">
                <input
                  id="password"
                  [type]="showPassword() ? 'text' : 'password'"
                  class="form-control"
                  formControlName="password"
                  placeholder="Enter password"
                />
                <button type="button" class="pw-toggle" (click)="showPassword.set(!showPassword())">
                  {{ showPassword() ? 'Hide' : 'Show' }}
                </button>
              </div>
              @if (form.get('password')?.touched && form.get('password')?.invalid) {
                <span class="form-error">Password is required.</span>
              }
            </div>

            <div class="forgot-row">
              <a routerLink="/forgot-password">Forgot password?</a>
            </div>

            <button type="submit" class="btn btn-primary full-btn" [disabled]="loading()">
              {{ loading() ? 'Signing In...' : 'Sign In →' }}
            </button>
          </form>

          <div class="demo-line">
            <span class="mono-label">Demo Credentials</span>
            <code>demo&#64;smartwall.app / Demo&#64;1234</code>
          </div>

          <p class="switch-line">
            No account yet? <a routerLink="/register">Create a Studio Account</a>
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
      background: linear-gradient(180deg, transparent 45%, rgba(20, 19, 17, 0.82) 100%);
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
      h1 { font-size: 2.8rem; margin: 10px 0 8px; }
    }
    .auth-lead { color: var(--ink-soft); font-size: 0.94rem; margin: 0 0 28px; }
    .pw-wrap { position: relative; input { padding-right: 64px; } }
    .pw-toggle {
      position: absolute;
      right: 12px;
      top: 50%;
      transform: translateY(-50%);
      background: none;
      border: none;
      font-family: var(--font-mono);
      font-size: 0.75rem;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: var(--ink-muted);
      cursor: pointer;
    }
    .forgot-row { display: flex; justify-content: flex-end; margin: -6px 0 18px; a { font-family: var(--font-mono); font-size: 0.76rem; color: var(--ink-muted); text-decoration: underline; text-underline-offset: 4px; } }
    .full-btn { width: 100%; }
    .demo-line {
      margin-top: 24px;
      padding: 12px 14px;
      border: 1px solid var(--rule);
      background: var(--paper);
      display: flex;
      flex-direction: column;
      gap: 4px;
      code { font-family: var(--font-mono); font-size: 0.78rem; color: var(--ink); }
    }
    .switch-line {
      margin: 22px 0 0;
      font-size: 0.88rem;
      color: var(--ink-soft);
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
export class LoginComponent {
  private fb = inject(FormBuilder);
  private auth = inject(AuthService);
  private router = inject(Router);
  private toast = inject(ToastService);

  showPassword = signal(false);
  loading = signal(false);

  form = this.fb.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required]],
  });

  onSubmit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.loading.set(true);
    const { email, password } = this.form.getRawValue();
    this.auth.login({ email: email!, password: password! }).subscribe({
      next: (res) => {
        this.loading.set(false);
        this.toast.success(`Welcome back, ${res.data.user.name}.`);
        this.router.navigate([res.data.user.role === 'admin' ? '/admin' : '/dashboard']);
      },
      error: (err) => {
        this.loading.set(false);
        this.toast.error(err.error?.message || 'Sign in failed.');
      },
    });
  }
}
