"use client";

import { useEffect, useState } from "react";

/** True once `active` has stayed true for `delayMs`; resets when it turns false. */
export function useSlowFlag(active: boolean, delayMs = 8000) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!active) {
      const frame = window.requestAnimationFrame(() => setSlow(false));
      return () => window.cancelAnimationFrame(frame);
    }
    const timer = window.setTimeout(() => setSlow(true), delayMs);
    return () => window.clearTimeout(timer);
  }, [active, delayMs]);
  return active && slow;
}
