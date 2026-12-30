"use client";

import { useEffect, useState } from "react";
import { Icon } from "./Icon";

type Theme = "dark" | "light";

export function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>("dark");

  useEffect(() => {
    const current =
      (document.documentElement.getAttribute("data-theme") as Theme) || "dark";
    setTheme(current);
  }, []);

  const apply = (t: Theme) => {
    document.documentElement.setAttribute("data-theme", t);
    try {
      localStorage.setItem("of-theme", t);
    } catch {
      /* ignore */
    }
    setTheme(t);
  };

  return (
    <div className="theme-toggle" role="group" aria-label="Téma váltása">
      <button
        type="button"
        className={theme === "light" ? "active" : ""}
        aria-pressed={theme === "light"}
        onClick={() => apply("light")}
      >
        <Icon name="sun" /> Világos
      </button>
      <button
        type="button"
        className={theme === "dark" ? "active" : ""}
        aria-pressed={theme === "dark"}
        onClick={() => apply("dark")}
      >
        <Icon name="moon" /> Sötét
      </button>
    </div>
  );
}
