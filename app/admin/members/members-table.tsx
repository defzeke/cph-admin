"use client";

import { useOptimistic, useState, useTransition } from "react";
import type { Member } from "@/lib/admin-data";
import { MEMBER_CATEGORIES } from "@/lib/statuses";
import ConfirmButton from "../applications/questions/confirm-button";
import { Status, td, th } from "../ui";
import { deleteMembers, reorderMembers } from "./actions";

// Officer order: President, EVP, Chief of Staff, VPs (equal), AVPs, other executives, then by category.
// shortcut: matches on the position text; a title outside these patterns ranks by its category only.
function rank(m: Member) {
  const p = m.position.trim().toLowerCase();
  if (m.category === "Executive") {
    if (p === "president") return 0;
    if (p.includes("executive vice president") || p === "evp") return 1;
    if (p.includes("chief of staff")) return 2;
    if (/^vp\b/.test(p) || p.startsWith("vice president")) return 3;
    if (/^avp\b/.test(p) || p.startsWith("assistant vice president")) return 4;
    return 5;
  }
  return 6 + MEMBER_CATEGORIES.indexOf(m.category as (typeof MEMBER_CATEGORIES)[number]);
}

const SORTS = {
  // NaN when both are unset, so it falls through to the position rank
  Custom: (a: Member, b: Member) => (a.sort_order ?? Infinity) - (b.sort_order ?? Infinity) || rank(a) - rank(b),
  Position: (a: Member, b: Member) => rank(a) - rank(b),
  Category: (a: Member, b: Member) =>
    MEMBER_CATEGORIES.indexOf(a.category as never) - MEMBER_CATEGORIES.indexOf(b.category as never),
  "Name A–Z": () => 0,
};
const byName = (a: Member, b: Member) => a.name.localeCompare(b.name);

export default function MembersTable({ members: saved }: { members: Member[] }) {
  const [filter, setFilter] = useState("All");
  const [sort, setSort] = useState<keyof typeof SORTS>("Custom");
  const [moving, startMove] = useTransition();
  // shows the new order right away instead of snapping back until the save returns
  const [members, setMembers] = useOptimistic(saved);
  const [dragId, setDragId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);
  const shown = (filter === "All" ? members : members.filter((m) => m.category === filter))
    .toSorted((a, b) => SORTS[sort](a, b) || byName(a, b));
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const picked = shown.filter((m) => selected.has(m.id));
  const allPicked = shown.length > 0 && picked.length === shown.length;

  const toggle = (id: string) =>
    setSelected((s) => {
      const next = new Set(s);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  const toggleAll = () =>
    setSelected((s) => {
      const next = new Set(s);
      for (const m of shown) if (allPicked) next.delete(m.id); else next.add(m.id);
      return next;
    });
  // puts `id` where `targetId` is in the full list, then saves the whole list so every row gets a number
  const moveTo = (id: string, targetId: string | undefined) => {
    if (!targetId || id === targetId) return;
    const full = members.toSorted((a, b) => SORTS.Custom(a, b) || byName(a, b));
    const from = full.findIndex((m) => m.id === id);
    const to = full.findIndex((m) => m.id === targetId);
    full.splice(to, 0, ...full.splice(from, 1));
    startMove(async () => {
      setMembers(full.map((m, i) => ({ ...m, sort_order: i + 1 })));
      await reorderMembers(full.map((m) => m.id));
    });
  };
  const custom = sort === "Custom";

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
      <div role="group" aria-label="Filter by category" className="flex flex-wrap gap-2">
        {["All", ...MEMBER_CATEGORIES].map((c) => (
          <button
            key={c}
            type="button"
            aria-pressed={filter === c}
            onClick={() => setFilter(c)}
            className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
              filter === c ? "border-slate-900 bg-slate-900 text-white" : "border-slate-300 bg-white text-slate-700 hover:border-brand-500"
            }`}
          >
            {c} <span className="tabular-nums opacity-60">{c === "All" ? members.length : members.filter((m) => m.category === c).length}</span>
          </button>
        ))}
      </div>
      <label className="flex items-center gap-2 text-xs font-medium text-slate-500">
        Sort by
        <select
          value={sort}
          onChange={(e) => setSort(e.target.value as keyof typeof SORTS)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900"
        >
          {Object.keys(SORTS).map((s) => <option key={s}>{s}</option>)}
        </select>
      </label>
      </div>

      {picked.length > 0 && (
        <div className="mb-4 flex flex-wrap items-center gap-2 rounded-lg border border-brand-200 bg-brand-50 px-3 py-2">
          <span className="text-xs font-medium text-slate-800">{picked.length} selected</span>
          <form action={deleteMembers}>
            {picked.map((m) => <input key={m.id} type="hidden" name="id" value={m.id} />)}
            <ConfirmButton
              message={`Delete ${picked.length} ${picked.length === 1 ? "member" : "members"} for good?`}
              className="h-9 rounded-md border border-rose-200 bg-white px-3 text-xs font-medium text-rose-700 transition hover:bg-rose-50"
            >
              Delete
            </ConfirmButton>
          </form>
          <button
            type="button"
            onClick={() => setSelected(new Set())}
            className="ml-auto text-xs font-medium text-slate-600 underline-offset-2 hover:text-slate-900 hover:underline"
          >
            Clear selection
          </button>
        </div>
      )}

      {shown.length === 0 ? (
        <p className="py-6 text-sm text-slate-500">No members here yet.</p>
      ) : (
        <div className="-mx-3 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr>
                {custom && <th className={`${th} w-8`}><span className="sr-only">Drag to reorder</span></th>}
                <th className={`${th} w-10`}>
                  <input type="checkbox" checked={allPicked} onChange={toggleAll} aria-label="Select all shown" className="h-4 w-4 accent-brand-600" />
                </th>
                <th className={th}>Name</th>
                <th className={th}>Position</th>
                <th className={th}>Department</th>
                <th className={th}>College</th>
                <th className={th}>Category</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((m, i) => (
                <tr
                  key={m.id}
                  draggable={custom && !moving}
                  onDragStart={(e) => {
                    e.dataTransfer.effectAllowed = "move";
                    setDragId(m.id);
                  }}
                  onDragOver={(e) => {
                    if (!dragId) return;
                    e.preventDefault();
                    setOverId(m.id);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (dragId) moveTo(dragId, m.id);
                  }}
                  onDragEnd={() => {
                    setDragId(null);
                    setOverId(null);
                  }}
                  className={`${dragId === m.id ? "opacity-40" : ""} ${overId === m.id && dragId !== m.id ? "bg-brand-50" : ""}`}
                >
                  {custom && (
                    <td className={td}>
                      {/* arrow keys do the same as dragging, for keyboard users */}
                      <button
                        type="button"
                        disabled={moving}
                        aria-label={`Reorder ${m.name}. Use the up and down arrow keys.`}
                        onKeyDown={(e) => {
                          if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
                          e.preventDefault();
                          moveTo(m.id, shown[i + (e.key === "ArrowUp" ? -1 : 1)]?.id);
                        }}
                        className="cursor-grab rounded px-1 text-slate-400 transition hover:bg-slate-200 hover:text-slate-700 active:cursor-grabbing disabled:opacity-30"
                      >
                        ⠿
                      </button>
                    </td>
                  )}
                  <td className={td}>
                    <input
                      type="checkbox"
                      checked={selected.has(m.id)}
                      onChange={() => toggle(m.id)}
                      aria-label={`Select ${m.name}`}
                      className="h-4 w-4 accent-brand-600"
                    />
                  </td>
                  <td className={`${td} whitespace-nowrap font-medium text-slate-900`}>{m.name}</td>
                  <td className={`${td} text-slate-700`}>{m.position}</td>
                  <td className={`${td} whitespace-nowrap text-slate-700`}>{m.department}</td>
                  <td className={`${td} text-slate-700`}>{m.college ?? <span className="text-slate-400">—</span>}</td>
                  <td className={td}><Status value={m.category} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
