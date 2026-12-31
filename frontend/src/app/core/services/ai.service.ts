import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  AiConversation,
  AiGeneratedDesign,
  AiRecommendation,
  AiRoomAnalysis,
  ApiResponse,
} from '../models/types';

@Injectable({ providedIn: 'root' })
export class AiService {
  private http = inject(HttpClient);
  private base = `${environment.apiUrl}/ai`;

  chat(payload: {
    message: string;
    conversationId?: string | null;
    projectId?: string | null;
  }): Observable<
    ApiResponse<{
      conversationId: string;
      reply: string;
      recommendations: AiRecommendation[];
      generatedDesign: AiGeneratedDesign | null;
    }>
  > {
    return this.http.post<any>(`${this.base}/chat`, payload);
  }

  analyzeRoomWithFile(
    file: File,
    options?: { conversationId?: string | null; prompt?: string }
  ): Observable<
    ApiResponse<{
      conversationId: string;
      projectId: string;
      imageUrl: string;
      analysis: AiRoomAnalysis;
      recommendations: AiRecommendation[];
      reply: string;
    }>
  > {
    const form = new FormData();
    form.append('image', file);
    if (options?.conversationId) form.append('conversationId', options.conversationId);
    if (options?.prompt) form.append('prompt', options.prompt);
    return this.http.post<any>(`${this.base}/analyze-room`, form);
  }

  analyzeRoomFromProject(payload: {
    projectId: string;
    conversationId?: string | null;
    prompt?: string;
  }): Observable<
    ApiResponse<{
      conversationId: string;
      projectId: string;
      imageUrl: string;
      analysis: AiRoomAnalysis;
      recommendations: AiRecommendation[];
      reply: string;
    }>
  > {
    return this.http.post<any>(`${this.base}/analyze-room`, payload);
  }

  generateDesign(payload: {
    conversationId?: string | null;
    projectId?: string | null;
    designIndex?: number;
    design?: AiRecommendation;
    customPrompt?: string;
  }): Observable<
    ApiResponse<{
      mode?: string;
      conversationId: string;
      projectId: string;
      originalImageUrl?: string;
      wallRegions?: { name: string; role?: 'primary' | 'secondary' | 'accent'; points: { x: number; y: number }[] }[];
      excludeRegions?: { name: string; points: { x: number; y: number }[] }[];
      design?: AiRecommendation;
      generatedDesign?: AiGeneratedDesign;
      reply: string;
    }>
  > {
    return this.http.post<any>(`${this.base}/generate-design`, payload);
  }

  listConversations(): Observable<ApiResponse<{ conversations: AiConversation[] }>> {
    return this.http.get<any>(`${this.base}/conversations`);
  }

  getConversation(id: string): Observable<ApiResponse<{ conversation: AiConversation }>> {
    return this.http.get<any>(`${this.base}/conversations/${id}`);
  }

  deleteConversation(id: string): Observable<ApiResponse<null>> {
    return this.http.delete<any>(`${this.base}/conversations/${id}`);
  }
}
