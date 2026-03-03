import { useState, useEffect, useCallback } from "react";

type Theme = "light" | "dark";
type Accent = "ambre" | "bleu" | "sauge";

const ACCENT_CLASSES: Record<Accent, string | null> = {
  ambre: null,
  bleu: "theme-bleu",
  sauge: "theme-sauge",
};

function getInitialTheme(): Theme {
  if (typeof window === "undefined") return "light";
  const stored = localStorage.getItem("theme");
  if (stored === "dark" || stored === "light") return stored;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function getInitialAccent(): Accent {
  if (typeof window === "undefined") return "ambre";
  const stored = localStorage.getItem("accent");
  if (stored === "bleu" || stored === "sauge") return stored;
  return "ambre";
}

export function useTheme() {
  const [theme, setThemeState] = useState<Theme>(getInitialTheme);
  const [accent, setAccentState] = useState<Accent>(getInitialAccent);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === "dark") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
    localStorage.setItem("theme", theme);
  }, [theme]);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove("theme-bleu", "theme-sauge");
    const cls = ACCENT_CLASSES[accent];
    if (cls) root.classList.add(cls);
    localStorage.setItem("accent", accent);
  }, [accent]);

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => (prev === "light" ? "dark" : "light"));
  }, []);

  const setAccent = useCallback((value: Accent) => {
    setAccentState(value);
  }, []);

  return { theme, toggleTheme, accent, setAccent };
}
