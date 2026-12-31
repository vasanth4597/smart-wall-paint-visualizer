import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpEvent, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  ActivityLog,
  AiRecommendation,
  ApiResponse,
  Moodboard,
  PaintColor,
  Project,
  Scene3dConfig,
  User,
  WallPattern,
} from '../models/types';

@Injectable({ providedIn: 'root' })
export class ApiService {
  private http = inject(HttpClient);
  private base = environment.apiUrl;

  resolveAssetUrl(url: string | undefined | null): string {
    if (!url) return '';
    if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('data:')) {
      return url;
    }
    if (url.startsWith('/uploads/')) {
      return `${environment.uploadsBaseUrl}${url}`;
    }
    return url;
  }

  uploadRoomImage(file: File): Observable<HttpEvent<ApiResponse<{ imageUrl: string; originalName: string }>>> {
    const formData = new FormData();
    formData.append('image', file);
    return this.http.post<ApiResponse<{ imageUrl: string; originalName: string }>>(
      `${this.base}/projects/upload`,
      formData,
      { reportProgress: true, observe: 'events' }
    );
  }

  createProject(payload: Partial<Project>): Observable<ApiResponse<{ project: Project }>> {
    return this.http.post<ApiResponse<{ project: Project }>>(`${this.base}/projects`, payload);
  }

  getProjects(params?: { search?: string; sort?: string; page?: number; limit?: number }): Observable<ApiResponse<{ projects: Project[] }>> {
    let httpParams = new HttpParams();
    if (params?.search) httpParams = httpParams.set('search', params.search);
    if (params?.sort) httpParams = httpParams.set('sort', params.sort);
    if (params?.page) httpParams = httpParams.set('page', String(params.page));
    if (params?.limit) httpParams = httpParams.set('limit', String(params.limit));
    return this.http.get<ApiResponse<{ projects: Project[] }>>(`${this.base}/projects`, { params: httpParams });
  }

  getProjectById(id: string): Observable<ApiResponse<{ project: Project }>> {
    return this.http.get<ApiResponse<{ project: Project }>>(`${this.base}/projects/${id}`);
  }

  updateProject(id: string, payload: Partial<Project>): Observable<ApiResponse<{ project: Project }>> {
    return this.http.put<ApiResponse<{ project: Project }>>(`${this.base}/projects/${id}`, payload);
  }

  duplicateProject(id: string): Observable<ApiResponse<{ project: Project }>> {
    return this.http.post<ApiResponse<{ project: Project }>>(`${this.base}/projects/${id}/duplicate`, {});
  }

  exportProject(id: string, imageDataUrl: string): Observable<ApiResponse<{ finalImageUrl: string; project: Project }>> {
    return this.http.post<ApiResponse<{ finalImageUrl: string; project: Project }>>(
      `${this.base}/projects/${id}/export`,
      { imageDataUrl }
    );
  }

  saveProjectVersion(id: string, payload: { label: string; finalImageUrl?: string; wallMasks?: any[]; selectedColors?: any[]; appliedPatterns?: any[]; editorSettings?: any }): Observable<ApiResponse<{ project: Project }>> {
    return this.http.post<ApiResponse<{ project: Project }>>(`${this.base}/projects/${id}/versions`, payload);
  }

  restoreProjectVersion(id: string, versionId: string): Observable<ApiResponse<{ project: Project }>> {
    return this.http.post<ApiResponse<{ project: Project }>>(`${this.base}/projects/${id}/versions/${versionId}/restore`, {});
  }

  deleteProject(id: string): Observable<ApiResponse<null>> {
    return this.http.delete<ApiResponse<null>>(`${this.base}/projects/${id}`);
  }

  getColors(params?: { category?: string; search?: string; finish?: string; includeInactive?: boolean }): Observable<ApiResponse<{ colors: PaintColor[] }>> {
    let httpParams = new HttpParams();
    if (params?.category && params.category !== 'All') httpParams = httpParams.set('category', params.category);
    if (params?.search) httpParams = httpParams.set('search', params.search);
    if (params?.finish) httpParams = httpParams.set('finish', params.finish);
    if (params?.includeInactive) httpParams = httpParams.set('includeInactive', 'true');
    return this.http.get<ApiResponse<{ colors: PaintColor[] }>>(`${this.base}/colors`, { params: httpParams });
  }

  createColor(payload: Partial<PaintColor>): Observable<ApiResponse<{ color: PaintColor }>> {
    return this.http.post<ApiResponse<{ color: PaintColor }>>(`${this.base}/colors`, payload);
  }

  updateColor(id: string, payload: Partial<PaintColor>): Observable<ApiResponse<{ color: PaintColor }>> {
    return this.http.put<ApiResponse<{ color: PaintColor }>>(`${this.base}/colors/${id}`, payload);
  }

  deleteColor(id: string): Observable<ApiResponse<null>> {
    return this.http.delete<ApiResponse<null>>(`${this.base}/colors/${id}`);
  }

  getPatterns(params?: { category?: string; search?: string; includeInactive?: boolean }): Observable<ApiResponse<{ patterns: WallPattern[] }>> {
    let httpParams = new HttpParams();
    if (params?.category && params.category !== 'All') httpParams = httpParams.set('category', params.category);
    if (params?.search) httpParams = httpParams.set('search', params.search);
    if (params?.includeInactive) httpParams = httpParams.set('includeInactive', 'true');
    return this.http.get<ApiResponse<{ patterns: WallPattern[] }>>(`${this.base}/patterns`, { params: httpParams });
  }

  createPattern(payload: FormData | Partial<WallPattern>): Observable<ApiResponse<{ pattern: WallPattern }>> {
    return this.http.post<ApiResponse<{ pattern: WallPattern }>>(`${this.base}/patterns`, payload);
  }

  updatePattern(id: string, payload: FormData | Partial<WallPattern>): Observable<ApiResponse<{ pattern: WallPattern }>> {
    return this.http.put<ApiResponse<{ pattern: WallPattern }>>(`${this.base}/patterns/${id}`, payload);
  }

  deletePattern(id: string): Observable<ApiResponse<null>> {
    return this.http.delete<ApiResponse<null>>(`${this.base}/patterns/${id}`);
  }

  getScenes3d(): Observable<ApiResponse<{ scenes: Scene3dConfig[] }>> {
    return this.http.get<ApiResponse<{ scenes: Scene3dConfig[] }>>(`${this.base}/scenes`);
  }

  createScene3d(payload: Scene3dConfig): Observable<ApiResponse<{ scene: Scene3dConfig }>> {
    return this.http.post<ApiResponse<{ scene: Scene3dConfig }>>(`${this.base}/scenes`, payload);
  }

  updateScene3d(id: string, payload: Partial<Scene3dConfig>): Observable<ApiResponse<{ scene: Scene3dConfig }>> {
    return this.http.put<ApiResponse<{ scene: Scene3dConfig }>>(`${this.base}/scenes/${id}`, payload);
  }

  deleteScene3d(id: string): Observable<ApiResponse<null>> {
    return this.http.delete<ApiResponse<null>>(`${this.base}/scenes/${id}`);
  }

  getAiStatus(): Observable<ApiResponse<{ configured: boolean; provider: string; supportsVision: boolean; supportsImageGeneration: boolean }>> {
    return this.http.get<ApiResponse<any>>(`${this.base}/ai/status`);
  }

  runAiConsultant(payload: {
    roomType: string;
    lighting: string;
    furniture: string;
    flooring: string;
    atmosphere: string;
    colorPreference: string;
    style: string;
    budget: string;
  }): Observable<ApiResponse<{ reply: string; recommendations: AiRecommendation[] }>> {
    return this.http.post<ApiResponse<any>>(`${this.base}/ai/consultant`, payload);
  }

  generateAiMoodboard(payload: { style: string; roomType: string; prompt?: string }): Observable<ApiResponse<{ moodboard: Moodboard; reply: string; recommendations: AiRecommendation[] }>> {
    return this.http.post<ApiResponse<any>>(`${this.base}/ai/moodboard`, payload);
  }

  getAdminDashboard(): Observable<ApiResponse<{
    stats: {
      totalUsers: number;
      activeUsers?: number;
      totalUploadedImages: number;
      totalProjects: number;
      activeColors: number;
      totalPatterns: number;
      aiUsageCount?: number;
    };
    recentActivities: ActivityLog[];
  }>> {
    return this.http.get<ApiResponse<any>>(`${this.base}/admin/dashboard`);
  }

  getAdminUsers(search = ''): Observable<ApiResponse<{ users: User[] }>> {
    let params = new HttpParams();
    if (search) params = params.set('search', search);
    return this.http.get<ApiResponse<{ users: User[] }>>(`${this.base}/admin/users`, { params });
  }

  toggleUserStatus(id: string, isActive: boolean): Observable<ApiResponse<{ user: User }>> {
    return this.http.patch<ApiResponse<{ user: User }>>(`${this.base}/admin/users/${id}/status`, { isActive });
  }

  getAdminAnalytics(): Observable<ApiResponse<{
    colorsByCategory: { _id: string; count: number }[];
    patternsByCategory: { _id: string; count: number }[];
    projectsPerDay: { _id: string; count: number }[];
    popularColors?: { _id: string; hexCode: string; count: number }[];
    popularRoomTypes?: { _id: string; count: number }[];
    popularFinishes?: { _id: string; count: number }[];
    aiActivities?: { _id: string; count: number }[];
  }>> {
    return this.http.get<ApiResponse<any>>(`${this.base}/admin/analytics`);
  }
}
