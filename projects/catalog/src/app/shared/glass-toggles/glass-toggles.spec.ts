import { ComponentFixture, TestBed } from '@angular/core/testing';

import { GlassToggles } from './glass-toggles';

describe('GlassToggles', () => {
  let component: GlassToggles;
  let fixture: ComponentFixture<GlassToggles>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [GlassToggles],
    }).compileComponents();

    fixture = TestBed.createComponent(GlassToggles);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
