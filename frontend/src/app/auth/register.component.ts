import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../core/services/auth.service';
import { ToastService } from '../core/services/toast.service';

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  template: `
    <div class="split-auth">
      <div class="auth-form-col">
        <div class="form-wrap">
          <span class="mono-label">New Studio Membership</span>
          <h1>Create Account.</h1>
          <p class="auth-lead">Store room photographs privately, test dual-tone walls, and export print-ready PNGs.</p>

          <form [formGroup]="form" (ngSubmit)="onSubmit()">
            <div class="form-group">
              <label class="form-label" for="name">Full Name</label>
              <input id="name" type="text" class="form-control" formControlName="name" placeholder="Elena Vance" />
              @if (form.get('name')?.touched && form.get('name')?.invalid) {
                <span class="form-error">Please enter your name (at least 2 characters).</span>
              }
            </div>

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
                  placeholder="Minimum 6 characters"
                />
                <button type="button" class="pw-toggle" (click)="showPassword.set(!showPassword())">
                  {{ showPassword() ? 'Hide' : 'Show' }}
                </button>
              </div>
              @if (form.get('password')?.touched && form.get('password')?.invalid) {
                <span class="form-error">Password must be at least 6 characters.</span>
              }
            </div>

            <button type="submit" class="btn btn-primary full-btn" [disabled]="loading()">
              {{ loading() ? 'Creating...' : 'Create Account →' }}
            </button>
          </form>

          <p class="switch-line">
            Already registered? <a routerLink="/login">Sign In</a>
          </p>
        </div>
      </div>

      <div class="auth-plate">
        <img src="/assets/images/room-transformations/after-royal-blue.jpg" alt="Royal blue painted interior" />
        <div class="plate-overlay">
          <span class="mono-tag">PRIVATE WORKSPACE</span>
          <p>Every room photograph stays bound to your account archive.</p>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .split-auth { display: grid; grid-template-columns: 0.92fr 1.08fr; min-height: calc(100vh - 66px); background: var(--paper); }
    .auth-form-col { display: flex; align-items: center; justify-content: center; padding: 48px 36px; background: var(--paper-bright); border-right: 1px solid var(--rule); }
    .form-wrap { width: 100%; max-width: 390px; h1 { font-size: 2.8rem; margin: 10px 0 8px; } }
    .auth-lead { color: var(--ink-soft); font-size: 0.94rem; margin: 0 0 28px; }
    .pw-wrap { position: relative; input { padding-right: 64px; } }
    .pw-toggle { position: absolute; right: 12px; top: 50%; transform: translateY(-50%); background: none; border: none; font-family: var(--font-mono); font-size: 0.75rem; letter-spacing: 0.08em; text-transform: uppercase; color: var(--ink-muted); cursor: pointer; }
    .full-btn { width: 100%; margin-top: 6px; }
    .switch-line { margin: 22px 0 0; font-size: 0.88rem; color: var(--ink-soft); a { color: var(--ink); font-weight: 600; text-decoration: underline; text-underline-offset: 4px; } }
    .auth-plate { position: relative; overflow: hidden; background: var(--espresso); img { width: 100%; height: 100%; object-fit: cover; display: block; } }
    .plate-overlay { position: absolute; inset: 0; padding: 40px; display: flex; flex-direction: column; justify-content: flex-end; background: linear-gradient(180deg, transparent 45%, rgba(20,19,17,0.82) 100%); .mono-tag { font-family: var(--font-mono); font-size: 0.76rem; letter-spacing: 0.12em; color: rgba(250,248,243,0.72); margin-bottom: 10px; } p { font-family: var(--font-serif); font-style: italic; font-size: 1.7rem; line-height: 1.2; color: var(--paper-bright); margin: 0; max-width: 440px; } }
    @media (max-width: 900px) {
      .split-auth { grid-template-columns: 1fr; }
      .auth-plate { order: -1; height: 220px; }
      .plate-overlay { padding: 20px; p { font-size: 1.25rem; } }
      .auth-form-col { border-right: none; padding: 32px 20px 60px; }
    }
  `],
})
export class RegisterComponent {
  private fb = inject(FormBuilder);
  private auth = inject(AuthService);
  private router = inject(Router);
  private toast = inject(ToastService);

  showPassword = signal(false);
  loading = signal(false);

  form = this.fb.group({
    name: ['', [Validators.required, Validators.minLength(2)]],
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(6)]],
  });

  onSubmit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.loading.set(true);
    const { name, email, password } = this.form.getRawValue();
    this.auth.register({ name: name!, email: email!, password: password! }).subscribe({
      next: () => {
        this.loading.set(false);
        this.toast.success('Account created! Welcome to SMART WALL.');
        this.router.navigate(['/dashboard']);
      },
      error: (err) => {
        this.loading.set(false);
        this.toast.error(err.error?.message || 'Registration failed.');
      },
    });
  }
}
