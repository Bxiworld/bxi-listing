import { lazy } from 'react';

const RELOADED_KEY = 'page-reloaded-after-update';

/**
 * A page that is downloaded when it is first opened. A tab left open during a
 * release asks for files that no longer exist, so a failed download reloads the
 * tab once to pick up the new version.
 */
export const lazyPage = (load, exportName = 'default') =>
  lazy(async () => {
    try {
      const module = await load();
      sessionStorage.removeItem(RELOADED_KEY);
      return { default: module[exportName] };
    } catch (error) {
      if (sessionStorage.getItem(RELOADED_KEY)) throw error;
      sessionStorage.setItem(RELOADED_KEY, '1');
      window.location.reload();
      return new Promise(() => {});
    }
  });
