"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";

import StatusBadge from "@/components/gereedschap/StatusBadge";
import { PageShell, SpecPanel, specInputClassName } from "@/components/ui/SpecLayout";

type Asset = {
    id: string;
    code: string;
    name: string;
    categoryLabel: string;
    status: string;
    busKenteken: string | null;
    photoUrl: string | null;
    archivedAt: string | null;
    assignedUser: { id: string; name: string | null } | null;
};

export default function GereedschapArchiefPage() {
    const [assets, setAssets] = useState<Asset[]>([]);
    const [q, setQ] = useState("");
    const [error, setError] = useState("");
    const [forbidden, setForbidden] = useState(false);
    const [canManage, setCanManage] = useState(false);
    const [loading, setLoading] = useState(true);

    const load = useCallback(async () => {
        setLoading(true);
        setError("");
        try {
            const params = new URLSearchParams({ archived: "1" });
            if (q.trim()) params.set("q", q.trim());
            const res = await fetch(`/api/gereedschap/assets?${params}`);
            if (res.status === 403) {
                setForbidden(true);
                setAssets([]);
                return;
            }
            const data = await res.json().catch(() => ({}));
            if (!res.ok) {
                setError(data.error || "Laden mislukt");
                return;
            }
            if (!data.caps?.canManage && !data.caps?.canViewAll) {
                setForbidden(true);
            }
            setCanManage(Boolean(data.caps?.canManage));
            setAssets(data.assets || []);
        } catch {
            setError("Laden mislukt");
        } finally {
            setLoading(false);
        }
    }, [q]);

    useEffect(() => {
        load();
    }, [load]);

    async function restoreAsset(id: string) {
        const res = await fetch(`/api/gereedschap/assets/${id}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ archive: false }),
        });
        if (!res.ok) {
            const data = await res.json().catch(() => ({}));
            setError(data.error || "Terugzetten mislukt");
            return;
        }
        await load();
    }

    async function deleteAsset(a: Asset) {
        if (
            !confirm(
                `${a.code} (${a.name}) definitief verwijderen? Dit kan niet ongedaan worden.`
            )
        ) {
            return;
        }
        const res = await fetch(`/api/gereedschap/assets/${a.id}`, {
            method: "DELETE",
        });
        if (!res.ok) {
            const data = await res.json().catch(() => ({}));
            setError(data.error || "Verwijderen mislukt");
            return;
        }
        await load();
    }

    if (forbidden) {
        return (
            <PageShell>
                <h1 className="text-2xl font-bold">Archief</h1>
                <p className="text-slate-600">
                    Geen overzichts- of beheerrechten voor het gereedschapsarchief.
                </p>
                <Link href="/gereedschap" className="text-[#0066FF] underline">
                    Terug naar hub
                </Link>
            </PageShell>
        );
    }

    return (
        <PageShell>
            <header className="flex flex-wrap items-end justify-between gap-3">
                <div>
                    <p className="text-sm text-[#0066FF] font-semibold">
                        Tool &amp; Safety Management
                    </p>
                    <h1 className="text-2xl font-bold">Archief</h1>
                    <p className="text-sm text-slate-500">
                        Gearchiveerde gereedschappen, ladders en blussers.
                        Vanuit hier kun je ze terugzetten of definitief
                        verwijderen.
                    </p>
                </div>
                <Link
                    href="/gereedschap"
                    className="text-sm text-[#0066FF] underline"
                >
                    ← Hub
                </Link>
            </header>

            {error ? (
                <p className="rounded-xl border border-red-200 bg-red-50 p-3 text-red-700 text-sm">
                    {error}
                </p>
            ) : null}

            <SpecPanel title="Gearchiveerde items">
                <label className="block text-sm max-w-sm">
                    <span className="text-gray-600">Zoeken</span>
                    <input
                        className={specInputClassName}
                        value={q}
                        onChange={(e) => setQ(e.target.value)}
                        placeholder="Naam of code…"
                    />
                </label>
                <div className="mt-4 overflow-x-auto">
                    {loading ? (
                        <p className="text-sm text-slate-500">Laden…</p>
                    ) : assets.length === 0 ? (
                        <p className="text-sm text-slate-500">
                            Geen gearchiveerde items.
                        </p>
                    ) : (
                        <table className="min-w-full text-sm">
                            <thead>
                                <tr className="text-left text-slate-500 border-b">
                                    <th className="py-2 pr-2 w-12">Foto</th>
                                    <th className="py-2 pr-3">Code</th>
                                    <th className="py-2 pr-3">Naam</th>
                                    <th className="py-2 pr-3 hidden sm:table-cell">
                                        Status
                                    </th>
                                    <th className="py-2 pr-3 hidden md:table-cell">
                                        Gearchiveerd
                                    </th>
                                    <th className="py-2 pr-3">Acties</th>
                                </tr>
                            </thead>
                            <tbody>
                                {assets.map((a) => (
                                    <tr
                                        key={a.id}
                                        className="border-b border-slate-100"
                                    >
                                        <td className="py-2 pr-2">
                                            {a.photoUrl ? (
                                                // eslint-disable-next-line @next/next/no-img-element
                                                <img
                                                    src={a.photoUrl}
                                                    alt=""
                                                    className="h-10 w-10 rounded-lg border border-slate-200 object-cover bg-white"
                                                />
                                            ) : (
                                                <span className="flex h-10 w-10 items-center justify-center rounded-lg border border-dashed border-slate-200 text-[10px] text-slate-400">
                                                    —
                                                </span>
                                            )}
                                        </td>
                                        <td className="py-2 pr-3 font-mono text-[#0066FF]">
                                            {a.code}
                                        </td>
                                        <td className="py-2 pr-3">{a.name}</td>
                                        <td className="py-2 pr-3 hidden sm:table-cell">
                                            <StatusBadge status={a.status} />
                                        </td>
                                        <td className="py-2 pr-3 hidden md:table-cell text-slate-500">
                                            {a.archivedAt
                                                ? new Date(
                                                      a.archivedAt
                                                  ).toLocaleDateString("nl-NL")
                                                : "—"}
                                        </td>
                                        <td className="py-2 pr-3 space-x-2 whitespace-nowrap">
                                            {canManage ? (
                                                <>
                                                    <button
                                                        type="button"
                                                        className="text-[#0066FF] underline"
                                                        onClick={() =>
                                                            restoreAsset(a.id)
                                                        }
                                                    >
                                                        Terugzetten
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className="text-red-600 underline"
                                                        onClick={() =>
                                                            deleteAsset(a)
                                                        }
                                                    >
                                                        Verwijderen
                                                    </button>
                                                </>
                                            ) : null}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}
                </div>
            </SpecPanel>
        </PageShell>
    );
}
