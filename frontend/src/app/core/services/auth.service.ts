import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApiResponse, User } from '../models/types';

const TOKEN_KEY = 'smartwall_jwt_token';
const USER_KEY = 'smartwall_user';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private http = inject(HttpClient);
  private router = inject(Router);

  private currentUserSig = signal<User | null>(this.loadStoredUser());

  currentUser = this.currentUserSig.asReadonly();
  isAuthenticated = computed(() => Boolean(this.currentUserSig() && this.getToken()));
  isAdmin = computed(() => this.currentUserSig()?.role === 'admin');

  private loadStoredUser(): User | null {
    try {
      const raw = localStorage.getItem(USER_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  getToken(): string | null {
    return localStorage.getItem(TOKEN_KEY);
  }

  private persistSession(token: string, user: User): void {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
    this.currentUserSig.set(user);
  }

  register(payload: { name: string; email: string; password: string }): Observable<ApiResponse<{ token: string; user: User }>> {
    return this.http
      .post<ApiResponse<{ token: string; user: User }>>(`${environment.apiUrl}/auth/register`, payload)
      .pipe(tap((res) => this.persistSession(res.data.token, res.data.user)));
  }

  login(payload: { email: string; password: string }): Observable<ApiResponse<{ token: string; user: User }>> {
    return this.http
      .post<ApiResponse<{ token: string; user: User }>>(`${environment.apiUrl}/auth/login`, payload)
      .pipe(tap((res) => this.persistSession(res.data.token, res.data.user)));
  }

  fetchProfile(): Observable<ApiResponse<{ user: User }>> {
    return this.http
      .get<ApiResponse<{ user: User }>>(`${environment.apiUrl}/auth/profile`)
      .pipe(
        tap((res) => {
          localStorage.setItem(USER_KEY, JSON.stringify(res.data.user));
          this.currentUserSig.set(res.data.user);
        })
      );
  }

  updateProfile(payload: { name?: string; avatar?: string; favoriteColorId?: string }): Observable<ApiResponse<{ user: User }>> {
    return this.http
      .put<ApiResponse<{ user: User }>>(`${environment.apiUrl}/auth/profile`, payload)
      .pipe(
        tap((res) => {
          localStorage.setItem(USER_KEY, JSON.stringify(res.data.user));
          this.currentUserSig.set(res.data.user);
        })
      );
  }

  changePassword(payload: { currentPassword: string; newPassword: string }): Observable<ApiResponse<null>> {
    return this.http.put<ApiResponse<null>>(`${environment.apiUrl}/auth/change-password`, payload);
  }

  forgotPassword(email: string): Observable<ApiResponse<{ resetToken?: string; expiresInMinutes?: number } | null>> {
    return this.http.post<ApiResponse<{ resetToken?: string; expiresInMinutes?: number } | null>>(
      `${environment.apiUrl}/auth/forgot-password`,
      { email }
    );
  }

  resetPassword(payload: { token: string; newPassword: string }): Observable<ApiResponse<null>> {
    return this.http.post<ApiResponse<null>>(`${environment.apiUrl}/auth/reset-password`, payload);
  }

  logout(): void {
    const token = this.getToken();
    if (token) {
      this.http.post(`${environment.apiUrl}/auth/logout`, {}).subscribe({ error: () => {} });
    }
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    this.currentUserSig.set(null);
    this.router.navigate(['/login']);
  }
}
