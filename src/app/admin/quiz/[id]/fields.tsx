"use client";
// Petits éléments de formulaire de l'éditeur.
import type { ReactNode } from "react";

export const INPUT = "w-full min-w-0 rounded-xl bg-white/10 px-4 py-3 text-white placeholder:text-white/40 [&>option]:text-black";

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex min-w-0 flex-col gap-1">
      <span className="text-xgrey text-sm font-semibold">{label}</span>
      {children}
    </label>
  );
}

export function IconButton({ label, onClick, disabled, children }: { label: string; onClick: () => void; disabled?: boolean; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      className="h-10 w-10 shrink-0 rounded-full bg-white/10 font-bold disabled:opacity-25"
    >
      {children}
    </button>
  );
}

/** Champ nombre entier : on peut le vider pendant la saisie. */
export function NumberInput({ value, onChange, max, className = INPUT }: { value: number; onChange: (n: number) => void; max: number; className?: string }) {
  return (
    <input
      type="text"
      inputMode="numeric"
      className={className}
      value={value || ""}
      placeholder="0"
      onChange={(e) => onChange(Math.min(max, Number(e.target.value.replace(/\D/g, "").slice(0, 9))))}
    />
  );
}

/** Déplace un élément d'un cran dans la liste (sur place). */
export function move<T>(arr: T[], i: number, by: -1 | 1) {
  const j = i + by;
  if (j < 0 || j >= arr.length) return;
  [arr[i], arr[j]] = [arr[j], arr[i]];
}
