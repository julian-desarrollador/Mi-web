import {
  getTaskSortDate,
  normalizeSolicitudTask,
  type SolicitudTask,
} from "@/app/admin92/contabilidad/lib/cuotaOperativa";
import { getMonthKeySafe, shiftMonth } from "@/app/admin92/contabilidad/lib/utils";

/** Cuota mínima para copiar o recibir un cambio. */
export type CuotaPasable = {
  id: string;
  clientName: string;
  amount: number;
  dueDate: string;
  servicio?: string;
  origen?: "manual" | "suscripcion_mp";
  chamba?: boolean;
  prioridad?: number;
  cambioPendiente?: boolean;
  solicitudTasks?: SolicitudTask[];
};

export function nextMonthKey(ym: string): string {
  return shiftMonth(ym, 1);
}

/** Mismo día en otro mes; si ese mes es más corto, el último día. */
export function dueDateInMonth(dueDate: string, targetYm: string): string {
  const day = Number(dueDate.slice(8, 10));
  const [y, m] = targetYm.split("-").map(Number);
  const last = new Date(y, m, 0).getDate();
  return `${targetYm}-${String(Math.min(day, last)).padStart(2, "0")}`;
}

function sameKey(a?: string, b?: string): boolean {
  return (a ?? "").trim().toLowerCase() === (b ?? "").trim().toLowerCase();
}

/** Cuota del mismo cliente y servicio en el mes destino. */
export function findCuotaDestino<C extends CuotaPasable>(
  cobros: C[],
  origen: CuotaPasable,
  targetYm: string,
): C | undefined {
  return cobros.find(
    (c) =>
      c.id !== origen.id &&
      getMonthKeySafe(c.dueDate) === targetYm &&
      sameKey(c.clientName, origen.clientName) &&
      sameKey(c.servicio, origen.servicio),
  );
}

/** Cuerpo para POST /api/admin/cobros: misma cuota en el mes destino, sin pago ni seguimiento. */
export function buildCuotaCopy(c: CuotaPasable, targetYm: string) {
  return {
    clientName: c.clientName,
    amount: c.amount,
    dueDate: dueDateInMonth(c.dueDate, targetYm),
    servicio: c.servicio || undefined,
    origen: c.origen === "suscripcion_mp" ? "suscripcion_mp" : "manual",
    ...(c.chamba ? { chamba: true } : {}),
  };
}

/** Tareas de cambio sin terminar de una cuota. */
export function tareasPendientes(c: CuotaPasable): SolicitudTask[] {
  return (c.solicitudTasks ?? []).filter((t) => !t.done);
}

/**
 * Reparte las tareas al mover un cambio: las pendientes elegidas se suman al destino (sin
 * repetir texto, conservando la fecha de creación) y salen del origen.
 */
export function splitTareasParaMover(
  origen: CuotaPasable,
  destino: CuotaPasable,
  elegidas: ReadonlySet<string>,
): { destinoTasks: SolicitudTask[]; origenTasks: SolicitudTask[]; movidas: number } {
  const origenTasks = origen.solicitudTasks ?? [];
  const destinoTasks = (destino.solicitudTasks ?? []).map((t) =>
    normalizeSolicitudTask(t, destino.dueDate),
  );
  const yaEnDestino = new Set(destinoTasks.map((t) => t.text.trim().toLowerCase()));
  const aMover = origenTasks.filter((t) => !t.done && elegidas.has(t.id));
  const nuevas: SolicitudTask[] = [];
  for (const t of aMover) {
    const key = t.text.trim().toLowerCase();
    if (yaEnDestino.has(key)) continue;
    yaEnDestino.add(key);
    nuevas.push({
      id: t.id,
      text: t.text,
      done: false,
      createdAt: getTaskSortDate(t, origen.dueDate),
      ...(t.fueraColaActiva ? { fueraColaActiva: true } : {}),
    });
  }
  return {
    destinoTasks: [...destinoTasks, ...nuevas],
    origenTasks: origenTasks
      .filter((t) => !(!t.done && elegidas.has(t.id)))
      .map((t) => normalizeSolicitudTask(t, origen.dueDate)),
    movidas: aMover.length,
  };
}
