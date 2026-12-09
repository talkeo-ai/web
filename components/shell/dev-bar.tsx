"use client";

import {
  CheckIcon,
  ChevronRightIcon,
  ChevronsUpDownIcon,
  LoaderCircleIcon,
  LockIcon,
  UserIcon,
} from "lucide-react";
import { useLocale } from "next-intl";
import { useCallback, useEffect, useRef, useState } from "react";

import {
  completeRun,
  devStatus,
  setMode,
  type DevStatus,
} from "@/app/[locale]/(app)/onboarding/profiles-actions";
import type { DevMode } from "@/app/[locale]/(app)/onboarding/session";
import type { ExplainSample } from "@/lib/measure/source";
import { cn } from "@/lib/utils";

import { Confirm, ProfilesDialog } from "./dev-profiles";

/**
 * Development only: the bar at the foot of the onboarding.
 *
 * It has two modes, and says which one the screen is in. The preview opens
 * any screen of any stage on sample data and keeps nothing: it is for looking
 * at a screen while it is being changed. The real mode is the onboarding as a
 * visitor has it, kept in the service under the profile in use: a stage opens
 * where that profile left it, and one it has not reached yet can only be
 * opened by completing what comes before, which the bar offers to do by
 * itself. So a profile never holds a result nobody measured, and no screen is
 * ever out of reach.
 *
 * The real mode can be held: the profile is opened as the service has it and
 * nothing done on the page is kept, so it can be gone through, answered
 * differently and gone back to as it was by reloading.
 */

export type Stage = "questions" | "measure" | "result" | "call";

/**
 * Where a jump lands. "run" and "start" are the real ones: where the run left
 * the stage, and the stage over again. The rest are screens of the preview.
 */
export type Jump =
  | {
      stage: "questions";
      at: "run" | "start" | "name" | "one" | "many" | "end";
    }
  | { stage: "measure"; at: "run" | "start" | "word" | ExplainSample | "end" }
  | { stage: "result" | "call"; at: "run" };

type Screen = readonly [label: string, jump: Jump];

const STAGES: readonly {
  id: Stage;
  label: string;
  real: readonly Screen[];
  preview: readonly Screen[];
}[] = [
  {
    id: "questions",
    label: "Preguntas",
    real: [
      ["Continuar", { stage: "questions", at: "run" }],
      ["Desde cero", { stage: "questions", at: "start" }],
    ],
    preview: [
      ["Nombre", { stage: "questions", at: "name" }],
      ["Una opción", { stage: "questions", at: "one" }],
      ["Varias opciones", { stage: "questions", at: "many" }],
      ["Última pregunta", { stage: "questions", at: "end" }],
    ],
  },
  {
    id: "measure",
    label: "Tarjetas",
    real: [
      ["Continuar", { stage: "measure", at: "run" }],
      ["Desde cero", { stage: "measure", at: "start" }],
    ],
    preview: [
      ["Palabra", { stage: "measure", at: "word" }],
      ["Explicar el significado", { stage: "measure", at: "explain" }],
      ["Decilo de otra forma", { stage: "measure", at: "again" }],
      ["Ofrece escribir", { stage: "measure", at: "typing" }],
      ["Última tarjeta", { stage: "measure", at: "end" }],
    ],
  },
  {
    id: "result",
    label: "Resultado",
    real: [["Abrir", { stage: "result", at: "run" }]],
    preview: [["De muestra", { stage: "result", at: "run" }]],
  },
  {
    id: "call",
    label: "Llamada",
    real: [["Abrir", { stage: "call", at: "run" }]],
    preview: [["De muestra", { stage: "call", at: "run" }]],
  },
];

/** How far the run in use got, as the bar needs it. */
function reached(status: DevStatus | null) {
  const progress =
    status && typeof status.progress === "object" ? status.progress : null;
  return {
    answered: progress?.answered ?? 0,
    of: progress?.of ?? 0,
    questions:
      progress !== null && progress.of > 0 && progress.answered >= progress.of,
    measure: progress?.measure ?? "not_started",
  };
}

type Asking =
  | { kind: "overwrite"; words: string; jump: Jump }
  | {
      kind: "complete";
      words: string;
      upTo: "questions" | "measure";
      jump: Jump;
    };

export function DevBar({
  stage,
  mode: asked,
  onMode,
  onJump,
  onResume,
}: {
  stage: Stage;
  mode: DevMode;
  /** The mode changed: the screen is redrawn for it. */
  onMode: (mode: DevMode) => void;
  onJump: (jump: Jump) => void;
  /** The run in use changed: the screen is redrawn from what it holds. */
  onResume: () => void;
}) {
  const locale = useLocale();
  const [status, setStatus] = useState<DevStatus | null>(null);
  // With no service there is nothing to be real against: the page keeps
  // nothing, so everything it shows is a preview.
  const preview = asked === "preview" || status?.service === false;
  const held = !preview && asked === "held";
  const [profiles, setProfiles] = useState(false);
  const [asking, setAsking] = useState<Asking | null>(null);
  // The words stay through the dialog's way out.
  const [shown, setShown] = useState<Asking | null>(null);
  if (asking && asking !== shown) setShown(asking);
  const [working, setWorking] = useState<Stage | null>(null);

  const read = useCallback(() => devStatus().catch(() => null), []);
  // Read again when the stage changes, which is when the run can have moved on.
  useEffect(() => {
    let current = true;
    void read().then((found) => current && setStatus(found));
    return () => {
      current = false;
    };
  }, [read, stage, asked]);

  const who =
    status?.profile ??
    (status?.hasRun ? "la corrida sin nombre" : "un visitante nuevo");

  const mode = async (to: DevMode) => {
    if (to === (preview ? "preview" : asked)) return;
    await setMode(to);
    onMode(to);
  };

  const go = async (jump: Jump) => {
    // Nothing is kept in either, so there is nothing to ask about: no answer
    // is replaced, and a stage not reached opens on sample data.
    if (preview || held) return onJump(jump);
    const now = await read();
    setStatus(now);
    const got = reached(now);
    const missing = got.of - got.answered;

    if (jump.at === "start") {
      const words =
        jump.stage === "questions"
          ? got.answered > 0
            ? `${cap(who)} tiene ${got.answered} de ${got.of} preguntas respondidas. Lo que respondas ahora las reemplaza.`
            : null
          : got.measure !== "not_started"
            ? `${cap(who)} ya ${got.measure === "done" ? "terminó las tarjetas y tiene resultado" : "tiene tarjetas a medias"}. Empezarlas de nuevo abre una corrida nueva con las mismas respuestas; la anterior queda en el Core.`
            : null;
      if (words) return setAsking({ kind: "overwrite", words, jump });
    }

    if (jump.stage === "measure" && !got.questions) {
      return setAsking({
        kind: "complete",
        upTo: "questions",
        jump,
        words: `A ${who} le ${missing === 1 ? "falta 1 pregunta" : `faltan ${missing || got.of || "las"} preguntas`}. Se completan con respuestas de prueba y se abren las tarjetas.`,
      });
    }
    if (
      (jump.stage === "result" || jump.stage === "call") &&
      got.measure !== "done"
    ) {
      return setAsking({
        kind: "complete",
        upTo: "measure",
        jump,
        words: `${cap(who)} todavía no terminó las tarjetas. Se responden solas contra el Core (las de explicar, como “No la sé”). El nivel es el que el Core calcule con eso.`,
      });
    }
    onJump(jump);
  };

  const confirm = async () => {
    const what = asking;
    setAsking(null);
    if (!what) return;
    if (what.kind === "overwrite") return onJump(what.jump);
    setWorking(what.jump.stage);
    const ok = await completeRun(what.upTo, locale).catch(() => false);
    setWorking(null);
    setStatus(await read());
    if (ok) onJump(what.jump);
  };

  // Closed by a press anywhere else and by Escape, so it never stays over
  // the screen being looked at. A dialog of its own is not "anywhere else".
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (event: PointerEvent) => {
      const target = event.target as Element | null;
      if (
        root.current?.contains(target) ||
        target?.closest("[role=dialog],[role=alertdialog]")
      )
        return;
      setOpen(false);
    };
    const escape = (event: KeyboardEvent) =>
      event.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);
  const label =
    status?.profile ?? (status?.hasRun ? "Sin nombre" : "Visitante nuevo");

  const got = reached(status);
  const done: Record<Stage, boolean> = {
    questions: got.questions,
    measure: got.measure === "done",
    result: false,
    call: false,
  };

  const current = STAGES.findIndex((each) => each.id === stage);

  return (
    <>
      <div
        ref={root}
        className="relative text-[13px] leading-5 text-neutral-700"
      >
        {/* Always there and brought in with opacity and scale, so it has a
            way in and a way out. It opens upwards from its button. */}
        <div
          inert={!open}
          className={cn(
            "absolute bottom-full left-0 origin-bottom-left pb-2 transition-[opacity,scale] duration-150 ease-out",
            open
              ? "scale-100 opacity-100"
              : "pointer-events-none scale-95 opacity-0",
          )}
        >
          <div
            role="group"
            aria-label="Desarrollo"
            className="w-64 rounded-xl border border-neutral-200 bg-white p-1 shadow-lg"
          >
            {status?.service ? (
              <Section label="Modo">
                <div className="mx-1 grid grid-cols-2 rounded-lg bg-neutral-100 p-0.5">
                  <ModeButton on={preview} onClick={() => void mode("preview")}>
                    Vista previa
                  </ModeButton>
                  <ModeButton
                    on={!preview}
                    onClick={() => void mode(held ? "held" : "real")}
                  >
                    Real
                  </ModeButton>
                </div>
                <p className="px-2 pt-1.5 text-xs text-neutral-500">
                  {preview
                    ? "Pantallas de muestra. No se guarda nada."
                    : held
                      ? `Los datos de ${who}, como están en el Core. Lo que hagas no se guarda; al recargar vuelve a como estaba.`
                      : `Como un visitante. Se guarda en el Core${status.backend ? ` (${status.backend})` : ""}.`}
                </p>
              </Section>
            ) : null}

            {preview ? null : (
              <Section label="Perfil" divided>
                <Row onClick={() => setProfiles(true)}>
                  <UserIcon className="size-4 text-neutral-500" />
                  <span className="min-w-0 flex-1 truncate font-medium text-neutral-900">
                    {label}
                  </span>
                  <span className="text-xs text-neutral-500">Cambiar</span>
                  <ChevronRightIcon className="size-4 text-neutral-400" />
                </Row>
                <Row
                  role="switch"
                  on={held}
                  quiet
                  onClick={() => void mode(held ? "real" : "held")}
                >
                  <LockIcon
                    className={cn(
                      "size-4",
                      held ? "text-amber-600" : "text-neutral-500",
                    )}
                  />
                  <span className="flex-1 text-neutral-900">Sin guardar</span>
                  <Switch on={held} />
                </Row>
              </Section>
            )}

            <Section label="Etapas" divided={status?.service === true}>
              {STAGES.map((each, index) => {
                const on = stage === each.id;
                const screens = preview ? each.preview : each.real;
                return (
                  <div key={each.id}>
                    <Row
                      on={on}
                      disabled={working !== null}
                      onClick={() => void go(screens[0]![1])}
                    >
                      <span className="w-4 text-center text-xs text-neutral-400 tabular-nums">
                        {index + 1}
                      </span>
                      <span
                        className={cn(
                          "flex-1",
                          on
                            ? "font-medium text-neutral-900"
                            : "text-neutral-700",
                        )}
                      >
                        {each.label}
                      </span>
                      {working === each.id ? (
                        <LoaderCircleIcon className="size-4 animate-spin text-neutral-400" />
                      ) : !preview && done[each.id] ? (
                        <CheckIcon className="size-4 text-emerald-600" />
                      ) : null}
                    </Row>
                    {/* The stage on screen lists its other screens under it. */}
                    {on && screens.length > 1 ? (
                      <div className="mb-1 ml-[22px] flex flex-col border-l border-neutral-200 pl-1">
                        {screens.map(([name, jump]) => (
                          <Row
                            key={name}
                            small
                            disabled={working !== null}
                            onClick={() => void go(jump)}
                          >
                            {name}
                          </Row>
                        ))}
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </Section>
          </div>
        </div>

        <button
          type="button"
          aria-expanded={open}
          aria-label="Herramientas de desarrollo"
          onClick={() => setOpen((value) => !value)}
          className="flex h-8 cursor-pointer items-center gap-2 rounded-lg border border-neutral-200 bg-white px-2.5 text-xs font-medium text-neutral-900 shadow-sm transition-colors duration-150 hover:bg-neutral-50"
        >
          <span
            aria-hidden
            className={cn(
              "size-2 rounded-full",
              preview
                ? "bg-violet-500"
                : held
                  ? "bg-amber-500"
                  : status?.profile
                    ? "bg-sky-500"
                    : "bg-neutral-400",
            )}
          />
          <span className="max-w-32 truncate">
            {preview ? "Vista previa" : label}
          </span>
          {held ? <LockIcon className="size-3 text-amber-600" /> : null}
          <span className="text-neutral-400 tabular-nums">
            {current + 1}/{STAGES.length}
          </span>
          <ChevronsUpDownIcon className="size-3.5 text-neutral-400" />
        </button>
      </div>

      <ProfilesDialog
        open={profiles}
        onOpenChange={setProfiles}
        onChanged={() => {
          setProfiles(false);
          void read().then(setStatus);
          onResume();
        }}
      />
      <Confirm
        open={asking !== null}
        onOpenChange={(next) => !next && setAsking(null)}
        title={
          shown?.kind === "complete"
            ? "¿Completar hasta acá?"
            : "¿Sobrescribir?"
        }
        description={shown?.words ?? ""}
        action={
          shown?.kind === "complete" ? "Completar y abrir" : "Sobrescribir"
        }
        onConfirm={() => void confirm()}
      />
    </>
  );
}

function cap(words: string): string {
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** A part of the panel under its own small label. */
function Section({
  label,
  divided,
  children,
}: {
  label: string;
  divided?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn("pb-1", divided && "mt-1 border-t border-neutral-200 pt-1")}
    >
      <div className="px-2 py-1.5 text-xs font-medium text-neutral-500">
        {label}
      </div>
      {children}
    </div>
  );
}

/** One line of the panel that does something when pressed. */
function Row({
  on,
  small,
  quiet,
  role,
  disabled,
  onClick,
  children,
}: {
  on?: boolean;
  small?: boolean;
  /** Being on is said by what is in the row, not by its background. */
  quiet?: boolean;
  role?: "switch";
  disabled?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      role={role}
      aria-pressed={role ? undefined : on}
      aria-checked={role ? on === true : undefined}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "flex w-full cursor-pointer items-center gap-2 rounded-md px-2 text-left transition-colors duration-100 hover:bg-neutral-100 disabled:cursor-default",
        small
          ? "py-1 text-xs text-neutral-600 hover:text-neutral-900"
          : "py-1.5",
        on && !quiet && "bg-neutral-100",
      )}
    >
      {children}
    </button>
  );
}

/** Drawn only: the row it sits in is what is pressed. */
function Switch({ on }: { on: boolean }) {
  return (
    <span
      aria-hidden
      className={cn(
        "flex h-4 w-7 shrink-0 items-center rounded-full p-0.5 transition-colors duration-150",
        on ? "bg-amber-500" : "bg-neutral-300",
      )}
    >
      <span
        className={cn(
          "size-3 rounded-full bg-white shadow-sm transition-[margin] duration-150",
          on && "ml-3",
        )}
      />
    </span>
  );
}

function ModeButton({
  on,
  onClick,
  children,
}: {
  on: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={cn(
        "cursor-pointer rounded-md px-2 py-1 text-xs font-medium transition-colors duration-150",
        on
          ? "bg-white text-neutral-900 shadow-sm"
          : "text-neutral-500 hover:text-neutral-900",
      )}
    >
      {children}
    </button>
  );
}
