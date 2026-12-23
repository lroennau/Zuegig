import { useEffect, useState } from 'react';
import { Dimensions, Keyboard, Platform } from 'react-native';

/**
 * Top edge of the on-screen keyboard in window coordinates, or null while it is closed.
 *
 * A screen of height `h` (from its own onLayout) is covered by `h - top`. Where the system
 * already shrinks the screen for the keyboard, that is 0, so nothing is shifted twice.
 */
export function useKeyboardTop(): number | null {
  const [top, setTop] = useState<number | null>(null);

  useEffect(() => {
    if (Platform.OS === 'web') {
      // Mobile browsers lay the keyboard over the page; only the visual viewport shrinks.
      const viewport = typeof window === 'undefined' ? null : window.visualViewport;
      if (!viewport) return;
      const update = () => {
        const bottom = viewport.offsetTop + viewport.height;
        // Smaller differences are browser bars; a pinch-zoomed page also has a smaller viewport.
        const open = viewport.scale < 1.05 && window.innerHeight - viewport.height > 120;
        setTop(open ? Math.round(bottom) : null);
      };
      viewport.addEventListener('resize', update);
      viewport.addEventListener('scroll', update);
      return () => {
        viewport.removeEventListener('resize', update);
        viewport.removeEventListener('scroll', update);
      };
    }
    const ios = Platform.OS === 'ios';
    const subscriptions = [
      // Also fires when the keyboard changes its height (suggestions, emoji, another layout).
      Keyboard.addListener(ios ? 'keyboardWillChangeFrame' : 'keyboardDidShow', (e) => {
        const { height, screenY } = e.endCoordinates;
        // iOS also reports the frame below the screen while the keyboard closes.
        setTop(height > 0 && screenY < Dimensions.get('window').height ? screenY : null);
      }),
      Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', () => setTop(null)),
    ];
    return () => subscriptions.forEach((s) => s.remove());
  }, []);

  return top;
}
