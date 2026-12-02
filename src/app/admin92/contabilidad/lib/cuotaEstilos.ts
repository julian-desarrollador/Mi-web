/** Estado visual de una cuota en panel y calendario */
export type CuotaEstado = "pendiente" | "recordada" | "pagada";

export function getCuotaEstado(c: {
  paid: boolean;
  recordatorioEnviado?: boolean;
}): CuotaEstado {
  if (c.paid) return "pagada";
  if (c.recordatorioEnviado) return "recordada";
  return "pendiente";
}

export const CUOTA_ESTADO_LABEL: Record<CuotaEstado, string> = {
  pendiente: "Cuota esperada",
  recordada: "Cuota recordada",
  pagada: "Cuota pagada",
};

export const cuotaEstadoStyles: Record<
  CuotaEstado,
  {
    row: string;
    rowSub: string;
    /** Tarjeta: fondo sólido y franja de estado (Dark Reader invierte mal los fondos translúcidos). */
    card: string;
    stripe: string;
    badge: string;
    amount: string;
  }
> = {
  pendiente: {
    row: "border-orange-100 bg-orange-50/30",
    rowSub: "border-orange-100 bg-orange-50/20",
    card: "border border-slate-200 border-l-4 border-l-orange-500 bg-white shadow-sm",
    stripe: "border-l-orange-500",
    badge: "bg-orange-600 text-white",
    amount: "text-slate-900",
  },
  recordada: {
    row: "border-blue-200 bg-blue-50/40",
    rowSub: "border-blue-100 bg-blue-50/25",
    card: "border border-slate-200 border-l-4 border-l-blue-500 bg-white shadow-sm",
    stripe: "border-l-blue-500",
    badge: "bg-blue-600 text-white",
    amount: "text-slate-900",
  },
  pagada: {
    row: "border-green-200 bg-green-50/40",
    rowSub: "border-green-100 bg-green-50/25",
    card: "border border-slate-200 border-l-4 border-l-green-600 bg-white shadow-sm",
    stripe: "border-l-green-600",
    badge: "bg-green-600 text-white",
    amount: "text-slate-900",
  },
};

/** Alturas y bordes compartidos por los botones de acción de la tarjeta de cuota. */
const CUOTA_BTN_BASE =
  "inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors disabled:opacity-50";

export const cuotaBtn = {
  primary: `${CUOTA_BTN_BASE} border-green-600 bg-green-600 text-white hover:bg-green-700`,
  secondary: `${CUOTA_BTN_BASE} border-slate-300 bg-white text-slate-700 hover:bg-slate-50`,
  activeBlue: `${CUOTA_BTN_BASE} border-blue-600 bg-blue-50 text-blue-800`,
  activeAccent: `${CUOTA_BTN_BASE} border-[#4a7fb8] bg-[#e8f3fc] text-[#24507e]`,
} as const;
