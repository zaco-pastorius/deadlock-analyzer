import { useEffect, useState } from 'react';
import { isStoreInstall, isTauriDesktop } from './desktopBridge';

/**
 * Whether links and buttons for the GitHub installer may be shown.
 * False in the Microsoft Store copy, and in the desktop app until the check has finished.
 */
export function useCanOfferInstaller(): boolean {
  const [allowed, setAllowed] = useState(() => !isTauriDesktop());
  useEffect(() => {
    let cancelled = false;
    void isStoreInstall().then((isStore) => {
      if (!cancelled) setAllowed(!isStore);
    });
    return () => {
      cancelled = true;
    };
  }, []);
  return allowed;
}
