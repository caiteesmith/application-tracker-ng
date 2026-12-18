import { Directive, ElementRef, OnDestroy, effect, inject, input } from '@angular/core';

/**
 * Animates a whole number from its previous value to the new one.
 * Usage: <span [countUp]="total"></span>
 */
@Directive({ selector: '[countUp]' })
export class CountUp implements OnDestroy {
  readonly countUp = input.required<number>();
  readonly countUpMs = input(700);

  private readonly el = inject(ElementRef<HTMLElement>);
  private current = 0;
  private frame = 0;

  constructor() {
    effect(() => this.animateTo(this.countUp() ?? 0));
  }

  private animateTo(target: number): void {
    cancelAnimationFrame(this.frame);
    const node = this.el.nativeElement;
    const reduce = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduce || typeof requestAnimationFrame === 'undefined' || target === this.current) {
      this.current = target;
      node.textContent = String(target);
      return;
    }
    const from = this.current;
    const start = performance.now();
    const duration = this.countUpMs();
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const value = Math.round(from + (target - from) * eased);
      node.textContent = String(value);
      if (t < 1) this.frame = requestAnimationFrame(step);
      else this.current = target;
    };
    this.frame = requestAnimationFrame(step);
  }

  ngOnDestroy(): void {
    cancelAnimationFrame(this.frame);
  }
}
