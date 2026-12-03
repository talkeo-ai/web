"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

import { ArrowUpIcon } from "./icons/generated/arrow-up-icon";
import { CrossIcon } from "./icons/generated/cross-icon";
import { PlusIcon } from "./icons/generated/plus-icon";
import { SidebarSimpleRightSquareIcon } from "./icons/generated/sidebar-simple-right-square-icon";
import { VoiceMidIcon } from "./icons/generated/voice-mid-icon";
import { EASE, FIELD, FLOATING, PRIMARY } from "./look";

import { cn } from "@/lib/utils";

/**
 * Talking to Talkeo from a screen that is not the conversation (#120,
 * round 2): a field floating at the foot of the panel and, once something is
 * sent, a panel of its own docked at the right of the frame with the thread
 * in it. Both are the admin reference's.
 *
 * The field is a surface like any card (18px corners, see `look.ts`), 52px
 * tall. It was tried at 44px with 14px corners, which read as small and boxy,
 * and as a full pill, which read as too round (Joaquin, 20/nov).
 *
 * Mock: nothing answers. A fixed line stands in for Talkeo's reply so the
 * thread can be judged with both sides in it.
 */

const ARRIVE = "animate-[shell-arrive_420ms_cubic-bezier(0.2,0.8,0,1)_both]";

const PANEL_WIDTH = 400;
/** What the open panel takes from the first one: its width and its margin. */
const PANEL_SPACE = PANEL_WIDTH + 4;
const REPLY =
  "Todavía no respondo de verdad: esto es una maqueta. Acá va a ir la respuesta de Talkeo.";

type Message = { from: "me" | "talkeo"; text: string };

/** The side panel's state: whether it is open and what has been said. Asking
    anything opens it. */
export function useAssistant() {
  const [open, setOpen] = useState(false);
  const [thread, setThread] = useState<Message[]>([]);
  const waiting = thread[thread.length - 1]?.from === "me";
  useEffect(() => {
    if (!waiting) return;
    const timer = setTimeout(() => {
      setThread((list) => [...list, { from: "talkeo", text: REPLY }]);
    }, 1600);
    return () => clearTimeout(timer);
  }, [waiting, thread.length]);
  const ask = (text: string) => {
    setThread((list) => [...list, { from: "me", text }]);
    setOpen(true);
  };
  return { open, setOpen, thread, waiting, ask };
}

/** Talkeo's orb, still: the same ringed disc the shell carries. */
function Orb({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "bg-surface-secondary border-border relative block shrink-0 overflow-hidden rounded-full border",
        className,
      )}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/logo.png"
        alt=""
        className="absolute inset-[4.5%] h-[91%] w-[91%] rounded-full object-cover"
      />
    </span>
  );
}

function IconButton({
  label,
  onClick,
  className,
  children,
}: {
  label: string;
  onClick?: () => void;
  className?: string;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className={cn(
        "hover:text-foreground flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-[12px] text-[#6b6b6b] transition-[background-color,color,scale] duration-150 hover:bg-black/[0.05] active:scale-95 dark:text-[#a6a6a6] dark:hover:bg-white/[0.08]",
        className,
      )}
    >
      {children}
    </button>
  );
}

/**
 * The field. With words in it the controls on the right give way to "send";
 * both are always mounted and trade places by fading.
 */
function Composer({
  lead,
  idle,
  trail,
  onSend,
  focus,
  className,
}: {
  /** What opens the field, at the left. */
  lead: ReactNode;
  /** The controls shown while the field is empty. */
  idle: ReactNode;
  /** What stays at the far right whatever is typed. */
  trail?: ReactNode;
  onSend: (text: string) => void;
  /** Take the keyboard once this turns true. */
  focus?: boolean;
  className?: string;
}) {
  const [text, setText] = useState("");
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!focus) return;
    // After the panel has finished opening: focusing a field that is still
    // being revealed makes the browser scroll it into view mid-way.
    const timer = setTimeout(() => {
      input.current?.focus({ preventScroll: true });
    }, 420);
    return () => clearTimeout(timer);
  }, [focus]);
  const ready = text.trim() !== "";
  const send = () => {
    if (!ready) return;
    onSend(text.trim());
    setText("");
  };

  return (
    <div className={cn("flex h-[52px] items-center px-2", className)}>
      {lead}
      <input
        ref={input}
        value={text}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") send();
        }}
        placeholder="Preguntale a Talkeo"
        aria-label="Preguntale a Talkeo"
        className="text-foreground min-w-0 flex-1 bg-transparent px-2.5 text-[15px] outline-none placeholder:text-[#8f8f8f]"
      />
      <span className="relative flex shrink-0 items-center">
        <span
          inert={ready}
          className={cn(
            "flex items-center transition-[opacity,scale,filter] duration-200",
            ready && "scale-90 opacity-0 blur-[2px]",
          )}
        >
          {idle}
        </span>
        <button
          type="button"
          aria-label="Enviar"
          inert={!ready}
          onClick={send}
          className={cn(
            PRIMARY,
            "absolute right-0 flex size-9 cursor-pointer items-center justify-center transition-[opacity,scale,filter,background-color] duration-200 active:scale-95",
            !ready && "scale-90 opacity-0 blur-[2px]",
          )}
        >
          <ArrowUpIcon />
        </button>
      </span>
      {trail}
    </div>
  );
}

/**
 * The field at the foot of the panel. It comes up from under the panel's
 * edge and goes back down under it: one direction, the one it lives on.
 *
 * Two layers, because two things move at once when the side panel opens. The
 * first panel narrows, which would carry a field centred in it sideways as it
 * left; the outer layer moves it back by exactly as much, on the same curve
 * and over the same time, so on screen it does not move sideways at all. The
 * inner layer is the one that goes down. It used to fade where it stood while
 * drifting sideways with the panel (Joaquin, 20/nov).
 */
export function AskBar({
  shown,
  pushed,
  onSend,
  onOpen,
}: {
  shown: boolean;
  /** The side panel is open and has taken its width from this one. */
  pushed: boolean;
  onSend: (text: string) => void;
  onOpen: () => void;
}) {
  return (
    <div
      style={{ translate: `calc(-50% + ${pushed ? PANEL_SPACE / 2 : 0}px) 0` }}
      className={cn(
        "pointer-events-none absolute bottom-6 left-1/2 z-10 w-[520px] max-w-[calc(100%-3rem)] transition-[translate] duration-400",
        EASE,
      )}
    >
      <div
        inert={!shown}
        style={{ transitionDelay: shown ? "240ms" : "0ms" }}
        className={cn(
          "pointer-events-auto transition-[translate,opacity] duration-400",
          EASE,
          !shown && "translate-y-[calc(100%+2.5rem)] opacity-0",
        )}
      >
        <Composer
          onSend={onSend}
          className={FLOATING}
          lead={<Orb className="ml-1 size-7" />}
          idle={
            <>
              <IconButton label="Adjuntar">
                <PlusIcon />
              </IconButton>
              <IconButton label="Hablar">
                <VoiceMidIcon />
              </IconButton>
            </>
          }
          trail={
            <>
              <span className="bg-border mx-1 h-5 w-px shrink-0" aria-hidden />
              <IconButton label="Abrir el panel de Talkeo" onClick={onOpen}>
                <SidebarSimpleRightSquareIcon />
              </IconButton>
            </>
          }
        />
      </div>
    </div>
  );
}

/**
 * The docked panel: a second rounded panel in the frame, beside the first.
 * Its width opens and closes; what is in it keeps its own width, so nothing
 * reflows while it does, and comes into focus as it is uncovered.
 */
export function AssistantPanel({
  open,
  thread,
  waiting,
  onSend,
  onClose,
}: {
  open: boolean;
  thread: readonly Message[];
  /** Something was sent and nothing has come back yet. */
  waiting: boolean;
  onSend: (text: string) => void;
  onClose: () => void;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = scroller.current;
    element?.scrollTo({ top: element.scrollHeight, behavior: "smooth" });
  }, [thread.length, waiting]);
  const empty = thread.length === 0;

  return (
    <aside
      inert={!open}
      aria-label="Talkeo"
      style={{ width: open ? PANEL_WIDTH : 0 }}
      className={cn(
        "bg-background my-1 shrink-0 overflow-hidden rounded-2xl transition-[width,margin] duration-400",
        EASE,
        open ? "mr-1" : "mr-0",
      )}
    >
      <div
        style={{ width: PANEL_WIDTH }}
        className={cn(
          "relative flex h-full flex-col transition-[opacity,filter] duration-400",
          EASE,
          !open && "opacity-0 blur-[6px]",
        )}
      >
        <IconButton
          label="Cerrar el panel"
          onClick={onClose}
          className="absolute top-3 right-3 z-10"
        >
          <CrossIcon />
        </IconButton>

        <div
          ref={scroller}
          className="scroll-quiet flex min-h-0 flex-1 flex-col overflow-y-auto px-4 pt-14 pb-4"
        >
          {/* The thread opens on who they are talking to. */}
          <div className="flex flex-col items-center">
            <Orb className="size-12" />
            <span className="text-foreground mt-2.5 flex h-7 items-center rounded-[9px] px-2.5 text-[13px] font-[500] shadow-[0_0_0_1px_rgb(0_0_0/0.07),0_1px_2px_rgb(0_0_0/0.04)] dark:shadow-[0_0_0_1px_rgb(255_255_255/0.12)]">
              Talkeo
            </span>
            {/* Only until something is said; it folds away rather than
                vanishing. */}
            <div
              className={cn(
                "grid transition-[grid-template-rows,opacity,filter] duration-300",
                EASE,
                empty ? "grid-rows-[1fr]" : "grid-rows-[0fr] opacity-0 blur-[4px]",
              )}
            >
              <p className="text-text-secondary overflow-hidden text-center text-[14px] leading-5">
                <span className="block max-w-[260px] pt-3">
                  Preguntá lo que quieras sobre tu práctica de hoy.
                </span>
              </p>
            </div>
          </div>

          <div className="mt-6 flex flex-col gap-3 text-[14px] leading-[21px]">
            {thread.map((message, index) =>
              message.from === "me" ? (
                <p
                  key={index}
                  className={cn(
                    ARRIVE,
                    "text-foreground max-w-[85%] self-end rounded-[18px] bg-black/[0.05] px-3.5 py-2 whitespace-pre-wrap dark:bg-white/[0.08]",
                  )}
                >
                  {message.text}
                </p>
              ) : (
                <p
                  key={index}
                  className={cn(
                    ARRIVE,
                    "text-foreground max-w-[92%] self-start px-1 leading-[22px] whitespace-pre-wrap",
                  )}
                >
                  {message.text}
                </p>
              ),
            )}
            {waiting ? (
              <p className={cn(ARRIVE, "shell-status self-start px-1")}>
                Pensando
              </p>
            ) : null}
          </div>
        </div>

        <div className="px-3 pb-3">
          <Composer
            onSend={onSend}
            focus={open}
            className={FIELD}
            lead={
              <IconButton label="Adjuntar">
                <PlusIcon />
              </IconButton>
            }
            idle={
              <IconButton label="Hablar">
                <VoiceMidIcon />
              </IconButton>
            }
          />
        </div>
      </div>
    </aside>
  );
}
