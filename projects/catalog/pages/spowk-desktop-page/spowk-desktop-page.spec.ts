import { ComponentFixture, TestBed } from '@angular/core/testing';

import { SpowkDesktopPage } from './spowk-desktop-page';

describe('SpowkDesktopPage', () => {
  let component: SpowkDesktopPage;
  let fixture: ComponentFixture<SpowkDesktopPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SpowkDesktopPage],
    }).compileComponents();

    fixture = TestBed.createComponent(SpowkDesktopPage);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
