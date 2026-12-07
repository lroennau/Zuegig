import { activateKeepAwakeAsync, deactivateKeepAwake, useKeepAwake } from 'expo-keep-awake';
import { useEffect, useId } from 'react';
import { Platform } from 'react-native';

/**
 * Keeps the display on while the calling screen is mounted (the phone sits on the handlebar).
 *
 * Browsers drop the wake lock whenever the page is hidden – display off, another app or tab –
 * and expo-keep-awake does not take it again. So on the web it is requested anew each time the
 * page becomes visible. Browsers may refuse the lock (battery saver, unsupported); that is fine.
 */
export function useKeepScreenOn(): void {
  const id = useId();
  const tag = `zuegig-${id}`;
  useKeepAwake(tag, { suppressDeactivateWarnings: true });

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    let mounted = true;
    const onChange = () => {
      if (document.visibilityState !== 'visible') return;
      activateKeepAwakeAsync(tag)
        .then(() => (mounted ? undefined : deactivateKeepAwake(tag)))
        .catch(() => {});
    };
    document.addEventListener('visibilitychange', onChange);
    return () => {
      mounted = false;
      document.removeEventListener('visibilitychange', onChange);
    };
  }, [tag]);
}
