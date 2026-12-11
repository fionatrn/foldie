"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { FoldedSvg } from "@/components/net/FoldedSvg";
import { FoldViewer } from "@/components/net/FoldViewer";
import { NetSvg } from "@/components/net/NetSvg";
import { appGrid, appPage, foldViewer, nextPill, scrollBody, scrollPanel, text, title } from "@/components/appStyles";
import { DrawnArrow } from "@/components/DrawnArrow";
import { SiteHeader } from "@/components/SiteNav";
import { Steps } from "@/components/Steps";
import { TurnHint } from "@/components/TurnHint";
import { ICON_LINE, smallLine } from "@/lib/line";
import { netBounds, type NetTemplate } from "@/lib/net";
import { loadDesign, type Design } from "@/lib/design";
import { editSaved, renameSaved, savedId, savedServerSnapshot, savedSnapshot, savedToTemplate, subscribeSaved } from "@/lib/finish";
import { EXAMPLE_DESIGNS, NAME_MAX, TEMPLATES } from "@/lib/templates";

/* eslint-disable @next/next/no-img-element -- static SVG icon */

/** Tile grounds from the Figma frame, one per template. */
const TILE_BG: Record<string, string> = {
  cube: "#E7EDF3",
  "gift-box": "#FBE9EC",
  "little-house": "#F8EFCB",
  pyramid: "#E7EDF3",
  "tent-card": "#F8F4EF",
};

type Shelf = "ours" | "mine";
const SHELVES: { id: Shelf; label: string }[] = [
  { id: "ours", label: "Templates" },
  { id: "mine", label: "Your templates" },
];

function Fact({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="flex items-baseline justify-between gap-4 whitespace-nowrap border-t-[length:var(--line)] border-dashed border-ink-soft/40 py-2.5">
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

/** A tile's name; the user's own can be renamed in place with a double-click. */
function TileName({ name, onPick, onRename }: { name: string; onPick: () => void; onRename?: (to: string) => void }) {
  const [editing, setEditing] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (editing) field.current?.select();
  }, [editing]);
  const done = (keep: boolean) => {
    if (keep && field.current) onRename?.(field.current.value);
    setEditing(false);
  };
  const box = `mt-2.5 block w-full text-center break-words ${text}`;
  if (editing) {
    return (
      <input
        ref={field}
        aria-label="Template name"
        defaultValue={name}
        maxLength={NAME_MAX}
        onBlur={() => done(true)}
        onKeyDown={(e) => {
          if (e.key === "Enter") done(true);
          if (e.key === "Escape") done(false);
        }}
        style={{ outline: "none" }}
        className={`${box} rounded-[8px] border-[length:var(--line)] border-dashed border-ink-soft/45 bg-transparent px-1`}
      />
    );
  }
  return (
    <span aria-hidden className={`${box} ${onRename ? "cursor-text" : "cursor-pointer"}`} onClick={onPick} onDoubleClick={onRename && (() => setEditing(true))}>
      {name}
    </span>
  );
}

/** The template named in the address after #, as Save leaves it: the one just saved. */
const hashSnapshot = () => decodeURIComponent(window.location.hash.slice(1));
const subscribeHash = (on: () => void) => {
  window.addEventListener("hashchange", on);
  return () => window.removeEventListener("hashchange", on);
};

/** 05 Templates: the templates on two shelves, ours and the user's own; the selected one described and folded on the right. */
export function TemplatePicker() {
  const saved = useSyncExternalStore(subscribeSaved, savedSnapshot, savedServerSnapshot);
  const hash = useSyncExternalStore(subscribeHash, hashSnapshot, () => "");
  const mine = useMemo(() => saved.map(savedToTemplate), [saved]);
  const [picked, setSlug] = useState<string | null>(null);
  const [chosenShelf, setShelf] = useState<Shelf | null>(null);
  const [turned, setTurned] = useState(false);
  const router = useRouter();
  const all = [...TEMPLATES, ...mine];
  const justSaved = mine.some((t) => t.slug === hash) ? hash : null;
  const shelf = chosenShelf ?? (justSaved ? "mine" : "ours");
  const slug = picked ?? justSaved ?? TEMPLATES[0].slug;
  const selected = all.find((t) => t.slug === slug) ?? TEMPLATES[0];
  /** How a template looks: the built-in ones as examples, the user's own as they crafted them. */
  const designOf = (t: NetTemplate): Design => EXAMPLE_DESIGNS[t.slug] ?? loadDesign(t.slug, t.faces) ?? {};

  // The one just saved is in view on arrival, however far down the shelf it sits.
  const shown = useRef<string | null>(null);
  useEffect(() => {
    if (!justSaved || shown.current === justSaved) return;
    shown.current = justSaved;
    document.querySelector(`[data-slug="${CSS.escape(justSaved)}"]`)?.scrollIntoView({ block: "nearest" });
  }, [justSaved]);

  const tile = (t: NetTemplate) => {
    const on = t.slug === selected.slug;
    const b = netBounds(t);
    const line = smallLine(Math.max(b.w, b.h));
    const id = savedId(t.slug);
    return (
      <li key={t.slug} data-slug={t.slug} className="group/tile relative">
        <button
          type="button"
          aria-pressed={on}
          aria-label={t.name}
          onClick={() => setSlug(t.slug)}
          onDoubleClick={() => router.push(`/craft/${t.slug}`)}
          className="group block w-full cursor-pointer text-center"
        >
          <span
            aria-hidden
            className={`relative block aspect-square overflow-hidden rounded-[12px] border-[length:var(--line)] [container-type:inline-size] transition-colors duration-200 ease-out group-hover:border-dusk ${
              on ? "border-dusk" : "border-transparent"
            }`}
            style={{ backgroundColor: TILE_BG[t.slug] ?? "#E7EDF3" }}
          >
            <FoldedSvg
              net={t}
              design={designOf(t)}
              idPrefix={`tile-3d-${t.slug}`}
              line={line}
              className="absolute inset-[11.09%] h-[77.82%] w-[77.82%] transition-opacity duration-300 group-hover:opacity-0 group-focus-visible:opacity-0"
            />
            <NetSvg
              net={t}
              design={designOf(t)}
              idPrefix={`tile-net-${t.slug}`}
              line={line}
              className="absolute inset-[8%] h-[84%] w-[84%] opacity-0 transition-opacity duration-300 group-hover:opacity-100 group-focus-visible:opacity-100"
            />
          </span>
        </button>
        {id && (
          // As the round buttons on a net being finished: the way back into the editor with this template.
          <Link
            href="/templates/new"
            aria-label={`Edit ${t.name}`}
            data-tip="Edit"
            onClick={() => editSaved(t.slug)}
            className={`absolute right-2 top-2 grid size-[42px] place-items-center rounded-full bg-dusk transition-[background-color,opacity] duration-150 hover:bg-ink focus-visible:opacity-100 group-hover/tile:opacity-100 ${on ? "opacity-100" : "opacity-0"}`}
          >
            <svg width={27} height={27} viewBox="0 0 22 22" aria-hidden fill="none" stroke="#F8F4EF" strokeWidth={ICON_LINE} strokeLinecap="round" strokeLinejoin="round">
              <path d="M14.5 4.5l3 3L8 17l-4 1 1-4z M12.5 6.5l3 3" vectorEffect="non-scaling-stroke" />
            </svg>
          </Link>
        )}
        <TileName name={t.name} onPick={() => setSlug(t.slug)} onRename={id ? (to) => renameSaved(id, to) : undefined} />
      </li>
    );
  };

  return (
    <div className={appPage}>
      <SiteHeader tone="fold-blue">
        <Steps current={0} hrefs={[undefined, `/craft/${selected.slug}`]} />
      </SiteHeader>

      <main className={`${appGrid} lg:grid-cols-[minmax(0,1fr)_340px]!`}>
        <section aria-labelledby="templates-title" className={scrollPanel}>
          <h1 id="templates-title" className="sr-only">
            Pick a template to fold
          </h1>
          <div role="tablist" aria-label="Shelves" className="flex flex-wrap gap-x-7 px-5 pt-4 sm:px-6 lg:pt-1">
            {SHELVES.map((s) => (
              <button
                key={s.id}
                type="button"
                role="tab"
                id={`shelf-${s.id}`}
                aria-selected={shelf === s.id}
                aria-controls="shelf"
                onClick={() => setShelf(s.id)}
                className={`${title} cursor-pointer transition-colors duration-200 ${shelf === s.id ? "text-ink" : "text-ink-soft/45 hover:text-dusk"}`}
              >
                {s.label}
              </button>
            ))}
          </div>
          <div id="shelf" role="tabpanel" aria-labelledby={`shelf-${shelf}`} className={`px-5 pb-8 pt-6 sm:px-6 sm:pt-8 lg:pb-5 lg:pr-5 ${scrollBody}`}>
            <ul className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 sm:gap-y-11 xl:grid-cols-4">
              {shelf === "mine" && (
                <li>
                  <Link href="/templates/new" className="group block text-center">
                    <span className="relative block aspect-square overflow-hidden rounded-[12px] border-[length:var(--line)] border-dashed border-ink-soft/45 bg-[#FFFCFA] transition-colors duration-200 ease-out group-hover:border-dusk">
                      <span className="absolute inset-0 grid place-items-center">
                        <img alt="" src="/templates/blank-net.svg" width={47} height={47} className="h-auto w-[40%]" />
                      </span>
                    </span>
                    <span className={`mt-2.5 block ${text}`}>Create your own</span>
                  </Link>
                </li>
              )}
              {(shelf === "mine" ? mine : TEMPLATES).map(tile)}
            </ul>
          </div>
        </section>

        <div className="flex flex-col justify-between gap-5 lg:min-h-0">
          <aside aria-label="Selected template" className={`${scrollPanel} lg:flex-1`}>
            <div className={`px-5 pb-6 pt-4 ${text} lg:pt-1 ${scrollBody}`}>
              <h2 className={`${title} break-words`}>{selected.name}</h2>
              <div
                className="relative"
                onPointerDownCapture={(e) => {
                  if ((e.target as Element).closest('[role="img"]')) setTurned(true);
                }}
              >
                <FoldViewer
                  key={selected.slug}
                  net={selected}
                  design={designOf(selected)}
                  idPrefix={`folded-${selected.slug}`}
                  label={`${selected.name}, folded`}
                  className={`${foldViewer} lg:[&>div:first-child]:max-w-[clamp(120px,calc(100svh-560px),300px)]!`}
                />
                {!turned && <TurnHint />}
              </div>
              {selected.blurb && <p className="mt-5">{selected.blurb}</p>}
              <dl className="mt-5 border-b-[length:var(--line)] border-dashed border-ink-soft/40">
                <Fact label="Pages" value={selected.faces.length} />
                <Fact label="Glue tabs" value={selected.tabs.length} />
                {!!selected.slots?.length && <Fact label="Inner cuts" value={selected.slots.length} />}
              </dl>
            </div>
          </aside>
          <div className="flex justify-end">
            <Link href={`/craft/${selected.slug}`} className={nextPill}>
              Craft it
              <DrawnArrow />
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
