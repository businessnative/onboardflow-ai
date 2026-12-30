/**
 * A bal oldali navigáció szerkezete.
 *
 * Négy önálló perszóna van (HR, vezető, új munkatárs, látogató), amelyeknek
 * külön linkelhetőnek kell lenniük, ezért valódi útvonalak vannak.
 */

export type NavItem = {
  href: string;
  label: string;
  icon: string;
};

export type NavSection = {
  title: string;
  items: NavItem[];
};

export const NAV: NavSection[] = [
  {
    title: "Bemutató",
    items: [
      { href: "/", label: "Áttekintés", icon: "home" },
      { href: "/demo", label: "Interaktív demó", icon: "play-circle" },
    ],
  },
  {
    title: "HR",
    items: [
      { href: "/hr", label: "HR irányítópult", icon: "layout-dashboard" },
      { href: "/onboarding/new", label: "Új munkatárs felvétele", icon: "user-plus" },
      { href: "/hr/templates", label: "Szerep sablonok", icon: "layers" },
      { href: "/hr/policies", label: "Szabályzatok", icon: "book-open" },
      { href: "/hr/offboarding", label: "Kilépés", icon: "log-out" },
      { href: "/hr/audit", label: "Napló", icon: "scroll-text" },
    ],
  },
  {
    title: "Vezető",
    items: [
      { href: "/manager", label: "Vezetői irányítópult", icon: "users" },
    ],
  },
  {
    title: "Új munkatárs",
    items: [
      { href: "/new-hire", label: "Munkatársi portál", icon: "compass" },
    ],
  },
];

/** Lapos lista a breadcrumbhoz és az aktív elem kikereséséhez. */
export const NAV_FLAT: NavItem[] = NAV.flatMap((s) => s.items);
