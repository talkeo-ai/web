"use client";

import { ViewTransition, useEffect, useState } from "react";

import { MicIcon } from "./icons/generated/mic-icon";
import { MicrophoneOffIcon } from "./icons/generated/microphone-off-icon";
import { PhoneIcon } from "./icons/generated/phone-icon";

import { BubbleIcon } from "./icons/generated/bubble-icon";
import { ChartIcon } from "./icons/generated/chart-icon";
import { MapIcon } from "./icons/generated/map-icon";
import { NavHomeIcon } from "./icons/generated/nav-home-icon";
import { NavSidebarCollapseIcon } from "./icons/generated/nav-sidebar-collapse-icon";
import { NavSidebarExpandIcon } from "./icons/generated/nav-sidebar-expand-icon";
import { SearchIcon } from "./icons/generated/search-icon";
import { DubbingSettingsIcon } from "./icons/generated/dubbing-settings-icon";
import { NavConversationalAISettingsIcon } from "./icons/generated/nav-conversational-ai-settings-icon";
import { SettingsIcon } from "./icons/generated/settings-icon";

import { OrbWidget } from "@/components/landing/orb-widget";
import { Link } from "@/lib/i18n/navigation";
import { cn } from "@/lib/utils";

/**
 * The shell mockup (#120, round 2): a dark frame, a sidebar, and one rounded
 * panel with the orb at the top of it. Everything in it is placeholder.
 *
 * The measures are borrowed from an admin shell Joaquin pointed at: a 4px
 * margin around a 16px-radius panel, a sidebar of 220px that condenses to 60px,
 * rows 30px tall with a 12px radius, and the same curve for everything that
 * changes size.
 *
 * It arrives through a view transition from the landing (see `globals.css`):
 * the three named pieces here are what that transition moves.
 */

const EASE = "ease-[cubic-bezier(0.2,0.8,0,1)]";

const ITEMS = [
  { icon: NavHomeIcon, label: "Inicio", active: true },
  { icon: BubbleIcon, label: "Práctica" },
  { icon: MapIcon, label: "Mapa" },
  { icon: ChartIcon, label: "Progreso" },
] as const;

const GEARS = [
  SettingsIcon,
  NavConversationalAISettingsIcon,
  DubbingSettingsIcon,
] as const;

export function ShellMock() {
  const [open, setOpen] = useState(false);
  const [muted, setMuted] = useState(false);
  // Trying three settings icons side by side: a click on the row cycles them.
  const [gear, setGear] = useState(0);
  const Gear = GEARS[gear % GEARS.length];

  return (
    <div
      data-slot="shell"
      className="relative flex h-dvh overflow-hidden bg-[#0a0a0a] text-[13px] leading-5"
    >
      {/* A faint light from the bottom-left corner, in the orb's blue. */}
      <div
        aria-hidden
        className="pointer-events-none absolute bottom-0 left-0 h-80 w-[420px] bg-[radial-gradient(110%_90%_at_0%_100%,rgb(112_184_232/0.16),rgb(112_184_232/0.05)_45%,transparent_70%)]"
      />

      <ViewTransition enter="shell-nav" default="none">
        <nav
          data-open={open}
          className={cn(
            "relative flex shrink-0 flex-col overflow-hidden pt-4 transition-[width] duration-250",
            EASE,
            open ? "w-[220px]" : "w-[60px]",
          )}
        >
          {/* Nothing in this row changes place or swaps: the logo and both
              toggles are always mounted at fixed offsets and only their opacity
              moves. One button that jumped from the right edge onto the logo
              and changed its icon on the same frame is what flickered
              (Joaquin, 20/nov). */}
          <div className="group/top relative h-8 w-[220px]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logo.png"
              alt="Talkeo"
              className={cn(
                "absolute top-0.5 left-4 size-7 rounded-full transition-[opacity,scale] duration-200",
                // Condensed, the logo is not shown for now (Joaquin, 20/nov):
                // its place is taken by the way back out.
                !open && "scale-90 opacity-0",
              )}
            />
            <span
              className={cn(
"font-heading absolute top-0 left-[52px] text-[21px] leading-8 font-semibold text-[#fcfcfc] transition-opacity duration-200",
                !open && "opacity-0",
              )}
            >
              Talkeo
            </span>
            {/* Condensed, the way back out sits where the logo was, so the
                rail keeps one column. */}
            <button
              type="button"
              aria-label="Expandir navegación"
              tabIndex={open ? -1 : 0}
              onClick={() => setOpen(true)}
              className={cn(
                "absolute top-0 left-3.5 flex size-8 cursor-pointer items-center justify-center rounded-lg text-[#8c8c8c] transition-[opacity,background-color,color] duration-200 hover:bg-white/10 hover:text-white",
                open && "pointer-events-none opacity-0",
              )}
            >
              <NavSidebarExpandIcon />
            </button>
            {/* Fixed to where the open sidebar's right edge is: as the rail
                narrows it is clipped away with the labels instead of riding
                the edge inward. */}
            <button
              type="button"
              aria-label="Contraer navegación"
              tabIndex={open ? 0 : -1}
              onClick={() => setOpen(false)}
              className={cn(
                "absolute top-0 left-[176px] flex size-8 cursor-pointer items-center justify-center rounded-lg text-[#8c8c8c] transition-[opacity,background-color,color] duration-200 hover:bg-white/10 hover:text-white",
                !open && "pointer-events-none opacity-0",
              )}
            >
              <NavSidebarCollapseIcon />
            </button>
          </div>

          <div className="mt-4 mb-2 px-3">
            <div className="flex h-8 items-center gap-2.5 overflow-hidden rounded-xl bg-white/[0.08] px-[9px] whitespace-nowrap text-[#a6a6a6]">
              <SearchIcon className="shrink-0" />
              <Label open={open}>Buscar</Label>
            </div>
          </div>

          <ul className="flex flex-col gap-1 px-3">
            {ITEMS.map(({ icon: Icon, label, ...item }) => {
              const active = "active" in item;
              return (
                <li key={label}>
                  <a
                    href="#"
                    onClick={(event) => event.preventDefault()}
                    className={cn(
                      "flex h-8 items-center gap-2.5 overflow-hidden rounded-xl pr-1 pl-[9px] font-[450] whitespace-nowrap transition-colors duration-150",
                      active
                        ? "bg-white/10 text-[#fcfcfc]"
                        : "text-[#dcdcdc] hover:bg-white/5",
                    )}
                  >
                    <Icon
                      className={cn(
                        "shrink-0",
                        active ? "text-[#fcfcfc]" : "text-[#8c8c8c]",
                      )}
                    />
                    <Label open={open}>{label}</Label>
                  </a>
                </li>
              );
            })}
          </ul>

          <div className="mt-auto px-3 pb-5">
            <a
              href="#"
              onClick={(event) => {
                event.preventDefault();
                setGear((value) => value + 1);
              }}
              className="flex h-8 items-center gap-2.5 overflow-hidden rounded-xl pr-1 pl-[9px] font-[450] whitespace-nowrap text-[#dcdcdc] hover:bg-white/5"
            >
              <Gear className="shrink-0 text-[#8c8c8c]" />
              <Label open={open}>Configuración</Label>
            </a>
          </div>
        </nav>
      </ViewTransition>

      <ViewTransition enter="shell-panel" default="none">
        <main className="bg-background relative m-1 ml-0 flex min-w-0 flex-1 flex-col items-center rounded-2xl">
          <ViewTransition name="talkeo-orb" share="shell-orb" default="none">
            <div className="bg-surface-secondary border-border shadow-raised relative mt-32 size-14 shrink-0 overflow-hidden rounded-full border">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/logo.png"
                alt=""
                className="absolute inset-[4.5%] h-[91%] w-[91%] rounded-full object-cover"
              />
              <div className="relative h-full w-full">
                <OrbWidget />
              </div>
            </div>
          </ViewTransition>

          <Status />

          {/* The call's two controls, at the foot of the panel. Round, 48px,
              with the same soft drop the reference uses. */}
          <div className="mt-auto flex items-center gap-11 pb-6">
            <button
              type="button"
              aria-label={muted ? "Activar micrófono" : "Silenciar micrófono"}
              aria-pressed={muted}
              onClick={() => setMuted((value) => !value)}
              className={cn(
                "flex size-12 cursor-pointer items-center justify-center rounded-full shadow-[0_5px_5px_-2.5px_rgb(0_0_0/0.03),0_3px_3px_-1.5px_rgb(0_0_0/0.02),0_1px_1px_rgb(0_0_0/0.06)] transition-[background-color,color,scale] duration-200 active:scale-95",
                muted
                  ? "bg-[#ff8a3e] text-white"
                  : "bg-[#e3e3e3] text-[#5c5c5c] hover:bg-[#d8d8d8] dark:bg-white/10 dark:text-[#dcdcdc] dark:hover:bg-white/15",
              )}
            >
              {/* Both glyphs stay mounted and cross-fade, so the change is
                  never a swap. */}
              <span className="relative size-5">
                <MicIcon
                  size={20}
                  className={cn(
                    "absolute inset-0 transition-opacity duration-200",
                    muted && "opacity-0",
                  )}
                />
                <MicrophoneOffIcon
                  size={20}
                  className={cn(
                    "absolute inset-0 transition-opacity duration-200",
                    !muted && "opacity-0",
                  )}
                />
              </span>
            </button>
            <Link
              href="/"
              aria-label="Cortar"
              className="flex size-12 items-center justify-center rounded-full bg-[#e0241b] text-white shadow-[0_5px_5px_-2.5px_rgb(0_0_0/0.03),0_3px_3px_-1.5px_rgb(0_0_0/0.02),0_1px_1px_rgb(0_0_0/0.06)] transition-[background-color,scale] duration-200 hover:bg-[#c81e16] active:scale-95"
            >
              <PhoneIcon size={20} className="rotate-[135deg]" />
            </Link>
          </div>
        </main>
      </ViewTransition>
    </div>
  );
}

const STATES = [
  "Conociéndote",
  "Preparando tu clase",
  "Eligiendo por dónde empezar",
] as const;

/**
 * What Talkeo is doing, said under the orb. Placeholder states on a timer; the
 * line fades out, changes, and fades back in, and a slow sheen runs across it
 * while it stands.
 */
function Status() {
  const [index, setIndex] = useState(0);
  const [shown, setShown] = useState(true);

  useEffect(() => {
    let swap: ReturnType<typeof setTimeout>;
    const tick = setInterval(() => {
      setShown(false);
      swap = setTimeout(() => {
        setIndex((value) => (value + 1) % STATES.length);
        setShown(true);
      }, 260);
    }, 3200);
    return () => {
      clearInterval(tick);
      clearTimeout(swap);
    };
  }, []);

  return (
    <p
      aria-live="polite"
      className={cn(
        "shell-status mt-6 text-[14px] leading-5 font-[450] transition-[opacity,translate] duration-250",
        shown ? "opacity-100" : "translate-y-0.5 opacity-0",
      )}
    >
      {STATES[index]}
    </p>
  );
}

/** A row's words: they fade and give their width back as the rail condenses. */
function Label({ open, children }: { open: boolean; children: string }) {
  return (
    <span
      className={cn(
        "transition-opacity duration-200",
        open ? "opacity-100" : "opacity-0",
      )}
    >
      {children}
    </span>
  );
}
