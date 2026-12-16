import { ComponentFixture, TestBed } from '@angular/core/testing';

import { CoverArtDemo } from './cover-art-demo';

describe('CoverArtDemo', () => {
  let component: CoverArtDemo;
  let fixture: ComponentFixture<CoverArtDemo>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CoverArtDemo],
    }).compileComponents();

    fixture = TestBed.createComponent(CoverArtDemo);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
