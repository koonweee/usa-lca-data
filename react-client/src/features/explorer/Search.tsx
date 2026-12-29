import { useState, useRef, useMemo, useEffect } from "react";
import {
  ArrowRight,
  BriefcaseBusiness,
  MapPin,
  Search as Magnifier,
  X,
} from "lucide-react";
import {
  type Filing,
  type Filters,
  queryRows,
  frequencies,
  states,
  normalize,
} from "./model";
import Logo from "./Logo";

type Field = "q" | "where";
type Draft = Pick<Filters, Field>;
export default function Search({
  records,
  filters,
  draft,
  onDraft,
  submit,
}: {
  records: Filing[];
  filters: Filters;
  draft: Draft;
  onDraft: (patch: Partial<Draft>) => void;
  submit: (values: Draft) => void;
}) {
  const [active, setActive] = useState<Field | null>(null);
  const [cursor, setCursor] = useState(-1);
  const form = useRef<HTMLFormElement>(null);
  const suggestions = useMemo(() => {
    if (!active) return [];
    const term = normalize(draft[active]);
    if (!term && active === "q") return [];
    const rows = queryRows(records, {
      ...filters,
      ...draft,
      [active]: "",
      company: "",
    });
    function suggest(field: "job" | "name" | "place" | "state", max: number) {
      return frequencies(rows, field)
        .map(({ value }) => ({
          field,
          value: field === "state" ? states[value] : value,
        }))
        .filter((item) => item.value && normalize(item.value).includes(term))
        .sort(
          (a, b) =>
            Number(normalize(b.value).startsWith(term)) -
            Number(normalize(a.value).startsWith(term)),
        )
        .slice(0, max);
    }
    return active === "where"
      ? [...(term ? suggest("state", 2) : []), ...suggest("place", 5)]
      : [...suggest("name", 3), ...suggest("job", 3)];
  }, [records, filters, draft, active]);
  useEffect(() => {
    if (!active || cursor < 0) return;
    const list = document.getElementById(active + "List");
    const option = document.getElementById(active + "List" + cursor);
    if (list && option) {
      const top = option.offsetTop;
      const bottom = top + option.offsetHeight;
      if (top < list.scrollTop) list.scrollTop = top;
      if (bottom > list.scrollTop + list.clientHeight)
        list.scrollTop = bottom - list.clientHeight;
    }
  }, [active, cursor]);
  function apply(patch: Partial<Draft> = {}) {
    const values = { ...draft, ...patch };
    setActive(null);
    setCursor(-1);
    if (
      document.activeElement instanceof HTMLElement &&
      form.current?.contains(document.activeElement)
    )
      document.activeElement.blur();
    submit({ q: values.q.trim(), where: values.where.trim() });
  }
  function field(key: Field) {
    const isPlace = key === "where",
      open = active === key && suggestions.length > 0;
    const id = key + "List";
    return (
      <div
        className="field"
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) {
            setActive(null);
            setCursor(-1);
          }
        }}
      >
        {isPlace ? (
          <MapPin size={21} aria-hidden />
        ) : (
          <Magnifier size={21} aria-hidden />
        )}
        <input
          id={key}
          role="combobox"
          autoComplete="off"
          maxLength={isPlace ? 80 : 150}
          aria-label={
            isPlace
              ? "Worksite city or state"
              : "Company, job title or case number"
          }
          placeholder={isPlace ? "City or state" : "Company or job title"}
          aria-autocomplete="list"
          aria-controls={id}
          aria-expanded={open}
          aria-activedescendant={open && cursor >= 0 ? id + cursor : undefined}
          value={draft[key]}
          onFocus={() => {
            setActive(key);
            setCursor(-1);
          }}
          onClick={() => setActive(key)}
          onChange={(e) => {
            setActive(key);
            setCursor(-1);
            onDraft({ [key]: e.target.value });
          }}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return;
            if (e.key === "Escape" || e.key === "Tab") {
              setActive(null);
              setCursor(-1);
              return;
            }
            if (!open) return;
            if (e.key === "ArrowDown" || e.key === "ArrowUp") {
              e.preventDefault();
              setCursor(
                (i) =>
                  (i +
                    (e.key === "ArrowDown" ? 1 : i === -1 ? 0 : -1) +
                    suggestions.length) %
                  suggestions.length,
              );
            }
            if (e.key === "Enter" && suggestions[cursor]) {
              e.preventDefault();
              apply({ [key]: suggestions[cursor].value });
            }
          }}
        />
        {draft[key] && (
          <button
            type="button"
            data-clear={key}
            aria-label={isPlace ? "Clear location" : "Clear search text"}
            onClick={() => {
              if (filters[key]) apply({ [key]: "" });
              else onDraft({ [key]: "" });
              setCursor(-1);
              document.getElementById(key)?.focus();
            }}
          >
            <X size={18} />
          </button>
        )}
        <div id={id} className="suggest" role="listbox" hidden={!open}>
          {open &&
            suggestions.map(({ field, value }, i) => (
              <button
                key={field + value}
                type="button"
                role="option"
                tabIndex={-1}
                id={id + i}
                aria-selected={cursor === i}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => apply({ [key]: value })}
              >
                {field === "name" ? (
                  <Logo
                    suggestion
                    logoKey={
                      records.find((r) => r.name === value)?.organization
                        ?.logoKey
                    }
                    name={value}
                  />
                ) : field === "job" ? (
                  <BriefcaseBusiness size={18} />
                ) : (
                  <MapPin size={18} />
                )}
                <span>{value}</span>
              </button>
            ))}
        </div>
      </div>
    );
  }
  return (
    <section className="hero">
      <div className="wrap">
        <div className="intro">
          <div className="searchHeading">
            <div className="panorama" aria-hidden="true" />
            <h1>
              Find <em>H-1B1</em> employers
            </h1>
          </div>
          <p>
            Search U.S. labor condition applications filed for Singaporeans.
          </p>
        </div>
        <form
          ref={form}
          id="search"
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            apply();
          }}
        >
          {field("q")}
          <span className="divider" />
          {field("where")}
          <button className="searchAction" type="submit">
            Search
            <ArrowRight size={18} strokeWidth={1.7} />
          </button>
        </form>
      </div>
    </section>
  );
}
