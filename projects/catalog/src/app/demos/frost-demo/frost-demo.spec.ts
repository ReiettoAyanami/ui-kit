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
});
