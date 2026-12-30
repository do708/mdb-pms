"use client";

import { useMemo, useState } from "react";
import {
    stockItemLabel,
    type VoorraadItemDto,
    type VoorraadItemFields,
} from "@/lib/voorraad/serialize";
import { parseSerialNumbers } from "@/lib/voorraad/serials";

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

function nlCounted(iso: string) {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    return d.toLocaleString("nl-NL", {
        timeZone: "Europe/Amsterdam",
        weekday: "short",
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
    });
}

const emptyFields: VoorraadItemFields = {
    articleCode: "",
    brand: "",
    type: "",
    serialNumber: "",
    description: "",
};

type SortKey =
    | "articleCode"
    | "brand"
    | "type"
    | "serialNumber"
    | "description"
    | "quantity";

function sortValue(item: VoorraadItemDto, key: SortKey): string | number {
    if (key === "quantity") return item.quantity;
    return (item[key] || "").trim();
}

function uniqueValues(values: string[]): string[] {
    const seen = new Set<string>();
    const out: string[] = [];
    for (const raw of values) {
        const v = raw.trim();
        if (!v) continue;
        const key = v.toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        out.push(v);
    }
    return out.sort((a, b) => a.localeCompare(b, "nl", { sensitivity: "base" }));
}

function compareItems(
    a: VoorraadItemDto,
    b: VoorraadItemDto,
    key: SortKey,
    dir: "asc" | "desc"
): number {
    const av = sortValue(a, key);
    const bv = sortValue(b, key);
    let n = 0;
    if (typeof av === "number" && typeof bv === "number") {
        n = av - bv;
    } else {
        n = String(av).localeCompare(String(bv), "nl", {
            numeric: true,
            sensitivity: "base",
        });
    }
    if (n === 0 && key !== "articleCode") {
        n = (a.articleCode || "").localeCompare(b.articleCode || "", "nl", {
            numeric: true,
            sensitivity: "base",
        });
    }
    return dir === "asc" ? n : -n;
}

export default function VoorraadLijst({
    items,
    canEdit,
    onAdd,
    onUpdate,
    onAdjust,
    onDelete,
    onDeleteLog,
    countedAt,
    onCountList,
    onPrint,
    busy,
}: {
    items: VoorraadItemDto[];
    canEdit: boolean;
    onAdd?: (
        fields: VoorraadItemFields,
        quantity: number,
        serialNumbers?: string[]
    ) => Promise<void>;
    onUpdate?: (id: string, fields: VoorraadItemFields) => Promise<void>;
    onAdjust?: (
        id: string,
        delta: number,
        destination: string,
        silent?: boolean
    ) => Promise<void>;
    onDelete?: (id: string) => Promise<void>;
    onDeleteLog?: (itemId: string, movementId: string) => Promise<void>;
    countedAt?: string | null;
    onCountList?: () => Promise<void>;
    onPrint?: () => void;
    busy?: boolean;
}) {
    const [search, setSearch] = useState("");
    const [draft, setDraft] = useState<VoorraadItemFields>(emptyFields);
    const [newQty, setNewQty] = useState("1");
    const [serialDraft, setSerialDraft] = useState("");
    const [openHistory, setOpenHistory] = useState<string | null>(null);
    const [modal, setModal] = useState<{
        id: string;
        label: string;
        mode: "out" | "in";
        stock: number;
    } | null>(null);
    const [modalQty, setModalQty] = useState("1");
    const [modalWhere, setModalWhere] = useState("");
    const [modalError, setModalError] = useState("");
    const [sortKey, setSortKey] = useState<SortKey>("articleCode");
    const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");

    const filtered = useMemo(() => {
        const q = search.trim().toLowerCase();
        const rows = q
            ? items.filter((i) =>
                [
                    i.articleCode,
                    i.brand,
                    i.type,
                    i.serialNumber,
                    i.description,
                    i.name,
                ]
                    .join(" ")
                    .toLowerCase()
                    .includes(q)
            )
            : items.slice();
        return rows.sort((a, b) => compareItems(a, b, sortKey, sortDir));
    }, [items, search, sortKey, sortDir]);

    function toggleSort(key: SortKey) {
        if (sortKey === key) {
            setSortDir((d) => (d === "asc" ? "desc" : "asc"));
            return;
        }
        setSortKey(key);
        setSortDir(key === "quantity" ? "desc" : "asc");
    }

    async function addItem() {
        if (!onAdd) return;
        if (
            !draft.articleCode.trim()
            && !draft.brand.trim()
            && !draft.type.trim()
        ) {
            return;
        }
        const serials = parseSerialNumbers(serialDraft || draft.serialNumber);
        const qty = serials.length
            ? serials.length
            : Math.max(0, Math.round(Number(newQty) || 0));
        await onAdd(
            { ...draft, serialNumber: serials[0] || "" },
            qty,
            serials
        );
        setDraft(emptyFields);
        setSerialDraft("");
        setNewQty("1");
    }

    const suggesties = {
        articleCode: uniqueValues(items.map((i) => i.articleCode)),
        brand: uniqueValues(items.map((i) => i.brand)),
        type: uniqueValues(items.map((i) => i.type)),
    };
    const serialCount = parseSerialNumbers(serialDraft).length;

    function openUse(item: VoorraadItemDto, mode: "out" | "in") {
        setModal({
            id: item.id,
            label: stockItemLabel(item),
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

    const colSpan = canEdit ? 8 : 7;

    return (
        <div className="space-y-4 print:hidden">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Zoeken op artikelcode, merk, type…"
                    className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
                <p className="text-xs text-slate-500">
                    {items.length} artikel{items.length === 1 ? "" : "en"}
                </p>
                <p className="min-w-[12rem] text-xs text-slate-600">
                    Laatst geteld:{" "}
                    <span className="font-semibold">
                        {countedAt ? nlCounted(countedAt) : "nog niet"}
                    </span>
                </p>
                <div className="flex flex-wrap gap-2">
                    {onPrint ? (
                        <button
                            type="button"
                            onClick={onPrint}
                            className="rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700"
                        >
                            Afdrukken
                        </button>
                    ) : null}
                    {canEdit && onCountList ? (
                        <button
                            type="button"
                            disabled={busy}
                            onClick={() => void onCountList()}
                            className="rounded-xl bg-[#0066FF] px-3 py-2 text-sm font-semibold text-white disabled:opacity-50"
                        >
                            Geteld
                        </button>
                    ) : null}
                </div>
            </div>

            {canEdit ? (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                    <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                        Artikel toevoegen
                    </p>
                    <p className="mb-2 text-xs text-slate-500">
                        Met serienummer: plak één of meer nummers (komma of
                        nieuwe regel). Elk nummer wordt één stuk. Zonder
                        serienummer vul je het aantal in.
                    </p>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-6">
                        <input
                            value={draft.articleCode}
                            onChange={(e) =>
                                setDraft((d) => ({
                                    ...d,
                                    articleCode: e.target.value,
                                }))
                            }
                            placeholder="Artikelcode"
                            list="voorraad-codes"
                            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-mono"
                        />
                        <input
                            value={draft.brand}
                            onChange={(e) =>
                                setDraft((d) => ({ ...d, brand: e.target.value }))
                            }
                            placeholder="Merk"
                            list="voorraad-merken"
                            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                        />
                        <input
                            value={draft.type}
                            onChange={(e) =>
                                setDraft((d) => ({ ...d, type: e.target.value }))
                            }
                            placeholder="Type"
                            list="voorraad-types"
                            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                        />
                        <input
                            value={draft.description}
                            onChange={(e) =>
                                setDraft((d) => ({
                                    ...d,
                                    description: e.target.value,
                                }))
                            }
                            placeholder="Omschrijving"
                            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                        />
                        {serialCount === 0 ? (
                            <input
                                type="number"
                                min={0}
                                value={newQty}
                                onChange={(e) => setNewQty(e.target.value)}
                                placeholder="Aantal"
                                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                                title="Aantal"
                            />
                        ) : (
                            <p className="flex items-center rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-600">
                                {serialCount} stuk{serialCount === 1 ? "" : "s"}
                            </p>
                        )}
                        <button
                            type="button"
                            disabled={
                                busy
                                || (
                                    !draft.articleCode.trim()
                                    && !draft.brand.trim()
                                    && !draft.type.trim()
                                )
                            }
                            onClick={() => void addItem()}
                            className="rounded-xl bg-[#0066FF] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
                        >
                            Toevoegen
                        </button>
                    </div>
                    <textarea
                        value={serialDraft}
                        onChange={(e) => setSerialDraft(e.target.value)}
                        placeholder="Serienummers (één per regel of komma)"
                        rows={serialCount > 1 ? 3 : 2}
                        className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                    />
                    <datalist id="voorraad-codes">
                        {suggesties.articleCode.map((v) => (
                            <option key={v} value={v} />
                        ))}
                    </datalist>
                    <datalist id="voorraad-merken">
                        {suggesties.brand.map((v) => (
                            <option key={v} value={v} />
                        ))}
                    </datalist>
                    <datalist id="voorraad-types">
                        {suggesties.type.map((v) => (
                            <option key={v} value={v} />
                        ))}
                    </datalist>
                </div>
            ) : null}

            <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
                <table className="w-full min-w-[52rem] text-left text-sm">
                    <thead>
                        <tr className="border-b bg-[#0066FF] text-white">
                            <SortTh
                                label="Artikelcode"
                                active={sortKey === "articleCode"}
                                dir={sortDir}
                                onClick={() => toggleSort("articleCode")}
                            />
                            <SortTh
                                label="Merk"
                                active={sortKey === "brand"}
                                dir={sortDir}
                                onClick={() => toggleSort("brand")}
                            />
                            <SortTh
                                label="Type"
                                active={sortKey === "type"}
                                dir={sortDir}
                                onClick={() => toggleSort("type")}
                            />
                            <SortTh
                                label="Serienummer"
                                active={sortKey === "serialNumber"}
                                dir={sortDir}
                                onClick={() => toggleSort("serialNumber")}
                            />
                            <SortTh
                                label="Omschrijving"
                                active={sortKey === "description"}
                                dir={sortDir}
                                onClick={() => toggleSort("description")}
                            />
                            <SortTh
                                label="Aantal"
                                active={sortKey === "quantity"}
                                dir={sortDir}
                                align="right"
                                onClick={() => toggleSort("quantity")}
                            />
                            <th className="px-3 py-2 font-semibold">Log</th>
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
                                    colSpan={colSpan}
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
                                    colSpan={colSpan}
                                    onToggleHistory={() =>
                                        setOpenHistory((cur) =>
                                            cur === item.id ? null : item.id
                                        )
                                    }
                                    onUpdate={onUpdate}
                                    onAdjust={onAdjust}
                                    onDelete={onDelete}
                                    onDeleteLog={onDeleteLog}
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
                            {modal.label} — nu {modal.stock} stuks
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

function SortTh({
    label,
    active,
    dir,
    onClick,
    align,
}: {
    label: string;
    active: boolean;
    dir: "asc" | "desc";
    onClick: () => void;
    align?: "right";
}) {
    const hint =
        label === "Aantal"
            ? dir === "desc"
                ? "hoog → laag"
                : "laag → hoog"
            : dir === "asc"
              ? "A → Z"
              : "Z → A";
    return (
        <th
            className={`px-3 py-2 font-semibold ${
                align === "right" ? "w-20 text-right" : "text-left"
            }`}
        >
            <button
                type="button"
                onClick={onClick}
                title={`Sorteren: ${hint}`}
                className={`inline-flex items-center gap-1 hover:underline ${
                    align === "right" ? "ml-auto" : ""
                }`}
            >
                {label}
                <span className="text-[10px] opacity-90" aria-hidden>
                    {active ? (dir === "asc" ? "▲" : "▼") : "↕"}
                </span>
            </button>
        </th>
    );
}

function CellField({
    value,
    canEdit,
    onSave,
    placeholder,
}: {
    value: string;
    canEdit: boolean;
    onSave: (next: string) => void;
    placeholder?: string;
}) {
    const [editing, setEditing] = useState(false);
    const [text, setText] = useState(value);

    if (!canEdit) {
        return <span>{value || "—"}</span>;
    }

    if (!editing) {
        return (
            <button
                type="button"
                className="w-full text-left hover:underline"
                onClick={() => {
                    setText(value);
                    setEditing(true);
                }}
            >
                {value || (
                    <span className="text-slate-400">{placeholder || "—"}</span>
                )}
            </button>
        );
    }

    return (
        <input
            className="w-full rounded-lg border px-2 py-1 text-sm"
            value={text}
            autoFocus
            onChange={(e) => setText(e.target.value)}
            onBlur={() => {
                setEditing(false);
                if (text.trim() !== value) onSave(text.trim());
            }}
            onKeyDown={(e) => {
                if (e.key === "Enter") (e.target as HTMLInputElement).blur();
            }}
        />
    );
}

function QtyField({
    value,
    canEdit,
    onSave,
}: {
    value: number;
    canEdit: boolean;
    onSave: (next: number) => void;
}) {
    const [editing, setEditing] = useState(false);
    const [text, setText] = useState(String(value));

    const badge = (
        className: string,
        extra?: { onClick?: () => void; asButton?: boolean }
    ) => {
        const cls = `inline-block min-w-[2.5rem] rounded-lg px-2 py-1 text-base font-bold tabular-nums ${className}`;
        if (extra?.asButton) {
            return (
                <button type="button" className={cls} onClick={extra.onClick}>
                    {value}
                </button>
            );
        }
        return <span className={cls}>{value}</span>;
    };

    const tone =
        value === 0
            ? "bg-slate-100 text-slate-500"
            : "bg-[#e8f0ff] text-[#0066FF]";

    if (!canEdit) {
        return badge(tone);
    }

    if (!editing) {
        return badge(`${tone} hover:ring-2 hover:ring-[#0066FF]/40`, {
            asButton: true,
            onClick: () => {
                setText(String(value));
                setEditing(true);
            },
        });
    }

    return (
        <input
            type="number"
            min={0}
            className="w-16 rounded-lg border px-2 py-1 text-right text-sm font-bold"
            value={text}
            autoFocus
            onChange={(e) => setText(e.target.value)}
            onBlur={() => {
                setEditing(false);
                const n = Math.round(Number(text));
                if (Number.isFinite(n) && n >= 0 && n !== value) onSave(n);
            }}
            onKeyDown={(e) => {
                if (e.key === "Enter") (e.target as HTMLInputElement).blur();
            }}
        />
    );
}

function FragmentRow({
    item,
    zebra,
    canEdit,
    historyOpen,
    colSpan,
    onToggleHistory,
    onUpdate,
    onAdjust,
    onDelete,
    onDeleteLog,
    onUse,
    onAddStock,
    busy,
}: {
    item: VoorraadItemDto;
    zebra: boolean;
    canEdit: boolean;
    historyOpen: boolean;
    colSpan: number;
    onToggleHistory: () => void;
    onUpdate?: (id: string, fields: VoorraadItemFields) => Promise<void>;
    onAdjust?: (
        id: string,
        delta: number,
        destination: string,
        silent?: boolean
    ) => Promise<void>;
    onDelete?: (id: string) => Promise<void>;
    onDeleteLog?: (itemId: string, movementId: string) => Promise<void>;
    onUse: () => void;
    onAddStock: () => void;
    busy?: boolean;
}) {
    function save(partial: Partial<VoorraadItemFields>) {
        const label = Object.keys(partial)[0] || "veld";
        const next = Object.values(partial)[0] ?? "";
        if (
            !window.confirm(
                `${
                    label === "articleCode"
                        ? "Artikelcode"
                        : label === "serialNumber"
                          ? "Serienummer"
                          : label === "description"
                            ? "Omschrijving"
                            : label === "brand"
                              ? "Merk"
                              : "Type"
                } wijzigen naar “${next || "—"}”?`
            )
        ) {
            return;
        }
        void onUpdate?.(item.id, {
            articleCode: item.articleCode,
            brand: item.brand,
            type: item.type,
            serialNumber: item.serialNumber,
            description: item.description,
            ...partial,
        });
    }

    function saveQty(next: number) {
        if (next === item.quantity) return;
        if (next < 0) return;
        const delta = next - item.quantity;
        if (
            !window.confirm(
                `Aantal van ${item.quantity} naar ${next} zetten? Dit komt niet in het mutatieoverzicht.`
            )
        ) {
            return;
        }
        void onAdjust?.(item.id, delta, "", true);
    }

    return (
        <>
            <tr
                className={`border-b border-slate-100 ${
                    zebra ? "bg-slate-50" : "bg-white"
                } ${item.quantity === 0 ? "text-slate-400" : ""}`}
            >
                <td className="px-3 py-2 align-top font-mono text-xs font-medium text-slate-900">
                    <CellField
                        value={item.articleCode}
                        canEdit={canEdit}
                        onSave={(articleCode) => save({ articleCode })}
                        placeholder="Artikelcode"
                    />
                </td>
                <td className="px-3 py-2 align-top font-medium text-slate-900">
                    <CellField
                        value={item.brand}
                        canEdit={canEdit}
                        onSave={(brand) => save({ brand })}
                        placeholder="Merk"
                    />
                </td>
                <td className="px-3 py-2 align-top">
                    <CellField
                        value={item.type}
                        canEdit={canEdit}
                        onSave={(type) => save({ type })}
                        placeholder="Type"
                    />
                </td>
                <td className="px-3 py-2 align-top font-mono text-xs">
                    <CellField
                        value={item.serialNumber}
                        canEdit={canEdit}
                        onSave={(serialNumber) => save({ serialNumber })}
                        placeholder="Serienummer"
                    />
                </td>
                <td className="px-3 py-2 align-top text-slate-600">
                    <CellField
                        value={item.description}
                        canEdit={canEdit}
                        onSave={(description) => save({ description })}
                        placeholder="Omschrijving"
                    />
                </td>
                <td className="px-3 py-2 text-right align-top">
                    <QtyField
                        value={item.quantity}
                        canEdit={canEdit}
                        onSave={saveQty}
                    />
                </td>
                <td className="px-3 py-2 align-top">
                    <button
                        type="button"
                        onClick={onToggleHistory}
                        className="rounded-lg border px-2 py-1 text-xs text-slate-600"
                    >
                        Log
                    </button>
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
                                - Af
                            </button>
                            <button
                                type="button"
                                disabled={busy}
                                onClick={() => {
                                    if (
                                        window.confirm(
                                            `${stockItemLabel(item)} uit de lijst halen? Dit komt niet in het mutatieoverzicht.`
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
                    <td colSpan={colSpan} className="px-3 py-2">
                        <ul className="space-y-1 text-xs text-slate-600">
                            {item.movements.map((m) => (
                                <li
                                    key={m.id}
                                    className="flex flex-wrap items-center gap-2"
                                >
                                    <span>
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
                                        {canEdit && m.createdByName
                                            ? ` · ${m.createdByName}`
                                            : ""}
                                    </span>
                                    {canEdit && onDeleteLog ? (
                                        <button
                                            type="button"
                                            disabled={busy}
                                            className="rounded border border-slate-200 px-1.5 py-0.5 text-[11px] text-red-600 disabled:opacity-50"
                                            onClick={() => {
                                                if (
                                                    window.confirm(
                                                        "Deze mutatie uit het overzicht halen? Het aantal op voorraad blijft gelijk."
                                                    )
                                                ) {
                                                    void onDeleteLog(
                                                        item.id,
                                                        m.id
                                                    );
                                                }
                                            }}
                                        >
                                            Verwijder
                                        </button>
                                    ) : null}
                                </li>
                            ))}
                        </ul>
                    </td>
                </tr>
            ) : historyOpen ? (
                <tr className="border-b bg-slate-50/80">
                    <td
                        colSpan={colSpan}
                        className="px-3 py-2 text-xs text-slate-500"
                    >
                        Nog geen mutaties.
                    </td>
                </tr>
            ) : null}
        </>
    );
}
