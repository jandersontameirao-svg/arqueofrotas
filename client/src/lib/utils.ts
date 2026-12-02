import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Formata uma data de calendário (sem hora relevante — ex.: validade de CNH,
 * data de sinistro) em pt-BR. Essas datas são gravadas como meia-noite UTC;
 * exibi-las no fuso local "voltaria" um dia. Por isso formatamos em UTC, para
 * mostrar exatamente o dia escolhido pelo usuário.
 */
export function formatCalendarDate(
  date: string | Date | null | undefined
): string {
  if (!date) return "-";
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleDateString("pt-BR", { timeZone: "UTC" });
}
