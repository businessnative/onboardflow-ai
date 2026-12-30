import type { ReactNode } from "react";
import { Icon } from "./Icon";

export type AccentColor = "violet" | "sky" | "mint" | "coral" | "rose";

export function CardGrid({ children }: { children: ReactNode }) {
  return <div className="card-grid">{children}</div>;
}

export function Card({
  icon,
  color = "violet",
  tag,
  tagColor,
  title,
  active = false,
  onClick,
  children,
}: {
  icon: string;
  color?: AccentColor;
  tag?: string;
  tagColor?: AccentColor;
  title: string;
  active?: boolean;
  onClick?: () => void;
  children?: ReactNode;
}) {
  const classes = ["card"];
  if (color !== "violet") classes.push(`card-${color}`);
  if (onClick) classes.push("funnel-card");
  if (active) classes.push("active");

  return (
    <div
      className={classes.join(" ")}
      onClick={onClick}
      role={onClick ? "button" : undefined}
      tabIndex={onClick ? 0 : undefined}
      aria-pressed={onClick ? active : undefined}
      onKeyDown={
        onClick
          ? (e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onClick();
              }
            }
          : undefined
      }
    >
      <div className="card-icon">
        <Icon name={icon} />
      </div>
      {tag ? <span className={`card-tag tag-${tagColor ?? color}`}>{tag}</span> : null}
      <h3>{title}</h3>
      {children}
    </div>
  );
}

export type CardLinkItem = {
  href: string;
  label: string;
  kind?: "live" | "local";
  note?: string;
};

export function CardLinks({ items, stacked = false }: { items: CardLinkItem[]; stacked?: boolean }) {
  return (
    <div
      className="card-links"
      style={stacked ? { flexDirection: "column", alignItems: "flex-start", gap: "6px" } : undefined}
    >
      {items.map((l) => (
        <a
          key={l.href + l.label}
          href={l.href}
          target="_blank"
          rel="noopener noreferrer"
          className={l.kind === "local" ? "link-local" : "link-live"}
        >
          <Icon name="external-link" /> {l.label}
          {l.note ? <em style={{ color: "var(--color-foreground-dim)", fontSize: "0.78rem" }}>{l.note}</em> : null}
        </a>
      ))}
    </div>
  );
}
