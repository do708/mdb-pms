"use client";

import { Trash2, X } from "lucide-react";
import { specInputClassName } from "@/components/ui/SpecLayout";

export type PakbonReviewItem = {
    key: string;
    articleCode: string;
    brand: string;
    type: string;
    serialNumber: string;
    description: string;
    quantity: number;
};

function emptyItem(): PakbonReviewItem {
    return {
        key: `nieuw-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        articleCode: "",
        brand: "",
        type: "",
        serialNumber: "",
        description: "",
        quantity: 1,
    };
}

export function reviewItemsFromScan(
    items: Array<{
        articleCode?: string;
        brand?: string;
        type?: string;
        serialNumber?: string;
        description?: string;
        quantity?: number;
    }>
): PakbonReviewItem[] {
    return items.map((item, index) => ({
        key: `scan-${index}-${item.serialNumber || item.type || index}`,
        articleCode: item.articleCode || "",
        brand: item.brand || "",
        type: item.type || "",
        serialNumber: item.serialNumber || "",
        description: item.description || "",
        quantity: item.serialNumber ? 1 : Math.max(1, Number(item.quantity) || 1),
    }));
}

export default function PakbonScanReviewDialog({
    open,
    pakbonNaam,
    warning,
    error,
    items,
    busy,
    onChange,
    onClose,
    onConfirm,
}: {
    open: boolean;
    pakbonNaam: string;
    warning: string;
    error?: string;
    items: PakbonReviewItem[];
    busy: boolean;
    onChange: (items: PakbonReviewItem[]) => void;
    onClose: () => void;
    onConfirm: () => void;
}) {
    if (!open) return null;

    function update(key: string, patch: Partial<PakbonReviewItem>) {
        onChange(
            items.map((item) => {
                if (item.key !== key) return item;
                const next = { ...item, ...patch };
                if (next.serialNumber.trim()) next.quantity = 1;
                return next;
            })
        );
    }

    const geldig = items.filter(
        (item) =>
            item.brand.trim()
            || item.type.trim()
            || item.articleCode.trim()
            || item.description.trim()
    );

    return (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-0 sm:items-center sm:p-4">
            <div className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-t-2xl bg-white shadow-xl sm:rounded-2xl">
                <header className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                    <div>
                        <h2 className="text-lg font-bold text-slate-900">
                            Artikelen controleren
                        </h2>
                        <p className="text-xs text-slate-500">
                            {pakbonNaam
                                ? `${pakbonNaam}. Controleer artikel, aantal en serienummer. Pas aan waar nodig.`
                                : "Controleer artikel, aantal en serienummer. Pas aan waar nodig."}
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
                        aria-label="Sluiten"
                    >
                        <X className="h-5 w-5" />
                    </button>
                </header>

                <div className="space-y-3 overflow-y-auto p-4">
                    {error ? (
                        <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                            {error}
                        </p>
                    ) : null}
                    {warning ? (
                        <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-950">
                            {warning}
                        </p>
                    ) : (
                        <p className="text-sm text-slate-600">
                            Deze artikelen gaan pas naar de voorraadlijst als je
                            op Voeg toe drukt.
                        </p>
                    )}

                    <div className="overflow-x-auto rounded-xl border border-slate-200">
                        <table className="min-w-full text-left text-sm">
                            <thead className="bg-slate-50 text-xs font-semibold text-slate-600">
                                <tr>
                                    <th className="px-2 py-2">Artikelcode</th>
                                    <th className="px-2 py-2">Merk</th>
                                    <th className="px-2 py-2">Type</th>
                                    <th className="px-2 py-2">Serienummer</th>
                                    <th className="px-2 py-2">Omschrijving</th>
                                    <th className="px-2 py-2">Aantal</th>
                                    <th className="px-2 py-2" />
                                </tr>
                            </thead>
                            <tbody>
                                {items.length === 0 ? (
                                    <tr>
                                        <td
                                            colSpan={7}
                                            className="px-3 py-6 text-center text-sm text-slate-500"
                                        >
                                            Nog geen artikelen. Voeg een regel
                                            toe of sluit en gebruik de
                                            voorraadlijst.
                                        </td>
                                    </tr>
                                ) : (
                                    items.map((item) => (
                                        <tr
                                            key={item.key}
                                            className="border-t border-slate-100"
                                        >
                                            <td className="px-2 py-1.5">
                                                <input
                                                    value={item.articleCode}
                                                    onChange={(e) =>
                                                        update(item.key, {
                                                            articleCode:
                                                                e.target.value,
                                                        })
                                                    }
                                                    className={specInputClassName}
                                                />
                                            </td>
                                            <td className="px-2 py-1.5">
                                                <input
                                                    value={item.brand}
                                                    onChange={(e) =>
                                                        update(item.key, {
                                                            brand: e.target.value,
                                                        })
                                                    }
                                                    className={specInputClassName}
                                                />
                                            </td>
                                            <td className="px-2 py-1.5">
                                                <input
                                                    value={item.type}
                                                    onChange={(e) =>
                                                        update(item.key, {
                                                            type: e.target.value,
                                                        })
                                                    }
                                                    className={specInputClassName}
                                                />
                                            </td>
                                            <td className="px-2 py-1.5">
                                                <input
                                                    value={item.serialNumber}
                                                    onChange={(e) =>
                                                        update(item.key, {
                                                            serialNumber:
                                                                e.target.value,
                                                        })
                                                    }
                                                    className={specInputClassName}
                                                />
                                            </td>
                                            <td className="px-2 py-1.5">
                                                <input
                                                    value={item.description}
                                                    onChange={(e) =>
                                                        update(item.key, {
                                                            description:
                                                                e.target.value,
                                                        })
                                                    }
                                                    className={specInputClassName}
                                                />
                                            </td>
                                            <td className="px-2 py-1.5 w-20">
                                                <input
                                                    type="number"
                                                    min={1}
                                                    value={
                                                        item.serialNumber.trim()
                                                            ? 1
                                                            : item.quantity
                                                    }
                                                    disabled={Boolean(
                                                        item.serialNumber.trim()
                                                    )}
                                                    onChange={(e) =>
                                                        update(item.key, {
                                                            quantity: Math.max(
                                                                1,
                                                                Number(
                                                                    e.target
                                                                        .value
                                                                ) || 1
                                                            ),
                                                        })
                                                    }
                                                    className={specInputClassName}
                                                />
                                            </td>
                                            <td className="px-2 py-1.5">
                                                <button
                                                    type="button"
                                                    title="Regel verwijderen"
                                                    onClick={() =>
                                                        onChange(
                                                            items.filter(
                                                                (row) =>
                                                                    row.key
                                                                    !== item.key
                                                            )
                                                        )
                                                    }
                                                    className="rounded-lg p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600"
                                                >
                                                    <Trash2
                                                        className="h-4 w-4"
                                                        aria-hidden
                                                    />
                                                    <span className="sr-only">
                                                        Regel verwijderen
                                                    </span>
                                                </button>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>

                    <button
                        type="button"
                        onClick={() => onChange([...items, emptyItem()])}
                        className="text-sm font-semibold text-sky-700"
                    >
                        Artikel toevoegen
                    </button>
                </div>

                <footer className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 px-4 py-3">
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={busy}
                        className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 disabled:opacity-50"
                    >
                        Annuleren
                    </button>
                    <button
                        type="button"
                        onClick={onConfirm}
                        disabled={busy || geldig.length === 0}
                        className="rounded-xl bg-[#d6007e] px-5 py-2 text-sm font-semibold text-white disabled:opacity-50"
                    >
                        {busy ? "Toevoegen…" : "Voeg toe"}
                    </button>
                </footer>
            </div>
        </div>
    );
}
