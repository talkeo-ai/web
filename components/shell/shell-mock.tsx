"use client";

import {
  ViewTransition,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type ReactNode,
} from "react";

import { VoiceMidIcon } from "./icons/generated/voice-mid-icon";
import { PlusIcon } from "./icons/generated/plus-icon";
import { MicIcon } from "./icons/generated/mic-icon";
import { MicrophoneOffIcon } from "./icons/generated/microphone-off-icon";
import { PhoneIcon } from "./icons/generated/phone-icon";

import { BubbleThreeIcon } from "./icons/generated/bubble-three-icon";
import { ChartIcon } from "./icons/generated/chart-icon";
import { MapIcon } from "./icons/generated/map-icon";
import { NavHomeIcon } from "./icons/generated/nav-home-icon";
import { NavSidebarCollapseIcon } from "./icons/generated/nav-sidebar-collapse-icon";
import { NavSidebarExpandIcon } from "./icons/generated/nav-sidebar-expand-icon";
import { DubbingSettingsIcon } from "./icons/generated/dubbing-settings-icon";
import { NavConversationalAISettingsIcon } from "./icons/generated/nav-conversational-ai-settings-icon";
import { SettingsIcon } from "./icons/generated/settings-icon";

import { OrbWidget } from "@/components/landing/orb-widget";
import { VoiceGlow } from "@/components/onboarding/voice-glow";
import { composerAction } from "@/lib/onboarding/outbox";

import { ArrowUpIcon } from "./icons/generated/arrow-up-icon";
import { AskBar, AssistantPanel, useAssistant } from "./assistant-mock";
import { PracticeMock } from "./practice-mock";
import { Link, usePathname } from "@/lib/i18n/navigation";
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

/**
 * OPTION, switched off (Joaquin, 2/dec): the sidebar and the dark frame
 * around the panel. Not in use for now, so every screen is the white panel
 * alone, edge to edge. It is kept as one of the candidates for how the inside
 * is navigated, not as the decision: `true` brings both back as they were.
 *
 * If another navigation is confirmed instead, this goes: the flag, `ITEMS`,
 * `GEARS`, the `<nav>` in `ShellMock`, the `shell-nav` rules in `globals.css`
 * and the icons only the sidebar uses.
 */
const SIDEBAR: boolean = false;

const ITEMS = [
  { icon: NavHomeIcon, label: "Inicio", href: "/onboarding" },
  { icon: BubbleThreeIcon, label: "Práctica", href: "/practice" },
  { icon: MapIcon, label: "Mapa", href: null },
  { icon: ChartIcon, label: "Progreso", href: null },
] as const;

/** The screens the panel can show. They are layers of one panel, all
    mounted, so going from one to another is a fade and never a page load.
    Each has its own address; the address says which one is shown. */
type View = "home" | "practice";

const GEARS = [
  SettingsIcon,
  NavConversationalAISettingsIcon,
  DubbingSettingsIcon,
] as const;

export function ShellMock() {
  const [open, setOpen] = useState(false);
  const view: View = usePathname().startsWith("/practice")
    ? "practice"
    : "home";
  // Talkeo's side panel, and what has been said in it. Sending from the
  // field at the foot of a screen opens it.
  const assistant = useAssistant();
  const [muted, setMuted] = useState(false);
  const [mode, setMode] = useState<Mode>("voice");
  // The call and the mode are two things: the switch changes how a live call
  // is shown, and only hanging up ends it. Hanging up never leaves the shell;
  // it lands in the chat, where the thread says the call ended. The voice
  // screen only exists during a call, so going to it starts one.
  const [inCall, setInCall] = useState(true);
  // Which call this is. The status under the orb is keyed on it, so every
  // call opens on "starting" again. And once one has ended, the thread keeps
  // saying so, including through the calls that come after.
  const [call, setCall] = useState(1);
  const [ended, setEnded] = useState(false);
  const hangUp = () => {
    setInCall(false);
    setEnded(true);
    setMuted(false);
    setMode("chat");
  };
  // Two ways in. From the field's own button the call starts where they are,
  // in the chat. From the switch, going to voice changes the mode and starts
  // one if there is none.
  const startCall = () => {
    if (inCall) return;
    setInCall(true);
    setCall((value) => value + 1);
  };
  const changeMode = (next: Mode) => {
    if (next === "voice") startCall();
    setMode(next);
  };
  // Trying three settings icons side by side: a click on the row cycles them.
  const [gear, setGear] = useState(0);
  const Gear = GEARS[gear % GEARS.length];
  const bare = !SIDEBAR;

  return (
    <div
      data-slot="shell"
      className="relative flex h-dvh overflow-hidden bg-[#0a0a0a] text-[13px] leading-5 [--foreground:#303030] [--text-secondary:#616161] dark:[--foreground:#e3e3e3] dark:[--text-secondary:#a6a6a6]"
    >
      <ViewTransition enter="shell-nav" default="none">
        <nav
          data-open={open}
          inert={bare}
          className={cn(
            "relative flex shrink-0 flex-col overflow-hidden pt-4 transition-[width,opacity] duration-250",
            EASE,
            bare ? "w-0 opacity-0" : open ? "w-[220px]" : "w-[60px]",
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

          <ul className="mt-4 flex flex-col gap-1 px-3">
            {ITEMS.map(({ icon: Icon, label, href }) => {
              const active =
                href === (view === "practice" ? "/practice" : "/onboarding");
              // The screens that do not exist yet lead nowhere.
              const Row = href ? Link : "a";
              return (
                <li key={label}>
                  <Row
                    href={href ?? "#"}
                    aria-current={active ? "page" : undefined}
                    onClick={
                      href ? undefined : (event) => event.preventDefault()
                    }
                    className={cn(
                      "flex h-8 items-center gap-2.5 overflow-hidden rounded-xl pr-1 pl-[9px] font-[450] whitespace-nowrap transition-colors duration-150",
                      active
                        ? "bg-white/10 text-[#fcfcfc]"
                        : "text-[#dcdcdc] hover:bg-white/5",
                    )}
                  >
                    <Icon
                      className={cn(
                        "shrink-0 transition-colors duration-150",
                        active ? "text-[#fcfcfc]" : "text-[#8c8c8c]",
                      )}
                    />
                    <Label open={open}>{label}</Label>
                  </Row>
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
        <main
          className={cn(
            "bg-background relative min-w-0 flex-1 overflow-hidden transition-[margin,border-radius] duration-250",
            EASE,
            bare ? "m-0 rounded-none" : "m-1 ml-0 rounded-2xl",
          )}
        >
          <div
            inert={view !== "home"}
            className={cn(
              "absolute inset-0 transition-[opacity,scale] duration-300",
              EASE,
              view !== "home" && "pointer-events-none scale-[0.985] opacity-0",
            )}
          >
          {/* The screen is set after the orb, not before it: the orb takes
              460ms from the landing, and each piece comes into focus behind
              it, the line under the orb first, then the top row, then the
              call's controls. `backwards` and not `both`, so nothing of the
              animation (its filter, its translate) is left on the element
              once it has arrived. The wrapper is the panel's own box, so
              what is placed against the panel inside it stays where it was. */}
          <div className="pointer-events-none absolute inset-0 animate-[shell-arrive_380ms_cubic-bezier(0.2,0.8,0,1)_280ms_backwards] *:pointer-events-auto">
            <Progress done={2} of={5} />
            <ModeSwitch mode={mode} onChange={changeMode} />
          </div>

          {/* Voice and chat are two layers of the same panel, both mounted:
              changing mode fades one out and the other in, each moving a few
              pixels the way it came. */}
          <div
            inert={mode !== "voice"}
            className={cn(
              "absolute inset-0 flex flex-col items-center transition-[opacity,scale] duration-300",
              EASE,
              mode !== "voice" && "pointer-events-none scale-[0.98] opacity-0",
            )}
          >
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

          <div className="animate-[shell-arrive_380ms_cubic-bezier(0.2,0.8,0,1)_220ms_backwards]">
            <Status key={call} />
          </div>

          {/* The call's two controls, at the foot of the panel. Round, 48px,
              with the same soft drop the reference uses. */}
          <div className="mt-auto flex animate-[shell-arrive_380ms_cubic-bezier(0.2,0.8,0,1)_340ms_backwards] items-center gap-11 pb-6">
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
            <button
              type="button"
              aria-label="Cortar"
              onClick={hangUp}
              className="flex size-12 cursor-pointer items-center justify-center rounded-full bg-[#e0241b] text-white shadow-[0_5px_5px_-2.5px_rgb(0_0_0/0.03),0_3px_3px_-1.5px_rgb(0_0_0/0.02),0_1px_1px_rgb(0_0_0/0.06)] transition-[background-color,scale] duration-200 hover:bg-[#c81e16] active:scale-95"
            >
              <PhoneIcon size={20} className="rotate-[135deg]" />
            </button>
          </div>
          </div>

          <div
            inert={mode !== "chat"}
            className={cn(
              "absolute inset-0 flex flex-col items-center px-6 transition-[opacity,translate] duration-300",
              EASE,
              mode !== "chat" && "pointer-events-none translate-y-2 opacity-0",
            )}
          >
            <ChatMock
              shown={view === "home" && mode === "chat"}
              inCall={inCall}
              muted={muted}
              onMute={() => setMuted((value) => !value)}
              onHangUp={hangUp}
              ended={ended}
              onCall={startCall}
            />
          </div>
          </div>

          {/* The practice screen. It is the one layer that scrolls, as a page
              would: the panel is its whole page. */}
          <div
            inert={view !== "practice"}
            className={cn(
              "absolute inset-0 overflow-y-auto [scrollbar-width:none] transition-opacity duration-300",
              view !== "practice" && "pointer-events-none opacity-0",
            )}
          >
            <PracticeMock shown={view === "practice"} />
          </div>
          <AskBar
            shown={view === "practice" && !assistant.open}
            pushed={assistant.open}
            onSend={assistant.ask}
            onOpen={() => assistant.setOpen(true)}
          />
        </main>
      </ViewTransition>
      <AssistantPanel
        open={assistant.open}
        thread={assistant.thread}
        waiting={assistant.waiting}
        onSend={assistant.ask}
        onClose={() => assistant.setOpen(false)}
      />
    </div>
  );
}

type Mode = "voice" | "chat";

/**
 * The glow's blue on a white panel: deeper and fully saturated, `#0a84ff`-ish.
 * The onboarding's own blue is a light one picked against near-black and all
 * but disappears here (Joaquin, 20/nov: "no se ve casi nada").
 */
const GLOW_ON_WHITE: [number, number, number, number] = [
  // The orb's own cyan taken deeper (`#22a6d6`), not a generic blue; and an
  // alpha past 1, which the shader multiplies in, so each lobe is denser.
  34 / 255,
  166 / 255,
  214 / 255,
  1.6,
];

function watchTheme(changed: () => void) {
  const observer = new MutationObserver(changed);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["class"],
  });
  return () => observer.disconnect();
}

/**
 * Their microphone as a meter, while `on`. Mockup only: it opens the mic to
 * drive the glow and sends the audio nowhere. The stream and its context are
 * closed as soon as `on` goes false, so the browser's mic indicator goes too.
 */
function useMicMeter(on: boolean) {
  const [meter, setMeter] = useState<AnalyserNode | null>(null);

  useEffect(() => {
    if (!on) return;
    let cancelled = false;
    let stream: MediaStream | null = null;
    let context: AudioContext | null = null;

    void navigator.mediaDevices
      ?.getUserMedia({ audio: true })
      .then((opened) => {
        if (cancelled) {
          opened.getTracks().forEach((track) => track.stop());
          return;
        }
        stream = opened;
        context = new AudioContext();
        const analyser = context.createAnalyser();
        context.createMediaStreamSource(opened).connect(analyser);
        setMeter(analyser);
      })
      // Denied or no device: the glow simply stays down.
      .catch(() => {});

    return () => {
      cancelled = true;
      stream?.getTracks().forEach((track) => track.stop());
      void context?.close();
      setMeter(null);
    };
  }, [on]);

  return meter;
}

/**
 * The one control at the top right: voice or chat. Two segments and a thumb
 * that slides under the chosen one. Settings are left out on purpose — one
 * decision in the corner, not a toolbar.
 */
function ModeSwitch({
  mode,
  onChange,
}: {
  mode: Mode;
  onChange: (mode: Mode) => void;
}) {
  return (
    <div
      role="radiogroup"
      aria-label="Modo"
      className="absolute top-4 right-4 z-10 flex rounded-full bg-black/[0.05] p-[3px] dark:bg-white/[0.08]"
    >
      <span
        aria-hidden
        className={cn(
          "bg-background absolute top-[3px] left-[3px] h-9 w-11 rounded-full shadow-[0_1px_2px_rgb(0_0_0/0.12),0_0_0_0.5px_rgb(0_0_0/0.06)] transition-[translate] duration-300 dark:bg-white/15",
          EASE,
          mode === "chat" && "translate-x-11",
        )}
      />
      {(
        [
          ["voice", "Voz", VoiceMidIcon],
          ["chat", "Chat", BubbleThreeIcon],
        ] as const
      ).map(([value, label, Icon]) => (
        <button
          key={value}
          type="button"
          role="radio"
          aria-checked={mode === value}
          aria-label={label}
          title={label}
          onClick={() => onChange(value)}
          className={cn(
            "relative flex h-9 w-11 cursor-pointer items-center justify-center rounded-full transition-colors duration-200",
            mode === value
              ? "text-foreground"
              : "text-text-secondary hover:text-foreground",
          )}
        >
          <Icon />
        </button>
      ))}
    </div>
  );
}

/**
 * Chat mode, as a placeholder: one card for the call that came before, and the
 * field at the foot. The column is the width of a comfortable line, centred.
 */
function ChatMock({
  shown,
  inCall,
  ended,
  muted,
  onMute,
  onHangUp,
  onCall,
}: {
  /** Chat is the mode on screen. */
  shown: boolean;
  /** A call is live. In chat it shows as the glow and the field's call row. */
  inCall: boolean;
  /** A call has ended at some point: the thread says so from then on. */
  ended: boolean;
  muted: boolean;
  onMute: () => void;
  onHangUp: () => void;
  onCall: () => void;
}) {
  const live = shown && inCall;
  const [text, setText] = useState("");
  const [sent, setSent] = useState<string[]>([]);
  const action = composerAction({ text, inCall });
  const send = () => {
    const words = text.trim();
    if (!words) return;
    setSent((messages) => [...messages, words]);
    setText("");
  };
  const mic = useMicMeter(live && !muted);
  // Read through a ref-free closure each frame, the way the glow expects
  // Talkeo's meter: for now the mic is drawn in Talkeo's blue, because their
  // own silver does not show on a white panel.
  const micAsVoice = () => mic;
  // The theme is a class the bootstrap script writes on <html>, so it is read
  // from there and followed if it changes; the server renders as light.
  const dark = useSyncExternalStore(
    watchTheme,
    () => document.documentElement.classList.contains("dark"),
    () => false,
  );

  return (
    <div className="flex w-full max-w-[640px] flex-1 flex-col pt-20 pb-4">
      <p className="text-text-secondary text-center text-[12px]">18:29</p>

      {/* What hanging up leaves in the thread. Always mounted: it opens by
          growing its own row and fading in, so the cut arrives as a line
          being written and not as a box popping in. */}
      <div
        inert={!ended}
        className={cn(
          "mt-4 grid transition-[grid-template-rows,opacity] duration-400",
          EASE,
          ended ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
        )}
      >
        <div className="overflow-hidden">
          <div className="bg-surface-secondary flex flex-col gap-2 rounded-2xl p-4">
            <p className="flex items-center gap-2 text-[13px]">
              <VoiceMidIcon size={16} className="text-text-secondary" />
              <span className="text-foreground font-semibold">
                Llamada finalizada
              </span>
              <span className="text-text-secondary">3:27</span>
            </p>
            <p className="text-foreground text-[14px] leading-[1.55]">
              Hablamos de tu trabajo y de las reuniones en inglés que tenés
              cada semana. Tu primera clase va a empezar por ahí.
            </p>
          </div>
        </div>
      </div>

      {/* What they sent, in order. Nothing answers yet. */}
      <div className="scroll-quiet mt-4 flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto pb-4">
        {sent.map((message, index) => (
          <p
            key={index}
            className="bg-surface-secondary text-foreground max-w-[80%] animate-[message-in_320ms_var(--ease-entrance)_both] self-end rounded-2xl rounded-br-md px-3.5 py-2 text-[14px] leading-[1.5] whitespace-pre-wrap"
          >
            {message}
          </p>
        ))}
      </div>

      {/* The call goes on in chat, so the orb's place is taken by the glow the
          onboarding already had: it rises from behind the field with whoever
          is talking, and the field's own row carries mute and hang up. Fed
          their microphone here, so it can be seen moving. */}
      <div className="relative">
        <VoiceGlow
          shown={live}
          talking={mic !== null}
          talkingAloud={mic !== null}
          micMeter={null}
          talkeoMeter={micAsVoice}
          talkeoColor={dark ? undefined : GLOW_ON_WHITE}
        />
      <div className="border-border bg-background focus-within:border-border-strong relative z-10 flex flex-col gap-2 rounded-2xl border p-2 pt-3 shadow-[0_8px_24px_-12px_rgb(0_0_0/0.12),0_1px_2px_rgb(0_0_0/0.04)] transition-colors duration-200">
        <textarea
          rows={2}
          value={text}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Escape") return event.currentTarget.blur();
            if (event.key !== "Enter" || event.shiftKey) return;
            event.preventDefault();
            send();
          }}
          placeholder="Escribile a Talkeo"
          className="text-foreground placeholder:text-text-secondary field-sizing-content max-h-40 min-h-[42px] w-full resize-none bg-transparent px-2 text-[14px] leading-[1.5] outline-none"
        />
        {/* One row of 36px circles on an 8px inset: the logo, attach, and the
            call's two controls at the size of everything else in the row. */}
        <div className="flex items-center justify-between">
          <span className="flex size-9 items-center justify-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo.png" alt="" className="size-7 rounded-full" />
          </span>
          <div className="text-text-secondary flex items-center gap-1">
            <ComposerButton label="Adjuntar">
              <PlusIcon />
            </ComposerButton>
            {/* The row's last two places hold the call's controls while there
                is a call and the way to start one when there is not. Both
                pairs are mounted in the same cell and cross-fade. */}
            <div className="ml-1 grid">
            <div
              inert={!inCall}
              className={cn(
                "col-start-1 row-start-1 flex items-center gap-1 transition-[opacity,scale] duration-250",
                !inCall && "scale-90 opacity-0",
              )}
            >
            <button
              type="button"
              aria-label={muted ? "Activar micrófono" : "Silenciar micrófono"}
              aria-pressed={muted}
              onClick={onMute}
              className={cn(
                "flex size-9 cursor-pointer items-center justify-center rounded-full transition-[background-color,color,scale] duration-200 active:scale-95",
                muted
                  ? "bg-[#ff8a3e] text-white"
                  : "bg-black/[0.06] text-[#5c5c5c] hover:bg-black/10 dark:bg-white/10 dark:text-[#dcdcdc] dark:hover:bg-white/15",
              )}
            >
              <span className="relative size-[18px]">
                <MicIcon
                  className={cn(
                    "absolute inset-0 transition-opacity duration-200",
                    muted && "opacity-0",
                  )}
                />
                <MicrophoneOffIcon
                  className={cn(
                    "absolute inset-0 transition-opacity duration-200",
                    !muted && "opacity-0",
                  )}
                />
              </span>
            </button>
            <button
              type="button"
              aria-label="Cortar"
              onClick={onHangUp}
              inert={action === "send"}
              className={cn(
                "flex size-9 cursor-pointer items-center justify-center rounded-full bg-[#e0241b] text-white transition-[background-color,scale,opacity] duration-200 hover:bg-[#c81e16] active:scale-95",
                action === "send" && "scale-75 opacity-0",
              )}
            >
              <PhoneIcon className="rotate-[135deg]" />
            </button>
            </div>
            <div
              inert={inCall}
              className={cn(
                "col-start-1 row-start-1 flex items-center gap-1 transition-[opacity,scale] duration-250",
                inCall && "scale-90 opacity-0",
              )}
            >
              <ComposerButton label="Dictar">
                <MicIcon />
              </ComposerButton>
              <button
                type="button"
                aria-label="Llamar"
                title="Llamar"
                onClick={onCall}
                inert={action === "send"}
                className={cn(
                  "bg-foreground text-background flex size-9 cursor-pointer items-center justify-center rounded-full transition-[opacity,scale] duration-200 hover:opacity-85 active:scale-95",
                  action === "send" && "scale-75 opacity-0",
                )}
              >
                <VoiceMidIcon />
              </button>
            </div>
            {/* The same rule the onboarding's field had (`composerAction`): the
                last place is one slot. With words in the field it is send,
                whatever the call is doing; empty, it is hang up in a call and
                call out of one. Send sits over that place and the other two
                give way to it. */}
            <button
              type="button"
              aria-label="Enviar"
              title="Enviar"
              onClick={send}
              inert={action !== "send"}
              className={cn(
                "bg-foreground text-background col-start-1 row-start-1 flex size-9 cursor-pointer items-center justify-center justify-self-end rounded-full transition-[opacity,scale] duration-200 hover:opacity-85 active:scale-95",
                action !== "send" && "scale-75 opacity-0",
              )}
            >
              <ArrowUpIcon />
            </button>
            </div>
          </div>
        </div>
      </div>
      </div>
    </div>
  );
}

function ComposerButton({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick?: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className="hover:text-foreground flex size-9 cursor-pointer items-center justify-center rounded-full transition-colors duration-150 hover:bg-black/[0.05] dark:hover:bg-white/[0.08]"
    >
      {children}
    </button>
  );
}

/**
 * How much of the onboarding is behind them, at the top left, on the switch's
 * own centre line. Placeholder numbers.
 *
 * The switch's twin on the other corner: the same grey pill, the same height
 * and inset, holding a ring, the stage's name and a figure. Where it settled
 * after three tries (Joaquin, 20/nov): segments read as a form wizard, a
 * raised white disc with a climbing number drew more eye than the call, and a
 * bare 14px pie drew none. This is the middle one, with only what refines it
 * without making it louder.
 */
function Progress({ done, of }: { done: number; of: number }) {
  const percent = Math.round((done / of) * 100);
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const head = useRef<HTMLSpanElement>(null);
  // The pill's own width, measured: a width can only be animated between two
  // numbers, and "as wide as its words" is not one.
  const [closedWidth, setClosedWidth] = useState<number>();
  useEffect(() => {
    const element = head.current;
    if (!element) return;
    const sizes = new ResizeObserver(() => setClosedWidth(element.offsetWidth));
    sizes.observe(element);
    return () => sizes.disconnect();
  }, []);

  // Open, a press anywhere else or Escape closes it.
  useEffect(() => {
    if (!open) return;
    const onPress = (event: PointerEvent) => {
      if (!box.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPress);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPress);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    // One object that grows: the pill is the card's own header, so opening it
    // is the pill getting taller and wider in place, with its corner radius
    // unchanged (21px is the whole pill closed and a soft card open). The
    // grey lifts to a raised white surface as it does, and the steps arrive
    // one after another once there is room for them.
    <div
      ref={box}
      style={{ width: open ? OPEN_WIDTH : closedWidth }}
      className={cn(
        // One colour, closed and open: the pill's grey, solid so nothing
        // shows through once it covers part of the panel. It turned white
        // on opening and read as a different object (Joaquin, 20/nov). Open,
        // only a soft shadow says it now sits above the panel.
        "absolute top-4 left-4 z-20 overflow-hidden rounded-[21px] bg-(--card) transition-[width,box-shadow] duration-400 [--card:#f2f2f2] dark:[--card:#262626]",
        EASE,
        open
          ? "shadow-[0_18px_44px_-12px_rgb(0_0_0/0.26),0_3px_8px_rgb(0_0_0/0.07),0_0_0_1px_rgb(0_0_0/0.08)] dark:shadow-[0_18px_44px_-12px_rgb(0_0_0/0.6),0_3px_8px_rgb(0_0_0/0.3),0_0_0_1px_rgb(255_255_255/0.1)]"
          : "shadow-[0_0_0_0_rgb(0_0_0/0),0_0_0_0_rgb(0_0_0/0),0_0_0_0_rgb(0_0_0/0)]",
      )}
    >
    <button
      type="button"
      aria-expanded={open}
      aria-label={`Progreso: ${percent}%`}
      onClick={() => setOpen((value) => !value)}
      // As wide as the card, so the whole header answers once it is open; the
      // words inside are what the closed width is measured from.
      className="peer relative z-10 block h-[42px] w-full cursor-pointer text-left outline-none"
    >
      <span
        ref={head}
        className="flex h-full w-max items-center gap-2.5 pr-4 pl-3"
      >
      <svg viewBox="0 0 20 20" className="size-5 -rotate-90" aria-hidden>
        <defs>
          <linearGradient id="shell-ring-ink" x1="0" y1="0" x2="1" y2="1">
            {/* Deeper at both ends than the orb's own pair: at this size the
                light end washed out against the grey and the ring read as
                see-through (Joaquin, 20/nov). */}
            <stop offset="0" stopColor="#0f7fb8" />
            <stop offset="1" stopColor="#22a6d6" />
          </linearGradient>
        </defs>
        <circle
          cx="10"
          cy="10"
          r={RING_R}
          fill="none"
          strokeWidth="3"
          className="stroke-black/[0.14] dark:stroke-white/20"
        />
        <circle
          cx="10"
          cy="10"
          r={RING_R}
          fill="none"
          strokeWidth="3"
          strokeLinecap="round"
          stroke="url(#shell-ring-ink)"
          strokeDasharray={RING_LENGTH}
          // Drawn in from empty when the shell arrives.
          style={
            {
              "--ring-from": RING_LENGTH,
              "--ring-to": RING_LENGTH * (1 - done / of),
            } as CSSProperties
          }
          className="animate-[shell-ring_900ms_cubic-bezier(0.2,0.8,0,1)_500ms_both]"
        />
      </svg>
      <span className="text-foreground text-[13px] font-[500] tracking-[-0.005em]">
        Conociéndote
      </span>
      <span className="bg-text-secondary/40 size-[3px] rounded-full" aria-hidden />
      <span className="text-text-secondary text-[13px] tabular-nums">
        {percent}%
      </span>
      </span>
    </button>
      {/* The header is the one part that answers to the pointer: it darkens
          under it, closed and open, and that is what sets it apart from the
          steps. They share the card's one grey; a lighter surface for the
          steps outweighed the header above it (Joaquin, 20/nov). */}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-x-1 top-1 h-[34px] rounded-[17px] bg-black/[0.03] opacity-0 transition-opacity duration-200 peer-hover:opacity-100 peer-focus-visible:opacity-100 dark:bg-white/[0.05]"
      />

      {/* The steps. The row's height opens with the card; each line then
          comes in a beat after the one above it, and they all leave together. */}
      <div
        inert={!open}
        className={cn(
          "grid transition-[grid-template-rows] duration-400",
          EASE,
          open ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
        )}
      >
        <div className="overflow-hidden">
          {/* A plain list: the marks alone say what is done, where they are
              and what is left. A line joining them, and a highlighted row,
              were both tried and both read as unpolished (Joaquin, 20/nov). */}
          <ol className="relative pb-2">
            {/* One unbroken line from the first mark to the last: grey for
                the whole way, cyan for the part walked, drawn downward as
                the card opens. The marks are filled, so it passes behind. */}
            <li
              aria-hidden
              className="absolute left-[21px] w-0.5 rounded-full bg-black/[0.1] dark:bg-white/[0.14]"
              style={{ top: MARK_TOP + 10, bottom: 8 + ROW - MARK_TOP - 10 }}
            >
              <span
                className={cn(
                  "absolute inset-x-0 top-0 origin-top rounded-full bg-[#22a6d6] transition-[scale] duration-500",
                  EASE,
                  open ? "scale-y-100 delay-200" : "scale-y-0",
                )}
                style={{ height: (done - 1) * ROW }}
              />
            </li>
            {/* A name and a line about it for every step: with the name alone
                it was less clear what each one asks (Joaquin, 20/nov). The
                mark sits on the name's line, not in the middle of the pair,
                so the line runs from name to name and what is under each
                hangs beside it. Centred on the pair, the marks floated
                between two lines of text and the line read as crooked. */}
            {STEPS.map(([step, note], index) => {
              const state =
                index < done - 1 ? "done" : index === done - 1 ? "now" : "next";
              return (
                <li
                  key={step}
                  style={{
                    height: ROW,
                    transitionDelay: open ? `${90 + index * 45}ms` : "0ms",
                  }}
                  className={cn(
                    "relative flex items-start gap-2.5 pr-4 pl-3 whitespace-nowrap transition-[opacity,translate] duration-300",
                    open ? "opacity-100" : "-translate-y-1 opacity-0",
                  )}
                >
                  <span style={{ paddingTop: MARK_TOP }} className="shrink-0">
                    <StepMark state={state} />
                  </span>
                  <span
                    style={{ paddingTop: MARK_TOP }}
                    className="flex min-w-0 flex-col"
                  >
                    <span
                      className={cn(
                        "text-[13px] leading-5",
                        state === "now"
                          ? "text-foreground font-[500]"
                          : state === "done"
                            ? "text-foreground/70"
                            : "text-text-secondary",
                      )}
                    >
                      {step}
                    </span>
                    <span
                      className={cn(
                        "text-[12px] leading-4",
                        state === "next"
                          ? "text-text-secondary/60"
                          : "text-text-secondary",
                      )}
                    >
                      {note}
                    </span>
                  </span>
                </li>
              );
            })}
          </ol>
        </div>
      </div>
    </div>
  );
}

/** Placeholder steps; the second is the one in progress. */
const STEPS = [
  ["Tu nombre", "Cómo te llamamos"],
  ["Conociéndote", "Para qué querés el inglés"],
  ["Tu nivel", "Unas preguntas cortas"],
  ["Tu primera clase", "Armada con lo que contaste"],
  ["Guardá tu progreso", "Con tu mail"],
] as const;

const OPEN_WIDTH = 256;
/** A step's row: its name, the line under it and the air before the next. */
const ROW = 50;
/** From a row's top to its mark's 20px box, which is also the name's line. */
const MARK_TOP = 4;

/**
 * A step's mark, in the header ring's own 20px box so the column lines up
 * under it: a filled disc with a tick when done, a ring with its centre when
 * it is the one in progress, an empty ring when it is still ahead.
 */
function StepMark({ state }: { state: "done" | "now" | "next" }) {
  return (
    <svg
      viewBox="0 0 20 20"
      className="relative size-5 shrink-0 fill-(--card)"
      aria-hidden
    >
      {state === "done" ? (
        // A plain dot on the line: the cyan already says it is behind them,
        // and a tick in each one was noise (Joaquin, 20/nov).
        <circle cx="10" cy="10" r="4.5" fill="#22a6d6" />
      ) : state === "now" ? (
        <>
          <circle
            cx="10"
            cy="10"
            r="6.25"
            stroke="#22a6d6"
            strokeWidth="1.5"
          />
          <circle cx="10" cy="10" r="2.5" fill="#22a6d6" />
        </>
      ) : (
        <circle
          cx="10"
          cy="10"
          r="3.75"
          strokeWidth="1.5"
          className="stroke-[#c9c9c9] dark:stroke-[#5a5a5a]"
        />
      )}
    </svg>
  );
}

const RING_R = 7.5;
const RING_LENGTH = 2 * Math.PI * RING_R;

/** The first is said once, as the call opens; the rest take turns after it. */
const STATES = [
  "Iniciando llamada",
  "Conociéndote",
  "Preparando tu clase",
] as const;

/**
 * What Talkeo is doing, said under the orb. Placeholder states on a timer; the
 * line fades out, changes, and fades back in, and a slow sheen runs across it
 * while it stands. Mounted anew for each call, so each one opens on "starting".
 */
function Status() {
  const [index, setIndex] = useState(0);
  const [shown, setShown] = useState(true);

  useEffect(() => {
    let swap: ReturnType<typeof setTimeout>;
    const tick = setInterval(() => {
      setShown(false);
      swap = setTimeout(() => {
        // Never back to the first: a call starts once.
        setIndex((value) => (value % (STATES.length - 1)) + 1);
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
