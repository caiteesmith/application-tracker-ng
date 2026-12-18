import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { environment } from '../../environments/environment';
import { Profile } from './models';
import { displayName, initials } from './profile';
import { SupabaseService } from './supabase.service';

const COLUMNS = 'id, first_name, last_name, avatar_path, home_location, target_salary, preferred_location_types';

export type ProfileInput = Omit<Profile, 'id' | 'avatar_path'>;

@Injectable({ providedIn: 'root' })
export class ProfileService {
  private readonly sb = inject(SupabaseService);
  private readonly db = this.sb.client;

  readonly profile = signal<Profile | null>(null);
  readonly avatarUrl = signal<string | null>(null);
  readonly error = signal<string | null>(null);

  readonly name = computed(() => displayName(this.profile(), this.sb.user()?.email));
  readonly initials = computed(() => initials(this.profile(), this.sb.user()?.email));
  readonly firstName = computed(() => this.profile()?.first_name?.trim() || null);

  constructor() {
    effect(() => {
      const user = this.sb.user();
      if (user) this.load();
      else {
        this.profile.set(null);
        this.avatarUrl.set(null);
      }
    });
  }

  private userId(): string {
    const id = this.sb.user()?.id;
    if (!id) throw new Error('Not signed in');
    return id;
  }

  /** Loads the profile, creating it from sign-up details the first time. */
  async load(): Promise<void> {
    const user = this.sb.user();
    if (!user) return;
    const { data, error } = await this.db.from('profiles').select(COLUMNS).eq('id', user.id).maybeSingle();
    if (error) {
      this.error.set(error.message);
      return;
    }
    if (data) {
      this.setProfile(data as Profile);
      return;
    }
    const meta = (user.user_metadata ?? {}) as { first_name?: string; last_name?: string };
    const { data: created, error: insertError } = await this.db
      .from('profiles')
      .insert({ id: user.id, first_name: meta.first_name ?? null, last_name: meta.last_name ?? null })
      .select(COLUMNS)
      .single();
    if (insertError) this.error.set(insertError.message);
    else this.setProfile(created as Profile);
  }

  private async setProfile(p: Profile): Promise<void> {
    this.profile.set({ ...p, preferred_location_types: p.preferred_location_types ?? [] });
    await this.refreshAvatar(p.avatar_path);
  }

  private async refreshAvatar(path: string | null): Promise<void> {
    if (!path) {
      this.avatarUrl.set(null);
      return;
    }
    const { data } = await this.db.storage.from(environment.screenshotBucket).createSignedUrl(path, 60 * 60 * 12);
    this.avatarUrl.set(data?.signedUrl ?? null);
  }

  async save(input: ProfileInput): Promise<void> {
    const { data, error } = await this.db
      .from('profiles')
      .update({ ...input, updated_at: new Date().toISOString() })
      .eq('id', this.userId())
      .select(COLUMNS)
      .single();
    if (error) throw error;
    this.profile.set(data as Profile);
  }

  async uploadAvatar(file: File): Promise<void> {
    if (!file.type.startsWith('image/')) throw new Error('Choose an image file for your photo.');
    if (file.size > 5 * 1024 * 1024) throw new Error('Choose a photo under 5 MB.');
    const userId = this.userId();
    const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '');
    const path = `${userId}/avatar/${Date.now()}.${ext}`;
    const old = this.profile()?.avatar_path;

    const { error: upErr } = await this.db.storage
      .from(environment.screenshotBucket)
      .upload(path, file, { contentType: file.type });
    if (upErr) throw upErr;
    await this.setAvatarPath(path);
    if (old) await this.db.storage.from(environment.screenshotBucket).remove([old]);
  }

  async removeAvatar(): Promise<void> {
    const old = this.profile()?.avatar_path;
    if (!old) return;
    await this.setAvatarPath(null);
    await this.db.storage.from(environment.screenshotBucket).remove([old]);
  }

  private async setAvatarPath(path: string | null): Promise<void> {
    const { data, error } = await this.db
      .from('profiles')
      .update({ avatar_path: path, updated_at: new Date().toISOString() })
      .eq('id', this.userId())
      .select(COLUMNS)
      .single();
    if (error) throw error;
    await this.setProfile(data as Profile);
  }
}
