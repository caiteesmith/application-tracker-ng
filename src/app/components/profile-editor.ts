import { Component, inject, output, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { ProfileService } from '../core/profile.service';
import { SupabaseService } from '../core/supabase.service';

const WORK_STYLES = ['Remote', 'Hybrid', 'Onsite'];

@Component({
  selector: 'app-profile-editor',
  imports: [ReactiveFormsModule],
  template: `
    <aside class="drawer" role="dialog" aria-label="Your profile">
      <header class="drawer-head">
        <h2>Your profile</h2>
        <button class="btn ghost sm" (click)="closed.emit()" aria-label="Close">✕</button>
      </header>

      <form [formGroup]="form" (ngSubmit)="save()" class="drawer-body">
        <div class="photo-row">
          <span class="avatar xl" aria-hidden="true">
            @if (profile.avatarUrl(); as url) { <img [src]="url" alt="" /> } @else { {{ profile.initials() }} }
          </span>
          <div class="photo-actions">
            <label class="btn ghost sm file-btn">
              {{ profile.avatarUrl() ? 'Change photo' : 'Add photo' }}
              <input type="file" accept="image/png,image/jpeg,image/webp" (change)="upload($event)" [disabled]="busy()" />
            </label>
            @if (profile.avatarUrl()) {
              <button type="button" class="link" (click)="removePhoto()" [disabled]="busy()">Remove photo</button>
            }
            <span class="hint">PNG, JPG, or WebP, up to 5 MB. Only you can see it.</span>
          </div>
        </div>

        <div class="grid2">
          <label>First name <input formControlName="first_name" autocomplete="given-name" /></label>
          <label>Last name <input formControlName="last_name" autocomplete="family-name" /></label>
        </div>

        <label>
          Home base
          <input formControlName="home_location" placeholder="City and state, or ZIP" autocomplete="address-level2" />
          <span class="hint">The starting point for commute directions on hybrid and onsite roles. A town or ZIP is enough.</span>
        </label>

        <label>
          Target salary
          <input type="number" min="0" step="1000" formControlName="target_salary" placeholder="Base, per year" />
          <span class="hint">Shows as a line on your Overview salary chart.</span>
        </label>

        <fieldset class="styles">
          <legend>Work styles you're open to</legend>
          <div class="chips">
            @for (w of workStyles; track w) {
              <button type="button" class="chip" [class.on]="styles().includes(w)" [attr.aria-pressed]="styles().includes(w)"
                (click)="toggleStyle(w)">{{ w }}</button>
            }
          </div>
          <span class="hint">Applications outside these get a small flag on the Board.</span>
        </fieldset>

        @if (error(); as e) { <p class="error small">{{ e }}</p> }

        <div class="drawer-foot">
          <div class="actions">
            <button class="btn primary" type="submit" [disabled]="busy()">Save profile</button>
            <span class="small muted">{{ sb.user()?.email }}</span>
          </div>
        </div>
      </form>
    </aside>
  `,
})
export class ProfileEditor {
  protected readonly profile = inject(ProfileService);
  protected readonly sb = inject(SupabaseService);
  private readonly fb = inject(FormBuilder);

  readonly closed = output<void>();
  readonly saved = output<void>();

  protected readonly workStyles = WORK_STYLES;
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly styles = signal<string[]>([]);

  protected readonly form = this.fb.group({
    first_name: [''],
    last_name: [''],
    home_location: [''],
    target_salary: [null as number | null],
  });

  constructor() {
    const p = this.profile.profile();
    if (p) {
      this.form.reset({
        first_name: p.first_name ?? '',
        last_name: p.last_name ?? '',
        home_location: p.home_location ?? '',
        target_salary: p.target_salary,
      });
      this.styles.set([...(p.preferred_location_types ?? [])]);
    }
  }

  toggleStyle(w: string): void {
    this.styles.update((list) => (list.includes(w) ? list.filter((x) => x !== w) : [...list, w]));
  }

  async save(): Promise<void> {
    const v = this.form.getRawValue();
    const str = (s: string | null | undefined) => (s ?? '').trim() || null;
    const salary = v.target_salary == null || Number(v.target_salary) <= 0 ? null : Number(v.target_salary);
    await this.run(async () => {
      await this.profile.save({
        first_name: str(v.first_name),
        last_name: str(v.last_name),
        home_location: str(v.home_location),
        target_salary: salary,
        preferred_location_types: WORK_STYLES.filter((w) => this.styles().includes(w)),
      });
      this.saved.emit();
    });
  }

  async upload(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    await this.run(() => this.profile.uploadAvatar(file));
    input.value = '';
  }

  async removePhoto(): Promise<void> {
    await this.run(() => this.profile.removeAvatar());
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
