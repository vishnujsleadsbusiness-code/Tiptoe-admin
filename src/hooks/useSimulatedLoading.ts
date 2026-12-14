"use client";

import { useEffect, useState } from "react";

/** Brief skeleton state on first mount, simulating a network fetch in this demo. */
export function useSimulatedLoading(ms = 450) {
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    const t = setTimeout(() => setLoading(false), ms);
    return () => clearTimeout(t);
  }, [ms]);
  return loading;
}
