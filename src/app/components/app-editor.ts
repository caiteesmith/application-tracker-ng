import { Component, ElementRef, afterNextRender, effect, inject, input, output, signal, untracked, viewChild } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { toIsoDate } from '../core/analytics';
import { ApplicationsService } from '../core/applications.service';
import { Application, ApplicationInput, IN_PERSON, LOCATION_TYPES, Snapshot, STATUS_OPTIONS } from '../core/models';
import { directionsUrl } from '../core/profile';
import { ProfileService } from '../core/profile.service';
import { companyFromUrl } from '../core/url-company';

export interface SavedEvent {
  app: Application;
  another: boolean;
  /** Status before this save; undefined for a new application. */
  previousStatus?: string;
}

function inDays(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return toIsoDate(d);
}

@Component({
  selector: 'app-editor',
  imports: [ReactiveFormsModule, DatePipe],
  template: `
    <aside class="drawer" role="dialog" aria-label="Application details" (keydown)="hotkey($event)">
      <header class="drawer-head">
        <h2>{{ app() ? (readonly() ? app()!.company : 'Edit application') : 'New application' }}</h2>
        <button class="btn ghost sm" (click)="closed.emit()" aria-label="Close">✕</button>
      </header>

      <form [formGroup]="form" (ngSubmit)="save(false)" class="drawer-body">
        <fieldset [disabled]="readonly()">
          <label>Job title * <input #titleInput formControlName="title" autocomplete="off" /></label>
          <label>Company * <input formControlName="company" autocomplete="off" /></label>
          <label>
            Job posting URL
            <span class="inline">
              <input type="url" formControlName="link_url" placeholder="Paste a link to fill in the company" (input)="fromUrl()" />
              @if (form.value.link_url && app()) {
                <a class="btn ghost sm" [href]="form.value.link_url" target="_blank" rel="noopener">Open</a>
              }
            </span>
          </label>
          <div class="grid2">
            <label>Status
              <select formControlName="status">
                @for (s of statuses; track s) { <option [value]="s">{{ s }}</option> }
              </select>
            </label>
            <label>Date applied <input type="date" formControlName="applied_date" /></label>
          </div>
          <div class="grid2">
            <label>Location type
              <select formControlName="location_type">
                @for (l of locations; track l) { <option [value]="l">{{ l }}</option> }
              </select>
            </label>
            <label>Location detail <input formControlName="location_detail" placeholder="City, state" /></label>
          </div>
          @if (inPerson()) {
            <div class="commute">
              <div class="commute-head">
                <span>Commute</span>
                @if (directions(); as url) {
                  <a class="btn ghost sm" [href]="url" target="_blank" rel="noopener">Get directions</a>
                } @else if (!readonly()) {
                  <span class="hint">{{ homeBase() ? 'Add a location detail to get directions.' : 'Add your home base in your profile to get directions.' }}</span>
                }
              </div>
              <div class="grid2">
                <label>One way (minutes) <input type="number" min="0" max="600" step="5" formControlName="commute_minutes" placeholder="e.g. 45" /></label>
                <label>Days in office per week <input type="number" min="0" max="7" step="1" formControlName="office_days" placeholder="e.g. 3" /></label>
              </div>
            </div>
          }
          <div class="grid2">
            <label>Salary min <input type="number" min="0" step="1000" formControlName="salary_min" placeholder="Base" /></label>
            <label>Salary max <input type="number" min="0" step="1000" formControlName="salary_max" placeholder="Base" /></label>
          </div>
          <label>
            Follow up on
            <span class="inline">
              <input type="date" formControlName="next_follow_up_date" />
              @if (!readonly()) {
                <span class="quick-dates">
                  <button type="button" class="chip-btn" (click)="followUp(7)">1 wk</button>
                  <button type="button" class="chip-btn" (click)="followUp(14)">2 wk</button>
                  <button type="button" class="chip-btn" (click)="followUp(null)">None</button>
                </span>
              }
            </span>
          </label>
          <label>Short description
            <textarea rows="3" formControlName="description_short"
              placeholder="Key responsibilities, tech stack, why this role caught your eye"></textarea>
          </label>
          <label>Private notes
            <textarea rows="3" formControlName="notes" placeholder="Interviewers, vibes, red flags, comp details"></textarea>
          </label>
        </fieldset>

        @if (error(); as e) { <p class="error small">{{ e }}</p> }
        @if (showRequired()) { <p class="error small">Add a job title and company to save.</p> }

        @if (!readonly()) {
          <div class="drawer-foot">
          <div class="actions">
            <button class="btn primary" type="submit" [disabled]="busy()">
              {{ app() ? 'Save changes' : 'Save application' }}
            </button>
            @if (app()) {
              @if (confirmDelete()) {
                <button class="btn danger" type="button" (click)="remove()" [disabled]="busy()">Delete for good</button>
              } @else {
                <button class="btn ghost" type="button" (click)="confirmDelete.set(true)">Delete</button>
              }
            } @else {
              <button class="btn ghost" type="button" (click)="save(true)" [disabled]="busy()">Save and add another</button>
            }
          </div>
          <p class="hint">Press <kbd>Ctrl</kbd> + <kbd>Enter</kbd> to save.</p>
          </div>
        } @else {
          <p class="muted small">This is sample data, so it can't be edited. Sign in to track your own applications.</p>
        }
      </form>

      @if (app() && !readonly()) {
        <section class="drawer-body shots">
          <h3>Screenshots</h3>
          <label class="upload">
            <input type="file" accept="image/png,image/jpeg,image/webp" multiple (change)="upload($event)" [disabled]="busy()" />
            <span>{{ busy() ? 'Uploading…' : 'Attach screenshots of the posting' }}</span>
          </label>
          @for (s of snapshots(); track s.id) {
            <figure>
              @if (s.url) {
                <a [href]="s.url" target="_blank" rel="noopener"><img [src]="s.url" alt="Job posting screenshot" /></a>
              } @else {
                <div class="missing small muted">This image was saved by the old app and is no longer available.</div>
              }
              <figcaption class="small muted">
                {{ s.captured_at | date: 'MMM d, y, h:mm a' }}
                <button class="link" (click)="removeShot(s)">Remove</button>
              </figcaption>
            </figure>
          } @empty {
            <p class="muted small">No screenshots yet.</p>
          }
        </section>
      }
    </aside>
  `,
})
export class AppEditor {
  private readonly fb = inject(FormBuilder);
  private readonly svc = inject(ApplicationsService);
  private readonly profiles = inject(ProfileService);
  private readonly titleInput = viewChild<ElementRef<HTMLInputElement>>('titleInput');

  readonly app = input<Application | null>(null);
  readonly readonly = input(false);
  readonly closed = output<void>();
  readonly saved = output<SavedEvent>();

  protected readonly statuses = STATUS_OPTIONS;
  protected readonly locations = LOCATION_TYPES;
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly showRequired = signal(false);
  protected readonly confirmDelete = signal(false);
  protected readonly snapshots = signal<Snapshot[]>([]);

  protected readonly homeBase = () => this.profiles.profile()?.home_location ?? null;
  private readonly locationType = signal<string>('Remote');
  private readonly locationDetail = signal<string>('');
  protected readonly inPerson = () => IN_PERSON.has(this.locationType());
  protected readonly directions = () => directionsUrl(this.homeBase(), this.locationDetail() || null);

  /** Company filled from the URL; overwritten by later pastes but never over a name the user typed. */
  private autoCompany: string | null = null;

  protected readonly form = this.fb.group({
    title: ['', Validators.required],
    company: ['', Validators.required],
    link_url: [''],
    status: ['Applied'],
    applied_date: [toIsoDate(new Date())],
    location_type: ['Remote'],
    location_detail: [''],
    salary_min: [null as number | null],
    salary_max: [null as number | null],
    commute_minutes: [null as number | null],
    office_days: [null as number | null],
    next_follow_up_date: [''],
    description_short: [''],
    notes: [''],
  });

  constructor() {
    this.form.controls.location_type.valueChanges.subscribe((v) => this.locationType.set(v ?? 'Unknown'));
    this.form.controls.location_detail.valueChanges.subscribe((v) => this.locationDetail.set((v ?? '').trim()));
    effect(() => {
      const a = this.app();
      untracked(() => this.load(a));
    });
    afterNextRender(() => {
      if (!this.app() && !this.readonly()) this.focusTitle();
    });
  }

  private load(a: Application | null): void {
    this.error.set(null);
    this.showRequired.set(false);
    this.confirmDelete.set(false);
    this.snapshots.set([]);
    this.autoCompany = null;
    if (a) {
      this.form.reset({
        title: a.title,
        company: a.company,
        link_url: a.link_url ?? '',
        status: a.status,
        applied_date: a.applied_date ?? '',
        location_type: a.location_type ?? 'Unknown',
        location_detail: a.location_detail ?? '',
        salary_min: a.salary_min,
        salary_max: a.salary_max,
        commute_minutes: a.commute_minutes ?? null,
        office_days: a.office_days ?? null,
        next_follow_up_date: a.next_follow_up_date ?? '',
        description_short: a.description_short ?? '',
        notes: a.notes ?? '',
      });
      if (!this.readonly()) this.loadSnapshots(a.id);
    } else {
      this.resetNew();
    }
  }

  /** Blank form for a new application, keeping the choices that usually repeat in a batch. */
  private resetNew(keep?: { status: string; location_type: string; applied_date: string }): void {
    this.form.reset({
      status: keep?.status ?? 'Applied',
      location_type: keep?.location_type ?? 'Remote',
      applied_date: keep?.applied_date ?? toIsoDate(new Date()),
    });
    this.autoCompany = null;
  }

  private focusTitle(): void {
    setTimeout(() => this.titleInput()?.nativeElement.focus());
  }

  fromUrl(): void {
    const guess = companyFromUrl(this.form.value.link_url ?? '');
    const current = (this.form.value.company ?? '').trim();
    if (guess && (!current || current === this.autoCompany)) {
      this.form.patchValue({ company: guess });
      this.autoCompany = guess;
    }
  }

  followUp(days: number | null): void {
    this.form.patchValue({ next_follow_up_date: days === null ? '' : inDays(days) });
  }

  hotkey(e: KeyboardEvent): void {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && !this.readonly()) {
      e.preventDefault();
      this.save(false);
    }
  }

  private toInput(): ApplicationInput {
    const v = this.form.getRawValue();
    const str = (s: string | null | undefined) => (s ?? '').trim() || null;
    const num = (n: number | null | undefined) => (n == null || Number.isNaN(Number(n)) || Number(n) === 0 ? null : Number(n));
    const inPerson = IN_PERSON.has(v.location_type ?? '');
    return {
      company: v.company!.trim(),
      title: v.title!.trim(),
      status: v.status ?? 'Applied',
      applied_date: str(v.applied_date),
      location_type: v.location_type ?? 'Unknown',
      location_detail: str(v.location_detail),
      salary_min: num(v.salary_min),
      salary_max: num(v.salary_max),
      commute_minutes: inPerson ? num(v.commute_minutes) : null,
      office_days: inPerson ? num(v.office_days) : null,
      link_url: str(v.link_url),
      next_follow_up_date: str(v.next_follow_up_date),
      description_short: str(v.description_short),
      notes: str(v.notes),
    };
  }

  async save(another: boolean): Promise<void> {
    const v = this.form.getRawValue();
    if (!v.title?.trim() || !v.company?.trim()) {
      this.showRequired.set(true);
      this.form.markAllAsTouched();
      return;
    }
    this.showRequired.set(false);
    await this.run(async () => {
      const a = this.app();
      const previousStatus = a?.status;
      const result = a ? await this.svc.update(a.id, this.toInput()) : await this.svc.create(this.toInput());
      if (another && !a) {
        this.resetNew({ status: v.status ?? 'Applied', location_type: v.location_type ?? 'Remote', applied_date: v.applied_date ?? '' });
        this.focusTitle();
      }
      this.form.markAsPristine();
      this.saved.emit({ app: result, another, previousStatus });
    });
  }

  async remove(): Promise<void> {
    const a = this.app();
    if (!a) return;
    await this.run(async () => {
      await this.svc.remove(a.id);
      this.closed.emit();
    });
  }

  async upload(event: Event): Promise<void> {
    const a = this.app();
    const inputEl = event.target as HTMLInputElement;
    const files = Array.from(inputEl.files ?? []);
    if (!a || !files.length) return;
    await this.run(async () => {
      for (const f of files) await this.svc.uploadSnapshot(a.id, f);
      inputEl.value = '';
      await this.loadSnapshots(a.id);
    });
  }

  async removeShot(s: Snapshot): Promise<void> {
    await this.run(async () => {
      await this.svc.deleteSnapshot(s);
      this.snapshots.update((list) => list.filter((x) => x.id !== s.id));
    });
  }

  private async loadSnapshots(id: Application['id']): Promise<void> {
    try {
      this.snapshots.set(await this.svc.listSnapshots(id));
    } catch (e) {
      this.error.set((e as Error).message);
    }
  }

  private async run(fn: () => Promise<void>): Promise<void> {
    this.busy.set(true);
    this.error.set(null);
    try {
      await fn();
    } catch (e) {
      this.error.set((e as Error).message);
    } finally {
      this.busy.set(false);
    }
  }
}
