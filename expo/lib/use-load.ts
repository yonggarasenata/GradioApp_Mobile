import { useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";

/** Loads a screen's data when it gains focus; `reload` runs it again. Old data stays on screen while it refreshes. */
export function useLoad<T>(load: () => Promise<T>, deps: unknown[]) {
  const [data, setData] = useState<T | null>(null);
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const latest = useRef(0);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const reload = useCallback(() => {
    const run = ++latest.current;
    setFailed(false);
    return load()
      .then((next) => {
        if (run !== latest.current) return;
        setData(next);
        setLoaded(true);
      })
      .catch(() => {
        if (run === latest.current) setFailed(true);
      });
  }, deps);
  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload]),
  );
  return { data, failed, loaded, reload };
}
