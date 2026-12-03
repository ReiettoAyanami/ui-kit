import { ComponentFixture, TestBed } from '@angular/core/testing';

import { CpuGlassPage } from './cpu-glass-page';

describe('CpuGlassPage', () => {
  let component: CpuGlassPage;
  let fixture: ComponentFixture<CpuGlassPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CpuGlassPage],
    }).compileComponents();

    fixture = TestBed.createComponent(CpuGlassPage);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
