"use client";

import { Lock, Mic, X } from "lucide-react";
import { useEffect, useState } from "react";

import { cn } from "@/lib/utils";

/**
 * Where the browser stands on the microphone for this site, kept up to date.
 *
 * "unknown" is a browser that does not say (the Permissions API is missing, or
 * refuses the name), which is treated as one that has not been asked.
 */
export type MicPermission = "granted" | "prompt" | "denied" | "unknown";

export function useMicPermission(): MicPermission {
  const [state, setState] = useState<MicPermission>("unknown");
  useEffect(() => {
    let status: PermissionStatus | null = null;
    let live = true;
    const read = () => status && live && setState(status.state as MicPermission);
    navigator.permissions
      ?.query({ name: "microphone" as PermissionName })
      .then((found) => {
        status = found;
        read();
        // Changed from the address bar while the page is open: picked up at
        // once, so allowing it there is enough to start talking.
        found.addEventListener("change", read);
      })
      .catch(() => {});
    return () => {
      live = false;
      status?.removeEventListener("change", read);
    };
  }, []);
  return state;
}

/**
 * The way to turn the microphone on, over the field, once Talkeo has said its
 * first line (Joaquin, 20/dic: like the earlier Talkeo, and not a modal in the
 * middle of the screen). Pressing "Activar" is what raises the browser's own
 * prompt, so the prompt always answers a press.
 *
 * Blocked, the browser will not ask again, so the card says where to allow it
 * instead of offering a button that does nothing, and it keeps watching: once
 * it is allowed from the address bar the call starts without a reload. This is
 * what Claude does not do (its error stays until you reload).
 *
 * Kept mounted and faded and scaled in and out, so its coming and going are
 * both seen.
 */
export function MicCard({
  shown,
  permission,
  onAllow,
  onClose,
}: {
  shown: boolean;
  permission: MicPermission;
  onAllow: () => void;
  onClose: () => void;
}) {
  const blocked = permission === "denied";
  return (
    <div
      inert={!shown}
      role={shown ? "status" : undefined}
      className={cn(
        "absolute right-0 bottom-full left-0 z-20 mb-3 origin-bottom transition-[opacity,scale] duration-300 ease-[cubic-bezier(0.2,0.8,0,1)]",
        !shown && "pointer-events-none scale-95 opacity-0",
      )}
    >
      <div className="bg-background/90 flex items-center gap-3 rounded-[22px] border border-black/[0.09] p-2.5 pl-3 shadow-[0_10px_30px_-12px_rgb(0_0_0/0.22),0_1px_2px_rgb(0_0_0/0.06)] backdrop-blur-xl dark:border-white/[0.12] dark:bg-[#262626]/90">
        <span
          className={cn(
            "grid size-9 shrink-0 place-items-center rounded-full",
            blocked
              ? "bg-[#ff8a3e]/15 text-[#d9651a]"
              : "bg-[#3d9df2]/12 text-[#2b86d6]",
          )}
        >
          {blocked ? <Lock className="size-4" /> : <Mic className="size-[18px]" />}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-foreground text-[14px] leading-5 font-medium">
            {blocked ? "El micrófono está bloqueado" : "Activá el micrófono para hablar"}
          </p>
          <p className="text-text-secondary text-[13px] leading-[18px]">
            {blocked
              ? "Permitilo desde el candado, a la izquierda de la dirección. Arranca solo cuando lo actives."
              : "Así me contestás hablando. También podés escribir."}
          </p>
        </div>
        {blocked ? null : (
          <button
            type="button"
            onClick={onAllow}
            className="bg-foreground text-background h-9 shrink-0 cursor-pointer rounded-full px-4 text-[14px] font-medium transition-[opacity,scale] duration-200 hover:opacity-90 active:scale-95"
          >
            Activar
          </button>
        )}
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar"
          className="text-text-secondary hover:text-foreground grid size-8 shrink-0 cursor-pointer place-items-center rounded-full transition-colors"
        >
          <X className="size-4" />
        </button>
      </div>
    </div>
  );
}
