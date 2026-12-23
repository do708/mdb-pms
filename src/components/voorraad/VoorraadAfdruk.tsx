"use client";

import {
    stockItemLabel,
    type VoorraadItemDto,
} from "@/lib/voorraad/serialize";

function nlCounted(iso: string | null | undefined) {
    if (!iso) return "Nog niet geteld";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "Nog niet geteld";
    return d.toLocaleString("nl-NL", {
        timeZone: "Europe/Amsterdam",
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
    });
}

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

export default function VoorraadAfdruk({
    customerName,
    countedAt,
    items,
}: {
    customerName: string;
    countedAt: string | null;
    items: VoorraadItemDto[];
}) {
    const gedruktOp = new Date().toLocaleDateString("nl-NL", {
        day: "numeric",
        month: "long",
        year: "numeric",
    });
    const mutaties = items
        .flatMap((item) =>
            item.movements.map((m) => ({
                ...m,
                label: stockItemLabel(item),
                articleCode: item.articleCode,
            }))
        )
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    return (
        <div className="hidden print:block text-gray-900">
            <style>{`
                @media print {
                    @page {
                        size: A4 portrait;
                        margin: 12mm;
                    }
                    @page {
                        @top-left { content: none; }
                        @top-center { content: none; }
                        @top-right { content: none; }
                        @bottom-left { content: none; }
                        @bottom-center { content: none; }
                        @bottom-right { content: none; }
                    }
                }
            `}</style>

            <header className="mb-5 border-b-2 border-[#0066FF] pb-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                    src="/images/MDB-Logo.png"
                    alt="MDB Networks"
                    className="mb-3 h-10 w-auto object-contain"
                />
                <h1 className="text-xl font-bold">Voorraadlijst</h1>
                <dl className="mt-2 grid grid-cols-3 gap-x-4 gap-y-1 text-xs">
                    <div>
                        <dt className="text-gray-500">Opdrachtgever</dt>
                        <dd className="font-medium">{customerName || "—"}</dd>
                    </div>
                    <div>
                        <dt className="text-gray-500">Laatst geteld</dt>
                        <dd className="font-medium">{nlCounted(countedAt)}</dd>
                    </div>
                    <div>
                        <dt className="text-gray-500">Afgedrukt</dt>
                        <dd className="font-medium">{gedruktOp}</dd>
                    </div>
                </dl>
            </header>

            <table className="w-full border-collapse text-[11px]">
                <thead>
                    <tr className="border-b-2 border-[#0066FF] text-left">
                        <th className="py-1.5 pr-2 font-semibold">
                            Artikelcode
                        </th>
                        <th className="py-1.5 pr-2 font-semibold">Merk</th>
                        <th className="py-1.5 pr-2 font-semibold">Type</th>
                        <th className="py-1.5 pr-2 font-semibold">
                            Serienummer
                        </th>
                        <th className="py-1.5 pr-2 font-semibold">
                            Omschrijving
                        </th>
                        <th className="py-1.5 text-right font-semibold">
                            Aantal
                        </th>
                    </tr>
                </thead>
                <tbody>
                    {items.length === 0 ? (
                        <tr>
                            <td colSpan={6} className="py-4 text-gray-500">
                                Geen artikelen op voorraad.
                            </td>
                        </tr>
                    ) : (
                        items.map((item) => (
                            <tr
                                key={item.id}
                                className="border-b border-gray-200"
                            >
                                <td className="py-1 pr-2 font-mono">
                                    {item.articleCode || "—"}
                                </td>
                                <td className="py-1 pr-2">{item.brand || "—"}</td>
                                <td className="py-1 pr-2">{item.type || "—"}</td>
                                <td className="py-1 pr-2 font-mono">
                                    {item.serialNumber || "—"}
                                </td>
                                <td className="py-1 pr-2">
                                    {item.description || "—"}
                                </td>
                                <td className="py-1 text-right font-semibold tabular-nums">
                                    {item.quantity}
                                </td>
                            </tr>
                        ))
                    )}
                </tbody>
            </table>

            {mutaties.length > 0 ? (
                <section className="mt-6 break-inside-avoid-page">
                    <h2 className="mb-2 text-sm font-semibold text-[#0066FF]">
                        Mutaties
                    </h2>
                    <table className="w-full border-collapse text-[11px]">
                        <thead>
                            <tr className="border-b border-gray-300 text-left">
                                <th className="py-1.5 pr-2 font-semibold">
                                    Datum
                                </th>
                                <th className="py-1.5 pr-2 font-semibold">
                                    Artikel
                                </th>
                                <th className="py-1.5 pr-2 text-right font-semibold">
                                    Aantal
                                </th>
                                <th className="py-1.5 font-semibold">
                                    Waarheen / toelichting
                                </th>
                            </tr>
                        </thead>
                        <tbody>
                            {mutaties.map((m) => (
                                <tr
                                    key={m.id}
                                    className="border-b border-gray-200"
                                >
                                    <td className="whitespace-nowrap py-1 pr-2">
                                        {nlDate(m.createdAt)}
                                    </td>
                                    <td className="py-1 pr-2">
                                        {m.articleCode
                                            ? `${m.articleCode} · ${m.label}`
                                            : m.label}
                                    </td>
                                    <td className="py-1 pr-2 text-right tabular-nums font-semibold">
                                        {m.delta > 0 ? "+" : ""}
                                        {m.delta}
                                    </td>
                                    <td className="py-1">
                                        {m.destination || "—"}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </section>
            ) : null}
        </div>
    );
}
