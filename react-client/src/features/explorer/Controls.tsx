import { useState } from "react";
import * as Menu from "@radix-ui/react-dropdown-menu";
import {
  Check,
  ChevronDown,
  Download,
  SlidersHorizontal,
  X,
} from "lucide-react";
import {
  choices,
  sorts,
  num,
  defaults,
  csvText,
  type Result,
  type Filters,
  type FilterKey,
} from "./model";

type Change = (values: Partial<Filters>) => void;
function download(results: Result[], view: string) {
  const blob = new Blob(["\uFEFF", csvText(results, view === "employers")], {
    type: "text/csv;charset=utf-8",
  });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = "h1b1-singapore-" + view + ".csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 3000);
}
export default function Controls({
  filters,
  years,
  results,
  total = results.length,
  change,
}: {
  filters: Filters;
  years: string[];
  results: Result[];
  total?: number;
  change: Change;
}) {
  const [expanded, setExpanded] = useState(false);
  const [menu, setMenu] = useState<string | null>(null);
  const options = choices(years);
  const keys = Object.keys(options) as FilterKey[];
  const count = keys.filter((k) => filters[k]).length;
  const tags = (["q", "where", "company"] as const).filter((k) => filters[k]);
  const label =
    "Download all " +
    num(total) +
    " matching " +
    (total === 1 ? filters.view.slice(0, -1) : filters.view) +
    " as CSV across all pages";
  function picker(key: FilterKey | "order") {
    const sort = key === "order";
    const {
      label,
      reset,
      options: values,
    } = sort ? { label: "Sort by", reset: "", options: sorts } : options[key];
    const value = filters[key];
    if (key === "year" && value && !values[value]) values[value] = "FY" + value;
    const entries = Object.entries(values).filter(
      ([k]) => k !== "count" || filters.view === "employers",
    );
    if (key === "year") entries.reverse();
    if (reset) entries.unshift(["", reset]);
    return (
      <Menu.Root
        key={key}
        modal={false}
        open={menu === key}
        onOpenChange={(next) => setMenu(next ? key : null)}
      >
        <Menu.Trigger
          className={"select " + (sort ? "sort" : value ? "selected" : "")}
          data-filter={key}
          // Wait for a completed tap so a swipe over a filter can scroll.
          onPointerDown={(e) => {
            if (e.pointerType === "touch") e.preventDefault();
          }}
          onPointerUp={(e) => {
            if (e.pointerType === "touch" && e.isPrimary)
              setMenu(menu === key ? null : key);
          }}
          aria-label={label + (value ? ", " + (values[value] || value) : "")}
        >
          <span>{values[value] || label}</span>
          <ChevronDown size={15} />
        </Menu.Trigger>
        <Menu.Portal>
          <Menu.Content
            className="picker"
            aria-label={label}
            sideOffset={5}
            align={sort ? "end" : "start"}
            collisionPadding={12}
          >
            <Menu.RadioGroup
              value={value}
              onValueChange={(v) => change({ [key]: v })}
            >
              {entries.map(([k, text]) => (
                <Menu.RadioItem value={k} key={k} textValue={text}>
                  <span>{text}</span>
                  <Check size={16} />
                </Menu.RadioItem>
              ))}
            </Menu.RadioGroup>
          </Menu.Content>
        </Menu.Portal>
      </Menu.Root>
    );
  }
  return (
    <>
      <div className={"controls" + (expanded ? " expanded" : "")}>
        <button
          className="select"
          id="filtersToggle"
          aria-expanded={expanded}
          onClick={() => setExpanded(!expanded)}
        >
          <SlidersHorizontal size={16} /> Filters
          {count > 0 ? " (" + count + ")" : ""}
        </button>
        <div className="filters">{keys.map(picker)}</div>
        <div className="actions">
          {picker("order")}
          <button
            className="icon export"
            aria-label={label}
            title={label}
            disabled={!results.length}
            onClick={() => download(results, filters.view)}
          >
            <Download size={18} />
          </button>
        </div>
      </div>
      {!!(tags.length || count) && (
        <div className="tags">
          {tags.map((k) => (
            <button key={k} onClick={() => change({ [k]: "" })}>
              {filters[k]}
              <X size={15} />
            </button>
          ))}
          <button
            className="link"
            onClick={() =>
              change({ ...defaults, view: filters.view, order: filters.order })
            }
          >
            Clear all
          </button>
        </div>
      )}
    </>
  );
}
