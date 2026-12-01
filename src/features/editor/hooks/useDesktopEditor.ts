import { useSyncExternalStore } from 'react';

export const desktopEditorQuery = '(min-width: 1024px)';

function subscribe(onChange: () => void) {
  const query = window.matchMedia(desktopEditorQuery);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
}

export function useDesktopEditor() {
  return useSyncExternalStore(subscribe, () => window.matchMedia(desktopEditorQuery).matches);
}
