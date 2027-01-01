import { socialApi } from './social';
import { musicApi } from './music';
import { steamApi } from './steam';

export { API_URL, loginUrl, type Range, type WindowParams } from './client';
export * from './social';
export * from './music';
export * from './steam';

/**
 * Unified API facade preserved for backward compatibility while keeping each
 * domain cleanly isolated under `src/lib/api/*`.
 */
export const api = {
  ...socialApi,
  ...musicApi,
  ...steamApi,
};
