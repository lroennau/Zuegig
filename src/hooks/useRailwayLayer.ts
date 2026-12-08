import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';

const RAILWAYS_KEY = 'zuegig.railways';

/** Whether the railway overlay is shown on the live map (on by default, remembered on the device). */
export function useRailwayLayer(): [boolean, () => void] {
  const [shown, setShown] = useState(true);

  useEffect(() => {
    let alive = true;
    AsyncStorage.getItem(RAILWAYS_KEY)
      .then((value) => {
        if (alive && value === '0') setShown(false);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  const toggle = useCallback(() => {
    setShown((prev) => {
      const next = !prev;
      AsyncStorage.setItem(RAILWAYS_KEY, next ? '1' : '0').catch(() => undefined);
      return next;
    });
  }, []);

  return [shown, toggle];
}
