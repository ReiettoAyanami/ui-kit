import { ComponentFixture, TestBed } from '@angular/core/testing';

import { GlassDebug } from './glass-debug';

describe('GlassDebug', () => {
  let component: GlassDebug;
  let fixture: ComponentFixture<GlassDebug>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [GlassDebug],
    }).compileComponents();

    fixture = TestBed.createComponent(GlassDebug);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
