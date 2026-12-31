import {
  Component,
  ElementRef,
  ViewChild,
  computed,
  inject,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { ApiService } from '../../../core/services/api.service';
import { AiService } from '../../../core/services/ai.service';
import { PaintEngineService } from '../../../core/services/paint-engine.service';
import { ToastService } from '../../../core/services/toast.service';
import {
  AiChatMessage,
  AiConversation,
  AiGeneratedDesign,
  AiRecommendation,
  Project,
  WallMask,
} from '../../../core/models/types';

const WELCOME_MESSAGE =
  'Hi! Welcome to SmartWall AI. I can help you transform your room with beautiful colours and interior design ideas. What would you like to explore today?';

const SUGGESTION_PROMPTS = [
  'Suggest suitable colour combinations',
  'Analyze my room and recommend colours',
  'Give my room a modern luxury makeover',
  'Suggest colours that match my furniture',
  'Create an accent wall design',
  'Make my room look brighter and more spacious',
];

@Component({
  selector: 'app-smartwall-ai',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    @if (auth.isAuthenticated()) {
      <div class="ai-anchor" [class.in-editor]="isInEditor()">

        @if (!isOpen()) {
          <button
            type="button"
            class="ai-fab"
            title="Ask Studio AI"
            aria-label="Ask Studio AI"
            (click)="openChat()"
          >
            <span>Studio AI</span>
          </button>
        }

        @if (isOpen()) {
          <section class="ai-window" [class.minimized]="isMinimized()" aria-label="SmartWall AI Assistant">
            <header class="ai-header">
              <div class="ai-brand">
                <span class="ai-sparkle-dot">&#10022;</span>
                <div>
                  <strong>SmartWall AI</strong>
                  <small>Interior Design Assistant</small>
                </div>
              </div>
              <div class="ai-header-actions">
                <button type="button" title="Conversation History" (click)="toggleHistory()">&#128337;</button>
                <button type="button" title="New Conversation" (click)="resetConversation()">&#8635;</button>
                <button type="button" title="Minimize" (click)="isMinimized.set(!isMinimized())">
                  {{ isMinimized() ? '&#9633;' : '&minus;' }}
                </button>
                <button type="button" title="Close" (click)="isOpen.set(false)">&times;</button>
              </div>
            </header>

            @if (!isMinimized()) {

              @if (showHistory()) {
                <div class="history-drawer">
                  <div class="drawer-head">
                    <strong>Recent Consultations</strong>
                    <button type="button" class="btn btn-ghost btn-sm" (click)="showHistory.set(false)">Back</button>
                  </div>
                  @if (pastConversations().length === 0) {
                    <p class="drawer-empty">No saved conversations yet.</p>
                  } @else {
                    @for (c of pastConversations(); track c._id) {
                      <div class="history-item" (click)="loadConversation(c._id)">
                        <strong>{{ c.title }}</strong>
                        <small>{{ c.updatedAt | date:'short' }}</small>
                      </div>
                    }
                  }
                </div>
              }

              <div class="ai-messages" #messagesContainer>
                @for (msg of messages(); track $index) {
                  <div class="msg-row" [class.user]="msg.role === 'user'" [class.assistant]="msg.role === 'assistant'">
                    <div class="msg-bubble">
                      @if (msg.imageUrl) {
                        <img [src]="api.resolveAssetUrl(msg.imageUrl)" alt="Room reference" class="msg-thumb" />
                      }
                      <p class="msg-text">{{ msg.content }}</p>

                      @if (msg.role === 'assistant' && $index > 0) {
                        <button type="button" class="copy-btn" (click)="copyText(msg.content)" title="Copy response">
                          Copy
                        </button>
                      }

                      @if ($any(msg).fallbackDesign && $any(msg).fallbackProjectId) {
                        <div class="gen-actions" style="margin-top: 8px;">
                          <button
                            type="button"
                            class="btn btn-primary btn-sm"
                            (click)="openInCanvasEditor($any(msg).fallbackProjectId, $any(msg).fallbackDesign)"
                          >
                            Open in Canvas Paint Editor
                          </button>
                        </div>
                      }

                      @if (msg.recommendations && msg.recommendations.length > 0) {
                        <div class="recs-list">
                          @for (rec of msg.recommendations; track rec.designName; let rIdx = $index) {
                            <div class="rec-card">
                              <div class="rec-head">
                                <strong>{{ rec.designName }}</strong>
                                <span class="rec-badge" [class.verified]="rec.catalogueMatch?.matched">
                                  {{ rec.catalogueMatch?.matched ? 'Catalogue Match' : 'AI Concept' }}
                                </span>
                              </div>
                              <div class="swatches-row">
                                <span class="swatch-pill" [style.background]="rec.primaryHex" [title]="rec.primaryColor"></span>
                                @if (rec.secondaryHex) {
                                  <span class="swatch-pill" [style.background]="rec.secondaryHex" [title]="rec.secondaryColor || ''"></span>
                                }
                                @if (rec.accentHex) {
                                  <span class="swatch-pill" [style.background]="rec.accentHex" [title]="rec.accentColor || ''"></span>
                                }
                                <small>{{ rec.primaryColor }} ({{ rec.primaryHex }}) &middot; {{ rec.finish }}</small>
                              </div>
                              <p class="rec-exp">{{ rec.explanation }}</p>
                              <button
                                type="button"
                                class="btn btn-primary btn-sm rec-vis-btn"
                                [disabled]="loading()"
                                (click)="visualizeRecommendation(rec, rIdx)"
                              >
                                Visualize in Room
                              </button>
                            </div>
                          }
                        </div>
                      }

                      @if (msg.generatedDesign) {
                        <div class="gen-card">
                          <img
                            [src]="api.resolveAssetUrl(msg.generatedDesign.generatedImageUrl)"
                            [alt]="msg.generatedDesign.designName"
                            class="gen-img"
                          />
                          <small class="gen-note">
                            AI-generated visual concept &mdash; not a pixel-perfect wall mask.
                          </small>
                          <div class="gen-actions">
                            <button
                              type="button"
                              class="btn btn-primary btn-sm"
                              (click)="editGeneratedDesign(msg.generatedDesign!)"
                            >
                              Edit This Design
                            </button>
                            <button
                              type="button"
                              class="btn btn-secondary btn-sm"
                              [disabled]="loading()"
                              (click)="tryAnotherDesign()"
                            >
                              Try Another Design
                            </button>
                          </div>
                        </div>
                      }
                    </div>
                  </div>
                }

                @if (!hasStartedConversation() && !loading()) {
                  <div class="chips-wrap">
                    @for (prompt of suggestionPrompts; track prompt) {
                      <button type="button" class="chip-btn" (click)="onSuggestionClick(prompt)">
                        {{ prompt }}
                      </button>
                    }
                  </div>
                }

                @if (showProjectPicker()) {
                  <div class="picker-card">
                    <div class="picker-head">
                      <strong>Select a Room from Your Projects</strong>
                      <button type="button" class="btn btn-ghost btn-sm" (click)="showProjectPicker.set(false)">&times;</button>
                    </div>
                    @if (userProjects().length === 0) {
                      <p class="picker-empty">No uploaded rooms yet. Use "Upload New Photo" instead.</p>
                    } @else {
                      <div class="picker-grid">
                        @for (p of userProjects(); track p._id) {
                          <button type="button" class="picker-item" (click)="analyzeExistingProject(p)">
                            <img [src]="api.resolveAssetUrl(p.originalImageUrl)" [alt]="p.projectName" />
                            <span>{{ p.projectName }}</span>
                          </button>
                        }
                      </div>
                    }
                  </div>
                }

                @if (loading()) {
                  <div class="msg-row assistant">
                    <div class="msg-bubble loading-bubble">
                      <span class="typing-dots"><span></span><span></span><span></span></span>
                      <span class="loading-label">{{ loadingStatus() }}</span>
                    </div>
                  </div>
                }
              </div>

              @if (showAttachMenu()) {
                <div class="attach-menu">
                  <button type="button" (click)="chatFileInput.click(); showAttachMenu.set(false)">
                    Upload New Room Photo
                  </button>
                  <button type="button" (click)="openProjectPicker()">
                    Select from My Projects
                  </button>
                </div>
              }

              <form class="ai-input-bar" (ngSubmit)="sendMessage()">
                <button
                  type="button"
                  class="attach-btn"
                  title="Attach or Select Room Image"
                  (click)="showAttachMenu.set(!showAttachMenu())"
                  [disabled]="loading()"
                >
                  &#128206;
                </button>
                <input
                  #chatFileInput
                  type="file"
                  accept=".jpg,.jpeg,.png,image/jpeg,image/png"
                  hidden
                  (change)="onFileAttached($event)"
                />
                <input
                  type="text"
                  class="chat-input"
                  [(ngModel)]="draftMessage"
                  name="draftMessage"
                  placeholder="Ask about colours, styles, or makeovers..."
                  [disabled]="loading()"
                />
                <button
                  type="submit"
                  class="send-btn"
                  [disabled]="loading() || !draftMessage.trim()"
                  title="Send"
                >
                  &#10148;
                </button>
              </form>
            }
          </section>
        }
      </div>
    }
  `,
  styles: [`
    .ai-anchor {
      position: fixed;
      bottom: 20px;
      right: 20px;
      z-index: 1200;
      &.in-editor {
        right: 20px;
        bottom: 64px;
      }
    }
    .ai-fab {
      height: 36px;
      padding: 0 14px;
      border-radius: 0;
      background: var(--ink);
      border: 1px solid var(--ink);
      color: var(--paper-bright);
      font-family: var(--font-mono);
      font-size: 0.76rem;
      letter-spacing: 0.1em;
      text-transform: uppercase;
      cursor: pointer;
      transition: var(--transition);
      &:hover {
        background: var(--sienna);
        border-color: var(--sienna);
      }
    }
    .ai-window {
      width: 372px;
      height: 500px;
      background: var(--paper-bright);
      border: 1px solid var(--ink);
      border-radius: 0;
      box-shadow: var(--shadow-lg);
      display: flex;
      flex-direction: column;
      overflow: hidden;
      &.minimized {
        height: auto;
      }
    }
    .ai-header {
      background: var(--ink);
      color: var(--paper-bright);
      padding: 12px 14px;
      display: flex;
      align-items: center;
      justify-content: space-between;
    }
    .ai-brand {
      display: flex;
      align-items: center;
      gap: 10px;
      strong { display: block; font-size: 0.94rem; }
      small { display: block; font-size: 0.78rem; color: #CFCBC0; }
    }
    .ai-sparkle-dot {
      width: 28px;
      height: 28px;
      border-radius: 0;
      border: 1px solid rgba(250, 248, 243, 0.28);
      background: transparent;
      color: var(--paper-bright);
      display: grid;
      place-items: center;
      font-size: 0.9rem;
    }
    .ai-header-actions {
      display: flex;
      gap: 4px;
      button {
        background: transparent;
        border: 1px solid transparent;
        color: rgba(250, 248, 243, 0.72);
        font-size: 0.95rem;
        width: 28px;
        height: 28px;
        border-radius: 0;
        cursor: pointer;
        &:hover { border-color: rgba(250, 248, 243, 0.35); color: var(--paper-bright); }
      }
    }
    .history-drawer {
      flex: 1;
      overflow-y: auto;
      padding: 14px;
      background: var(--paper);
    }
    .drawer-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 10px;
      strong { font-family: var(--font-mono); font-size: 0.7rem; text-transform: uppercase; letter-spacing: 0.1em; }
    }
    .drawer-empty { color: var(--ink-muted); font-size: 0.82rem; }
    .history-item {
      padding: 10px 12px;
      background: var(--paper-bright);
      border: 1px solid var(--rule);
      border-radius: 0;
      margin-bottom: 8px;
      cursor: pointer;
      strong { display: block; font-size: 0.84rem; color: var(--ink); }
      small { color: var(--ink-muted); font-family: var(--font-mono); font-size: 0.76rem; }
      &:hover { border-color: var(--ink); }
    }
    .ai-messages {
      flex: 1;
      overflow-y: auto;
      padding: 14px;
      background: var(--paper);
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .msg-row {
      display: flex;
      &.user { justify-content: flex-end; }
      &.assistant { justify-content: flex-start; }
    }
    .msg-bubble {
      max-width: 90%;
      padding: 10px 13px;
      border-radius: 0;
      font-size: 0.84rem;
      line-height: 1.5;
      position: relative;
    }
    .user .msg-bubble {
      background: var(--ink);
      color: var(--paper-bright);
      border: 1px solid var(--ink);
    }
    .assistant .msg-bubble {
      background: var(--paper-bright);
      color: var(--ink);
      border: 1px solid var(--rule);
    }
    .msg-text { margin: 0; white-space: pre-wrap; }
    .msg-thumb {
      width: 100%;
      max-height: 130px;
      object-fit: cover;
      border-radius: 0;
      border: 1px solid var(--rule);
      margin-bottom: 8px;
    }
    .copy-btn {
      margin-top: 6px;
      background: none;
      border: none;
      font-family: var(--font-mono);
      font-size: 0.74rem;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      color: var(--ink-muted);
      cursor: pointer;
      padding: 0;
      &:hover { color: var(--sienna); }
    }
    .chips-wrap {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      margin-top: 4px;
    }
    .chip-btn {
      text-align: left;
      padding: 7px 10px;
      border-radius: 0;
      border: 1px solid var(--rule-strong);
      background: var(--paper-bright);
      color: var(--ink);
      font-size: 0.76rem;
      font-weight: 500;
      cursor: pointer;
      transition: var(--transition);
      &:hover {
        background: var(--ink);
        color: var(--paper-bright);
        border-color: var(--ink);
      }
    }
    .recs-list {
      display: flex;
      flex-direction: column;
      gap: 8px;
      margin-top: 10px;
    }
    .rec-card {
      padding: 10px;
      border-radius: 0;
      background: var(--paper);
      border: 1px solid var(--rule);
    }
    .rec-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 6px;
      margin-bottom: 6px;
      strong { font-size: 0.8rem; color: var(--ink); }
    }
    .rec-badge {
      font-family: var(--font-mono);
      font-size: 0.7rem;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      padding: 2px 6px;
      border-radius: 0;
      border: 1px solid var(--rule-strong);
      background: var(--paper-bright);
      color: var(--ink-soft);
      white-space: nowrap;
      &.verified {
        border-color: var(--verdigris);
        color: var(--verdigris);
      }
    }
    .swatches-row {
      display: flex;
      align-items: center;
      gap: 6px;
      margin-bottom: 6px;
      small { font-family: var(--font-mono); font-size: 0.76rem; color: var(--ink-soft); }
    }
    .swatch-pill {
      width: 18px;
      height: 18px;
      border-radius: 0;
      border: 1px solid rgba(26, 25, 22, 0.25);
      flex-shrink: 0;
    }
    .rec-exp {
      font-size: 0.76rem;
      color: var(--ink-soft);
      margin: 0 0 8px;
    }
    .rec-vis-btn { width: 100%; font-size: 0.72rem; padding: 7px 10px; }
    .gen-card {
      margin-top: 10px;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .gen-img {
      width: 100%;
      border-radius: 0;
      border: 1px solid var(--rule-strong);
    }
    .gen-note { font-family: var(--font-mono); font-size: 0.74rem; color: var(--ink-muted); }
    .gen-actions {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 6px;
      button { font-size: 0.7rem; padding: 7px 8px; }
    }
    .picker-card {
      background: var(--paper-bright);
      border: 1px solid var(--rule-strong);
      border-radius: 0;
      padding: 10px;
    }
    .picker-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 0.8rem;
      margin-bottom: 8px;
    }
    .picker-empty { font-size: 0.78rem; color: var(--ink-muted); margin: 0; }
    .picker-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 8px;
      max-height: 160px;
      overflow-y: auto;
    }
    .picker-item {
      border: 1px solid var(--rule);
      border-radius: 0;
      padding: 4px;
      background: var(--paper);
      cursor: pointer;
      text-align: left;
      img { width: 100%; height: 56px; object-fit: cover; border-radius: 0; display: block; }
      span { display: block; font-size: 0.7rem; margin-top: 4px; color: var(--ink); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      &:hover { border-color: var(--ink); }
    }
    .loading-bubble {
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .loading-label { font-family: var(--font-mono); font-size: 0.8rem; color: var(--ink-soft); }
    .typing-dots {
      display: inline-flex;
      gap: 3px;
      span {
        width: 5px;
        height: 5px;
        border-radius: 0;
        background: var(--sienna);
        animation: bounce 1.1s infinite ease-in-out;
        &:nth-child(2) { animation-delay: 0.15s; }
        &:nth-child(3) { animation-delay: 0.3s; }
      }
    }
    @keyframes bounce {
      0%, 80%, 100% { transform: scale(0.6); opacity: 0.45; }
      40% { transform: scale(1); opacity: 1; }
    }
    .attach-menu {
      background: var(--paper);
      border-top: 1px solid var(--rule);
      padding: 8px 12px;
      display: flex;
      gap: 8px;
      button {
        flex: 1;
        padding: 7px 8px;
        font-family: var(--font-mono);
        font-size: 0.68rem;
        text-transform: uppercase;
        letter-spacing: 0.05em;
        border-radius: 0;
        border: 1px solid var(--rule-strong);
        background: var(--paper-bright);
        color: var(--ink);
        cursor: pointer;
        &:hover { background: var(--ink); color: var(--paper-bright); border-color: var(--ink); }
      }
    }
    .ai-input-bar {
      display: flex;
      align-items: center;
      gap: 6px;
      padding: 10px 12px;
      background: var(--paper-bright);
      border-top: 1px solid var(--rule);
    }
    .attach-btn, .send-btn {
      width: 34px;
      height: 34px;
      border-radius: 0;
      border: 1px solid var(--rule-strong);
      background: var(--paper);
      color: var(--ink);
      cursor: pointer;
      display: grid;
      place-items: center;
      flex-shrink: 0;
    }
    .send-btn {
      background: var(--ink);
      color: var(--paper-bright);
      border-color: var(--ink);
      &:disabled { opacity: 0.4; cursor: not-allowed; }
      &:not(:disabled):hover { background: var(--sienna); border-color: var(--sienna); }
    }
    .chat-input {
      flex: 1;
      border: 1px solid var(--rule-strong);
      background: var(--paper);
      color: var(--ink);
      border-radius: 0;
      padding: 8px 10px;
      font-size: 0.84rem;
      outline: none;
      &:focus { border-color: var(--ink); background: var(--paper-bright); }
    }
    @media (max-width: 960px) {
      .ai-anchor { right: 14px; bottom: 72px; }
      .ai-anchor.in-editor { right: 14px; bottom: 72px; }
    }
    @media (max-width: 520px) {
      .ai-anchor { right: 12px; bottom: 72px; left: auto; }
      .ai-window {
        position: fixed;
        left: 10px;
        right: 10px;
        bottom: 68px;
        width: auto;
        height: min(72vh, 500px);
        border-radius: 0;
      }
    }
  `],
})
export class SmartWallAiComponent {
  @ViewChild('messagesContainer') messagesContainer?: ElementRef<HTMLDivElement>;

  auth = inject(AuthService);
  api = inject(ApiService);
  private aiService = inject(AiService);
  private paintEngine = inject(PaintEngineService);
  private toast = inject(ToastService);
  private router = inject(Router);

  isOpen = signal(false);
  isMinimized = signal(false);
  loading = signal(false);
  loadingStatus = signal('Thinking...');
  showAttachMenu = signal(false);
  showProjectPicker = signal(false);
  showHistory = signal(false);

  conversationId = signal<string | null>(null);
  activeProjectId = signal<string | null>(null);
  activeImageUrl = signal<string | null>(null);
  userProjects = signal<Project[]>([]);
  pastConversations = signal<AiConversation[]>([]);

  messages = signal<AiChatMessage[]>([
    { role: 'assistant', content: WELCOME_MESSAGE },
  ]);

  draftMessage = '';
  suggestionPrompts = SUGGESTION_PROMPTS;

  hasStartedConversation = computed(() => this.messages().length > 1);
  isInEditor = computed(() => this.router.url.startsWith('/editor'));

  openChat(): void {
    this.isOpen.set(true);
    this.isMinimized.set(false);
  }

  onSuggestionClick(prompt: string): void {
    if (prompt.toLowerCase().includes('analyze my room')) {
      this.messages.update((list) => [
        ...list,
        { role: 'user', content: prompt },
        {
          role: 'assistant',
          content:
            'Please upload a room photograph or select one of your existing Smart Wall projects below so I can analyze it.',
        },
      ]);
      this.openProjectPicker();
      this.scrollToBottom();
      return;
    }
    this.submitMessage(prompt);
  }

  sendMessage(): void {
    const text = this.draftMessage.trim();
    if (!text) return;
    this.draftMessage = '';
    this.submitMessage(text);
  }

  private submitMessage(text: string): void {
    this.messages.update((list) => [...list, { role: 'user', content: text }]);
    this.loading.set(true);
    this.loadingStatus.set('Finding suitable design combinations...');
    this.scrollToBottom();

    const editorProjectId = this.extractEditorProjectId();
    const projectId = this.activeProjectId() || editorProjectId;

    this.aiService
      .chat({
        message: text,
        conversationId: this.conversationId(),
        projectId,
      })
      .subscribe({
        next: (res) => {
          this.loading.set(false);
          this.conversationId.set(res.data.conversationId);
          this.messages.update((list) => [
            ...list,
            {
              role: 'assistant',
              content: res.data.reply,
              recommendations: res.data.recommendations,
              generatedDesign: res.data.generatedDesign || undefined,
            },
          ]);
          this.scrollToBottom();
        },
        error: (err) => {
          this.loading.set(false);
          const msg = err.error?.message || 'Unable to reach SmartWall AI right now.';
          this.messages.update((list) => [...list, { role: 'assistant', content: msg }]);
          this.scrollToBottom();
        },
      });
  }

  onFileAttached(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;

    if (!['image/jpeg', 'image/jpg', 'image/png'].includes(file.type)) {
      this.toast.error('Please upload a JPG, JPEG, or PNG room image.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      this.toast.error('Image must be 10 MB or smaller.');
      return;
    }

    this.showProjectPicker.set(false);
    this.messages.update((list) => [
      ...list,
      { role: 'user', content: `Analyze this room (${file.name}) and recommend colours.` },
    ]);
    this.loading.set(true);
    this.loadingStatus.set('Analyzing your room...');
    this.scrollToBottom();

    this.aiService
      .analyzeRoomWithFile(file, { conversationId: this.conversationId() })
      .subscribe({
        next: (res) => {
          this.loading.set(false);
          this.conversationId.set(res.data.conversationId);
          this.activeProjectId.set(res.data.projectId);
          this.activeImageUrl.set(res.data.imageUrl);
          this.messages.update((list) => [
            ...list,
            {
              role: 'assistant',
              content: res.data.reply,
              recommendations: res.data.recommendations,
            },
          ]);
          this.scrollToBottom();
        },
        error: (err) => {
          this.loading.set(false);
          this.messages.update((list) => [
            ...list,
            { role: 'assistant', content: err.error?.message || 'Room analysis failed.' },
          ]);
          this.scrollToBottom();
        },
      });
  }

  openProjectPicker(): void {
    this.showAttachMenu.set(false);
    this.showProjectPicker.set(true);
    this.api.getProjects({ limit: 8 }).subscribe({
      next: (res) => this.userProjects.set(res.data.projects),
      error: () => {},
    });
  }

  analyzeExistingProject(proj: Project): void {
    this.showProjectPicker.set(false);
    this.activeProjectId.set(proj._id);
    this.activeImageUrl.set(proj.originalImageUrl);

    this.messages.update((list) => [
      ...list,
      {
        role: 'user',
        content: `Analyze "${proj.projectName}" and recommend colours.`,
        imageUrl: proj.originalImageUrl,
      },
    ]);
    this.loading.set(true);
    this.loadingStatus.set('Analyzing your room...');
    this.scrollToBottom();

    this.aiService
      .analyzeRoomFromProject({
        projectId: proj._id,
        conversationId: this.conversationId(),
      })
      .subscribe({
        next: (res) => {
          this.loading.set(false);
          this.conversationId.set(res.data.conversationId);
          this.messages.update((list) => [
            ...list,
            {
              role: 'assistant',
              content: res.data.reply,
              recommendations: res.data.recommendations,
            },
          ]);
          this.scrollToBottom();
        },
        error: (err) => {
          this.loading.set(false);
          this.messages.update((list) => [
            ...list,
            { role: 'assistant', content: err.error?.message || 'Room analysis failed.' },
          ]);
          this.scrollToBottom();
        },
      });
  }

  visualizeRecommendation(rec: AiRecommendation, index: number): void {
    const editorProjectId = this.extractEditorProjectId();
    const projectId = this.activeProjectId() || editorProjectId;

    if (!this.activeImageUrl() && !projectId) {
      this.toast.info('Please attach or select a room image first.');
      this.openProjectPicker();
      return;
    }

    this.loading.set(true);
    this.loadingStatus.set('Creating your room makeover...');
    this.scrollToBottom();

    this.aiService
      .generateDesign({
        conversationId: this.conversationId(),
        projectId,
        designIndex: index,
        design: rec,
      })
      .subscribe({
        next: async (res) => {
          this.conversationId.set(res.data.conversationId);
          this.activeProjectId.set(res.data.projectId);

          if (res.data.mode === 'ai_canvas_preview' && res.data.originalImageUrl && res.data.design) {
            try {
              const rendered = await this.renderAiWallPreview({
                projectId: res.data.projectId,
                originalImageUrl: res.data.originalImageUrl,
                wallRegions: res.data.wallRegions || [],
                excludeRegions: res.data.excludeRegions || [],
                design: res.data.design,
              });
              this.loading.set(false);
              this.messages.update((list) => [
                ...list,
                {
                  role: 'assistant',
                  content: res.data.reply,
                  generatedDesign: rendered,
                },
              ]);
              this.scrollToBottom();
              return;
            } catch {
              this.loading.set(false);
              this.messages.update((list) => [
                ...list,
                {
                  role: 'assistant',
                  content: 'Click below to preview this colour directly in the Canvas Paint Editor.',
                  fallbackProjectId: res.data.projectId,
                  fallbackDesign: rec,
                } as any,
              ]);
              this.scrollToBottom();
              return;
            }
          }

          this.loading.set(false);
          this.messages.update((list) => [
            ...list,
            {
              role: 'assistant',
              content: res.data.reply,
              generatedDesign: res.data.generatedDesign,
            },
          ]);
          this.scrollToBottom();
        },
        error: (err) => {
          this.loading.set(false);
          const msg =
            err.error?.message ||
            'AI image generation is unavailable. You can still use the interactive Canvas Paint Editor.';
          this.messages.update((list) => [
            ...list,
            {
              role: 'assistant',
              content: msg,
              fallbackProjectId: projectId,
              fallbackDesign: rec,
            } as any,
          ]);
          this.scrollToBottom();
        },
      });
  }

  editGeneratedDesign(design: AiGeneratedDesign): void {
    const projectId = design.projectId || this.activeProjectId();
    if (!projectId) {
      this.toast.error('No linked project found for this design.');
      return;
    }
    this.isMinimized.set(true);
    if ((design as any).isCanvasPreview) {
      this.router.navigate(['/editor', projectId]);
      return;
    }
    this.router.navigate(['/editor', projectId], {
      queryParams: {
        aiImage: design.generatedImageUrl,
        designName: design.designName,
      },
    });
  }

  openInCanvasEditor(projectId: string, design: AiRecommendation): void {
    this.isMinimized.set(true);
    this.router.navigate(['/editor', projectId], {
      queryParams: {
        suggestedHex: design.primaryHex,
        suggestedName: design.primaryColor,
      },
    });
  }

  tryAnotherDesign(): void {
    this.submitMessage('Show another colour combination for my room.');
  }

  toggleHistory(): void {
    const next = !this.showHistory();
    this.showHistory.set(next);
    if (next) {
      this.aiService.listConversations().subscribe({
        next: (res) => this.pastConversations.set(res.data.conversations),
      });
    }
  }

  loadConversation(id: string): void {
    this.aiService.getConversation(id).subscribe({
      next: (res) => {
        const conv = res.data.conversation;
        this.conversationId.set(conv._id);
        this.activeProjectId.set(conv.projectId || null);
        this.activeImageUrl.set(conv.activeImageUrl || null);
        this.messages.set(
          conv.messages.length ? conv.messages : [{ role: 'assistant', content: WELCOME_MESSAGE }]
        );
        this.showHistory.set(false);
        this.scrollToBottom();
      },
    });
  }

  resetConversation(): void {
    this.conversationId.set(null);
    this.activeImageUrl.set(null);
    this.showHistory.set(false);
    this.showProjectPicker.set(false);
    this.messages.set([{ role: 'assistant', content: WELCOME_MESSAGE }]);
  }

  copyText(text: string): void {
    navigator.clipboard?.writeText(text);
    this.toast.success('Copied to clipboard.');
  }

  private async renderAiWallPreview(params: {
    projectId: string;
    originalImageUrl: string;
    wallRegions: { name: string; role?: 'primary' | 'secondary' | 'accent'; points: { x: number; y: number }[] }[];
    excludeRegions?: { name: string; points: { x: number; y: number }[] }[];
    design: AiRecommendation;
  }): Promise<AiGeneratedDesign> {
    const imgUrl = this.api.resolveAssetUrl(params.originalImageUrl);
    const img = await this.paintEngine.loadImage(imgUrl);
    const w = img.naturalWidth || img.width;
    const h = img.naturalHeight || img.height;

    const toPixelPoints = (pts: { x: number; y: number }[]) =>
      (pts || []).map((p) => ({
        x: Math.round((p.x <= 1 ? p.x : p.x / 100) * w),
        y: Math.round((p.y <= 1 ? p.y : p.y / 100) * h),
      }));

    const subtractMasks: WallMask[] = (params.excludeRegions || [])
      .filter((r) => r.points && r.points.length >= 3)
      .map((reg, idx) => ({
        id: `ai-cutout-${idx + 1}`,
        name: reg.name || `Cutout ${idx + 1}`,
        type: 'polygon',
        mode: 'subtract',
        closed: true,
        points: toPixelPoints(reg.points),
      }));

    const validRegions = (params.wallRegions || []).filter((r) => r.points && r.points.length >= 3);
    const roleGroups: { role: 'primary' | 'secondary' | 'accent'; hex: string }[] = [
      { role: 'primary', hex: params.design.primaryHex },
      ...(params.design.secondaryHex ? [{ role: 'secondary' as const, hex: params.design.secondaryHex }] : []),
      ...(params.design.accentHex ? [{ role: 'accent' as const, hex: params.design.accentHex }] : []),
    ];

    const outCanvas = document.createElement('canvas');
    let currentSource: HTMLImageElement | HTMLCanvasElement = img;
    const allMasks: WallMask[] = [];

    for (const group of roleGroups) {
      const regionsForRole = validRegions.filter((r) => (r.role || 'primary') === group.role);
      if (regionsForRole.length === 0) continue;

      const roleMasks: WallMask[] = regionsForRole.map((reg, idx) => ({
        id: `ai-${group.role}-${idx + 1}`,
        name: reg.name || `${group.role} wall`,
        type: 'polygon',
        mode: 'add',
        closed: true,
        points: toPixelPoints(reg.points),
      }));
      allMasks.push(...roleMasks);

      const maskCanvas = await this.paintEngine.buildMaskCanvas(w, h, [...roleMasks, ...subtractMasks]);
      const stepImg =
        currentSource instanceof HTMLCanvasElement
          ? await this.paintEngine.loadImage(currentSource.toDataURL('image/png'))
          : currentSource;

      await this.paintEngine.renderPaintedRoom({
        sourceImage: stepImg,
        maskCanvas,
        targetCanvas: outCanvas,
        hexColor: group.hex,
        settings: {
          blendMode: 'color',
          opacity: 0.88,
          brightness: 0,
          saturation: 0,
          finish: params.design.finish || 'Matte',
        },
        maxDimension: 1200,
        smartEdgeRefine: true,
      });
      currentSource = outCanvas;
    }

    allMasks.push(...subtractMasks);
    const dataUrl = outCanvas.toDataURL('image/png');

    this.api
      .updateProject(params.projectId, {
        wallMasks: allMasks,
        selectedColors: [
          {
            regionId: 'primary',
            name: params.design.primaryColor,
            hexCode: params.design.primaryHex,
            finish: params.design.finish || 'Matte',
            opacity: 0.85,
            blendMode: 'color',
          },
          ...(params.design.secondaryHex
            ? [
                {
                  regionId: 'secondary',
                  name: params.design.secondaryColor || 'Secondary',
                  hexCode: params.design.secondaryHex,
                  finish: params.design.finish || 'Matte',
                  opacity: 0.85,
                  blendMode: 'color' as const,
                },
              ]
            : []),
          ...(params.design.accentHex
            ? [
                {
                  regionId: 'accent',
                  name: params.design.accentColor || 'Accent',
                  hexCode: params.design.accentHex,
                  finish: params.design.finish || 'Matte',
                  opacity: 0.85,
                  blendMode: 'color' as const,
                },
              ]
            : []),
        ],
      })
      .subscribe({ error: () => {} });

    let finalUrl = dataUrl;
    try {
      const exp = await new Promise<string>((resolve) => {
        this.api.exportProject(params.projectId, dataUrl).subscribe({
          next: (r) => resolve(r.data.finalImageUrl || dataUrl),
          error: () => resolve(dataUrl),
        });
      });
      finalUrl = exp;
    } catch {

    }

    return {
      designVersion: 1,
      generatedImageUrl: finalUrl,
      originalImageUrl: params.originalImageUrl,
      designName: params.design.designName,
      description: params.design.explanation,
      projectId: params.projectId,
      isCanvasPreview: true,
    } as any;
  }

  private extractEditorProjectId(): string | null {
    const match = /^\/editor\/([^/?]+)/.exec(this.router.url);
    return match ? match[1] : null;
  }

  private scrollToBottom(): void {
    setTimeout(() => {
      const el = this.messagesContainer?.nativeElement;
      if (el) el.scrollTop = el.scrollHeight;
    }, 50);
  }
}
