"use client";

import {
  CheckIcon,
  ChevronDownIcon,
  EyeIcon,
  LoaderCircleIcon,
  UserIcon,
} from "lucide-react";
import { useLocale } from "next-intl";
import { useCallback, useEffect, useState } from "react";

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

  const got = reached(status);
  const done: Record<Stage, boolean> = {
    questions: got.questions,
    measure: got.measure === "done",
    result: false,
    call: false,
  };

  return (
    <>
      <div
        role="group"
        aria-label="Desarrollo"
        className="flex items-center gap-1 rounded-full border border-black/10 bg-white/95 p-1 text-[12px] leading-4 text-black/70 shadow-[0_8px_24px_-12px_rgb(0_0_0/0.35)] backdrop-blur-sm"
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
              Real
            </ModeButton>
          </div>
        ) : (
          <span className="flex items-center gap-1.5 rounded-full bg-violet-500 px-2.5 py-1 font-medium text-white">
            <EyeIcon className="size-3.5" />
            Vista previa
          </span>
        )}

        {preview ? (
          <span className="px-1.5 text-black/45 max-lg:hidden">
            No se guarda nada
          </span>
        ) : (
          <button
            type="button"
            aria-haspopup="dialog"
            onClick={() => setProfiles(true)}
            title="Perfiles"
            className={cn(
              "flex cursor-pointer items-center gap-1.5 rounded-full px-2.5 py-1 font-medium transition-colors duration-150",
              status?.profile
                ? "bg-sky-500 text-white hover:bg-sky-600"
                : "bg-black/[0.06] text-black/70 hover:bg-black/10",
            )}
          >
            <UserIcon className="size-3.5" />
            {status?.profile ??
              (status?.hasRun ? "Sin nombre" : "Visitante nuevo")}
            <ChevronDownIcon className="size-3 opacity-70" />
          </button>
        )}

        <span aria-hidden className="mx-0.5 h-4 w-px bg-black/10" />

        {STAGES.map((each, index) => {
          const screens = preview ? each.preview : each.real;
          const busy = working === each.id;
          return (
            <div key={each.id} className="group/stage relative">
              <button
                type="button"
                aria-pressed={stage === each.id}
                disabled={working !== null}
                onClick={() => void go(screens[0]![1])}
                className={cn(
                  "flex cursor-pointer items-center gap-1 rounded-full px-2.5 py-1 font-medium transition-colors duration-150 disabled:cursor-default",
                  stage === each.id
                    ? "bg-black/85 text-white"
                    : "hover:bg-black/[0.06]",
                )}
              >
                {busy ? (
                  <LoaderCircleIcon className="size-3.5 animate-spin" />
                ) : !preview && done[each.id] ? (
                  <CheckIcon className="size-3.5 text-emerald-500" />
                ) : (
                  <span className="tabular-nums opacity-60">{index + 1}</span>
                )}
                <span className="max-sm:hidden">{each.label}</span>
              </button>
              {screens.length > 1 ? (
                // Always there and brought in by the pointer, so it has a way
                // in and a way out. The padding under it joins it to its
                // stage: the pointer crosses no gap on the way up.
                <div className="pointer-events-none absolute bottom-full left-0 origin-bottom-left scale-95 pb-2 opacity-0 transition-[opacity,scale] duration-150 ease-[cubic-bezier(0.2,0.8,0,1)] group-hover/stage:pointer-events-auto group-hover/stage:scale-100 group-hover/stage:opacity-100">
                  <div className="flex min-w-40 flex-col rounded-xl border border-black/10 bg-white p-1 whitespace-nowrap shadow-[0_8px_24px_-12px_rgb(0_0_0/0.35)]">
                    <span className="px-2 pt-1 pb-1.5 text-[10px] font-medium tracking-wide text-black/40 uppercase">
                      {each.label} · {preview ? "pantallas de muestra" : "real"}
                    </span>
                    {screens.map(([label, jump]) => (
                      <button
                        key={label}
                        type="button"
                        disabled={working !== null}
                        onClick={() => void go(jump)}
                        className="cursor-pointer rounded-lg px-2 py-1.5 text-left font-medium transition-colors duration-150 hover:bg-black/[0.06]"
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          );
        })}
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
        "flex cursor-pointer items-center gap-1.5 rounded-full px-2.5 py-1 font-medium transition-colors duration-150",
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
