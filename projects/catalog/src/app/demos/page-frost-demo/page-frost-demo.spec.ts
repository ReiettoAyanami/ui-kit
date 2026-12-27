import { ComponentFixture, TestBed } from '@angular/core/testing';

import { PageFrostDemo } from './page-frost-demo';

describe('PageFrostDemo', () => {
  let component: PageFrostDemo;
  let fixture: ComponentFixture<PageFrostDemo>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PageFrostDemo],
    }).compileComponents();

    fixture = TestBed.createComponent(PageFrostDemo);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('gives the frost its parameters', () => {
    fixture.componentRef.setInput('values', { band: 40, blur: 20 });
    fixture.detectChanges();
    const frost = (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('lenzi-page-frost')!;
    expect(frost.style.getPropertyValue('--lenzi-page-frost-band')).toBe('40px');
    expect(frost.style.getPropertyValue('--lenzi-page-frost-blur')).toBe('20px');
  });
});
