import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { environment } from '../../environments/environment';
import { DEMO_APPLICATIONS } from './demo-data';
import { Application, ApplicationInput, Snapshot } from './models';
import { SupabaseService } from './supabase.service';

const COLUMNS =
  'id, applied_date, company, title, location_type, location_detail, salary_min, salary_max, ' +
  'link_url, status, description_short, notes, next_follow_up_date, commute_minutes, office_days, created_at, updated_at';

@Injectable({ providedIn: 'root' })
export class ApplicationsService {
  private readonly sb = inject(SupabaseService);
  private readonly db = this.sb.client;

  private readonly rows = signal<Application[]>([]);
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);

  readonly isDemo = computed(() => !this.sb.user());
  readonly applications = computed(() => (this.isDemo() ? DEMO_APPLICATIONS : this.rows()));

  constructor() {
    // Reload whenever the signed-in user changes.
    effect(() => {
      const user = this.sb.user();
      if (user) this.load();
      else this.rows.set([]);
    });
  }

  private userId(): string {
    const id = this.sb.user()?.id;
    if (!id) throw new Error('Not signed in');
    return id;
  }

  async load(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    const { data, error } = await this.db
      .from('applications')
      .select(COLUMNS)
      .order('applied_date', { ascending: false, nullsFirst: false })
      .order('created_at', { ascending: false });
    this.loading.set(false);
    if (error) {
      this.error.set(error.message);
      return;
    }
    this.rows.set((data ?? []) as unknown as Application[]);
  }

  async create(input: ApplicationInput): Promise<Application> {
    const now = new Date().toISOString();
    const { data, error } = await this.db
      .from('applications')
      .insert({ ...input, user_id: this.userId(), created_at: now, updated_at: now })
      .select(COLUMNS)
      .single();
    if (error) throw error;
    const app = data as unknown as Application;
    this.rows.update((r) => [app, ...r]);
    return app;
  }

  async update(id: Application['id'], input: ApplicationInput): Promise<Application> {
    const { data, error } = await this.db
      .from('applications')
      .update({ ...input, updated_at: new Date().toISOString() })
      .eq('id', id)
      .select(COLUMNS)
      .single();
    if (error) throw error;
    const app = data as unknown as Application;
    this.rows.update((r) => r.map((x) => (x.id === id ? app : x)));
    return app;
  }

  async updateStatus(id: Application['id'], status: string): Promise<void> {
    const prev = this.rows();
    this.rows.update((r) => r.map((x) => (x.id === id ? { ...x, status, updated_at: new Date().toISOString() } : x)));
    const { error } = await this.db
      .from('applications')
      .update({ status, updated_at: new Date().toISOString() })
      .eq('id', id);
    if (error) {
      this.rows.set(prev); // roll back the optimistic move
      throw error;
    }
  }

  async remove(id: Application['id']): Promise<void> {
    const snaps = await this.listSnapshots(id);
    const paths = snaps.map((s) => s.image_path).filter((p) => !p.startsWith('data/'));
    if (paths.length) await this.db.storage.from(environment.screenshotBucket).remove(paths);
    await this.db.from('snapshots').delete().eq('application_id', id);
    const { error } = await this.db.from('applications').delete().eq('id', id);
    if (error) throw error;
    this.rows.update((r) => r.filter((x) => x.id !== id));
  }

  async listSnapshots(appId: Application['id']): Promise<Snapshot[]> {
    const { data, error } = await this.db
      .from('snapshots')
      .select('id, application_id, image_path, captured_at')
      .eq('application_id', appId)
      .order('captured_at', { ascending: false });
    if (error) throw error;
    const snaps = (data ?? []) as Snapshot[];

    // Old Streamlit rows point at local disk paths ("data/screenshots/..."), which no longer exist.
    const storagePaths = snaps.map((s) => s.image_path).filter((p) => !p.startsWith('data/'));
    if (storagePaths.length) {
      const { data: signed } = await this.db.storage
        .from(environment.screenshotBucket)
        .createSignedUrls(storagePaths, 60 * 60);
      const byPath = new Map((signed ?? []).map((s) => [s.path, s.signedUrl]));
      for (const s of snaps) s.url = byPath.get(s.image_path) ?? undefined;
    }
    return snaps;
  }

  async uploadSnapshot(appId: Application['id'], file: File): Promise<void> {
    const userId = this.userId();
    const safe = file.name.replace(/[^\w.\-]+/g, '_');
    const path = `${userId}/${appId}/${Date.now()}_${safe}`;
    const { error: upErr } = await this.db.storage
      .from(environment.screenshotBucket)
      .upload(path, file, { contentType: file.type });
    if (upErr) throw upErr;
    const { error } = await this.db
      .from('snapshots')
      .insert({ application_id: appId, image_path: path, user_id: userId, captured_at: new Date().toISOString() });
    if (error) throw error;
  }

  async deleteSnapshot(snap: Snapshot): Promise<void> {
    if (!snap.image_path.startsWith('data/')) {
      await this.db.storage.from(environment.screenshotBucket).remove([snap.image_path]);
    }
    const { error } = await this.db.from('snapshots').delete().eq('id', snap.id);
    if (error) throw error;
  }
}
