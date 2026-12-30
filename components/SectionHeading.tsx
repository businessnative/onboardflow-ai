import type { ReactNode } from "react";
import { Icon } from "./Icon";

export function SectionHeading({ icon, children }: { icon: string; children: ReactNode }) {
  return (
    <h3 className="section-heading">
      <Icon name={icon} />
      {children}
    </h3>
  );
}
