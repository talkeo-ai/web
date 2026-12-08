"use client";

import { useEffect, useState } from "react";

import { cn } from "@/lib/utils";

/**
 * How long something may take before the screen says it is waiting. Under
 * this nothing shows, so a quick answer is never preceded by a flash of
 * empty shapes.
 */
export const LOADING_AFTER_MS = 250;

/** True once `LOADING_AFTER_MS` has passed since this mounted. */
export function useSlow(): boolean {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), LOADING_AFTER_MS);
    return () => clearTimeout(timer);
  }, []);
  return slow;
}

/** A place something will take, with a slow light crossing it. Still under reduced motion. */
export function Bar({ className }: { className: string }) {
  return (
    <div className={cn("relative overflow-hidden bg-black/[0.06] dark:bg-white/[0.08]", className)}>
      <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/60 to-transparent motion-safe:animate-[card-shimmer_1.6s_ease-in-out_infinite] motion-reduce:hidden dark:via-white/10" />
    </div>
  );
}
