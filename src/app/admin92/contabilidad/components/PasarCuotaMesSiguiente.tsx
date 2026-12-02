"use client";

import { useState } from "react";
import { CopyPlus, LoaderCircle } from "lucide-react";
import { cuotaBtn } from "@/app/admin92/contabilidad/lib/cuotaEstilos";
import {
  buildCuotaCopy,
  dueDateInMonth,
  findCuotaDestino,
  nextMonthKey,
  splitTareasParaMover,
  tareasPendientes,
  type CuotaPasable,
} from "@/app/admin92/contabilidad/lib/pasarMes";
import {
  formatLocalDate,
  getMonthKeySafe,
  MONTH_NAMES,
} from "@/app/admin92/contabilidad/lib/utils";

type Props = {
  cobro: CuotaPasable;
  /** Todas las cuotas, para encontrar la del mes siguiente */
  cobros: CuotaPasable[];
  onDone: () => Promise<void>;
};

async function sendJson(url: string, method: "POST" | "PATCH", body: unknown) {
  const res = await fetch(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as { error?: string })?.error || "No se pudo guardar.");
  return data as { id?: string };
}

function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}

/** Botón de la tarjeta: pasa la cuota al mismo día del mes siguiente con las tareas elegidas. */
export default function PasarCuotaMesSiguiente({ cobro, cobros, onDone }: Props) {
  const targetYm = nextMonthKey(getMonthKeySafe(cobro.dueDate));
  const mes = MONTH_NAMES[Number(targetYm.slice(5, 7)) - 1];
  const destino = findCuotaDestino(cobros, cobro, targetYm);
  const pendientes = tareasPendientes(cobro);
  const [open, setOpen] = useState(false);
  const [elegidas, setElegidas] = useState<Set<string>>(() => new Set());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [hecho, setHecho] = useState("");

  const abrir = () => {
    setElegidas(new Set(pendientes.map((t) => t.id)));
    setError("");
    setHecho("");
    setOpen(true);
  };

  const toggle = (id: string) =>
    setElegidas((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const nada = Boolean(destino) && elegidas.size === 0;

  const pegar = async () => {
    if (busy || nada) return;
    setBusy(true);
    setError("");
    let creada = false;
    try {
      let target: CuotaPasable | undefined = destino;
      if (!target) {
        const copy = buildCuotaCopy(cobro, targetYm);
        const data = await sendJson("/api/admin/cobros", "POST", copy);
        if (!data.id) throw new Error(`No se pudo crear la cuota de ${mes.toLowerCase()}.`);
        target = { ...copy, id: data.id, solicitudTasks: [] } as CuotaPasable;
        creada = true;
      }
      let movidas = 0;
      if (elegidas.size > 0) {
        const split = splitTareasParaMover(cobro, target, elegidas);
        movidas = split.movidas;
        await sendJson(`/api/admin/cobros/${target.id}`, "PATCH", {
          cambioPendiente: true,
          solicitudTasks: split.destinoTasks,
          ...(cobro.prioridad != null && target.prioridad == null
            ? { prioridad: cobro.prioridad }
            : {}),
        });
        const quedanPendientes = split.origenTasks.some((t) => !t.done);
        await sendJson(`/api/admin/cobros/${cobro.id}`, "PATCH", {
          solicitudTasks: split.origenTasks,
          ...(quedanPendientes ? {} : { cambioPendiente: false }),
        });
      }
      setHecho(
        [creada ? "Cuota copiada" : "", movidas > 0 ? plural(movidas, "tarea movida", "tareas movidas") : ""]
          .filter(Boolean)
          .join(" · ") + ` a ${mes.toLowerCase()}.`,
      );
      setOpen(false);
    } catch (err) {
      setError(
        `${err instanceof Error ? err.message : "No se pudo pasar la cuota."}${
          creada ? " La cuota ya se creó; volvé a intentar solo con las tareas." : ""
        }`,
      );
    } finally {
      await onDone();
      setBusy(false);
    }
  };

  if (destino && pendientes.length === 0) {
    return (
      <span className="text-xs font-medium text-slate-600">
        Ya está en {mes.toLowerCase()} ({formatLocalDate(destino.dueDate)})
      </span>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => (open ? setOpen(false) : abrir())}
        aria-expanded={open}
        className={open ? cuotaBtn.activeAccent : cuotaBtn.secondary}
      >
        <CopyPlus className="h-3.5 w-3.5" aria-hidden />
        Pasar a {mes}
      </button>
      {hecho && !open ? (
        <span className="text-xs font-semibold text-green-700">{hecho}</span>
      ) : null}
      {error && !open ? (
        <span className="basis-full text-xs font-semibold text-red-700">{error}</span>
      ) : null}
      {open ? (
        <div className="basis-full rounded-lg border border-slate-300 bg-slate-50 p-3">
          <p className="text-xs text-slate-700">
            {destino ? (
              <>
                La cuota ya está el{" "}
                <strong className="font-semibold text-slate-900">
                  {formatLocalDate(destino.dueDate)}
                </strong>
                : solo se mueven las tareas.
              </>
            ) : (
              <>
                Se crea la cuota el{" "}
                <strong className="font-semibold text-slate-900">
                  {formatLocalDate(dueDateInMonth(cobro.dueDate, targetYm))}
                </strong>
                .
              </>
            )}
          </p>

          {pendientes.length > 0 ? (
            <div className="mt-2">
              <div className="mb-1 flex items-center justify-between gap-2">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-amber-800">
                  Tareas pendientes
                </p>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    setElegidas(
                      elegidas.size === pendientes.length
                        ? new Set()
                        : new Set(pendientes.map((t) => t.id)),
                    )
                  }
                  className="text-[11px] font-semibold text-[#4a7fb8] cursor-pointer"
                >
                  {elegidas.size === pendientes.length ? "Ninguna" : "Todas"}
                </button>
              </div>
              <ul className="space-y-1">
                {pendientes.map((t) => (
                  <li key={t.id}>
                    <label className="flex cursor-pointer items-start gap-2 rounded-md px-1.5 py-1 text-sm text-slate-900 hover:bg-white">
                      <input
                        type="checkbox"
                        checked={elegidas.has(t.id)}
                        disabled={busy}
                        onChange={() => toggle(t.id)}
                        className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-amber-600"
                      />
                      <span className="min-w-0 flex-1">{t.text}</span>
                    </label>
                  </li>
                ))}
              </ul>
              <p className="mt-1 text-xs text-slate-600">
                Las que no marques quedan en esta cuota.
              </p>
            </div>
          ) : (
            <p className="mt-2 text-xs text-slate-600">No tiene tareas pendientes.</p>
          )}

          {error ? <p className="mt-2 text-xs font-semibold text-red-700">{error}</p> : null}

          <div className="mt-3 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setOpen(false)}
              disabled={busy}
              className={cuotaBtn.secondary}
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={() => void pegar()}
              disabled={busy || nada}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#3b6a9c] bg-[#3b6a9c] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#2f5680] disabled:cursor-not-allowed disabled:border-slate-300 disabled:bg-slate-200 disabled:text-slate-600"
            >
              {busy ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : null}
              {busy ? "Pegando…" : `Pegar en ${mes.toLowerCase()}`}
            </button>
          </div>
        </div>
      ) : null}
    </>
  );
}
