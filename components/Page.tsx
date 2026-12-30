import type { ReactNode } from "react";
import { Icon } from "./Icon";

export function Page({
  icon,
  title,
  subtitle,
  children,
}: {
  icon: string;
  title: string;
  subtitle?: string;
  children: ReactNode;
}) {
  return (
    <div className="page">
      <div className="page-title">
        <div className="page-title-icon">
          <Icon name={icon} />
        </div>
        <h2>{title}</h2>
      </div>
      {subtitle ? <p className="page-subtitle">{subtitle}</p> : null}
      <div className="accent-line" />
      {children}
    </div>
  );
}
