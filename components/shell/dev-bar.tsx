"use client";

import {
  CheckIcon,
  ChevronRightIcon,
  DatabaseIcon,
  EyeIcon,
  LoaderCircleIcon,
  UserIcon,
} from "lucide-react";
import { useLocale } from "next-intl";
import { useCallback, useEffect, useRef, useState } from "react";

import {
  completeRun,
  devStatus,
  setPreview,
  type DevStatus,
} from "@/app/[locale]/(app)/onboarding/profiles-actions";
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
  preview: asked,
  onPreview,
  onJump,
  onResume,
}: {
  stage: Stage;
  preview: boolean;
  /** The mode changed: the screen is redrawn for it. */
  onPreview: (on: boolean) => void;
  onJump: (jump: Jump) => void;
  /** The run in use changed: the screen is redrawn from what it holds. */
  onResume: () => void;
}) {
  const locale = useLocale();
  const [status, setStatus] = useState<DevStatus | null>(null);
  // With no service there is nothing to be real against: the page keeps
  // nothing, so everything it shows is a preview.
  const preview = asked || status?.service === false;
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
  }, [read, stage, preview]);

  const who =
    status?.profile ??
    (status?.hasRun ? "la corrida sin nombre" : "un visitante nuevo");

  const mode = async (on: boolean) => {
    if (on === preview) return;
    await setPreview(on);
    onPreview(on);
  };

  const go = async (jump: Jump) => {
    if (preview) return onJump(jump);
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
      <div ref={root} className="relative text-[12px] leading-4 text-black/70">
        {/* The panel is always there and brought in with opacity and scale,
            so it has a way in and a way out. It opens upwards from the pill
            and takes none of the screen while it is closed. */}
        <div
          inert={!open}
          className={cn(
            "absolute bottom-full left-0 origin-bottom-left pb-2 transition-[opacity,scale] duration-150 ease-[cubic-bezier(0.2,0.8,0,1)]",
            open
              ? "scale-100 opacity-100"
              : "pointer-events-none scale-95 opacity-0",
          )}
        >
          <div
            role="group"
            aria-label="Desarrollo"
            className="flex w-72 flex-col gap-3 rounded-2xl border border-black/10 bg-white p-3 shadow-[0_16px_40px_-16px_rgb(0_0_0/0.4)]"
          >
            {status?.service ? (
              <div className="flex rounded-full bg-black/[0.06] p-0.5">
                <ModeButton
                  on={preview}
                  tone="preview"
                  onClick={() => void mode(true)}
                >
                  <EyeIcon className="size-3.5" />
                  Vista previa
                </ModeButton>
                <ModeButton
                  on={!preview}
                  tone="real"
                  onClick={() => void mode(false)}
                >
                  <DatabaseIcon className="size-3.5" />
                  Real
                </ModeButton>
              </div>
            ) : null}

            {preview ? (
              <p className="px-1 text-black/50">
                Pantallas de muestra. No se guarda nada.
              </p>
            ) : (
              <button
                type="button"
                aria-haspopup="dialog"
                onClick={() => setProfiles(true)}
                className={cn(
                  "flex cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-left font-medium transition-colors duration-150",
                  status?.profile
                    ? "bg-sky-500 text-white hover:bg-sky-600"
                    : "bg-black/[0.06] hover:bg-black/10",
                )}
              >
                <UserIcon className="size-4" />
                <span className="min-w-0 flex-1 truncate">{label}</span>
                <span className="font-normal opacity-70">Perfiles</span>
                <ChevronRightIcon className="size-3.5 opacity-70" />
              </button>
            )}

            <div className="flex flex-col gap-1">
              {STAGES.map((each, index) => {
                const screens = preview ? each.preview : each.real;
                const [first, ...rest] = screens;
                return (
                  <div
                    key={each.id}
                    className={cn(
                      "rounded-xl p-1",
                      stage === each.id && "bg-black/[0.05]",
                    )}
                  >
                    <button
                      type="button"
                      aria-pressed={stage === each.id}
                      disabled={working !== null}
                      title={preview ? first![0] : undefined}
                      onClick={() => void go(first![1])}
                      className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-left font-medium text-black/80 transition-colors duration-150 hover:bg-black/[0.06] disabled:cursor-default"
                    >
                      <span
                        className={cn(
                          "flex size-5 items-center justify-center rounded-full text-[11px] tabular-nums",
                          stage === each.id
                            ? "bg-black/85 text-white"
                            : "bg-black/[0.08]",
                        )}
                      >
                        {working === each.id ? (
                          <LoaderCircleIcon className="size-3 animate-spin" />
                        ) : (
                          index + 1
                        )}
                      </span>
                      <span className="flex-1">{each.label}</span>
                      {!preview && done[each.id] ? (
                        <CheckIcon className="size-4 text-emerald-500" />
                      ) : null}
                    </button>
                    {screens.length > 1 ? (
                      <div className="flex flex-wrap gap-1 px-2 pt-0.5 pb-1 pl-9">
                        {(preview ? screens : rest).map(([name, jump]) => (
                          <button
                            key={name}
                            type="button"
                            disabled={working !== null}
                            onClick={() => void go(jump)}
                            className="cursor-pointer rounded-full border border-black/10 px-2 py-0.5 text-[11px] text-black/60 transition-colors duration-150 hover:bg-black/[0.06] hover:text-black disabled:cursor-default"
                          >
                            {name}
                          </button>
                        ))}
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <button
          type="button"
          aria-expanded={open}
          aria-label="Herramientas de desarrollo"
          onClick={() => setOpen((value) => !value)}
          className={cn(
            "flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1.5 font-medium shadow-[0_6px_16px_-10px_rgb(0_0_0/0.4)] backdrop-blur-sm transition-colors duration-150",
            preview
              ? "border-violet-500 bg-violet-500 text-white"
              : status?.profile
                ? "border-sky-500 bg-sky-500 text-white"
                : "border-black/15 bg-white/90 text-black/70",
          )}
        >
          {preview ? (
            <EyeIcon className="size-3.5" />
          ) : (
            <UserIcon className="size-3.5" />
          )}
          <span className="max-w-28 truncate">
            {preview ? "Vista previa" : label}
          </span>
          <span className="tabular-nums opacity-70">
            {current + 1}/{STAGES.length}
          </span>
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

function ModeButton({
  on,
  tone,
  onClick,
  children,
}: {
  on: boolean;
  tone: "preview" | "real";
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={cn(
        "flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full px-2.5 py-1.5 font-medium transition-colors duration-150",
        on
          ? tone === "preview"
            ? "bg-violet-500 text-white"
            : "bg-white text-black shadow-sm"
          : "text-black/55 hover:text-black",
      )}
    >
      {children}
    </button>
  );
}
