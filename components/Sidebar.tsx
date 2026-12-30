"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "./Icon";
import { ThemeToggle } from "./ThemeToggle";
import { Wordmark } from "./Wordmark";
import { BRAND } from "@/content/brand";
import { NAV } from "@/content/nav";

/**
 * A gyökér csak akkor aktív, ha pontosan azon állunk — különben minden
 * útvonalon világítana. A többinél előtag-egyezés kell, hogy a
 * /manager/[runId] is a „Vezetői irányítópult" alatt jelöljön.
 */
function isActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function Sidebar({ open, onNavigate }: { open: boolean; onNavigate: () => void }) {
  const pathname = usePathname();

  return (
    <nav className={open ? "sidebar open" : "sidebar"} aria-label="Fő navigáció">
      <div className="sidebar-logo">
        <Wordmark />
        <span className="sidebar-logo-tagline">{BRAND.product}</span>
      </div>

      <div className="sidebar-nav">
        {NAV.map((group) => (
          <div key={group.title}>
            <div className="sidebar-section">{group.title}</div>
            {group.items.map((item) => {
              const active = isActive(pathname, item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={active ? "nav-item active" : "nav-item"}
                  aria-current={active ? "page" : undefined}
                  onClick={onNavigate}
                >
                  <Icon name={item.icon} /> {item.label}
                </Link>
              );
            })}
          </div>
        ))}
      </div>

      <ThemeToggle />

      <div className="sidebar-footer">
        {BRAND.footerLine}
      </div>
    </nav>
  );
}
