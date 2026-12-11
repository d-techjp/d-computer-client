import type { ReactNode } from "react";

import { CheckIcon } from "@/components/ui/icons";
import { cn } from "@/lib/utils/cn";

/** One titled block of the filter sidebar. */
export function FilterGroup({
  title,
  first = false,
  children,
}: {
  title: string;
  first?: boolean;
  children: ReactNode;
}) {
  return (
    <fieldset className={cn("border-line-soft pt-4", !first && "mt-4 border-t")}>
      <legend className="sr-only">{title}</legend>
      <p className="mb-3 text-[13px] font-bold" aria-hidden>
        {title}
      </p>
      <div className="flex flex-col gap-2.5">{children}</div>
    </fieldset>
  );
}

/**
 * A checkbox row. `count` is how many products ticking it would show; an
 * option that would show none stays visible only while it is ticked, and is
 * dimmed so it does not read as a useful choice.
 */
export function FilterOption({
  label,
  count,
  checked,
  onChange,
}: {
  label: string;
  count?: number;
  checked: boolean;
  onChange: () => void;
}) {
  return (
    <label className="group flex cursor-pointer items-center gap-2.5 text-[13px] select-none">
      <input type="checkbox" checked={checked} onChange={onChange} className="peer sr-only" />
      <span
        className="flex size-[17px] flex-none items-center justify-center rounded-[5px] border-[1.5px] border-line-strong text-transparent transition-colors peer-checked:border-accent peer-checked:bg-accent peer-checked:text-white peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent group-hover:border-accent"
        aria-hidden
      >
        <CheckIcon width={11} height={11} />
      </span>
      <span
        className={cn("min-w-0 flex-1", checked && "font-semibold", count === 0 && "text-ink-faint")}
      >
        {label}
      </span>
      {count !== undefined ? (
        <span className="flex-none text-[12px] text-ink-faint tabular-nums">({count})</span>
      ) : null}
    </label>
  );
}
