"use client";
// Applique l'ambiance du quiz à toute la page (voir globals.css). Next garde les
// pages quittées en mémoire : le nettoyage remet le site comme avant.
import { useLayoutEffect } from "react";
import type { ThemeId } from "@/lib/themes";

export function useTheme(theme: ThemeId | undefined, tv = false) {
  useLayoutEffect(() => {
    const d = document.documentElement.dataset;
    if (theme) d.theme = theme;
    if (tv) d.tv = "1";
    return () => {
      delete d.theme;
      delete d.tv;
    };
  }, [theme, tv]);
}
