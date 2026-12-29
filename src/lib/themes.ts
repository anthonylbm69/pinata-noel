// Ambiances d'un quiz : couleurs de fond (globals.css, html[data-theme]) et mot de la fin.
export const THEMES = {
  noel: { name: "Noël", icon: "🎄", end: "Joyeux Noël ! 🎄" },
  nouvelan: { name: "Nouvel An", icon: "🎆", end: "Bonne année ! 🥂" },
  anniversaire: { name: "Anniversaire", icon: "🎂", end: "Joyeux anniversaire ! 🎂" },
  soiree: { name: "Soirée", icon: "🎉", end: "Merci d'avoir joué ! 🎉" },
} as const;

export type ThemeId = keyof typeof THEMES;

export const themeId = (v: unknown): ThemeId => (typeof v === "string" && Object.hasOwn(THEMES, v) ? (v as ThemeId) : "noel");

/** Thème proposé pour un nouveau quiz, selon la date. */
export function seasonTheme(now = new Date()): ThemeId {
  const d = (now.getMonth() + 1) * 100 + now.getDate();
  if (d >= 1201 && d <= 1225) return "noel";
  if (d >= 1226 || d <= 115) return "nouvelan";
  return "soiree";
}
