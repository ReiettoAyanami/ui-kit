import { ComponentFixture, TestBed } from '@angular/core/testing';

import { MarqueeDemo } from './marquee-demo';

describe('MarqueeDemo', () => {
  let component: MarqueeDemo;
  let fixture: ComponentFixture<MarqueeDemo>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MarqueeDemo],
    }).compileComponents();

    fixture = TestBed.createComponent(MarqueeDemo);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
