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
import { Badge } from "@/components/ui/badge";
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
            <DialogDescription>
              Cada perfil es una corrida del onboarding guardada en el Core. Lo que hagas en
              pantalla se guarda en el que está en uso.
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-wrap items-center gap-2 border-b px-6 py-3">
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Buscar por perfil o nombre"
              aria-label="Buscar"
              className="h-10 min-w-0 flex-1 rounded-xl border bg-transparent px-3 text-sm outline-none select-text focus:border-foreground/40"
            />
            {creating ? (
              <form onSubmit={create} className="flex items-center gap-2">
                <NameField value={created} onChange={setCreated} placeholder="nombre-del-perfil" />
                <Button type="submit" size="sm" disabled={!NAME.test(created) || busy}>
                  Crear
                </Button>
                <Button type="button" size="sm" variant="ghost" onClick={() => setCreating(false)}>
                  Cancelar
                </Button>
              </form>
            ) : (
              <Button size="sm" onClick={() => setCreating(true)}>
                Nuevo perfil
              </Button>
            )}
          </div>

          <div className="min-h-0 flex-1 overflow-auto px-2">
            {list === null ? (
              <p className="text-muted-foreground px-4 py-10 text-center text-sm">Cargando…</p>
            ) : empty ? (
              <p className="text-muted-foreground px-4 py-10 text-center text-sm">
                Todavía no hay perfiles. Creá uno con “Nuevo perfil”.
              </p>
            ) : (
              <Table>
                <TableHeader className="bg-background sticky top-0 z-10">
                  <TableRow>
                    <TableHead className="pl-4">Perfil</TableHead>
                    <TableHead>Nombre</TableHead>
                    <TableHead>Preguntas</TableHead>
                    <TableHead>Tarjetas</TableHead>
                    <TableHead>Resultado</TableHead>
                    <TableHead>Creado</TableHead>
                    <TableHead className="pr-4 text-right">Acciones</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {list.unnamed ? (
                    <TableRow className="bg-surface-secondary/60">
                      <TableCell className="pl-4">
                        <div className="flex items-center gap-2">
                          <span className="text-muted-foreground italic">Sin nombre</span>
                          <Badge>En uso</Badge>
                        </div>
                      </TableCell>
                      <Progress progress={list.unnamed.progress} />
                      <TableCell className="text-muted-foreground">—</TableCell>
                      <TableCell className="pr-4 text-right">
                        {naming ? (
                          <form onSubmit={name} className="flex items-center justify-end gap-2">
                            <NameField value={named} onChange={setNamed} placeholder="nombre" />
                            <Button type="submit" size="sm" disabled={!NAME.test(named) || busy}>
                              Guardar
                            </Button>
                          </form>
                        ) : (
                          <Button size="sm" variant="secondary" onClick={() => setNaming(true)}>
                            Guardar como perfil
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  ) : null}
                  {shown.map((profile) => (
                    <TableRow
                      key={profile.name}
                      className={cn(profile.active && "bg-surface-secondary/60")}
                    >
                      <TableCell className="pl-4">
                        <div className="flex items-center gap-2">
                          <span className="font-medium">{profile.name}</span>
                          {profile.active ? <Badge>En uso</Badge> : null}
                        </div>
                      </TableCell>
                      <Progress progress={profile.progress} />
                      <TableCell className="text-muted-foreground whitespace-nowrap">
                        {when(profile.created)}
                      </TableCell>
                      <TableCell className="pr-4">
                        <div className="flex items-center justify-end gap-1">
                          {profile.active ? null : (
                            <Button
                              size="sm"
                              disabled={busy}
                              onClick={() =>
                                void act(
                                  () => switchProfile(profile.name),
                                  true,
                                  "No se pudo usar ese perfil.",
                                )
                              }
                            >
                              Usar
                            </Button>
                          )}
                          <Button
                            size="sm"
                            variant="ghost"
                            disabled={busy}
                            onClick={() => setDeleting(profile.name)}
                          >
                            Borrar
                          </Button>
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
              {failed ?? "Empezar sin perfil es lo mismo que borrar los datos del sitio."}
            </p>
            <Button
              size="sm"
              variant="secondary"
              disabled={busy}
              onClick={() => void act(leaveRun, true, "No se pudo salir del perfil.")}
            >
              Empezar sin perfil
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Confirm
        open={deleting !== null}
        onOpenChange={(next) => !next && setDeleting(null)}
        title={`¿Borrar el perfil “${deleting ?? ""}”?`}
        description="Se borra el nombre. La corrida sigue guardada en el Core, pero ya no aparece acá."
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
            <div className="bg-foreground h-full rounded-full" style={{ width: `${share * 100}%` }} />
          </div>
          <span className="text-muted-foreground tabular-nums">
            {progress.answered}/{progress.of}
          </span>
        </div>
      </TableCell>
      <TableCell>
        {progress.measure === "done" ? (
          <Badge variant="secondary">Terminadas</Badge>
        ) : progress.measure === "in_progress" ? (
          <Badge variant="outline">A medias</Badge>
        ) : (
          <span className="text-muted-foreground">Sin empezar</span>
        )}
      </TableCell>
      <TableCell>
        {progress.measure === "done" ? "Sí" : <span className="text-muted-foreground">—</span>}
      </TableCell>
    </>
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
