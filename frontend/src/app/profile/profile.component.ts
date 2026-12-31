import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../core/services/auth.service';
import { ToastService } from '../core/services/toast.service';
import { PaintColor } from '../core/models/types';

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="profile-page">
      <header class="page-head">
        <span class="mono-label">Member Preferences</span>
        <h1>Profile &amp; Settings.</h1>
      </header>

      <div class="ledger-grid">
        <section class="ledger-box">
          <span class="mono-label">01 &middot; Personal Details</span>
          <div class="form-group">
            <label class="form-label">Full Name</label>
            <input type="text" class="form-control" [(ngModel)]="name" />
          </div>
          <div class="form-group">
            <label class="form-label">Email Address</label>
            <input type="email" class="form-control" [value]="auth.currentUser()?.email" disabled />
          </div>
          <button type="button" class="btn btn-primary btn-sm" (click)="saveProfile()" [disabled]="savingProfile()">
            {{ savingProfile() ? 'Saving...' : 'Save Changes' }}
          </button>
        </section>

        <section class="ledger-box">
          <span class="mono-label">02 &middot; Security</span>
          <div class="form-group">
            <label class="form-label">Current Password</label>
            <input type="password" class="form-control" [(ngModel)]="currentPassword" />
          </div>
          <div class="form-group">
            <label class="form-label">New Password</label>
            <input type="password" class="form-control" [(ngModel)]="newPassword" />
          </div>
          <button type="button" class="btn btn-secondary btn-sm" (click)="updatePassword()" [disabled]="savingPassword()">
            {{ savingPassword() ? 'Updating...' : 'Update Password' }}
          </button>
        </section>

        <section class="ledger-box">
          <span class="mono-label">03 &middot; Starred Pigments ({{ favoriteColors().length }})</span>
          @if (favoriteColors().length === 0) {
            <p class="muted">No starred shades yet. Visit the Colour Collection to bookmark pigments.</p>
          } @else {
            <div class="favs">
              @for (c of favoriteColors(); track c._id) {
                <div class="fav-item">
                  <span class="sw" [style.background]="c.hexCode"></span>
                  <span>{{ c.name }} <code>{{ c.hexCode }}</code></span>
                </div>
              }
            </div>
          }
        </section>

        <section class="ledger-box">
          <span class="mono-label">04 &middot; Privacy &amp; Session</span>
          <p class="muted">
            Uploaded room photographs and wall selections stay private to your authenticated account.
            Digital previews are approximate.
          </p>
          <button type="button" class="btn btn-danger btn-sm" (click)="auth.logout()">Sign Out</button>
        </section>
      </div>
    </div>
  `,
  styles: [`
    .profile-page { max-width: 1020px; margin: 0 auto; padding: 38px 32px 80px; }
    .page-head { padding-bottom: 24px; border-bottom: 1px solid var(--ink); margin-bottom: 28px; h1 { font-size: clamp(2.1rem, 3.8vw, 3.1rem); margin: 6px 0 0; } }
    .ledger-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; }
    .ledger-box { background: var(--paper-bright); border: 1px solid var(--rule); padding: 26px; display: flex; flex-direction: column; gap: 12px; .mono-label { margin-bottom: 4px; } }
    .muted { color: var(--ink-soft); font-size: 0.9rem; margin: 0; }
    .favs { display: flex; flex-direction: column; gap: 8px; }
    .fav-item { display: flex; align-items: center; gap: 10px; font-size: 0.96rem; code { font-family: var(--font-mono); font-size: 0.8rem; color: var(--ink-muted); } }
    .sw { width: 22px; height: 22px; border: 1px solid rgba(26,25,22,0.2); }
    @media (max-width: 768px) { .profile-page { padding: 24px 18px 80px; } .ledger-grid { grid-template-columns: 1fr; } }
  `],
})
export class ProfileComponent implements OnInit {
  auth = inject(AuthService);
  private toast = inject(ToastService);

  name = '';
  currentPassword = '';
  newPassword = '';
  savingProfile = signal(false);
  savingPassword = signal(false);

  favoriteColors = computed<PaintColor[]>(() => {
    const favs = this.auth.currentUser()?.favorites || [];
    return favs.filter((f): f is PaintColor => typeof f === 'object' && f !== null && 'hexCode' in f);
  });

  ngOnInit(): void {
    this.name = this.auth.currentUser()?.name || '';
    this.auth.fetchProfile().subscribe({
      next: (res) => (this.name = res.data.user.name),
      error: () => {},
    });
  }

  saveProfile(): void {
    if (!this.name.trim()) return;
    this.savingProfile.set(true);
    this.auth.updateProfile({ name: this.name.trim() }).subscribe({
      next: () => {
        this.savingProfile.set(false);
        this.toast.success('Profile updated.');
      },
      error: (err) => {
        this.savingProfile.set(false);
        this.toast.error(err.error?.message || 'Update failed.');
      },
    });
  }

  updatePassword(): void {
    if (!this.currentPassword || this.newPassword.length < 6) {
      this.toast.warning('Enter your current password and a new password (6+ chars).');
      return;
    }
    this.savingPassword.set(true);
    this.auth.changePassword({ currentPassword: this.currentPassword, newPassword: this.newPassword }).subscribe({
      next: () => {
        this.savingPassword.set(false);
        this.currentPassword = '';
        this.newPassword = '';
        this.toast.success('Password updated.');
      },
      error: (err) => {
        this.savingPassword.set(false);
        this.toast.error(err.error?.message || 'Password change failed.');
      },
    });
  }
}
