"use client";

import { useEffect, useMemo, useState } from "react";
import { X } from "lucide-react";
import {
    stockItemLabel,
    type VoorraadItemDto,
} from "@/lib/voorraad/serialize";
import {
    formatMdbVoorraadKeuze,
    type MdbVoorraadKeuze,
} from "@/lib/aanvraag/mdbVoorraadKeuzes";

function zoekTekst(item: VoorraadItemDto): string {
    return [
        item.articleCode,
        item.brand,
        item.type,
        item.name,
        item.description,
        item.serialNumber,
        stockItemLabel(item),
    ]
        .join(" ")
        .toLowerCase();
}

function normaliseerZoek(value: string): string {
    return value.trim().toLowerCase().replace(/["″”']/g, "");
}

export default function MdbVoorraadKiezer({
    token,
    keuzes,
    onChange,
    onItemCount,
}: {
    token: string;
    keuzes: MdbVoorraadKeuze[];
    onChange: (next: MdbVoorraadKeuze[]) => void;
    onItemCount?: (count: number) => void;
}) {
    const [items, setItems] = useState<VoorraadItemDto[]>([]);
    const [laden, setLaden] = useState(true);
    const [fout, setFout] = useState("");
    const [popupOpen, setPopupOpen] = useState(true);
    const [zoek, setZoek] = useState("");
    const [typeFilter, setTypeFilter] = useState("");
    const [qtyById, setQtyById] = useState<Record<string, string>>({});
    const [concept, setConcept] = useState<MdbVoorraadKeuze[]>(keuzes);

    useEffect(() => {
        if (!token) {
            setLaden(false);
            setFout("Geen opdrachtgever-link.");
            return;
        }
        setLaden(true);
        void fetch(`/api/voorraad/${encodeURIComponent(token)}`)
            .then(async (res) => {
                const data = await res.json();
                if (!res.ok) {
                    setFout(data.error || "Voorraad laden mislukt");
                    setItems([]);
                    onItemCount?.(0);
                    return;
                }
                const rows = Array.isArray(data.items) ? data.items : [];
                const beschikbaar = rows.filter(
                    (row: VoorraadItemDto) => Number(row.quantity) > 0
                );
                setItems(beschikbaar);
                onItemCount?.(beschikbaar.length);
                setFout("");
            })
            .catch(() => {
                setFout("Voorraad laden mislukt");
                setItems([]);
            })
            .finally(() => setLaden(false));
    }, [token]);

    useEffect(() => {
        setConcept(keuzes);
        const nextQty: Record<string, string> = {};
        for (const keuze of keuzes) {
            nextQty[keuze.itemId] = String(keuze.quantity);
        }
        setQtyById((prev) => ({ ...prev, ...nextQty }));
    }, [keuzes, popupOpen]);

    const types = useMemo(() => {
        const seen = new Set<string>();
        const out: string[] = [];
        for (const item of items) {
            const type = (item.type || "").trim();
            if (!type) continue;
            const key = type.toLowerCase();
            if (seen.has(key)) continue;
            seen.add(key);
            out.push(type);
        }
        return out.sort((a, b) => a.localeCompare(b, "nl", { sensitivity: "base" }));
    }, [items]);

    const zichtbaar = useMemo(() => {
        const q = normaliseerZoek(zoek);
        return items.filter((item) => {
            if (typeFilter && (item.type || "").trim() !== typeFilter) {
                return false;
            }
            if (!q) return true;
            return zoekTekst(item).includes(q);
        });
    }, [items, zoek, typeFilter]);

    function gekozen(itemId: string) {
        return concept.find((k) => k.itemId === itemId) || null;
    }

    function zetKeuze(item: VoorraadItemDto, aan: boolean, rawQty?: string) {
        const serial = (item.serialNumber || "").trim();
        if (!aan) {
            setConcept((prev) => prev.filter((k) => k.itemId !== item.id));
            return;
        }
        const raw = serial ? "1" : rawQty ?? qtyById[item.id] ?? "1";
        const quantity = Math.round(Number(raw));
        if (!Number.isFinite(quantity) || quantity < 1) return;
        if (quantity > item.quantity) return;
        const next: MdbVoorraadKeuze = {
            itemId: item.id,
            label: stockItemLabel(item),
            serialNumber: serial,
            quantity: serial ? 1 : quantity,
        };
        setConcept((prev) => {
            const zonder = prev.filter((k) => k.itemId !== item.id);
            return [...zonder, next];
        });
    }

    function openPopup() {
        setConcept(keuzes);
        setPopupOpen(true);
    }

    function toepassen() {
        onChange(concept);
        setPopupOpen(false);
    }

    return (
        <div className="rounded-lg border border-sky-100 bg-sky-50/50 p-2.5 space-y-2">
            <p className="text-xs font-medium text-gray-700">
                Kies de producten die bij MDB op voorraad liggen.
            </p>
            {laden ? (
                <p className="text-xs text-gray-500">Voorraad laden…</p>
            ) : null}
            {fout ? <p className="text-xs text-red-600">{fout}</p> : null}
            {!laden && !fout && items.length === 0 ? (
                <p className="text-xs text-gray-500">
                    Er staat nu niets op de voorraadlijst. MDB vult die aan
                    wanneer de pakbon binnen is.
                </p>
            ) : null}
            {keuzes.length > 0 ? (
                <ul className="space-y-1">
                    {keuzes.map((keuze) => (
                        <li
                            key={keuze.itemId}
                            className="rounded-lg border border-sky-200 bg-white px-2 py-1.5 text-xs text-sky-950"
                        >
                            {formatMdbVoorraadKeuze(keuze)}
                        </li>
                    ))}
                </ul>
            ) : (
                <p className="text-xs text-gray-500">
                    Nog geen producten gekozen.
                </p>
            )}
            <button
                type="button"
                onClick={openPopup}
                className="rounded-lg border border-sky-300 bg-white px-3 py-1.5 text-xs font-semibold text-sky-800"
            >
                {keuzes.length > 0 ? "Voorraadlijst aanpassen" : "Voorraadlijst openen"}
            </button>

            {popupOpen ? (
                <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-0 sm:items-center sm:p-4">
                    <div className="flex max-h-[88vh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl bg-white shadow-xl sm:rounded-2xl">
                        <header className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                            <div>
                                <h2 className="text-base font-bold text-slate-900">
                                    Voorraadlijst
                                </h2>
                                <p className="text-xs text-slate-500">
                                    Zoek op type of formaat, bijvoorbeeld 55, en
                                    kies het gewenste aantal.
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setPopupOpen(false)}
                                className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
                                aria-label="Sluiten"
                            >
                                <X className="h-5 w-5" />
                            </button>
                        </header>

                        <div className="space-y-3 overflow-y-auto p-4">
                            <label className="block">
                                <span className="text-xs font-medium text-slate-600">
                                    Zoeken
                                </span>
                                <input
                                    value={zoek}
                                    onChange={(e) => setZoek(e.target.value)}
                                    placeholder='Bijvoorbeeld 55" of Samsung'
                                    className="mt-0.5 w-full rounded-lg border border-gray-200 p-2 text-sm"
                                />
                            </label>
                            <label className="block">
                                <span className="text-xs font-medium text-slate-600">
                                    Type
                                </span>
                                <select
                                    value={typeFilter}
                                    onChange={(e) => setTypeFilter(e.target.value)}
                                    className="mt-0.5 w-full rounded-lg border border-gray-200 p-2 text-sm"
                                >
                                    <option value="">Alle types</option>
                                    {types.map((type) => (
                                        <option key={type} value={type}>
                                            {type}
                                        </option>
                                    ))}
                                </select>
                            </label>

                            {laden ? (
                                <p className="text-xs text-gray-500">
                                    Voorraad laden…
                                </p>
                            ) : null}
                            {fout ? (
                                <p className="text-xs text-red-600">{fout}</p>
                            ) : null}
                            {!laden && !fout && zichtbaar.length === 0 ? (
                                <p className="text-xs text-gray-500">
                                    Geen artikelen gevonden voor deze zoekopdracht.
                                </p>
                            ) : null}

                            <ul className="space-y-1.5">
                                {zichtbaar.map((item) => {
                                    const aan = Boolean(gekozen(item.id));
                                    const serial = (item.serialNumber || "").trim();
                                    return (
                                        <li
                                            key={item.id}
                                            className={`
                                                flex items-start gap-2 rounded-lg border px-2.5 py-2
                                                ${
                                                    aan
                                                        ? "border-sky-400 bg-sky-50"
                                                        : "border-slate-200 bg-white"
                                                }
                                            `}
                                        >
                                            <input
                                                type="checkbox"
                                                checked={aan}
                                                onChange={(e) =>
                                                    zetKeuze(item, e.target.checked)
                                                }
                                                className="mt-1"
                                            />
                                            <div className="min-w-0 flex-1">
                                                <p className="text-sm font-semibold text-slate-900">
                                                    {stockItemLabel(item)}
                                                </p>
                                                <p className="text-xs text-slate-500">
                                                    {item.type
                                                        ? `Type ${item.type}`
                                                        : "Type onbekend"}
                                                    {serial ? ` · S/N ${serial}` : ""}
                                                    {` · ${item.quantity} op voorraad`}
                                                </p>
                                                {item.description ? (
                                                    <p className="text-xs text-slate-500">
                                                        {item.description}
                                                    </p>
                                                ) : null}
                                            </div>
                                            {!serial ? (
                                                <label className="shrink-0 text-right">
                                                    <span className="block text-[10px] font-medium text-slate-500">
                                                        Aantal
                                                    </span>
                                                    <input
                                                        type="number"
                                                        min={1}
                                                        max={Math.max(1, item.quantity)}
                                                        value={
                                                            qtyById[item.id]
                                                            ?? String(
                                                                gekozen(item.id)
                                                                    ?.quantity || 1
                                                            )
                                                        }
                                                        onChange={(e) => {
                                                            const value =
                                                                e.target.value;
                                                            setQtyById((prev) => ({
                                                                ...prev,
                                                                [item.id]: value,
                                                            }));
                                                            if (aan) {
                                                                zetKeuze(
                                                                    item,
                                                                    true,
                                                                    value
                                                                );
                                                            }
                                                        }}
                                                        className="mt-0.5 w-14 rounded border border-gray-200 px-1 py-1 text-sm"
                                                    />
                                                </label>
                                            ) : null}
                                        </li>
                                    );
                                })}
                            </ul>
                        </div>

                        <footer className="flex items-center justify-between gap-2 border-t border-slate-100 px-4 py-3">
                            <p className="text-xs text-slate-500">
                                {concept.length} gekozen
                            </p>
                            <div className="flex gap-2">
                                <button
                                    type="button"
                                    onClick={() => setPopupOpen(false)}
                                    className="rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700"
                                >
                                    Annuleren
                                </button>
                                <button
                                    type="button"
                                    onClick={toepassen}
                                    className="rounded-xl bg-[#0066FF] px-4 py-2 text-sm font-semibold text-white"
                                >
                                    Toepassen
                                </button>
                            </div>
                        </footer>
                    </div>
                </div>
            ) : null}
        </div>
    );
}
