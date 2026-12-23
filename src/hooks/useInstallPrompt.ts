import { useCallback, useEffect, useState } from 'react';

export interface BeforeInstallPromptEvent extends Event {
  readonly platforms?: string[];
  readonly userChoice: Promise<{
    outcome: 'accepted' | 'dismissed';
    platform: string;
  }>;
  prompt(): Promise<void>;
}

export type InstallTriggerOutcome =
  | 'native-accepted'
  | 'native-dismissed'
  | 'manual-tip';

export const INSTALL_FALLBACK_TIP =
  'iPhone: Tap the Share icon (box with arrow) at the bottom of Safari, then tap "Add to Home Screen".';

export interface StandaloneEnvLike {
  matchMedia?: (query: string) => { matches: boolean };
  navigator?: { standalone?: boolean } | Navigator;
}

/**
 * Pure check for whether the app is already running as an installed PWA
 * (standard display-mode: standalone or iOS Safari navigator.standalone).
 */
export function isRunningStandalone(env?: StandaloneEnvLike): boolean {
  const target: StandaloneEnvLike | undefined =
    env ?? (typeof window !== 'undefined' ? window : undefined);
  if (!target) return false;

  const mediaStandalone =
    typeof target.matchMedia === 'function' &&
    Boolean(target.matchMedia('(display-mode: standalone)')?.matches);

  const nav = target.navigator as { standalone?: boolean } | undefined;
  const iosStandalone = Boolean(nav?.standalone === true);

  return mediaStandalone || iosStandalone;
}

/**
 * Listens globally for `beforeinstallprompt` and `appinstalled` so the native
 * browser install prompt is always available across tabs without missing the
 * initial browser event.
 */
export function useInstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isStandalone, setIsStandalone] = useState<boolean>(() =>
    isRunningStandalone(),
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;

    setIsStandalone(isRunningStandalone());

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setDeferredPrompt(null);
      setIsStandalone(true);
    };

    const mediaQuery =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(display-mode: standalone)')
        : null;

    const handleDisplayModeChange = () => {
      setIsStandalone(isRunningStandalone());
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);
    mediaQuery?.addEventListener?.('change', handleDisplayModeChange);

    return () => {
      window.removeEventListener(
        'beforeinstallprompt',
        handleBeforeInstallPrompt,
      );
      window.removeEventListener('appinstalled', handleAppInstalled);
      mediaQuery?.removeEventListener?.('change', handleDisplayModeChange);
    };
  }, []);

  const triggerInstall = useCallback(async (): Promise<InstallTriggerOutcome> => {
    if (!deferredPrompt) {
      return 'manual-tip';
    }
    try {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      setDeferredPrompt(null);
      if (choice.outcome === 'accepted') {
        return 'native-accepted';
      }
      return 'native-dismissed';
    } catch {
      setDeferredPrompt(null);
      return 'manual-tip';
    }
  }, [deferredPrompt]);

  return {
    isStandalone,
    hasNativePrompt: deferredPrompt !== null,
    triggerInstall,
  };
}
