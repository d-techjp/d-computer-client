"use client";

import { useMemo, useState } from "react";

import { ChevronDownIcon, SearchIcon } from "@/components/ui/icons";
import { useI18n } from "@/i18n/i18n-provider";
import { cn } from "@/lib/utils/cn";

import { FilterOption } from "./filter-controls";

const PREVIEW_COUNT = 6;

export type FacetOption = {
  /** What is toggled in the query: a brand slug or an attribute value id. */
  value: string;
  label: string;
  count: number;
};

/**
 * The options of one refinement group. A long group shows its first few
 * options plus whatever is ticked, behind a "show more" toggle; local state
 * only controls search and disclosure, never what is filtered.
 */
export function FacetOptionList({
  options,
  selected,
  onToggle,
  searchPlaceholder,
}: {
  options: FacetOption[];
  selected: string[];
  onToggle: (value: string) => void;
  /** Adds a search box to a long group. */
  searchPlaceholder?: string;
}) {
  const { t } = useI18n();
  const [search, setSearch] = useState("");
  const [expanded, setExpanded] = useState(false);

  const canExpand = options.length > PREVIEW_COUNT;
  const term = canExpand && searchPlaceholder ? search.trim().toLocaleLowerCase() : "";

  const visible = useMemo(() => {
    if (term) return options.filter((option) => option.label.toLocaleLowerCase().includes(term));
    if (expanded || !canExpand) return options;

    // Collapsed: the preview, plus ticked options that would otherwise be hidden.
    return options.filter(
      (option, index) => index < PREVIEW_COUNT || selected.includes(option.value),
    );
  }, [canExpand, expanded, options, selected, term]);

  return (
    <div className="flex flex-col gap-3">
      {canExpand && searchPlaceholder ? (
        <label className="flex h-9 items-center gap-2 rounded-md border border-line bg-surface px-2.5 transition-colors focus-within:border-accent">
          <SearchIcon className="size-3.5 flex-none text-ink-faint" />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={searchPlaceholder}
            aria-label={searchPlaceholder}
            className="min-w-0 flex-1 bg-transparent text-[12.5px] text-ink outline-none placeholder:text-ink-faint"
          />
        </label>
      ) : null}

      <div
        className={cn(
          "flex flex-col gap-2.5",
          (expanded || term) && "max-h-52 overflow-y-auto overscroll-contain pr-1",
        )}
      >
        {visible.length > 0 ? (
          visible.map((option) => (
            <FilterOption
              key={option.value}
              label={option.label}
              count={option.count}
              checked={selected.includes(option.value)}
              onChange={() => onToggle(option.value)}
            />
          ))
        ) : (
          <p className="py-2 text-[12.5px] text-ink-faint">{t.filterOptionEmpty}</p>
        )}
      </div>

      {canExpand && !term ? (
        <button
          type="button"
          onClick={() => setExpanded((current) => !current)}
          className="flex w-fit cursor-pointer items-center gap-1.5 text-[12.5px] font-semibold text-accent transition-colors hover:text-accent/80"
        >
          {expanded
            ? t.filterShowLess
            : t.filterShowMore.replace("{count}", String(options.length - visible.length))}
          <ChevronDownIcon
            className={cn("size-3.5 transition-transform duration-200", expanded && "rotate-180")}
          />
        </button>
      ) : null}
    </div>
  );
}
