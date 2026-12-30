"use client";

import { useEffect, useState } from "react";
import {
    stockItemLabel,
    type VoorraadItemDto,
} from "@/lib/voorraad/serialize";
import type { MdbVoorraadKeuze } from "@/lib/aanvraag/mdbVoorraadKeuzes";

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
    const [qtyById, setQtyById] = useState<Record<string, string>>({});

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

    function gekozen(itemId: string) {
        return keuzes.find((k) => k.itemId === itemId) || null;
    }

    function toggle(item: VoorraadItemDto) {
        const bestaand = gekozen(item.id);
        if (bestaand) {
            onChange(keuzes.filter((k) => k.itemId !== item.id));
            return;
        }
        const serial = (item.serialNumber || "").trim();
        const raw = serial ? "1" : qtyById[item.id] ?? "1";
        const quantity = Math.round(Number(raw));
        if (!Number.isFinite(quantity) || quantity < 1) {
            return;
        }
        if (quantity > item.quantity) {
            return;
        }
        onChange([
            ...keuzes,
            {
                itemId: item.id,
                label: stockItemLabel(item),
                serialNumber: serial,
                quantity: serial ? 1 : quantity,
            },
        ]);
    }

    return (
        <div className="rounded-lg border border-sky-100 bg-sky-50/50 p-2.5 space-y-2">
            <p className="text-xs font-medium text-gray-700">
                Klik de producten aan die bij MDB op voorraad liggen.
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
            <ul className="max-h-64 space-y-1 overflow-y-auto">
                {items.map((item) => {
                    const aan = Boolean(gekozen(item.id));
                    return (
                        <li
                            key={item.id}
                            className={`
                                flex items-center gap-2 rounded-lg border px-2 py-1.5
                                ${
                                    aan
                                        ? "border-sky-400 bg-sky-100"
                                        : "border-white bg-white"
                                }
                            `}
                        >
                            <button
                                type="button"
                                onClick={() => toggle(item)}
                                className="min-w-0 flex-1 text-left text-xs text-gray-800"
                            >
                                <span className="font-semibold">
                                    {stockItemLabel(item)}
                                </span>
                                {item.serialNumber ? (
                                    <span className="ml-1 font-mono text-gray-600">
                                        S/N {item.serialNumber}
                                    </span>
                                ) : null}
                                <span className="ml-1 text-gray-400">
                                    ({item.quantity} op voorraad)
                                </span>
                            </button>
                            {!item.serialNumber && !aan ? (
                                <input
                                    type="number"
                                    min={1}
                                    max={Math.max(1, item.quantity)}
                                    value={qtyById[item.id] ?? "1"}
                                    onChange={(e) =>
                                        setQtyById((prev) => ({
                                            ...prev,
                                            [item.id]: e.target.value,
                                        }))
                                    }
                                    className="w-12 rounded border border-gray-200 px-1 py-0.5 text-[11px]"
                                />
                            ) : null}
                        </li>
                    );
                })}
            </ul>
            {keuzes.length > 0 ? (
                <p className="text-[11px] text-sky-900">
                    Gekozen: {keuzes.length} regel
                    {keuzes.length === 1 ? "" : "s"}
                </p>
            ) : null}
        </div>
    );
}
