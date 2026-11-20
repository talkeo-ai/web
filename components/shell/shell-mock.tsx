"use client";

import { ViewTransition, useState } from "react";

import { BubbleIcon } from "./icons/generated/bubble-icon";
import { ChartIcon } from "./icons/generated/chart-icon";
import { MapIcon } from "./icons/generated/map-icon";
import { NavHomeIcon } from "./icons/generated/nav-home-icon";
import { NavSidebarCollapseIcon } from "./icons/generated/nav-sidebar-collapse-icon";
import { NavSidebarExpandIcon } from "./icons/generated/nav-sidebar-expand-icon";
import { SearchIcon } from "./icons/generated/search-icon";
import { SettingsGearOneIcon } from "./icons/generated/settings-gear-one-icon";

import { OrbWidget } from "@/components/landing/orb-widget";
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

export function ShellMock() {
  const [open, setOpen] = useState(true);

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
          <div className="flex h-8 items-center justify-between pr-3 pl-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo.png" alt="Talkeo" className="size-7 rounded-full" />
            <button
              type="button"
              aria-label={open ? "Contraer navegación" : "Expandir navegación"}
              onClick={() => setOpen((value) => !value)}
              className={cn(
                "flex size-8 cursor-pointer items-center justify-center rounded-lg text-[#8c8c8c] transition-[opacity,background-color,color] duration-200 hover:bg-white/10 hover:text-white",
                // Condensed, the toggle sits over the logo and shows on hover,
                // so the rail keeps one column.
                !open && "absolute left-3.5 opacity-0 hover:bg-[#303030] hover:opacity-100 focus-visible:opacity-100",
              )}
            >
              {open ? <NavSidebarCollapseIcon /> : <NavSidebarExpandIcon />}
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
              onClick={(event) => event.preventDefault()}
              className="flex h-8 items-center gap-2.5 overflow-hidden rounded-xl pr-1 pl-[9px] font-[450] whitespace-nowrap text-[#dcdcdc] hover:bg-white/5"
            >
              <SettingsGearOneIcon className="shrink-0 text-[#8c8c8c]" />
              <Label open={open}>Configuración</Label>
            </a>
          </div>
        </nav>
      </ViewTransition>

      <ViewTransition enter="shell-panel" default="none">
        <main className="bg-background relative m-1 ml-0 flex min-w-0 flex-1 flex-col items-center rounded-2xl">
          <ViewTransition name="talkeo-orb" share="shell-orb" default="none">
            <div className="bg-surface-secondary border-border shadow-raised relative mt-24 size-28 overflow-hidden rounded-full border">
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
        </main>
      </ViewTransition>
    </div>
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
