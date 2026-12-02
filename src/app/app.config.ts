import { ApplicationConfig, ErrorHandler, provideBrowserGlobalErrorListeners, provideZoneChangeDetection } from '@angular/core';
import { provideRouter, withHashLocation } from '@angular/router';
import { provideHttpClient, withInterceptors, withXhr } from '@angular/common/http';
import { authInterceptor } from './interceptors/auth.interceptor';

import { routes } from './app.routes';

class ResizeObserverSafeErrorHandler extends ErrorHandler {
  override handleError(error: unknown): void {
    const message = error instanceof Error ? `${error.message} ${String((error as any).cause ?? '')}` : String(error ?? '');
    if (message.includes('ResizeObserver loop')) {
      return;
    }
    super.handleError(error);
  }
}

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    { provide: ErrorHandler, useClass: ResizeObserverSafeErrorHandler },
    provideZoneChangeDetection({ eventCoalescing: true }),
    provideRouter(routes, withHashLocation()),
    provideHttpClient(withXhr(), 
      withInterceptors([authInterceptor])
    )
  ]
};
