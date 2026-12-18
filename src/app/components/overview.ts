import { Component, computed, input, output, signal } from '@angular/core';
import { DatePipe, PercentPipe } from '@angular/common';
import { CountUp } from '../core/count-up.directive';
import { BreakdownRow, Insights } from '../core/insights';
import { Application } from '../core/models';

type BreakdownKey = 'byLocation' | 'byRole' | 'bySalary';

@Component({
  selector: 'app-overview',
  imports: [DatePipe, PercentPipe, CountUp],
  template: `
    @let i = data();
    <section class="hero">
      @if (i.sent) {
        <h1 class="hero-line">
          🔮 <span class="hero-grad"><span [countUp]="i.sent"></span> applications in {{ i.weeksSearching }} {{ i.weeksSearching === 1 ? 'week' : 'weeks' }}.</span>
          &ngsp;<span class="soft">{{ i.replied }} replied, {{ i.interviewed }} reached an interview{{ i.offers ? ', ' + i.offers + (i.offers === 1 ? ' offer' : ' offers') : '' }}.</span>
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
        <div><dt>This week</dt><dd><span [countUp]="i.thisWeek"></span><small>avg {{ i.avgPerWeek }}/wk</small></dd></div>
        <div><dt>Weekly streak</dt><dd><span [countUp]="i.weekStreak"></span><small>{{ i.weekStreak === 1 ? 'week' : 'weeks' }}</small></dd></div>
        <div><dt>Last applied</dt><dd>{{ lastApplied() }}</dd></div>
        <div><dt>Typical wait for a reply</dt><dd>{{ i.medianReplyDays ?? '?' }}<small>days</small></dd></div>
        <div><dt>Still open</dt><dd><span [countUp]="i.active"></span><small>in progress</small></dd></div>
        <div [class.pulse-due]="i.followUpsDue > 0"><dt>Follow-ups due</dt><dd><span [countUp]="i.followUpsDue"></span></dd></div>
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
          <span class="step-num" [countUp]="step.value"></span>
          <span class="step-rate">{{ step.rate === null ? '' : (step.rate | percent) }}</span>
        </div>
      }
      <p class="funnel-note">
        Of the rest, {{ i.rejected }} rejected, {{ i.ghosted }} ghosted{{ i.withdrawn ? ', ' + i.withdrawn + ' withdrawn' : '' }},
        and {{ i.active }} still open. Rejections count as replies.
      </p>
    </section>

    <div class="split">
      <section class="sheet salary">
        <header class="sheet-head">
          <h2>Salary</h2>
          <span class="sal-note">{{ i.salary.listed }} of {{ i.sent }} listed pay</span>
        </header>
        @if (i.salary.listed) {
          <p class="sal-big">{{ k(i.salary.avgMin ?? i.salary.avgMax!) }}–{{ k(i.salary.avgMax ?? i.salary.avgMin!) }}</p>
          <p class="sal-sub">Average advertised range</p>

          <div class="strip" role="img" [attr.aria-label]="'Advertised pay from ' + k(i.salary.lowest!) + ' to ' + k(i.salary.highest!)">
            @if (i.salary.avgMin && i.salary.avgMax) {
              <span class="strip-band" [style.left.%]="pos(i.salary.avgMin)" [style.width.%]="pos(i.salary.avgMax) - pos(i.salary.avgMin)"></span>
            }
            @if (target(); as t) {
              <span class="strip-target" [style.left.%]="pos(clamp(t))" [title]="'Your target: ' + k(t)"><b>Target {{ k(t) }}</b></span>
            }
            @for (p of i.salary.points; track $index) {
              <span class="strip-tick" [class.replied]="p.replied" [style.left.%]="pos(p.mid)"
                [title]="p.company + ': ' + k(p.lo) + (p.hi !== p.lo ? '–' + k(p.hi) : '')"></span>
            }
          </div>
          <div class="strip-axis"><span>{{ k(i.salary.lowest!) }}</span><span>{{ k(i.salary.highest!) }}</span></div>
          <p class="strip-key"><i class="replied"></i> replied <i></i> no reply yet <i class="band"></i> average range
            @if (target()) { <i class="target"></i> your target }</p>

          <dl class="sal-facts">
            <div><dt>Median midpoint</dt><dd>{{ k(i.salary.medianMid!) }}</dd></div>
            <div><dt>Highest seen</dt><dd>{{ k(i.salary.highest!) }}</dd></div>
            <div><dt>Lowest seen</dt><dd>{{ k(i.salary.lowest!) }}</dd></div>
            <div><dt>Roles that replied</dt><dd>{{ i.salary.avgMidReplied ? k(i.salary.avgMidReplied) : '?' }}</dd></div>
            @if (target(); as t) {
              <div class="wide"><dt>Range reaches your target</dt><dd>{{ atOrAbove() }} <small>of {{ i.salary.listed }} with listed pay</small></dd></div>
            }
          </dl>
        } @else {
          <p class="empty-note">Add a salary range to an application to see what roles are paying.</p>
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
        @if (tab() === 'byLocation' && i.avgCommute) {
          <p class="bd-foot">Average one-way commute for hybrid and onsite roles: {{ i.avgCommute }} min ({{ i.commuteCount }} with a commute logged).</p>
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
  readonly targetSalary = input<number | null>(null);
  protected readonly target = computed(() => this.targetSalary() || null);
  protected readonly atOrAbove = computed(() => {
    const t = this.target();
    return t === null ? 0 : this.data().salary.points.filter((p) => p.hi >= t).length;
  });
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
      { label: 'Replied', value: i.replied, rate: i.replyRate, tone: 'linear-gradient(90deg, var(--g1), var(--g2))' },
      { label: 'Interviewed', value: i.interviewed, rate: i.interviewRate, tone: 'linear-gradient(90deg, var(--g2), var(--g3))' },
      { label: 'Offer', value: i.offers, rate: i.offerRate, tone: 'var(--g3)' },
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

  clamp(v: number): number {
    const { lowest, highest } = this.data().salary;
    if (lowest === null || highest === null) return v;
    return Math.min(highest, Math.max(lowest, v));
  }

  /** Position on the salary strip, 0..100, with a little padding at the ends. */
  pos(v: number): number {
    const { lowest, highest } = this.data().salary;
    if (lowest === null || highest === null || highest === lowest) return 50;
    return 3 + ((v - lowest) / (highest - lowest)) * 94;
  }
}
