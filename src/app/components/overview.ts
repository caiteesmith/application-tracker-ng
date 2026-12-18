import { Component, computed, input, output, signal } from '@angular/core';
import { DatePipe, PercentPipe } from '@angular/common';
import { AttentionItem, BreakdownRow, Insights } from '../core/insights';
import { Application } from '../core/models';

type BreakdownKey = 'byLocation' | 'byRole' | 'bySalary';

@Component({
  selector: 'app-overview',
  imports: [DatePipe, PercentPipe],
  template: `
    @let i = data();
    <section class="hero">
      @if (i.sent) {
        <h1 class="hero-line">
          {{ i.sent }} applications in {{ i.weeksSearching }} {{ i.weeksSearching === 1 ? 'week' : 'weeks' }}.
          <span class="soft">{{ i.replied }} replied, {{ i.interviewed }} reached an interview{{ i.offers ? ', ' + i.offers + (i.offers === 1 ? ' offer' : ' offers') : '' }}.</span>
        </h1>
      } @else {
        <div>
          <h1 class="hero-line">Log your first application to start seeing how your search is going.</h1>
          @if (canAdd()) {
            <button class="btn primary hero-cta" (click)="add.emit()">Add your first application</button>
            <p class="hint">Tip: press <kbd>N</kbd> from anywhere to add one.</p>
          }
        </div>
      }
      <dl class="pulse">
        <div><dt>This week</dt><dd>{{ i.thisWeek }}<small>avg {{ i.avgPerWeek }}/wk</small></dd></div>
        <div><dt>Weekly streak</dt><dd>{{ i.weekStreak }}<small>{{ i.weekStreak === 1 ? 'week' : 'weeks' }}</small></dd></div>
        <div><dt>Last applied</dt><dd>{{ lastApplied() }}</dd></div>
        <div><dt>Typical wait for a reply</dt><dd>{{ i.medianReplyDays ?? '?' }}<small>days</small></dd></div>
      </dl>
    </section>

    <section class="sheet funnel" aria-label="Conversion funnel">
      @for (step of funnel(); track step.label) {
        <div class="step">
          <span class="step-label">{{ step.label }}</span>
          <div class="step-track">
            <div class="step-bar" [style.width.%]="i.sent ? (step.value / i.sent) * 100 : 0"
              [style.--tone]="step.tone"></div>
          </div>
          <span class="step-num">{{ step.value }}</span>
          <span class="step-rate">{{ step.rate === null ? '' : (step.rate | percent) }}</span>
        </div>
      }
      <p class="funnel-note">
        Of the rest, {{ i.rejected }} rejected, {{ i.ghosted }} ghosted{{ i.withdrawn ? ', ' + i.withdrawn + ' withdrawn' : '' }},
        and {{ i.active }} still open. Rejections count as replies.
      </p>
    </section>

    <div class="split">
      <section class="sheet attention">
        <header class="sheet-head">
          <h2>Needs attention</h2>
          <span class="count">{{ i.attention.length }}</span>
        </header>
        @for (item of i.attention.slice(0, 8); track item.app.id) {
          <button class="att-row" (click)="open.emit(item.app)" [attr.data-reason]="item.reason">
            <span class="att-dot"></span>
            <span class="att-main">
              <strong>{{ item.app.company }}</strong>
              <span>{{ item.app.title }}</span>
            </span>
            <span class="att-why">{{ reason(item) }}</span>
          </button>
        } @empty {
          <p class="empty-note">Nothing waiting on you. Follow-ups that come due, quiet interviews, and applications close to ghosting show up here.</p>
        }
      </section>

      <div class="stack">
      <section class="sheet breakdown">
        <header class="sheet-head">
          <h2>Reply rate by</h2>
          <div class="seg" role="tablist">
            @for (t of tabs; track t.key) {
              <button role="tab" [attr.aria-selected]="tab() === t.key" [class.on]="tab() === t.key" (click)="tab.set(t.key)">{{ t.label }}</button>
            }
          </div>
        </header>
        @for (r of rows(); track r.label) {
          <div class="bd-row">
            <span class="bd-label">{{ r.label }}</span>
            <span class="bd-track"><i [style.width.%]="r.rate * 100"></i></span>
            <span class="bd-rate">{{ r.rate | percent }}</span>
            <span class="bd-of">{{ r.replied }} of {{ r.sent }}</span>
          </div>
        } @empty {
          <p class="empty-note">No applications sent yet.</p>
        }
        @if (tab() === 'bySalary' && i.avgMidAll) {
          <p class="bd-foot">
            Average advertised pay is {{ k(i.avgMidAll) }}.
            @if (i.avgMidReplied) { Roles that replied average {{ k(i.avgMidReplied) }}. }
          </p>
        }
      </section>

      <section class="sheet weekly">
        <header class="sheet-head">
          <h2>Applications per week</h2>
          <span class="wk-note">Last 12 weeks</span>
        </header>
        <div class="wk-bars">
          @for (w of i.weekly; track w.start; let last = $last) {
            <div class="wk" [class.now]="last" [title]="w.count + ' the week of ' + (w.start | date: 'MMM d')">
              <span class="wk-n">{{ w.count || '' }}</span>
              <i [style.height.%]="weekMax() ? (w.count / weekMax()) * 100 : 0"></i>
              <span class="wk-d">{{ w.start | date: 'M/d' }}</span>
            </div>
          }
        </div>
      </section>
      </div>
    </div>

    <section class="sheet activity">
      <header class="sheet-head">
        <h2>Activity, past year</h2>
        <span class="legend">Fewer
          @for (l of [0, 1, 2, 3, 4]; track l) { <i class="cell" [attr.data-l]="l"></i> }
          More</span>
      </header>
      <div class="cal-wrap">
        <div class="cal-days"><span>Mon</span><span></span><span>Wed</span><span></span><span>Fri</span><span></span><span></span></div>
        <div class="cal">
          @for (week of i.calendar; track week[0].date) {
            <div class="cal-col">
              <span class="cal-month">{{ monthLabel(week[0].date, $index) }}</span>
              @for (d of week; track d.date) {
                <i class="cell" [attr.data-l]="d.future ? null : level(d.count)" [class.future]="d.future"
                  [title]="d.future ? '' : (d.count + (d.count === 1 ? ' application, ' : ' applications, ') + (d.date | date: 'EEE MMM d'))"></i>
              }
            </div>
          }
        </div>
      </div>
    </section>
  `,
})
export class Overview {
  readonly data = input.required<Insights>();
  readonly canAdd = input(false);
  readonly open = output<Application>();
  readonly add = output<void>();

  protected readonly tabs: { key: BreakdownKey; label: string }[] = [
    { key: 'byLocation', label: 'Location' },
    { key: 'byRole', label: 'Role' },
    { key: 'bySalary', label: 'Salary' },
  ];
  protected readonly tab = signal<BreakdownKey>('byLocation');
  protected readonly rows = computed<BreakdownRow[]>(() => this.data()[this.tab()]);

  protected readonly funnel = computed(() => {
    const i = this.data();
    return [
      { label: 'Sent', value: i.sent, rate: null, tone: 'var(--ink-3)' },
      { label: 'Replied', value: i.replied, rate: i.replyRate, tone: 'var(--accent)' },
      { label: 'Interviewed', value: i.interviewed, rate: i.interviewRate, tone: 'var(--s-interview)' },
      { label: 'Offer', value: i.offers, rate: i.offerRate, tone: 'var(--s-offer)' },
    ];
  });

  protected readonly weekMax = computed(() => Math.max(0, ...this.data().weekly.map((w) => w.count)));

  protected readonly lastApplied = computed(() => {
    const d = this.data().daysSinceLast;
    if (d === null) return '?';
    if (d === 0) return 'Today';
    if (d === 1) return 'Yesterday';
    return `${d} days ago`;
  });

  level(count: number): number {
    const max = this.data().calendarMax;
    if (!count || !max) return 0;
    return Math.min(4, Math.ceil((count / max) * 4));
  }

  monthLabel(iso: string, index: number): string {
    const d = new Date(iso + 'T00:00:00');
    const prev = new Date(d);
    prev.setDate(prev.getDate() - 7);
    if (index !== 0 && prev.getMonth() === d.getMonth()) return '';
    return d.toLocaleString('en-US', { month: 'short' });
  }

  k(n: number): string {
    return `$${Math.round(n / 1000)}k`;
  }

  reason(item: AttentionItem): string {
    const d = item.days;
    const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;
    switch (item.reason) {
      case 'overdue':
        return `Follow-up ${plural(d, 'day')} overdue`;
      case 'due-soon':
        return d === 0 ? 'Follow up today' : `Follow up in ${plural(d, 'day')}`;
      case 'gone-quiet':
        return `${item.app.status}, quiet for ${plural(d, 'day')}`;
      case 'ghosting-soon':
        return `No reply in ${d} days`;
    }
  }
}
