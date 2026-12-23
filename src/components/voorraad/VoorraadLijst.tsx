"use client";

import { useMemo, useState } from "react";
import type { VoorraadItemDto } from "@/lib/voorraad/serialize";

function nlDate(iso: string) {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    return d.toLocaleString("nl-NL", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
    });
}

export default function VoorraadLijst({
    items,
    canEdit,
    onAdd,
    onRename,
    onAdjust,
    onDelete,
    busy,
}: {
    items: VoorraadItemDto[];
    canEdit: boolean;
    onAdd?: (name: string, quantity: number) => Promise<void>;
    onRename?: (id: string, name: string) => Promise<void>;
    onAdjust?: (
        id: string,
        delta: number,
        destination: string
    ) => Promise<void>;
    onDelete?: (id: string) => Promise<void>;
    busy?: boolean;
}) {
    const [search, setSearch] = useState("");
    const [newName, setNewName] = useState("");
    const [newQty, setNewQty] = useState("0");
    const [openHistory, setOpenHistory] = useState<string | null>(null);
    const [modal, setModal] = useState<{
        id: string;
        name: string;
        mode: "out" | "in";
        stock: number;
    } | null>(null);
    const [modalQty, setModalQty] = useState("1");
    const [modalWhere, setModalWhere] = useState("");
    const [modalError, setModalError] = useState("");

    const filtered = useMemo(() => {
        const q = search.trim().toLowerCase();
        if (!q) return items;
        return items.filter((i) => i.name.toLowerCase().includes(q));
    }, [items, search]);

    async function addItem() {
        if (!onAdd) return;
        const name = newName.trim();
        if (!name) return;
        const qty = Math.max(0, Math.round(Number(newQty) || 0));
        await onAdd(name, qty);
        setNewName("");
        setNewQty("0");
    }

    function openUse(item: VoorraadItemDto, mode: "out" | "in") {
        setModal({
            id: item.id,
            name: item.name,
            mode,
            stock: item.quantity,
        });
        setModalQty("1");
        setModalWhere("");
        setModalError("");
    }

    async function confirmModal() {
        if (!modal || !onAdjust) return;
        const n = Math.round(Number(modalQty));
        if (!Number.isFinite(n) || n < 1) {
            setModalError("Vul een geldig aantal in.");
            return;
        }
        if (modal.mode === "out") {
            if (n > modal.stock) {
                setModalError(`Er staan maar ${modal.stock} op voorraad.`);
                return;
            }
            if (modalWhere.trim().length < 3) {
                setModalError(
                    "Geef aan waar dit naartoe is gegaan, bijv. Elmer meegenomen of PLUS Almere."
                );
                return;
            }
            await onAdjust(modal.id, -n, modalWhere.trim());
        } else {
            await onAdjust(
                modal.id,
                n,
                modalWhere.trim() || "Voorraad bijgeboekt"
            );
        }
        setModal(null);
    }

    return (
        <div className="space-y-4">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Zoeken in de lijst…"
                    className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
                <p className="text-xs text-slate-500">
                    {items.length} artikel{items.length === 1 ? "" : "en"}
                </p>
            </div>

            {canEdit ? (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                    <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                        Artikel toevoegen
                    </p>
                    <div className="flex flex-col gap-2 sm:flex-row">
                        <input
                            value={newName}
                            onChange={(e) => setNewName(e.target.value)}
                            placeholder="Bijv. Samsung QM55C of PFW4500"
                            className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                            onKeyDown={(e) => {
                                if (e.key === "Enter") void addItem();
                            }}
                        />
                        <input
                            type="number"
                            min={0}
                            value={newQty}
                            onChange={(e) => setNewQty(e.target.value)}
                            className="w-24 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                            title="Aantal"
                        />
                        <button
                            type="button"
                            disabled={busy || !newName.trim()}
                            onClick={() => void addItem()}
                            className="rounded-xl bg-[#0066FF] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
                        >
                            Toevoegen
                        </button>
                    </div>
                </div>
            ) : null}

            <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
                <table className="w-full min-w-[36rem] text-left text-sm">
                    <thead>
                        <tr className="border-b bg-[#0066FF] text-white">
                            <th className="px-3 py-2 font-semibold">Artikel</th>
                            <th className="w-24 px-3 py-2 text-right font-semibold">
                                Aantal
                            </th>
                            {canEdit ? (
                                <th className="px-3 py-2 font-semibold">
                                    Actie
                                </th>
                            ) : null}
                        </tr>
                    </thead>
                    <tbody>
                        {filtered.length === 0 ? (
                            <tr>
                                <td
                                    colSpan={canEdit ? 3 : 2}
                                    className="px-3 py-8 text-center text-slate-500"
                                >
                                    Nog geen voorraad.{" "}
                                    {canEdit
                                        ? "Voeg hierboven een artikel toe."
                                        : ""}
                                </td>
                            </tr>
                        ) : (
                            filtered.map((item, i) => (
                                <FragmentRow
                                    key={item.id}
                                    item={item}
                                    zebra={i % 2 === 1}
                                    canEdit={canEdit}
                                    historyOpen={openHistory === item.id}
                                    onToggleHistory={() =>
                                        setOpenHistory((cur) =>
                                            cur === item.id ? null : item.id
                                        )
                                    }
                                    onRename={onRename}
                                    onDelete={onDelete}
                                    onUse={() => openUse(item, "out")}
                                    onAddStock={() => openUse(item, "in")}
                                    busy={busy}
                                />
                            ))
                        )}
                    </tbody>
                </table>
            </div>

            {modal ? (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
                    <div className="w-full max-w-md rounded-2xl bg-white p-4 shadow-xl">
                        <h3 className="text-lg font-bold text-slate-900">
                            {modal.mode === "out"
                                ? "Voorraad gebruiken"
                                : "Voorraad bijboeken"}
                        </h3>
                        <p className="mt-1 text-sm text-slate-600">
                            {modal.name} — nu {modal.stock} stuks
                        </p>
                        <label className="mt-3 block text-sm">
                            Aantal
                            <input
                                type="number"
                                min={1}
                                max={
                                    modal.mode === "out"
                                        ? modal.stock
                                        : undefined
                                }
                                className="mt-1 w-full rounded-xl border p-2"
                                value={modalQty}
                                onChange={(e) => setModalQty(e.target.value)}
                            />
                        </label>
                        <label className="mt-3 block text-sm">
                            {modal.mode === "out"
                                ? "Waar is dit naartoe gegaan?"
                                : "Toelichting (optioneel)"}
                            <input
                                className="mt-1 w-full rounded-xl border p-2"
                                placeholder={
                                    modal.mode === "out"
                                        ? "Bijv. Elmer meegenomen, of ingezet bij PLUS Almere"
                                        : "Bijv. levering 23 december"
                                }
                                value={modalWhere}
                                onChange={(e) => setModalWhere(e.target.value)}
                            />
                        </label>
                        {modalError ? (
                            <p className="mt-2 text-sm text-red-600">
                                {modalError}
                            </p>
                        ) : null}
                        <div className="mt-4 flex gap-2">
                            <button
                                type="button"
                                className="flex-1 rounded-xl border py-2 text-sm font-semibold"
                                onClick={() => setModal(null)}
                            >
                                Annuleren
                            </button>
                            <button
                                type="button"
                                disabled={busy}
                                className="flex-1 rounded-xl bg-[#d6007e] py-2 text-sm font-semibold text-white disabled:opacity-50"
                                onClick={() => void confirmModal()}
                            >
                                {modal.mode === "out" ? "Afboeken" : "Bijboeken"}
                            </button>
                        </div>
                    </div>
                </div>
            ) : null}
        </div>
    );
}

function FragmentRow({
    item,
    zebra,
    canEdit,
    historyOpen,
    onToggleHistory,
    onRename,
    onDelete,
    onUse,
    onAddStock,
    busy,
}: {
    item: VoorraadItemDto;
    zebra: boolean;
    canEdit: boolean;
    historyOpen: boolean;
    onToggleHistory: () => void;
    onRename?: (id: string, name: string) => Promise<void>;
    onDelete?: (id: string) => Promise<void>;
    onUse: () => void;
    onAddStock: () => void;
    busy?: boolean;
}) {
    const [editing, setEditing] = useState(false);
    const [name, setName] = useState(item.name);

    return (
        <>
            <tr
                className={`border-b border-slate-100 ${
                    zebra ? "bg-slate-50" : "bg-white"
                } ${item.quantity === 0 ? "text-slate-400" : ""}`}
            >
                <td className="px-3 py-2 align-top">
                    {canEdit && editing ? (
                        <input
                            className="w-full rounded-lg border px-2 py-1 text-sm"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            onBlur={() => {
                                setEditing(false);
                                if (name.trim() && name.trim() !== item.name) {
                                    void onRename?.(item.id, name.trim());
                                } else {
                                    setName(item.name);
                                }
                            }}
                            onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                    (e.target as HTMLInputElement).blur();
                                }
                            }}
                            autoFocus
                        />
                    ) : (
                        <button
                            type="button"
                            className={`text-left font-medium text-slate-900 ${
                                canEdit ? "hover:underline" : ""
                            }`}
                            onClick={() => canEdit && setEditing(true)}
                        >
                            {item.name}
                        </button>
                    )}
                </td>
                <td className="px-3 py-2 text-right align-top">
                    <span
                        className={`inline-block min-w-[2.5rem] rounded-lg px-2 py-1 text-base font-bold tabular-nums ${
                            item.quantity === 0
                                ? "bg-slate-100 text-slate-500"
                                : "bg-[#e8f0ff] text-[#0066FF]"
                        }`}
                    >
                        {item.quantity}
                    </span>
                </td>
                {canEdit ? (
                    <td className="px-3 py-2 align-top">
                        <div className="flex flex-wrap gap-1">
                            <button
                                type="button"
                                disabled={busy}
                                onClick={onAddStock}
                                className="rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-1 text-xs font-semibold text-emerald-800"
                            >
                                + Bij
                            </button>
                            <button
                                type="button"
                                disabled={busy || item.quantity < 1}
                                onClick={onUse}
                                className="rounded-lg border border-rose-200 bg-rose-50 px-2 py-1 text-xs font-semibold text-rose-800 disabled:opacity-40"
                            >
                                Gebruiken
                            </button>
                            <button
                                type="button"
                                onClick={onToggleHistory}
                                className="rounded-lg border px-2 py-1 text-xs text-slate-600"
                            >
                                Log
                            </button>
                            <button
                                type="button"
                                disabled={busy}
                                onClick={() => {
                                    if (
                                        window.confirm(
                                            `${item.name} uit de lijst halen?`
                                        )
                                    ) {
                                        void onDelete?.(item.id);
                                    }
                                }}
                                className="rounded-lg border border-slate-200 px-2 py-1 text-xs text-red-600"
                            >
                                Verwijder
                            </button>
                        </div>
                    </td>
                ) : null}
            </tr>
            {historyOpen && item.movements.length > 0 ? (
                <tr className="border-b border-slate-100 bg-slate-50/80">
                    <td colSpan={canEdit ? 3 : 2} className="px-3 py-2">
                        <ul className="space-y-1 text-xs text-slate-600">
                            {item.movements.map((m) => (
                                <li key={m.id}>
                                    {nlDate(m.createdAt)}
                                    {" · "}
                                    <span
                                        className={
                                            m.delta < 0
                                                ? "font-semibold text-rose-700"
                                                : "font-semibold text-emerald-700"
                                        }
                                    >
                                        {m.delta > 0 ? "+" : ""}
                                        {m.delta}
                                    </span>
                                    {" → "}
                                    {m.quantityAfter} stuks
                                    {m.destination
                                        ? ` · ${m.destination}`
                                        : ""}
                                    {m.createdByName
                                        ? ` · ${m.createdByName}`
                                        : ""}
                                </li>
                            ))}
                        </ul>
                    </td>
                </tr>
            ) : historyOpen ? (
                <tr className="border-b bg-slate-50/80">
                    <td
                        colSpan={canEdit ? 3 : 2}
                        className="px-3 py-2 text-xs text-slate-500"
                    >
                        Nog geen mutaties.
                    </td>
                </tr>
            ) : null}
        </>
    );
}
