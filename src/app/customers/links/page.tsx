"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { PageHeader, PageShell } from "@/components/ui/SpecLayout";

type Row = {
    id: string;
    name: string;
    aanvraagUrl: string;
    voorraadUrl: string;
};

function CopyCell({ url }: { url: string }) {
    const [ok, setOk] = useState(false);

    async function copy() {
        try {
            await navigator.clipboard.writeText(url);
        } catch {
            window.prompt("Kopieer de link:", url);
        }
        setOk(true);
        setTimeout(() => setOk(false), 1500);
    }

    return (
        <div className="flex min-w-0 items-center gap-2">
            <a
                href={url}
                target="_blank"
                rel="noreferrer"
                className="min-w-0 truncate text-xs text-[#0066FF] hover:underline"
                title={url}
            >
                {url}
            </a>
            <button
                type="button"
                onClick={() => void copy()}
                className="shrink-0 rounded-lg border border-slate-200 px-2 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
                {ok ? "✓" : "Kopieer"}
            </button>
        </div>
    );
}

export default function CustomerLinksPage() {
    const [items, setItems] = useState<Row[]>([]);
    const [search, setSearch] = useState("");
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [copiedAll, setCopiedAll] = useState(false);

    useEffect(() => {
        void fetch("/api/customers/links")
            .then(async (res) => {
                const data = await res.json();
                if (!res.ok) {
                    setError(data.error || "Laden mislukt");
                    return;
                }
                setItems(data.items || []);
            })
            .catch(() => setError("Laden mislukt"))
            .finally(() => setLoading(false));
    }, []);

    const filtered = useMemo(() => {
        const q = search.trim().toLowerCase();
        if (!q) return items;
        return items.filter((r) => r.name.toLowerCase().includes(q));
    }, [items, search]);

    async function copyTable() {
        const lines = [
            ["Opdrachtgever", "Aanvraaglink", "Voorraadlink"].join("\t"),
            ...filtered.map((r) =>
                [r.name, r.aanvraagUrl, r.voorraadUrl].join("\t")
            ),
        ].join("\n");
        try {
            await navigator.clipboard.writeText(lines);
        } catch {
            window.prompt("Kopieer de tabel:", lines);
        }
        setCopiedAll(true);
        setTimeout(() => setCopiedAll(false), 2000);
    }

    return (
        <PageShell>
            <PageHeader
                title="Links per opdrachtgever"
                subtitle="Aanvraaglink en voorraadlink van iedere opdrachtgever."
                actions={
                    <div className="flex flex-wrap gap-2">
                        <Link
                            href="/customers"
                            className="rounded-xl border px-4 py-2 text-sm font-semibold"
                        >
                            Terug
                        </Link>
                        <button
                            type="button"
                            onClick={() => void copyTable()}
                            className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700"
                        >
                            {copiedAll
                                ? "✓ Tabel gekopieerd"
                                : "Kopieer tabel"}
                        </button>
                    </div>
                }
            />

            <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Zoeken op naam…"
                className="w-full max-w-md rounded-xl border border-slate-200 px-3 py-2 text-sm"
            />

            {error ? <p className="text-sm text-red-600">{error}</p> : null}
            {loading ? (
                <p className="text-sm text-slate-500">Links laden…</p>
            ) : (
                <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
                    <table className="w-full min-w-[56rem] text-left text-sm">
                        <thead>
                            <tr className="border-b bg-[#0066FF] text-white">
                                <th className="px-3 py-2 font-semibold">
                                    Opdrachtgever
                                </th>
                                <th className="px-3 py-2 font-semibold">
                                    Aanvraaglink
                                </th>
                                <th className="px-3 py-2 font-semibold">
                                    Voorraadlink
                                </th>
                            </tr>
                        </thead>
                        <tbody>
                            {filtered.length === 0 ? (
                                <tr>
                                    <td
                                        colSpan={3}
                                        className="px-3 py-8 text-center text-slate-500"
                                    >
                                        Geen opdrachtgevers.
                                    </td>
                                </tr>
                            ) : (
                                filtered.map((row, i) => (
                                    <tr
                                        key={row.id}
                                        className={`border-b border-slate-100 ${
                                            i % 2 === 1
                                                ? "bg-slate-50"
                                                : "bg-white"
                                        }`}
                                    >
                                        <td className="whitespace-nowrap px-3 py-2 font-medium text-slate-900">
                                            {row.name}
                                        </td>
                                        <td className="px-3 py-2">
                                            <CopyCell url={row.aanvraagUrl} />
                                        </td>
                                        <td className="px-3 py-2">
                                            <CopyCell url={row.voorraadUrl} />
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            )}
        </PageShell>
    );
}
