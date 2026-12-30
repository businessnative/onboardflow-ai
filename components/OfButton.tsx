import type { ButtonHTMLAttributes, ReactNode } from "react";

/**
 * Az alkalmazás egyetlen gombja. Két változata van (elsődleges és másodlagos),
 * kicsi méretben is. A `dot` egy figyelemfelhívó pontot tesz a felirat elé.
 */
export function OfButton({
  variant = "primary",
  small = false,
  dot = false,
  icon,
  label,
  className,
  ...rest
}: {
  variant?: "primary" | "secondary";
  small?: boolean;
  dot?: boolean;
  icon?: ReactNode;
  label: string;
  className?: string;
} & ButtonHTMLAttributes<HTMLButtonElement>) {
  const cls = ["of-btn"];
  if (variant === "secondary") cls.push("secondary");
  if (small) cls.push("small");
  if (className) cls.push(className);

  return (
    <button type="button" className={cls.join(" ")} {...rest}>
      {dot ? <span className="of-btn-dot" aria-hidden="true" /> : null}
      {icon}
      <span>{label}</span>
    </button>
  );
}
