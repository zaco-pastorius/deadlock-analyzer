import { useEffect, useState } from 'react';
import { isStoreInstall, isTauriDesktop } from './desktopBridge';

/**
 * Whether links and buttons for the GitHub installer may be shown.
 * False in the Microsoft Store copy, and in the desktop app until the check has finished.
 */
export function useCanOfferInstaller(): boolean {
  return useIsStoreInstall() === false;
}

/** Null in the desktop app until the check has finished. */
export function useIsStoreInstall(): boolean | null {
  const [isStoreCopy, setIsStoreCopy] = useState<boolean | null>(() => (isTauriDesktop() ? null : false));
  useEffect(() => {
    let cancelled = false;
    void isStoreInstall().then((isStore) => {
      if (!cancelled) setIsStoreCopy(isStore);
    });
    return () => {
      cancelled = true;
    };
  }, []);
  return isStoreCopy;
}
