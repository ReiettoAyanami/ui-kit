import { TestBed } from '@angular/core/testing';

import { CpuGlassEngine } from './cpu-glass-engine';

describe('CpuGlassEngine', () => {
  let service: CpuGlassEngine;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(CpuGlassEngine);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
