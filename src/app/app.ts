import { Component, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { applyGhosting, filterApplications } from './core/analytics';
import { computeInsights } from './core/insights';
import { ApplicationsService } from './core/applications.service';
import { Application, LOCATION_TYPES, STATUS_OPTIONS } from './core/models';
import { SupabaseService } from './core/supabase.service';
import { AccountMenu } from './components/account-menu';
import { AppTable } from './components/app-table';
import { AppEditor, SavedEvent } from './components/app-editor';
import { Board } from './components/board';
import { Overview } from './components/overview';
import { celebrate, isWin } from './core/celebrate';
import { ProfileEditor } from './components/profile-editor';
import { ProfileService } from './core/profile.service';

type View = 'overview' | 'board' | 'list';
type Theme = 'light' | 'dark';

function readStore(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function writeStore(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* storage unavailable */
  }
}

@Component({
  selector: 'app-root',
  imports: [FormsModule, AccountMenu, AppTable, AppEditor, Board, Overview, ProfileEditor],
  templateUrl: './app.html',
  host: {
    '(document:keydown.escape)': 'editing.set(null); profileOpen.set(false)',
    '(document:keydown)': 'shortcut($event)',
    '(window:hashchange)': 'syncView()',
  },
})
export class App {
  protected readonly sb = inject(SupabaseService);
  protected readonly svc = inject(ApplicationsService);
  protected readonly profiles = inject(ProfileService);
  protected readonly profileOpen = signal(false);

  protected readonly views: { key: View; label: string }[] = [
    { key: 'overview', label: 'Overview' },
    { key: 'board', label: 'Board' },
    { key: 'list', label: 'List' },
  ];
  protected readonly view = signal<View>('overview');
  protected readonly theme = signal<Theme>(
    (readStore('theme') as Theme | null) ??
      (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'),
  );

  protected readonly statusOptions = STATUS_OPTIONS;
  protected readonly locationOptions = LOCATION_TYPES;
  protected readonly search = signal('');
  protected readonly location = signal<string>('All');
  protected readonly status = signal<string>('All');
  protected readonly toast = signal<string | null>(null);

  /** null = drawer closed, 'new' = blank form, otherwise the selected id. */
  protected readonly editing = signal<Application['id'] | 'new' | null>(null);

  private readonly displayed = computed(() => applyGhosting(this.svc.applications()));
  protected readonly insights = computed(() => computeInsights(this.displayed()));
  protected readonly targetSalary = computed(() => this.profiles.profile()?.target_salary ?? null);
  protected readonly workStyles = computed(() => this.profiles.profile()?.preferred_location_types ?? []);

  protected readonly filtered = computed(() =>
    filterApplications(this.displayed(), {
      statuses: this.status() === 'All' || this.view() === 'board' ? [...STATUS_OPTIONS] : [this.status()],
      locations: this.location() === 'All' ? [...LOCATION_TYPES] : [this.location()],
      search: this.search(),
    }),
  );

  protected readonly editingApp = computed(() => {
    const id = this.editing();
    if (id === null || id === 'new') return null;
    return this.svc.applications().find((a) => a.id === id) ?? null;
  });

  constructor() {
    this.syncView();
    effect(() => {
      document.documentElement.dataset['theme'] = this.theme();
    });
  }

  syncView(): void {
    const h = location.hash.replace('#', '') as View;
    this.view.set(this.views.some((v) => v.key === h) ? h : 'overview');
  }

  go(v: View): void {
    location.hash = v;
    this.view.set(v);
  }

  toggleTheme(): void {
    this.theme.update((t) => (t === 'light' ? 'dark' : 'light'));
    writeStore('theme', this.theme());
  }

  async move(e: { app: Application; status: string; at?: { x: number; y: number } }): Promise<void> {
    try {
      await this.svc.updateStatus(e.app.id, e.status);
      if (isWin(e.status, e.app.status)) {
        celebrate(e.at);
        this.flash(`${e.app.company}: ${e.status}! 🎉`);
      } else {
        this.flash(`Moved ${e.app.company} to ${e.status}`);
      }
    } catch (err) {
      this.flash(`Couldn't move ${e.app.company}: ${(err as Error).message}`);
    }
  }


  private flash(msg: string): void {
    this.toast.set(msg);
    setTimeout(() => this.toast() === msg && this.toast.set(null), 2800);
  }

  openProfile(): void {
    this.editing.set(null);
    this.profileOpen.set(true);
  }

  profileSaved(): void {
    this.profileOpen.set(false);
    this.flash('Profile saved');
  }

  /** Press N anywhere outside a field to start a new application. */
  shortcut(e: KeyboardEvent): void {
    if (e.key !== 'n' && e.key !== 'N') return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const t = e.target as HTMLElement | null;
    if (t && (t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName))) return;
    if (this.editing() !== null || this.profileOpen()) return;
    e.preventDefault();
    this.newApplication();
  }

  newApplication(): void {
    if (this.svc.isDemo()) {
      this.flash('Sign in to add your own applications');
      return;
    }
    this.editing.set('new');
  }

  onSaved(e: SavedEvent): void {
    if (isWin(e.app.status, e.previousStatus)) {
      celebrate();
      this.flash(`${e.app.company}: ${e.app.status}! 🎉`);
      if (!e.another) this.editing.set(e.app.id);
      return;
    }
    if (e.another) {
      this.flash(`Saved ${e.app.company}. Ready for the next one.`);
    } else {
      const isNew = this.editing() === 'new';
      this.editing.set(e.app.id);
      this.flash(isNew ? `Saved ${e.app.company}` : 'Changes saved');
    }
  }

  open(app: Application): void {
    this.editing.set(app.id);
  }

  exportCsv(): void {
    const rows = this.svc.applications();
    const cols = [
      'applied_date', 'company', 'title', 'status', 'location_type', 'location_detail',
      'salary_min', 'salary_max', 'commute_minutes', 'office_days', 'link_url', 'next_follow_up_date', 'description_short', 'notes',
    ] as const;
    const esc = (v: unknown) => {
      const s = v == null ? '' : String(v);
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const csv = [cols.join(','), ...rows.map((r) => cols.map((c) => esc(r[c])).join(','))].join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `applications-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }
}
