import type { ReactNode } from "react";
import { I } from "@/mockup/ui";

/** Mimo kariet, aby ich animácie neposúvali pevnú spodnú akciu. */
export function ActionBar({ icon, label, onClick, pending, children, secondary }: {
  icon: string;
  label: string;
  onClick: () => void;
  pending?: boolean;
  children?: ReactNode;
  secondary?: ReactNode;
}) {
  return (
    <div className="bhm action-space">
      <div className="action-bar">
        <button type="button" className="action-main" data-icon={icon} disabled={pending} aria-busy={pending} aria-label={label} onClick={onClick}>
          <I n={icon} />
          <span>{children ?? label}</span>
        </button>
        {secondary}
      </div>
    </div>
  );
}
