import { Component, ElementRef, inject, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ProfileService } from '../core/profile.service';
import { SupabaseService } from '../core/supabase.service';

@Component({
  selector: 'app-account-menu',
  imports: [FormsModule],
  host: { '(document:click)': 'outside($event)', '(document:keydown.escape)': 'openMenu.set(false)' },
  template: `
    <div class="acct">
      @if (sb.user()) {
        <button class="avatar" (click)="openMenu.set(!openMenu())" [attr.aria-expanded]="openMenu()"
          [attr.aria-label]="'Account menu for ' + profile.name()">
          @if (profile.avatarUrl(); as url) {
            <img [src]="url" alt="" />
          } @else {
            {{ profile.initials() }}
          }
        </button>
      } @else {
        <button class="btn quiet" (click)="openMenu.set(!openMenu())" [attr.aria-expanded]="openMenu()">Sign in</button>
      }

      @if (openMenu()) {
        <div class="pop" role="dialog">
          @if (sb.user(); as user) {
            <div class="pop-who">
              <span class="avatar lg" aria-hidden="true">
                @if (profile.avatarUrl(); as url) { <img [src]="url" alt="" /> } @else { {{ profile.initials() }} }
              </span>
              <span>
                <strong>{{ profile.name() }}</strong>
                <span class="pop-email">{{ user.email }}</span>
              </span>
            </div>
            <button class="pop-item" (click)="editProfile.emit(); openMenu.set(false)">Edit profile</button>
            <button class="pop-item" (click)="exportCsv.emit(); openMenu.set(false)">Export CSV</button>
            <button class="pop-item" (click)="sb.signOut(); openMenu.set(false)">Sign out</button>
          } @else {
            <form (ngSubmit)="submit()">
              <div class="seg wide">
                <button type="button" [class.on]="mode() === 'login'" (click)="mode.set('login')">Sign in</button>
                <button type="button" [class.on]="mode() === 'signup'" (click)="mode.set('signup')">Create account</button>
              </div>
              @if (mode() === 'signup') {
                <div class="grid2">
                  <label>First name <input name="first" [(ngModel)]="firstName" autocomplete="given-name" /></label>
                  <label>Last name <input name="last" [(ngModel)]="lastName" autocomplete="family-name" /></label>
                </div>
              }
              <label>Email <input type="email" name="email" [(ngModel)]="email" required autocomplete="email" /></label>
              <label>Password
                <input type="password" name="password" [(ngModel)]="password" required
                  [attr.autocomplete]="mode() === 'login' ? 'current-password' : 'new-password'" />
              </label>
              <button class="btn primary full" type="submit" [disabled]="busy()">
                {{ mode() === 'login' ? 'Sign in' : 'Create account' }}
              </button>
              @if (message(); as m) { <p class="pop-msg" [class.error]="isError()">{{ m }}</p> }
            </form>
          }
        </div>
      }
    </div>
  `,
})
export class AccountMenu {
  protected readonly sb = inject(SupabaseService);
  protected readonly profile = inject(ProfileService);
  private readonly el = inject(ElementRef<HTMLElement>);
  readonly exportCsv = output<void>();
  readonly editProfile = output<void>();

  protected readonly openMenu = signal(false);
  protected readonly mode = signal<'login' | 'signup'>('login');
  protected readonly busy = signal(false);
  protected readonly message = signal<string | null>(null);
  protected readonly isError = signal(false);
  protected email = '';
  protected password = '';
  protected firstName = '';
  protected lastName = '';

  outside(e: Event): void {
    if (this.openMenu() && !this.el.nativeElement.contains(e.target as Node)) this.openMenu.set(false);
  }

  async submit(): Promise<void> {
    this.busy.set(true);
    this.message.set(null);
    try {
      if (this.mode() === 'login') {
        await this.sb.signIn(this.email, this.password);
        this.openMenu.set(false);
      } else {
        const needsConfirm = await this.sb.signUp(this.email, this.password, this.firstName, this.lastName);
        this.isError.set(false);
        this.message.set(needsConfirm ? 'Account created. Check your email for the confirmation link.' : 'Account created.');
      }
      this.password = '';
    } catch (e) {
      this.isError.set(true);
      this.message.set((e as Error).message);
    } finally {
      this.busy.set(false);
    }
  }
}
