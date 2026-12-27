import { Component } from '@angular/core';

/**
 * A mockup page's pickers, each an `app-picker-field`, in order (lenzi, 2026-12-20: "Troppo grandi le schede, metti
 * titolo per ogni selettore cosa fa"): on a computer a grid of columns about 300 px wide, on a phone one column; never
 * wider than its row, never a scroll sideways.
 */
@Component({
  selector: 'app-picker-grid',
  imports: [],
  templateUrl: './picker-grid.html',
  styleUrl: './picker-grid.css',
})
export class PickerGrid {}
