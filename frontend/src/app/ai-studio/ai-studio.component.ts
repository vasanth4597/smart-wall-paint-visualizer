import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ApiService } from '../core/services/api.service';
import { AiService } from '../core/services/ai.service';
import { ToastService } from '../core/services/toast.service';
import { AiRecommendation, Moodboard, Project } from '../core/models/types';

@Component({
  selector: 'app-ai-studio',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <div class="ai-page">
      <header class="page-head">
        <div>
          <span class="mono-label">AI Interior Design Studio</span>
          <h1>Colour Intelligence &amp; Concepts.</h1>
        </div>
        <span class="status-tag" [class.live]="aiStatus().configured">
          {{ aiStatus().configured ? 'AI Assistant Ready' : 'Temporarily Unavailable' }}
        </span>
      </header>

      <nav class="tab-row">
        <button type="button" [class.active]="tab() === 'makeover'" (click)="tab.set('makeover')">AI Room Makeover</button>
        <button type="button" [class.active]="tab() === 'consultant'" (click)="tab.set('consultant')">Colour Consultant</button>
        <button type="button" [class.active]="tab() === 'assistant'" (click)="tab.set('assistant')">Design Assistant</button>
        <button type="button" [class.active]="tab() === 'moodboard'" (click)="tab.set('moodboard')">Moodboard Generator</button>
      </nav>

      @if (tab() === 'makeover') {
        <div class="two-col">
          <section class="panel">
            <h3>Upload Room &amp; Select Style</h3>
            <p class="muted">Upload a JPG or PNG room photo. Original uploads are always preserved.</p>
            <input type="file" accept=".jpg,.jpeg,.png" (change)="onFileSelected($event)" class="form-control" />
            <div class="style-grid">
              @for (s of styles; track s) {
                <button type="button" class="chip" [class.active]="selectedStyle() === s" (click)="selectedStyle.set(s)">{{ s }}</button>
              }
            </div>
            <button type="button" class="btn btn-primary" [disabled]="busy() || !pickedFile" (click)="runMakeover()">
              {{ busy() ? 'Analyzing...' : 'Generate Design Concepts' }}
            </button>
            <small class="disclaimer">AI concepts are visual inspiration previews, not pixel-exact editable 3D room models.</small>
          </section>

          <section class="panel">
            <h3>Results</h3>
            @if (makeoverReply()) {
              <p class="reply-txt">{{ makeoverReply() }}</p>
            }
            @if (makeoverRecs().length === 0) {
              <p class="muted">Upload a room photograph and choose a style to generate personalized concepts.</p>
            } @else {
              <div class="rec-stack">
                @for (rec of makeoverRecs(); track rec.designName) {
                  <article class="rec-item">
                    <div class="sw-row">
                      <span class="sq" [style.background]="rec.primaryHex"></span>
                      <span class="sq" [style.background]="rec.secondaryHex || '#F5F1E9'"></span>
                      <span class="sq" [style.background]="rec.accentHex || '#B86F50'"></span>
                      <div>
                        <strong>{{ rec.designName }}</strong>
                        <small>{{ rec.primaryColor }} ({{ rec.primaryHex }}) &middot; {{ rec.finish }}</small>
                      </div>
                    </div>
                    <p>{{ rec.explanation }}</p>
                    @if (linkedProjectId()) {
                      <button type="button" class="btn btn-secondary btn-sm" (click)="openInEditor(rec)">Apply in Visualizer</button>
                    }
                  </article>
                }
              </div>
            }
          </section>
        </div>
      }

      @if (tab() === 'consultant') {
        <div class="two-col">
          <section class="panel">
            <h3>Room Profile</h3>
            <div class="form-grid">
              <label class="form-group"><span class="form-label">Room Type</span>
                <select class="form-control" [(ngModel)]="consult.roomType">
                  <option>Living Room</option><option>Bedroom</option><option>Kitchen</option><option>Dining Room</option><option>Study Room</option><option>Office</option>
                </select>
              </label>
              <label class="form-group"><span class="form-label">Lighting</span>
                <select class="form-control" [(ngModel)]="consult.lighting">
                  <option>Abundant Natural Daylight</option><option>North-Facing Cool Light</option><option>Warm Afternoon Sun</option><option>Primarily Artificial Warm</option>
                </select>
              </label>
              <label class="form-group"><span class="form-label">Furniture</span>
                <input class="form-control" [(ngModel)]="consult.furniture" placeholder="e.g. Walnut wood, cream linen sofa" />
              </label>
              <label class="form-group"><span class="form-label">Flooring</span>
                <input class="form-control" [(ngModel)]="consult.flooring" placeholder="e.g. Oak, Kota stone, white marble" />
              </label>
              <label class="form-group"><span class="form-label">Atmosphere</span>
                <input class="form-control" [(ngModel)]="consult.atmosphere" placeholder="e.g. Calm, inviting, airy" />
              </label>
              <label class="form-group"><span class="form-label">Colour Preference</span>
                <input class="form-control" [(ngModel)]="consult.colorPreference" placeholder="e.g. Earthy greens & neutrals" />
              </label>
              <label class="form-group"><span class="form-label">Style</span>
                <select class="form-control" [(ngModel)]="consult.style">
                  @for (s of styles; track s) { <option>{{ s }}</option> }
                </select>
              </label>
              <label class="form-group"><span class="form-label">Budget</span>
                <select class="form-control" [(ngModel)]="consult.budget">
                  <option>Value</option><option>Moderate</option><option>Premium</option>
                </select>
              </label>
            </div>
            <button type="button" class="btn btn-primary" [disabled]="busy()" (click)="runConsultant()">
              {{ busy() ? 'Consulting...' : 'Get Colour Consultation' }}
            </button>
          </section>

          <section class="panel">
            <h3>Design Guidance</h3>
            @if (consultReply()) {
              <p class="reply-txt">{{ consultReply() }}</p>
            } @else {
              <p class="muted">Complete your room profile to receive tailored colour harmony, accent-wall placement, and lighting advice.</p>
            }
            @for (rec of consultRecs(); track rec.designName) {
              <article class="rec-item">
                <div class="sw-row">
                  <span class="sq" [style.background]="rec.primaryHex"></span>
                  <span class="sq" [style.background]="rec.secondaryHex || '#F5F1E9'"></span>
                  <span class="sq" [style.background]="rec.accentHex || '#B86F50'"></span>
                  <div>
                    <strong>{{ rec.designName }}</strong>
                    <small>{{ rec.primaryColor }} ({{ rec.primaryHex }}) &middot; {{ rec.finish }}</small>
                  </div>
                </div>
                <p>{{ rec.explanation }}</p>
              </article>
            }
          </section>
        </div>
      }

      @if (tab() === 'assistant') {
        <section class="panel chat-panel">
          <div class="chat-prompts">
            @for (p of starterPrompts; track p) {
              <button type="button" class="chip" (click)="askAssistant(p)">{{ p }}</button>
            }
          </div>
          <div class="chat-log">
            @for (m of chatLog(); track $index) {
              <div class="bubble" [class.user]="m.role === 'user'">
                <strong>{{ m.role === 'user' ? 'You' : 'SmartWall AI' }}</strong>
                <p>{{ m.content }}</p>
              </div>
            }
          </div>
          <form class="chat-bar" (ngSubmit)="askAssistant(chatInput)">
            <input class="form-control" [(ngModel)]="chatInput" name="chatInput" placeholder="Ask about colour harmony, undertones, or accent walls..." />
            <button type="submit" class="btn btn-primary" [disabled]="busy() || !chatInput.trim()">Send</button>
          </form>
        </section>
      }

      @if (tab() === 'moodboard') {
        <div class="two-col">
          <section class="panel">
            <h3>Generate Moodboard</h3>
            <label class="form-group"><span class="form-label">Interior Style</span>
              <select class="form-control" [(ngModel)]="moodStyle">
                @for (s of styles; track s) { <option>{{ s }}</option> }
              </select>
            </label>
            <label class="form-group"><span class="form-label">Room Type</span>
              <select class="form-control" [(ngModel)]="moodRoom">
                <option>Living Room</option><option>Bedroom</option><option>Kitchen</option><option>Dining Room</option><option>Study Room</option>
              </select>
            </label>
            <label class="form-group"><span class="form-label">Notes / Preferences</span>
              <textarea rows="3" class="form-control" [(ngModel)]="moodNote" placeholder="Optional notes on textures, timber, or mood..."></textarea>
            </label>
            <button type="button" class="btn btn-primary" [disabled]="busy()" (click)="runMoodboard()">
              {{ busy() ? 'Generating...' : 'Generate Moodboard' }}
            </button>
          </section>

          <section class="panel">
            @if (activeMoodboard(); as mb) {
              <h3>{{ mb.title }}</h3>
              <div class="mb-swatches">
                @for (wc of mb.wallColors; track wc.hexCode) {
                  <div class="mb-tile"><div class="mb-fill" [style.background]="wc.hexCode"></div><strong>{{ wc.name }}</strong><small>{{ wc.hexCode }} &middot; {{ wc.role }}</small></div>
                }
                @for (ac of mb.accentColors; track ac.hexCode) {
                  <div class="mb-tile"><div class="mb-fill" [style.background]="ac.hexCode"></div><strong>{{ ac.name }}</strong><small>{{ ac.hexCode }} &middot; Accent</small></div>
                }
              </div>
              <dl class="mb-meta">
                <div><dt>Textures</dt><dd>{{ mb.textures.join(', ') }}</dd></div>
                <div><dt>Flooring</dt><dd>{{ mb.flooring }}</dd></div>
                <div><dt>Furniture</dt><dd>{{ mb.furniture }}</dd></div>
                <div><dt>Lighting</dt><dd>{{ mb.lighting }}</dd></div>
              </dl>
              <p class="reply-txt">{{ mb.rationale }}</p>
              @if (projects().length) {
                <div class="save-mb-row">
                  <select class="form-control" [(ngModel)]="targetProjectId">
                    @for (p of projects(); track p._id) { <option [value]="p._id">{{ p.projectName }}</option> }
                  </select>
                  <button type="button" class="btn btn-secondary btn-sm" (click)="saveMoodboardToProject(mb)">Save to Project</button>
                </div>
              } @else {
                <a routerLink="/upload" class="btn btn-secondary btn-sm">Upload a Room to Save</a>
              }
            } @else {
              <p class="muted">Generate a curated moodboard combining wall tones, accents, textures, flooring, and lighting.</p>
            }
          </section>
        </div>
      }
    </div>
  `,
  styles: [`
    .ai-page { max-width: 1320px; margin: 0 auto; padding: 32px 28px 80px; }
    .page-head { display: flex; justify-content: space-between; align-items: flex-end; flex-wrap: wrap; gap: 16px; border-bottom: 1px solid var(--charcoal); padding-bottom: 20px; margin-bottom: 22px; h1 { margin: 6px 0 0; font-size: clamp(2.1rem, 3.8vw, 3.1rem); } }
    .status-tag { padding: 5px 12px; border: 1px solid var(--rule-strong); font-size: 0.72rem; font-weight: 600; letter-spacing: 0.08em; text-transform: uppercase; color: var(--warm-grey); &.live { border-color: var(--olive); color: var(--olive-dark); background: var(--olive-soft); } }
    .tab-row { display: flex; gap: 4px; overflow-x: auto; border-bottom: 1px solid var(--rule); margin-bottom: 24px; button { padding: 11px 18px; background: none; border: none; border-bottom: 2px solid transparent; font-size: 0.78rem; font-weight: 600; letter-spacing: 0.07em; text-transform: uppercase; color: var(--warm-grey); cursor: pointer; white-space: nowrap; &.active { color: var(--charcoal); border-bottom-color: var(--terracotta); } } }
    .two-col { display: grid; grid-template-columns: 0.95fr 1.05fr; gap: 22px; }
    .panel { background: var(--soft-white); border: 1px solid var(--rule); padding: 24px; display: flex; flex-direction: column; gap: 14px; h3 { margin: 0; font-size: 1.55rem; } }
    .form-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
    .style-grid, .chat-prompts { display: flex; flex-wrap: wrap; gap: 6px; }
    .chip { padding: 6px 12px; border: 1px solid var(--rule-strong); background: var(--ivory); font-size: 0.76rem; cursor: pointer; &.active, &:hover { background: var(--charcoal); color: var(--soft-white); border-color: var(--charcoal); } }
    .muted { color: var(--warm-grey); font-size: 0.9rem; margin: 0; }
    .disclaimer { font-size: 0.76rem; color: var(--warm-grey); }
    .reply-txt { font-size: 0.94rem; color: var(--charcoal); margin: 0; white-space: pre-wrap; }
    .rec-stack { display: flex; flex-direction: column; gap: 12px; }
    .rec-item { border: 1px solid var(--rule); padding: 14px; background: var(--ivory); p { font-size: 0.86rem; color: var(--ink-soft); margin: 8px 0; } }
    .sw-row { display: flex; align-items: center; gap: 8px; strong { display: block; font-size: 0.92rem; } small { color: var(--warm-grey); font-size: 0.76rem; } }
    .sq { width: 28px; height: 28px; border: 1px solid rgba(0,0,0,0.16); flex-shrink: 0; }
    .chat-panel { max-width: 900px; }
    .chat-log { display: flex; flex-direction: column; gap: 10px; max-height: 400px; overflow-y: auto; padding: 12px; background: var(--ivory); border: 1px solid var(--rule); }
    .bubble { padding: 10px 14px; background: var(--soft-white); border: 1px solid var(--rule); max-width: 85%; strong { font-size: 0.72rem; text-transform: uppercase; letter-spacing: 0.08em; color: var(--terracotta); } p { margin: 4px 0 0; font-size: 0.92rem; white-space: pre-wrap; } &.user { align-self: flex-end; background: var(--charcoal); color: var(--soft-white); strong { color: var(--champagne); } } }
    .chat-bar { display: flex; gap: 10px; }
    .mb-swatches { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
    .mb-tile { border: 1px solid var(--rule); padding: 8px; .mb-fill { height: 76px; margin-bottom: 6px; border: 1px solid rgba(0,0,0,0.12); } strong { display: block; font-size: 0.84rem; } small { color: var(--warm-grey); font-size: 0.72rem; } }
    .mb-meta { margin: 0; border-top: 1px solid var(--rule); div { display: grid; grid-template-columns: 110px 1fr; padding: 8px 0; border-bottom: 1px solid var(--rule); font-size: 0.86rem; } dt { color: var(--warm-grey); font-weight: 600; } dd { margin: 0; } }
    .save-mb-row { display: flex; gap: 10px; }
    @media (max-width: 900px) { .ai-page { padding: 20px 16px 86px; } .two-col, .form-grid { grid-template-columns: 1fr; } }
  `],
})
export class AiStudioComponent implements OnInit {
  private api = inject(ApiService);
  private aiService = inject(AiService);
  private toast = inject(ToastService);
  private router = inject(Router);

  readonly styles = [
    'Modern', 'Minimalist', 'Scandinavian', 'Contemporary Luxury', 'Industrial',
    'Traditional', 'Bohemian', 'Coastal', 'Japandi', 'Indian Contemporary',
  ];
  readonly starterPrompts = [
    'Make my bedroom feel warm and relaxing.',
    'Suggest colours matching my wooden furniture.',
    'Create a premium-looking living room.',
    'Suggest a contrasting accent wall.',
    'Give me a minimalist colour palette.',
    'Compare warm beige with sage green.',
  ];

  tab = signal<'makeover' | 'consultant' | 'assistant' | 'moodboard'>('makeover');
  aiStatus = signal<{ configured: boolean; provider: string }>({ configured: false, provider: 'none' });
  busy = signal(false);

  selectedStyle = signal('Contemporary Luxury');
  pickedFile: File | null = null;
  makeoverReply = signal('');
  makeoverRecs = signal<AiRecommendation[]>([]);
  linkedProjectId = signal<string | null>(null);

  consult = {
    roomType: 'Living Room',
    lighting: 'Natural Daylight',
    furniture: 'Warm walnut & cream sofa',
    flooring: 'Oak timber',
    atmosphere: 'Calm & architectural',
    colorPreference: 'Earthy neutrals & olive',
    style: 'Contemporary Luxury',
    budget: 'Moderate',
  };
  consultReply = signal('');
  consultRecs = signal<AiRecommendation[]>([]);

  chatInput = '';
  chatLog = signal<{ role: 'user' | 'assistant'; content: string }[]>([
    { role: 'assistant', content: 'Ask about colour harmony, undertones, furniture pairing, or accent walls for any room.' },
  ]);
  conversationId: string | null = null;

  moodStyle = 'Indian Contemporary';
  moodRoom = 'Living Room';
  moodNote = '';
  activeMoodboard = signal<Moodboard | null>(null);
  projects = signal<Project[]>([]);
  targetProjectId = '';

  ngOnInit(): void {
    this.api.getAiStatus().subscribe({ next: (r) => this.aiStatus.set(r.data), error: () => {} });
    this.api.getProjects({ limit: 20 }).subscribe({
      next: (r) => {
        this.projects.set(r.data.projects);
        if (r.data.projects.length) this.targetProjectId = r.data.projects[0]._id;
      },
      error: () => {},
    });
  }

  onFileSelected(ev: Event): void {
    const file = (ev.target as HTMLInputElement).files?.[0] || null;
    this.pickedFile = file;
  }

  runMakeover(): void {
    if (!this.pickedFile) return;
    this.busy.set(true);
    this.aiService
      .analyzeRoomWithFile(this.pickedFile, { prompt: `Style direction: ${this.selectedStyle()}` })
      .subscribe({
        next: (r) => {
          this.busy.set(false);
          this.linkedProjectId.set(r.data.projectId);
          this.makeoverReply.set(r.data.reply);
          this.makeoverRecs.set(r.data.recommendations || []);
          this.toast.success('Design concepts ready.');
        },
        error: (err) => {
          this.busy.set(false);
          this.makeoverReply.set(err.error?.message || 'SmartWall AI is temporarily unavailable. Please try again in a moment.');
          this.toast.error(err.error?.message || 'Room analysis failed.');
        },
      });
  }

  openInEditor(rec: AiRecommendation): void {
    const pid = this.linkedProjectId();
    if (!pid) return;
    this.router.navigate(['/editor', pid], {
      queryParams: { suggestedHex: rec.primaryHex, suggestedName: rec.primaryColor },
    });
  }

  runConsultant(): void {
    this.busy.set(true);
    this.api.runAiConsultant(this.consult).subscribe({
      next: (r) => {
        this.busy.set(false);
        this.consultReply.set(r.data.reply);
        this.consultRecs.set(r.data.recommendations || []);
      },
      error: (err) => {
        this.busy.set(false);
        this.consultReply.set(err.error?.message || 'SmartWall AI is temporarily unavailable. Please try again in a moment.');
      },
    });
  }

  askAssistant(msg: string): void {
    const text = msg.trim();
    if (!text) return;
    this.chatInput = '';
    this.chatLog.update((l) => [...l, { role: 'user', content: text }]);
    this.busy.set(true);
    this.aiService.chat({ message: text, conversationId: this.conversationId }).subscribe({
      next: (r) => {
        this.busy.set(false);
        this.conversationId = r.data.conversationId;
        this.chatLog.update((l) => [...l, { role: 'assistant', content: r.data.reply }]);
      },
      error: (err) => {
        this.busy.set(false);
        this.chatLog.update((l) => [...l, { role: 'assistant', content: err.error?.message || 'AI assistant unavailable.' }]);
      },
    });
  }

  runMoodboard(): void {
    this.busy.set(true);
    this.api.generateAiMoodboard({ style: this.moodStyle, roomType: this.moodRoom, prompt: this.moodNote }).subscribe({
      next: (r) => {
        this.busy.set(false);
        this.activeMoodboard.set(r.data.moodboard);
      },
      error: (err) => {
        this.busy.set(false);
        this.toast.error(err.error?.message || 'AI moodboard service unavailable.');
      },
    });
  }

  saveMoodboardToProject(mb: Moodboard): void {
    const proj = this.projects().find((p) => p._id === this.targetProjectId);
    if (!proj) return;
    const next = [...(proj.moodboards || []), mb];
    this.api.updateProject(proj._id, { moodboards: next }).subscribe({
      next: () => this.toast.success(`Saved moodboard to "${proj.projectName}".`),
      error: () => this.toast.error('Failed to save moodboard.'),
    });
  }
}
