import { Injectable, computed, signal } from '@angular/core';
import { createClient, Session, SupabaseClient } from '@supabase/supabase-js';
import { environment } from '../../environments/environment';

@Injectable({ providedIn: 'root' })
export class SupabaseService {
  readonly client: SupabaseClient = createClient(environment.supabaseUrl, environment.supabaseAnonKey);

  readonly session = signal<Session | null>(null);
  readonly ready = signal(false);
  readonly user = computed(() => this.session()?.user ?? null);

  constructor() {
    this.client.auth.getSession().then(({ data }) => {
      this.session.set(data.session);
      this.ready.set(true);
    });
    this.client.auth.onAuthStateChange((_event, session) => this.session.set(session));
  }

  async signIn(email: string, password: string): Promise<void> {
    const { error } = await this.client.auth.signInWithPassword({ email, password });
    if (error) throw error;
  }

  async signUp(email: string, password: string, firstName = '', lastName = ''): Promise<boolean> {
    const { data, error } = await this.client.auth.signUp({
      email,
      password,
      // Kept on the auth user so the profile can be created after email confirmation.
      options: { data: { first_name: firstName.trim(), last_name: lastName.trim() } },
    });
    if (error) throw error;
    // No session back means email confirmation is on.
    return !data.session;
  }

  async signOut(): Promise<void> {
    await this.client.auth.signOut();
  }
}
