"use client";

import { useLocale } from "next-intl";
import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";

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
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";
import {
  CheckIcon,
  CircleCheckIcon,
  CircleDashedIcon,
  CircleIcon,
  PlayIcon,
  PlusIcon,
  RotateCcwIcon,
  SaveIcon,
  SearchIcon,
  Trash2Icon,
  UserIcon,
  XIcon,
} from "lucide-react";

/**
 * Development only: the profiles, each a named run, as a table in a dialog:
 * which one is in use and how far each got. Using one, making one or
 * deleting one moves this browser's run, and `onChanged` redraws the
 * onboarding from what that run holds. It is not drawn where the server says
 * there are no profiles to keep (a build, or no service).
 */

const NAME = /^[a-z0-9-_]{1,40}$/;

export function ProfilesButton({ onChanged }: { onChanged: () => void }) {
  const [available, setAvailable] = useState(false);
  const [open, setOpen] = useState(false);
  // Which profile the screen is on, said on the button itself. Read again
  // every time the dialog closes, which is when it can have changed.
  const [inUse, setInUse] = useState<{ name: string | null } | null>(null);

  useEffect(() => {
    let current = true;
    void profilesAvailable().then((yes) => current && setAvailable(yes));
    return () => {
      current = false;
    };
  }, []);
  useEffect(() => {
    if (!available || open) return;
    let current = true;
    void listProfiles().then((found) => {
      if (!current || !found) return;
      const active = found.profiles.find((each) => each.active);
      setInUse(active ? { name: active.name } : found.unnamed ? { name: null } : null);
    });
    return () => {
      current = false;
    };
  }, [available, open]);

  if (!available) return null;
  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className={cn(
          "flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-[11px] leading-4 font-medium backdrop-blur-sm transition-colors duration-150",
          inUse?.name
            ? "border-sky-500 bg-sky-500 text-white hover:bg-sky-600"
            : "border-dashed border-black/25 bg-white/80 text-black/60 hover:bg-black/[0.06]",
        )}
      >
        <UserIcon className="size-3.5" />
        {inUse === null ? "Sin perfil" : (inUse.name ?? "Sin nombre")}
      </button>
      <ProfilesDialog
        open={open}
        onOpenChange={setOpen}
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
  onOpenChange,
  onChanged,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onChanged: () => void;
}) {
  const locale = useLocale();
  const [list, setList] = useState<Profiles | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [creating, setCreating] = useState(false);
  const [created, setCreated] = useState("");
  const [naming, setNaming] = useState(false);
  const [named, setNamed] = useState("");
  const [deleting, setDeleting] = useState<string | null>(null);

  // Each opening starts clean: no failure left from before, no field half typed.
  const [opened, setOpened] = useState(open);
  if (open !== opened) {
    setOpened(open);
    if (open) {
      setFailed(null);
      setCreating(false);
      setNaming(false);
      setSearch("");
    }
  }
  const [loaded, setLoaded] = useState(0);
  useEffect(() => {
    if (!open) return;
    let current = true;
    void listProfiles().then((found) => current && setList(found));
    return () => {
      current = false;
    };
  }, [open, loaded]);

  const act = async (work: () => Promise<boolean>, moves: boolean, failure: string) => {
    setBusy(true);
    setFailed(null);
    const ok = await work().catch(() => false);
    setBusy(false);
    if (!ok) {
      setFailed(failure);
      return false;
    }
    if (moves) onChanged();
    else setLoaded((value) => value + 1);
    return true;
  };

  const create = (event: FormEvent) => {
    event.preventDefault();
    if (!NAME.test(created) || busy) return;
    void act(() => newProfile(created, locale), true, `Ya hay un perfil "${created}".`).then(
      (ok) => ok && setCreated(""),
    );
  };
  const name = (event: FormEvent) => {
    event.preventDefault();
    if (!NAME.test(named) || busy) return;
    void act(() => nameCurrent(named), false, `Ya hay un perfil "${named}".`).then((ok) => {
      if (!ok) return;
      setNamed("");
      setNaming(false);
    });
  };

  const shown = useMemo(() => {
    const term = search.trim().toLowerCase();
    const all = list?.profiles ?? [];
    return term
      ? all.filter(
          (each) =>
            each.name.includes(term) || (each.progress?.typed ?? "").toLowerCase().includes(term),
        )
      : all;
  }, [list, search]);
  const empty = list !== null && list.profiles.length === 0 && !list.unnamed;

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="flex h-[min(85dvh,720px)] flex-col gap-0 p-0 sm:max-w-[920px]">
          <DialogHeader className="border-b px-6 pt-6 pb-4">
            <DialogTitle className="text-lg">Perfiles</DialogTitle>
            <DialogDescription>Lo que hagas en pantalla se guarda en el que está en uso.</DialogDescription>
          </DialogHeader>

          <div className="flex flex-wrap items-center gap-2 border-b px-6 py-3">
            <label className="relative min-w-0 flex-1">
              <SearchIcon className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Buscar"
                aria-label="Buscar"
                className="h-10 w-full rounded-xl border bg-transparent pr-3 pl-9 text-sm outline-none select-text focus:border-foreground/40"
              />
            </label>
            {creating ? (
              <form onSubmit={create} className="flex items-center gap-2">
                <NameField value={created} onChange={setCreated} placeholder="nombre-del-perfil" />
                <IconButton label="Crear" tone="primary" submit disabled={!NAME.test(created) || busy}>
                  <CheckIcon />
                </IconButton>
                <IconButton label="Cancelar" onClick={() => setCreating(false)}>
                  <XIcon />
                </IconButton>
              </form>
            ) : (
              <Button size="sm" className="gap-1.5 px-4" onClick={() => setCreating(true)}>
                <PlusIcon className="size-4" />
                Nuevo
              </Button>
            )}
          </div>

          <div className="min-h-0 flex-1 overflow-auto px-2">
            {list === null ? (
              <p className="text-muted-foreground px-4 py-10 text-center text-sm">Cargando…</p>
            ) : empty ? (
              <p className="text-muted-foreground px-4 py-10 text-center text-sm">
                Sin perfiles todavía.
              </p>
            ) : (
              <Table>
                <TableHeader className="bg-background sticky top-0 z-10">
                  <TableRow>
                    <TableHead className="pl-4">Perfil</TableHead>
                    <TableHead>Nombre</TableHead>
                    <TableHead>Preguntas</TableHead>
                    <TableHead className="text-center">Tarjetas</TableHead>
                    <TableHead className="text-center">Resultado</TableHead>
                    <TableHead>Creado</TableHead>
                    <TableHead className="pr-4" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {list.unnamed ? (
                    <TableRow className={IN_USE_ROW}>
                      <TableCell className="pl-4">
                        <div className="flex items-center gap-2">
                          <span className="text-muted-foreground italic">Sin nombre</span>
                          <InUse />
                        </div>
                      </TableCell>
                      <Progress progress={list.unnamed.progress} />
                      <TableCell className="text-muted-foreground">—</TableCell>
                      <TableCell className="pr-4 text-right">
                        {naming ? (
                          <form onSubmit={name} className="flex items-center justify-end gap-2">
                            <NameField value={named} onChange={setNamed} placeholder="nombre" />
                            <IconButton label="Guardar" tone="primary" submit disabled={!NAME.test(named) || busy}>
                              <CheckIcon />
                            </IconButton>
                            <IconButton label="Cancelar" onClick={() => setNaming(false)}>
                              <XIcon />
                            </IconButton>
                          </form>
                        ) : (
                          <div className="flex justify-end">
                            <IconButton label="Guardar como perfil" onClick={() => setNaming(true)}>
                              <SaveIcon />
                            </IconButton>
                          </div>
                        )}
                      </TableCell>
                    </TableRow>
                  ) : null}
                  {shown.map((profile) => (
                    <TableRow
                      key={profile.name}
                      className={cn(profile.active && IN_USE_ROW)}
                    >
                      <TableCell className="pl-4">
                        <div className="flex items-center gap-2">
                          <span className="font-medium">{profile.name}</span>
                          {profile.active ? <InUse /> : null}
                        </div>
                      </TableCell>
                      <Progress progress={profile.progress} />
                      <TableCell className="text-muted-foreground whitespace-nowrap">
                        {when(profile.created)}
                      </TableCell>
                      <TableCell className="pr-4">
                        <div className="flex items-center justify-end gap-1">
                          {profile.active ? null : (
                            <IconButton
                              label="Usar este perfil"
                              tone="primary"
                              disabled={busy}
                              onClick={() =>
                                void act(
                                  () => switchProfile(profile.name),
                                  true,
                                  "No se pudo usar ese perfil.",
                                )
                              }
                            >
                              <PlayIcon />
                            </IconButton>
                          )}
                          <IconButton
                            label="Borrar"
                            tone="danger"
                            disabled={busy}
                            onClick={() => setDeleting(profile.name)}
                          >
                            <Trash2Icon />
                          </IconButton>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                  {shown.length === 0 && list.profiles.length > 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} className="text-muted-foreground py-8 text-center">
                        Ningún perfil coincide con “{search}”.
                      </TableCell>
                    </TableRow>
                  ) : null}
                </TableBody>
              </Table>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t px-6 py-4">
            <p
              className={cn(
                "text-sm transition-opacity duration-150",
                failed ? "text-destructive opacity-100" : "text-muted-foreground",
              )}
            >
              {failed ?? ""}
            </p>
            <Button
              size="sm"
              variant="secondary"
              className="gap-1.5 px-4"
              title="Como borrar los datos del sitio"
              disabled={busy}
              onClick={() => void act(leaveRun, true, "No se pudo salir del perfil.")}
            >
              <RotateCcwIcon className="size-4" />
              Sin perfil
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Confirm
        open={deleting !== null}
        onOpenChange={(next) => !next && setDeleting(null)}
        title={`¿Borrar el perfil “${deleting ?? ""}”?`}
        description="La corrida sigue en el Core."
        action="Borrar"
        onConfirm={() => {
          const target = list?.profiles.find((each) => each.name === deleting);
          setDeleting(null);
          if (target) {
            void act(() => deleteProfile(target.name), target.active, "No se pudo borrar.");
          }
        }}
      />
    </>
  );
}

/** The three columns of how far a run got. */
function Progress({ progress }: { progress: ProfileProgress | null }) {
  if (!progress) {
    return (
      <TableCell colSpan={4} className="text-muted-foreground">
        El Core no conoce esta corrida
      </TableCell>
    );
  }
  const share = progress.of === 0 ? 0 : progress.answered / progress.of;
  return (
    <>
      <TableCell className="max-w-[180px] truncate">{progress.typed ?? "—"}</TableCell>
      <TableCell>
        <div className="flex items-center gap-2">
          <div className="bg-surface-secondary h-1.5 w-16 overflow-hidden rounded-full">
            <div
              className={cn("h-full rounded-full", share >= 1 ? "bg-emerald-500" : "bg-sky-500")}
              style={{ width: `${share * 100}%` }}
            />
          </div>
          <span className="text-muted-foreground tabular-nums">
            {progress.answered}/{progress.of}
          </span>
        </div>
      </TableCell>
      <TableCell className="text-center">
        {progress.measure === "done" ? (
          <StateIcon tone="done" label="Terminadas" />
        ) : progress.measure === "in_progress" ? (
          <StateIcon tone="half" label="A medias" />
        ) : (
          <StateIcon tone="none" label="Sin empezar" />
        )}
      </TableCell>
      <TableCell className="text-center">
        {progress.measure === "done" ? (
          <StateIcon tone="done" label="Con resultado" />
        ) : (
          <StateIcon tone="none" label="Sin resultado" />
        )}
      </TableCell>
    </>
  );
}

/** The profile on screen: a blue band down its left edge and a blue wash, unmistakable at a glance. */
const IN_USE_ROW =
  "bg-sky-50 shadow-[inset_4px_0_0_var(--color-sky-500)] hover:bg-sky-100/70 dark:bg-sky-500/10 dark:hover:bg-sky-500/15";

function InUse() {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-500 px-2 py-0.5 text-xs font-semibold text-white">
      <span className="size-1.5 rounded-full bg-white" />
      En uso
    </span>
  );
}

/** A state as a coloured icon, its words on hover. */
function StateIcon({ tone, label }: { tone: "done" | "half" | "none"; label: string }) {
  const Icon = tone === "done" ? CircleCheckIcon : tone === "half" ? CircleDashedIcon : CircleIcon;
  return (
    <span title={label} aria-label={label} className="inline-flex">
      <Icon
        className={cn(
          "size-5",
          tone === "done" && "text-emerald-500",
          tone === "half" && "text-amber-500",
          tone === "none" && "text-neutral-300 dark:text-neutral-600",
        )}
      />
    </span>
  );
}

function IconButton({
  label,
  tone,
  submit,
  disabled,
  onClick,
  children,
}: {
  label: string;
  tone?: "primary" | "danger";
  submit?: boolean;
  disabled?: boolean;
  onClick?: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type={submit ? "submit" : "button"}
      title={label}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-xl transition-colors duration-150 disabled:cursor-default disabled:opacity-40 [&_svg]:size-4",
        tone === "primary" && "bg-sky-500 text-white hover:bg-sky-600",
        tone === "danger" && "text-neutral-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-500/10",
        !tone && "text-foreground/70 hover:bg-surface-secondary",
      )}
    >
      {children}
    </button>
  );
}

function when(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("es-AR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function NameField({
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
      autoFocus
      value={value}
      onChange={(event) => onChange(event.target.value.toLowerCase().replace(/[^a-z0-9-_]/g, ""))}
      maxLength={40}
      placeholder={placeholder}
      aria-label={placeholder}
      className="h-10 w-44 rounded-xl border bg-transparent px-3 text-sm outline-none select-text focus:border-foreground/40"
    />
  );
}

function Confirm({
  open,
  onOpenChange,
  title,
  description,
  action,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  description: ReactNode;
  action: string;
  onConfirm: () => void;
}) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancelar</AlertDialogCancel>
          <AlertDialogAction onClick={onConfirm}>{action}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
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
    <Confirm
      open={ask !== null}
      onOpenChange={(next) => !next && onCancel()}
      title="¿Sobrescribir?"
      description={shown}
      action="Sobrescribir"
      onConfirm={onConfirm}
    />
  );
}
