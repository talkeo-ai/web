"use client";

import { useLocale } from "next-intl";
import { useCallback, useEffect, useState, type ReactNode } from "react";

import {
  deleteProfile,
  leaveRun,
  listProfiles,
  nameCurrent,
  newProfile,
  profilesAvailable,
  switchProfile,
  type ProfileProgress,
  type Profiles,
} from "@/app/[locale]/(app)/onboarding/profiles-actions";
import { cn } from "@/lib/utils";

/**
 * Development only: the profiles, each a named run, in a dialog that shows
 * which one is in use and how far each got. Using one, making one or
 * deleting one moves this browser's run, and `onChanged` redraws the
 * onboarding from what that run holds. It is not drawn where the server says
 * there are no profiles to keep (a build, or no service).
 */

const NAME = /^[a-z0-9-_]{1,40}$/;
const EASE = "ease-[cubic-bezier(0.2,0.8,0,1)]";

export function ProfilesButton({ onChanged }: { onChanged: () => void }) {
  const [available, setAvailable] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let current = true;
    void profilesAvailable().then((yes) => current && setAvailable(yes));
    return () => {
      current = false;
    };
  }, []);

  if (!available) return null;
  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className="cursor-pointer rounded-full border border-dashed border-black/25 bg-white/80 px-2.5 py-1.5 text-[11px] leading-4 font-medium text-black/60 backdrop-blur-sm transition-colors duration-150 hover:bg-black/[0.06]"
      >
        Perfiles
      </button>
      <ProfilesDialog
        open={open}
        onClose={() => setOpen(false)}
        onChanged={() => {
          setOpen(false);
          onChanged();
        }}
      />
    </>
  );
}

function ProfilesDialog({
  open,
  onClose,
  onChanged,
}: {
  open: boolean;
  onClose: () => void;
  onChanged: () => void;
}) {
  const locale = useLocale();
  const [list, setList] = useState<Profiles | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [created, setCreated] = useState("");
  const [named, setNamed] = useState("");
  const [deleting, setDeleting] = useState<string | null>(null);

  const refresh = useCallback(async () => setList(await listProfiles()), []);
  // Each opening starts clean: no failure left from before, nothing half deleted.
  const [opened, setOpened] = useState(open);
  if (open !== opened) {
    setOpened(open);
    if (open) {
      setFailed(false);
      setDeleting(null);
    }
  }
  useEffect(() => {
    if (!open) return;
    let current = true;
    void listProfiles().then((found) => current && setList(found));
    return () => {
      current = false;
    };
  }, [open]);

  const act = async (work: () => Promise<boolean>, moves: boolean) => {
    setBusy(true);
    setFailed(false);
    const ok = await work().catch(() => false);
    setBusy(false);
    if (!ok) return setFailed(true);
    if (moves) onChanged();
    else await refresh();
  };

  return (
    <Dialog open={open} onClose={onClose} title="Perfiles (desarrollo)">
      <div className="flex flex-col gap-1">
        {list?.profiles.length === 0 && !list.unnamed ? (
          <p className="px-1 py-2 text-black/45">Todavía no hay perfiles.</p>
        ) : null}
        {list?.unnamed ? (
          <Row
            title="Sin nombre"
            hint="la que está en uso"
            active
            progress={list.unnamed.progress}
          >
            <form
              className="flex items-center gap-1"
              onSubmit={(event) => {
                event.preventDefault();
                if (NAME.test(named) && !busy) {
                  void act(() => nameCurrent(named), false).then(() => setNamed(""));
                }
              }}
            >
              <NameInput value={named} onChange={setNamed} placeholder="nombre" />
              <Small kind="dark" disabled={!NAME.test(named) || busy} submit>
                Guardar
              </Small>
            </form>
          </Row>
        ) : null}
        {list?.profiles.map((profile) => (
          <Row
            key={profile.name}
            title={profile.name}
            active={profile.active}
            progress={profile.progress}
          >
            {deleting === profile.name ? (
              <span className="flex items-center gap-1">
                <span className="text-black/50">¿Borrar?</span>
                <Small
                  kind="danger"
                  disabled={busy}
                  onClick={() => void act(() => deleteProfile(profile.name), profile.active)}
                >
                  Sí
                </Small>
                <Small onClick={() => setDeleting(null)}>No</Small>
              </span>
            ) : (
              <span className="flex items-center gap-1">
                {profile.active ? null : (
                  <Small
                    kind="dark"
                    disabled={busy}
                    onClick={() => void act(() => switchProfile(profile.name), true)}
                  >
                    Usar
                  </Small>
                )}
                <Small disabled={busy} onClick={() => setDeleting(profile.name)}>
                  Borrar
                </Small>
              </span>
            )}
          </Row>
        ))}
      </div>

      <div className="mt-3 flex flex-col gap-2 border-t border-black/10 pt-3">
        <form
          className="flex items-center gap-1"
          onSubmit={(event) => {
            event.preventDefault();
            if (NAME.test(created) && !busy) {
              void act(() => newProfile(created, locale), true).then(() => setCreated(""));
            }
          }}
        >
          <NameInput value={created} onChange={setCreated} placeholder="nombre del perfil nuevo" />
          <Small kind="dark" disabled={!NAME.test(created) || busy} submit>
            Perfil nuevo
          </Small>
        </form>
        <div className="flex items-center justify-between gap-2">
          <span className="text-black/45">Sin perfil es como borrar los datos del sitio.</span>
          <Small disabled={busy} onClick={() => void act(leaveRun, true)}>
            Empezar sin perfil
          </Small>
        </div>
        <span
          className={cn(
            "text-[#c81e16] transition-opacity duration-150",
            failed ? "opacity-100" : "h-0 overflow-hidden opacity-0",
          )}
        >
          No se pudo. Si el nombre ya existe, elegí otro.
        </span>
      </div>
    </Dialog>
  );
}

function Row({
  title,
  hint,
  active,
  progress,
  children,
}: {
  title: string;
  hint?: string;
  active: boolean;
  progress: ProfileProgress | null;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "flex items-center justify-between gap-3 rounded-xl px-2.5 py-2",
        active ? "bg-black/[0.06]" : "",
      )}
    >
      <div className="min-w-0">
        <div className="flex items-center gap-1.5">
          <span className="truncate font-semibold text-black/80">{title}</span>
          {active ? (
            <span className="rounded-full bg-black/80 px-1.5 text-[10px] leading-4 font-medium text-white">
              en uso
            </span>
          ) : null}
          {hint ? <span className="text-black/40">{hint}</span> : null}
        </div>
        <div className="truncate text-black/50">{describe(progress)}</div>
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

function describe(progress: ProfileProgress | null): string {
  if (!progress) return "El Core no conoce esta corrida";
  const who = progress.typed ? `${progress.typed} · ` : "";
  const cards =
    progress.measure === "done"
      ? "tarjetas terminadas, con resultado"
      : progress.measure === "in_progress"
        ? "tarjetas a medias"
        : "tarjetas sin empezar";
  return `${who}preguntas ${progress.answered}/${progress.of} · ${cards}`;
}

function NameInput({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
}) {
  return (
    <input
      value={value}
      onChange={(event) => onChange(event.target.value.toLowerCase().replace(/[^a-z0-9-_]/g, ""))}
      maxLength={40}
      placeholder={placeholder}
      aria-label={placeholder}
      className="min-w-0 flex-1 rounded-[10px] border border-black/15 bg-white px-2 py-1 text-black/80 outline-none select-text focus:border-black/40"
    />
  );
}

function Small({
  children,
  onClick,
  disabled,
  submit,
  kind,
}: {
  children: ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  submit?: boolean;
  kind?: "dark" | "danger";
}) {
  return (
    <button
      type={submit ? "submit" : "button"}
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "cursor-pointer rounded-[10px] px-2 py-1 font-medium whitespace-nowrap transition-colors duration-150 disabled:cursor-default disabled:opacity-40",
        kind === "dark"
          ? "bg-black/80 text-white hover:bg-black"
          : kind === "danger"
            ? "bg-[#e0241b] text-white hover:bg-[#c81e16]"
            : "text-black/60 hover:bg-black/[0.06]",
      )}
    >
      {children}
    </button>
  );
}

/**
 * A development dialog: always mounted, brought in and out with opacity and
 * scale, closed by Escape or by the backdrop.
 */
export function Dialog({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const close = (event: KeyboardEvent) => event.key === "Escape" && onClose();
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [open, onClose]);

  return (
    <div
      inert={!open}
      className={cn(
        "fixed inset-0 z-50 flex items-center justify-center p-4 text-[12px] leading-4 transition-opacity duration-200",
        EASE,
        open ? "opacity-100" : "pointer-events-none opacity-0",
      )}
    >
      <div aria-hidden className="absolute inset-0 bg-black/20" onClick={onClose} />
      <div
        role="dialog"
        aria-modal
        aria-label={title}
        className={cn(
          "relative w-full max-w-[420px] rounded-2xl border border-dashed border-black/25 bg-white p-3 shadow-[0_18px_40px_-16px_rgb(0_0_0/0.35)] transition-[opacity,scale] duration-200",
          EASE,
          open ? "scale-100 opacity-100" : "scale-95 opacity-0",
        )}
      >
        <div className="mb-2 flex items-center justify-between px-1">
          <h2 className="text-[13px] font-semibold text-black/80">{title}</h2>
          <button
            type="button"
            aria-label="Cerrar"
            onClick={onClose}
            className="cursor-pointer rounded-full px-2 text-[16px] leading-6 text-black/45 hover:bg-black/[0.06]"
          >
            ×
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

/** Asks before a jump that writes over what the run in use already holds. */
export function OverwriteDialog({
  ask,
  onCancel,
  onConfirm,
}: {
  ask: string | null;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  // The words stay through the way out, so the closing dialog is not empty.
  const [shown, setShown] = useState(ask);
  if (ask && ask !== shown) setShown(ask);
  return (
    <Dialog open={ask !== null} onClose={onCancel} title="¿Sobrescribir?">
      <p className="px-1 text-black/65">{shown}</p>
      <div className="mt-3 flex justify-end gap-1">
        <Small onClick={onCancel}>Cancelar</Small>
        <Small kind="danger" onClick={onConfirm}>
          Sobrescribir
        </Small>
      </div>
    </Dialog>
  );
}
