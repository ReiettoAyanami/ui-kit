import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import { provideRouter, withComponentInputBinding, withInMemoryScrolling } from '@angular/router';

import { provideLenziKit } from '@lenzi/ui-kit';
import { lenziErrorInterceptor } from '@lenzi/ui-kit/http';

import { routes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    // Route parameters and data arrive as component inputs (a component page's `id`).
    provideRouter(routes, withComponentInputBinding(), withInMemoryScrolling({ scrollPositionRestoration: 'top', anchorScrolling: 'enabled' })),
    provideHttpClient(withFetch(), withInterceptors([lenziErrorInterceptor])),
    provideLenziKit({ appId: 'kit-catalog' }),
    // No app-wide Liquid Glass any more (lenzi, 2026-12-03: "per ora possiamo tenere il glass solo come gimmick, lasciando
    // il lavoro alla GPU"; "preferendo una sfumatura classica"): the surfaces are the kit's frosted glass, Liquid Glass
    // only on the controls' moving lenses and thumbs. provideLenziLiquidGlass() stays in the kit, an app's option.
    // The moving lenses land as the kit's default, solid and dark (lenzi, 2026-12-02: "usiamo la proposta solid-on-glass
    // di venerdì"); no more a landing by port.
  ],
};
