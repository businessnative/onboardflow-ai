import { icons, type LucideProps } from "lucide-react";

/**
 * Aliases for lucide icon names that were renamed in newer lucide-react
 * versions. Keeps the original `data-lucide` names working.
 */
const ALIASES: Record<string, string> = {
  "alert-octagon": "octagon-alert",
  "bar-chart-3": "chart-column",
  "code-2": "code-xml",
  "help-circle": "circle-help",
  home: "house",
  "play-circle": "circle-play",
};

function toPascal(name: string): string {
  return name
    .split("-")
    .map((s) => (s.length ? s[0].toUpperCase() + s.slice(1) : s))
    .join("");
}

/**
 * Renders a Lucide icon by its kebab-case name (same names as the original
 * `data-lucide="..."` attributes). Unknown names fall back to a neutral circle.
 */
export function Icon({ name, ...props }: { name: string } & LucideProps) {
  const resolved = ALIASES[name] ?? name;
  const key = toPascal(resolved) as keyof typeof icons;
  const LucideIcon = icons[key] ?? icons.Circle;
  return <LucideIcon {...props} />;
}
