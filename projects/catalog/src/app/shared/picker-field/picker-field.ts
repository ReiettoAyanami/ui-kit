import { Component, booleanAttribute, input } from '@angular/core';
import { RouterLink } from '@angular/router';

/**
 * A picker of a mockup page, said (lenzi, 2026-12-20, of /spowk-app's row of pickers: "metti titolo per ogni selettore
 * cosa fa"): its title, a short line on what it changes and where that shows, and the proposals' page its choice comes
 * from; the picker itself (a segmented, its "Choose this") in its slot. Several of them sit in an `app-picker-grid`.
 */
@Component({
  selector: 'app-picker-field',
  imports: [RouterLink],
  templateUrl: './picker-field.html',
  styleUrl: './picker-field.css',
  host: { role: 'group', '[attr.aria-label]': 'label()', '[class.wide]': 'wide()' },
})
export class PickerField {
  /** Its name, as the picker's label: "Fade". */
  readonly label = input.required<string>();
  /** What it changes and where that shows, one short line. */
  readonly about = input.required<string>();
  /** The proposals' page its choice is made on, without its "/": "spowk-fade"; none, no link. */
  readonly page = input<string | null>(null);
  /** Two columns of its grid on a computer: a picker of many options (one column on a phone, it scrolls there). */
  readonly wide = input(false, { transform: booleanAttribute });
}
