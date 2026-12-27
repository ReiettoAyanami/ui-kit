import { ComponentFixture, TestBed } from '@angular/core/testing';

import { FrostDemo } from './frost-demo';

describe('FrostDemo', () => {
  let component: FrostDemo;
  let fixture: ComponentFixture<FrostDemo>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [FrostDemo],
    }).compileComponents();

    fixture = TestBed.createComponent(FrostDemo);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('even: the frost deep and even, its blur, tint and grain on one curve (lenzi, 2026-12-19)', () => {
    fixture.componentRef.setInput('values', { curve: 'even' });
    fixture.detectChanges();
    const frost = (fixture.nativeElement as HTMLElement).querySelector('lenzi-frost')!;
    expect(frost.getAttribute('data-curve')).toBe('deep');
    expect(frost.querySelector('.even-wash')).not.toBeNull();
    expect(frost.querySelectorAll('.layer').length).toBe(6);
  });
});
