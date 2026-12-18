import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApplicationsService } from '../core/applications.service';
import { toIsoDate } from '../core/analytics';
import { AppEditor, SavedEvent } from './app-editor';

function fakeService() {
  let id = 0;
  return {
    create: vi.fn(async (input: object) => ({ ...input, id: ++id })),
    update: vi.fn(async (appId: number, input: object) => ({ ...input, id: appId })),
    listSnapshots: vi.fn(async () => []),
  };
}

async function setup() {
  const svc = fakeService();
  TestBed.configureTestingModule({
    imports: [AppEditor],
    providers: [{ provide: ApplicationsService, useValue: svc }],
  });
  const fixture = TestBed.createComponent(AppEditor);
  const saved: SavedEvent[] = [];
  fixture.componentInstance.saved.subscribe((e) => saved.push(e));
  await fixture.whenStable();
  const el: HTMLElement = fixture.nativeElement;
  const field = (name: string) => el.querySelector(`[formControlName="${name}"]`) as HTMLInputElement;
  const type = (name: string, value: string) => {
    const f = field(name);
    f.value = value;
    f.dispatchEvent(new Event('input'));
  };
  const click = (text: string) =>
    [...el.querySelectorAll('button')].find((b) => b.textContent?.trim() === text)!.click();
  const settle = async () => {
    await new Promise((r) => setTimeout(r));
    await fixture.whenStable();
  };
  return { svc, fixture, el, field, type, click, saved, settle };
}

describe('AppEditor: adding an application', () => {
  beforeEach(() => TestBed.resetTestingModule());

  it('puts Job title first and defaults to Applied, Remote, today', async () => {
    const { el, field } = await setup();
    const first = el.querySelector('input') as HTMLInputElement;
    expect(first.getAttribute('formControlName')).toBe('title');
    expect((field('status') as unknown as HTMLSelectElement).value).toBe('Applied');
    expect((field('location_type') as unknown as HTMLSelectElement).value).toBe('Remote');
    expect(field('applied_date').value).toBe(toIsoDate(new Date()));
  });

  it('focuses Job title when the form opens', async () => {
    const { el, settle } = await setup();
    await settle();
    expect(document.activeElement).toBe(el.querySelector('[formControlName="title"]'));
  });

  it('fills the company from a pasted job link, without overwriting a typed one', async () => {
    const { field, type } = await setup();
    type('link_url', 'https://jobs.lever.co/acme-corp/123');
    expect(field('company').value).toBe('Acme Corp');
    type('link_url', 'https://boards.greenhouse.io/veeam/jobs/1');
    expect(field('company').value).toBe('Veeam'); // replaces its own guess

    type('company', 'Veeam Software');
    type('link_url', 'https://jobs.ashbyhq.com/ramp/1');
    expect(field('company').value).toBe('Veeam Software');
  });

  it('saves with just title and company, sending clean values', async () => {
    const { svc, type, click, saved, settle } = await setup();
    type('title', '  Software Engineer II ');
    type('company', 'Inspira Financial');
    click('Save application');
    await settle();
    expect(svc.create).toHaveBeenCalledOnce();
    expect(svc.create.mock.calls[0][0]).toEqual({
      title: 'Software Engineer II',
      company: 'Inspira Financial',
      status: 'Applied',
      applied_date: toIsoDate(new Date()),
      location_type: 'Remote',
      location_detail: null,
      salary_min: null,
      salary_max: null,
      link_url: null,
      next_follow_up_date: null,
      description_short: null,
      notes: null,
    });
    expect(saved[0].another).toBe(false);
  });

  it('explains what is missing instead of silently doing nothing', async () => {
    const { svc, el, type, click, settle } = await setup();
    type('company', 'Pearson');
    click('Save application');
    await settle();
    expect(svc.create).not.toHaveBeenCalled();
    expect(el.textContent).toContain('Add a job title and company to save.');
  });

  it('saves and resets for the next one, keeping status, location, and date', async () => {
    const { svc, field, type, click, saved, settle, el } = await setup();
    const status = field('status') as unknown as HTMLSelectElement;
    status.value = 'Wishlist';
    status.dispatchEvent(new Event('change'));
    const loc = field('location_type') as unknown as HTMLSelectElement;
    loc.value = 'Hybrid';
    loc.dispatchEvent(new Event('change'));
    type('title', 'Backend Developer');
    type('company', 'Sage');
    type('notes', 'referral from Dana');
    click('Save and add another');
    await settle();

    expect(svc.create).toHaveBeenCalledOnce();
    expect(saved[0].another).toBe(true);
    expect(field('title').value).toBe('');
    expect(field('company').value).toBe('');
    expect(field('notes').value).toBe('');
    expect(status.value).toBe('Wishlist');
    expect(loc.value).toBe('Hybrid');
    expect(document.activeElement).toBe(el.querySelector('[formControlName="title"]'));
  });

  it('saves on Ctrl+Enter and sets follow-ups with one click', async () => {
    const { svc, el, field, type, click, settle } = await setup();
    type('title', 'Engineer');
    type('company', 'Acme');
    click('1 wk');
    const week = new Date();
    week.setDate(week.getDate() + 7);
    expect(field('next_follow_up_date').value).toBe(toIsoDate(week));

    field('notes').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', ctrlKey: true, bubbles: true }));
    await settle();
    expect(svc.create).toHaveBeenCalledOnce();
    expect(svc.create.mock.calls[0][0]).toMatchObject({ next_follow_up_date: toIsoDate(week) });
    expect(el).toBeTruthy();
  });
});
