import { useFocusEffect } from "expo-router";
import { useCallback } from "react";

import { logStudyTime } from "./data";
import { dayKey } from "./progress";

/** Counts the time a learning screen is open and saves it in chunks, so the daily learning chart fills in. */
export function useStudyTimer(active: boolean) {
  useFocusEffect(
    useCallback(() => {
      if (!active) return;
      let since = Date.now();
      const flush = () => {
        const seconds = (Date.now() - since) / 1000;
        since = Date.now();
        void logStudyTime(seconds, dayKey(new Date()));
      };
      const timer = setInterval(flush, 60_000);
      return () => {
        clearInterval(timer);
        flush();
      };
    }, [active]),
  );
}
