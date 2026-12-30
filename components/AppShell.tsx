"use client";

import { useState, type ReactNode } from "react";
import { Icon } from "./Icon";
import { Sidebar } from "./Sidebar";

/**
 * A lap váza: rögzített sidebar, mobilon becsúszó menü, és a fő tartalom.
 *
 * A `key`-t szándékosan nem állítjuk az útvonalra: a `.page > *` belépő
 * animáció útvonalanként újraindul, mert a Next az egész lapot kicseréli.
 */
export function AppShell({ children }: { children: ReactNode }) {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        className="mobile-menu-btn"
        aria-label={menuOpen ? "Menü bezárása" : "Menü megnyitása"}
        aria-expanded={menuOpen}
        onClick={() => setMenuOpen((v) => !v)}
      >
        <Icon name={menuOpen ? "x" : "menu"} />
      </button>

      <div
        className={menuOpen ? "sidebar-overlay visible" : "sidebar-overlay"}
        onClick={() => setMenuOpen(false)}
        aria-hidden="true"
      />

      <Sidebar open={menuOpen} onNavigate={() => setMenuOpen(false)} />

      <main className="main">
        <span className="glow-1" aria-hidden="true" />
        {children}
      </main>
    </>
  );
}
