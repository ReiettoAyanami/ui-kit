import { ComponentFixture, TestBed } from '@angular/core/testing';

import { MediaCardDemo } from './media-card-demo';

describe('MediaCardDemo', () => {
  let component: MediaCardDemo;
  let fixture: ComponentFixture<MediaCardDemo>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MediaCardDemo],
    }).compileComponents();

    fixture = TestBed.createComponent(MediaCardDemo);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
