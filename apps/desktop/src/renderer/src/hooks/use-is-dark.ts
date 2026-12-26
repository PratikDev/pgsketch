import { useSyncExternalStore } from 'react';

const root = document.documentElement;

const subscribe = (onChange: () => void) => {
  const observer = new MutationObserver(onChange);
  observer.observe(root, { attributes: true, attributeFilter: ['class'] });
  return () => observer.disconnect();
};

/** Whether the app is dark now: the `dark` class `syncTheme` keeps on <html>, with System already resolved. */
export const useIsDark = (): boolean =>
  useSyncExternalStore(subscribe, () => root.classList.contains('dark'));
