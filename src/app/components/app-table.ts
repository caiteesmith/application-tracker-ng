import { Component, computed, input, output, signal } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { parseDate, startOfToday } from '../core/analytics';
import { Application } from '../core/models';

type SortKey = 'applied_date' | 'company' | 'title' | 'status' | 'location_type' | 'salary_max';

@Component({
  selector: 'app-table',
  imports: [CurrencyPipe, DatePipe],
  template: `
    <div class="card table-wrap">
      <table>
        <thead>
          <tr>
            @for (c of columns; track c.key) {
              <th (click)="sortBy(c.key)" [class.sorted]="sort().key === c.key">
                {{ c.label }}
                @if (sort().key === c.key) { <span class="arrow">{{ sort().dir === 1 ? '▲' : '▼' }}</span> }
              </th>
            }
          </tr>
        </thead>
        <tbody>
          @for (a of sorted(); track a.id) {
            <tr (click)="select.emit(a)" [class.selected]="a.id === selectedId()" tabindex="0" (keydown.enter)="select.emit(a)">
              <td class="nowrap">{{ a.applied_date ? (a.applied_date | date: 'MMM d, y') : '–' }}</td>
              <td>
                <strong>{{ a.company }}</strong>
                @if (isDue(a)) { <span class="due" title="Follow-up due">● follow up</span> }
              </td>
              <td>{{ a.title }}</td>
              <td><span class="pill" [attr.data-status]="a.status">{{ a.status }}</span></td>
              <td>
                {{ a.location_type ?? '–' }}
                @if (a.commute_minutes && (a.location_type === 'Hybrid' || a.location_type === 'Onsite')) {
                  <span class="cell-sub">{{ a.commute_minutes }} min{{ a.office_days ? ', ' + a.office_days + 'd/wk' : '' }}</span>
                }
              </td>
              <td class="nowrap">
                @if (a.salary_min || a.salary_max) {
                  {{ a.salary_min | currency: 'USD' : 'symbol' : '1.0-0' }}–{{ a.salary_max | currency: 'USD' : 'symbol' : '1.0-0' }}
                } @else { – }
              </td>
            </tr>
          } @empty {
            <tr><td colspan="6" class="empty">No applications match these filters.</td></tr>
          }
        </tbody>
      </table>
    </div>
  `,
})
export class AppTable {
  readonly rows = input.required<Application[]>();
  readonly selectedId = input<Application['id'] | null>(null);
  readonly select = output<Application>();

  protected readonly columns: { key: SortKey; label: string }[] = [
    { key: 'applied_date', label: 'Applied' },
    { key: 'company', label: 'Company' },
    { key: 'title', label: 'Title' },
    { key: 'status', label: 'Status' },
    { key: 'location_type', label: 'Location' },
    { key: 'salary_max', label: 'Salary' },
  ];

  protected readonly sort = signal<{ key: SortKey; dir: 1 | -1 }>({ key: 'applied_date', dir: -1 });

  protected readonly sorted = computed(() => {
    const { key, dir } = this.sort();
    return [...this.rows()].sort((a, b) => {
      const av = a[key] ?? '';
      const bv = b[key] ?? '';
      if (av === bv) return 0;
      if (av === '') return 1; // blanks always last
      if (bv === '') return -1;
      return (av < bv ? -1 : 1) * dir;
    });
  });

  sortBy(key: SortKey): void {
    this.sort.update((s) => ({ key, dir: s.key === key ? (s.dir === 1 ? -1 : 1) : key === 'applied_date' ? -1 : 1 }));
  }

  isDue(a: Application): boolean {
    const d = parseDate(a.next_follow_up_date);
    return !!d && d <= startOfToday() && !['Rejected', 'Withdrawn', 'Ghosted', 'Accepted'].includes(a.status);
  }
}
