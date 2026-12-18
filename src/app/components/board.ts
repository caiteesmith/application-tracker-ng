import { Component, computed, input, output, signal } from '@angular/core';
import { daysBetween, parseDate, startOfToday } from '../core/analytics';
import { Application, BOARD_COLUMNS, BoardColumn, IN_PERSON } from '../core/models';
import { commuteLabel } from '../core/profile';

@Component({
  selector: 'app-board',
  template: `
    <div class="board" [class.dragging]="dragId() !== null">
      @for (col of columns(); track col.def.key) {
        <section class="col" [attr.data-col]="col.def.key"
          [class.over]="overCol() === col.def.key && col.def.statuses.length === 1"
          (dragover)="allowDrop($event, col.def)" (dragleave)="overCol.set(null)"
          (drop)="col.def.statuses.length === 1 && drop($event, col.def.statuses[0])">
          <header class="col-head">
            <h2>{{ col.def.label }}</h2>
            <span class="count">{{ col.apps.length }}</span>
          </header>

          @if (dragId() !== null && col.def.statuses.length > 1) {
            <div class="pads">
              @for (s of col.def.statuses; track s) {
                <div class="pad" [class.over]="overPad() === s"
                  (dragover)="$event.preventDefault(); overPad.set(s)" (dragleave)="overPad.set(null)"
                  (drop)="drop($event, s)">{{ s }}</div>
              }
            </div>
          }

          <div class="col-body">
            @for (a of col.apps; track a.id) {
              <article class="bcard" tabindex="0" [attr.draggable]="!readonly()"
                [class.lifted]="dragId() === a.id" [class.popped]="popped() === a.id"
                (dragstart)="start($event, a)" (dragend)="end()"
                (click)="open.emit(a)" (keydown.enter)="open.emit(a)">
                <strong>{{ a.company }}</strong>
                @if (due(a); as d) { <span class="bcard-due">{{ d }}</span> }
                @if (outsideStyles(a)) { <span class="bcard-style" title="Not one of the work styles in your profile">Outside your work styles</span> }
                <span class="bcard-title">{{ a.title }}</span>
                <span class="bcard-meta">
                  @if (col.def.statuses.length > 1) {
                    <span class="pill" [attr.data-status]="a.status">{{ a.auto_ghosted ? 'Ghosted at 30 days' : a.status }}</span>
                  }
                  @if (a.location_type && a.location_type !== 'Unknown') { <span>{{ a.location_type }}</span> }
                  @if (salary(a); as s) { <span>{{ s }}</span> }
                  @if (commute(a); as c) { <span class="bcard-commute" title="One-way commute, days in office">{{ c }}</span> }
                  @if (age(a); as g) { <span class="age">{{ g }}</span> }
                </span>
              </article>
            } @empty {
              <p class="col-empty">{{ readonly() ? 'Nothing here' : 'Drag a card here' }}</p>
            }
          </div>
        </section>
      }
    </div>
  `,
})
export class Board {
  readonly apps = input.required<Application[]>();
  readonly readonly = input(false);
  readonly workStyles = input<string[]>([]);
  readonly open = output<Application>();
  readonly move = output<{ app: Application; status: string; at?: { x: number; y: number } }>();
  protected readonly popped = signal<Application['id'] | null>(null);

  protected readonly dragId = signal<Application['id'] | null>(null);
  protected readonly overCol = signal<string | null>(null);
  protected readonly overPad = signal<string | null>(null);

  protected readonly columns = computed(() =>
    BOARD_COLUMNS.map((def) => ({
      def,
      apps: this.apps()
        .filter((a) => def.statuses.includes(a.status))
        .sort((a, b) => (b.applied_date ?? '').localeCompare(a.applied_date ?? '')),
    })),
  );

  start(e: DragEvent, a: Application): void {
    if (this.readonly()) return;
    this.dragId.set(a.id);
    e.dataTransfer?.setData('text/plain', String(a.id));
    if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move';
  }

  end(): void {
    this.dragId.set(null);
    this.overCol.set(null);
    this.overPad.set(null);
  }

  allowDrop(e: DragEvent, col: BoardColumn): void {
    if (this.dragId() === null) return;
    e.preventDefault();
    this.overCol.set(col.key);
  }

  drop(e: DragEvent, status: string): void {
    e.preventDefault();
    e.stopPropagation();
    const app = this.apps().find((a) => a.id === this.dragId());
    this.end();
    if (app && app.status !== status) {
      this.move.emit({ app, status, at: { x: e.clientX, y: e.clientY } });
      this.popped.set(app.id);
      setTimeout(() => this.popped() === app.id && this.popped.set(null), 500);
    }
  }

  salary(a: Application): string | null {
    const k = (n: number) => `$${Math.round(n / 1000)}k`;
    if (a.salary_min && a.salary_max) return `${k(a.salary_min)}–${k(a.salary_max)}`;
    if (a.salary_min || a.salary_max) return k((a.salary_min || a.salary_max)!);
    return null;
  }

  commute(a: Application): string | null {
    return IN_PERSON.has(a.location_type ?? '') ? commuteLabel(a.commute_minutes, a.office_days) : null;
  }

  outsideStyles(a: Application): boolean {
    const styles = this.workStyles();
    const loc = a.location_type ?? 'Unknown';
    const closed = ['Rejected', 'Withdrawn', 'Ghosted', 'Accepted'].includes(a.status);
    return styles.length > 0 && !closed && loc !== 'Unknown' && !styles.includes(loc);
  }

  due(a: Application): string | null {
    const f = parseDate(a.next_follow_up_date);
    if (!f || ['Rejected', 'Withdrawn', 'Ghosted', 'Accepted'].includes(a.status)) return null;
    const d = daysBetween(startOfToday(), f);
    if (d < 0) return 'Follow-up overdue';
    if (d === 0) return 'Follow up today';
    return null;
  }

  age(a: Application): string | null {
    const d = parseDate(a.applied_date);
    if (!d) return null;
    const n = daysBetween(d, startOfToday());
    return n === 0 ? 'today' : `${n}d`;
  }
}
