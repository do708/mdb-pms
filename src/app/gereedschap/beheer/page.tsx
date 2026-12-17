"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";

import AssetFilters, {
    EMPTY_FILTERS,
    type AssetFilterState,
} from "@/components/gereedschap/AssetFilters";
import GereedschapPhotoField from "@/components/gereedschap/GereedschapPhotoField";
import GereedschapQrPreview from "@/components/gereedschap/GereedschapQrPreview";
import GereedschapQrPrintDialog from "@/components/gereedschap/GereedschapQrPrintDialog";
import StatusBadge from "@/components/gereedschap/StatusBadge";
import {
    assetStatusUrl,
    downloadMdbQrSticker,
} from "@/lib/gereedschap/qrStickerClient";
import {
    PageShell,
    SpecPanel,
    specInputClassName,
    specSelectClassName,
} from "@/components/ui/SpecLayout";
import {
    TOOL_CATEGORIES,
    TOOL_CATEGORY_LABELS,
    type ToolCategory,
} from "@/constants/gereedschap";
import { uniqueKentekens } from "@/constants/voertuigen";

type Asset = {
    id: string;
    code: string;
    name: string;
    category: string;
    categoryLabel: string;
    status: string;
    busKenteken: string | null;
    kantoor: boolean;
    photoUrl: string | null;
    serialNumber: string | null;
    purchasedAt?: string | null;
    assignedUser: { id: string; name: string | null; email: string } | null;
    qrPath: string;
    qrPngPath?: string;
};

type UserOpt = {
    id: string;
    name: string | null;
    email: string;
    kenteken?: string | null;
};

type CreatedAsset = {
    id: string;
    code: string;
    qrPath: string;
    qrPngPath: string;
};

export default function BeheerPortaalPage() {
    const [filters, setFilters] = useState<AssetFilterState>(EMPTY_FILTERS);
    const [assets, setAssets] = useState<Asset[]>([]);
    const [users, setUsers] = useState<UserOpt[]>([]);
    const [error, setError] = useState("");
    const [forbidden, setForbidden] = useState(false);
    const [canManage, setCanManage] = useState(false);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [created, setCreated] = useState<CreatedAsset | null>(null);

    const [name, setName] = useState("");
    const [category, setCategory] = useState<ToolCategory>("G");
    const [serialNumber, setSerialNumber] = useState("");
    const [busKenteken, setBusKenteken] = useState("");
    const [kantoor, setKantoor] = useState(false);
    const [assignedUserId, setAssignedUserId] = useState("");
    const [photoUrl, setPhotoUrl] = useState("");
    const [purchasedAt, setPurchasedAt] = useState("");
    const [selectedId, setSelectedId] = useState<string | null>(null);
    const [editingId, setEditingId] = useState<string | null>(null);
    const [printOpen, setPrintOpen] = useState(false);
    const [printIds, setPrintIds] = useState<string[]>([]);

    const kentekens = uniqueKentekens([
        ...users.map((u) => u.kenteken),
        ...assets.map((a) => a.busKenteken),
        busKenteken,
    ]);

    const load = useCallback(async () => {
        setLoading(true);
        setError("");
        try {
            const params = new URLSearchParams();
            params.set("limit", "2000");
            if (filters.q) params.set("q", filters.q);
            if (filters.bus) params.set("bus", filters.bus);
            if (filters.kantoor) params.set("kantoor", filters.kantoor);
            if (filters.status) params.set("status", filters.status);
            if (filters.category) params.set("category", filters.category);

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
    }, [filters]);

    useEffect(() => {
        load();
    }, [load]);

    useEffect(() => {
        fetch("/api/users")
            .then((r) => (r.ok ? r.json() : []))
            .then((list) => {
                if (Array.isArray(list)) {
                    setUsers(
                        list.map(
                            (u: {
                                id: string;
                                name: string | null;
                                email: string;
                                kenteken?: string | null;
                            }) => ({
                                id: u.id,
                                name: u.name,
                                email: u.email,
                                kenteken: u.kenteken ?? null,
                            })
                        )
                    );
                }
            })
            .catch(() => undefined);
    }, []);

    function resetForm() {
        setEditingId(null);
        setName("");
        setCategory("G");
        setSerialNumber("");
        setBusKenteken("");
        setKantoor(false);
        setAssignedUserId("");
        setPhotoUrl("");
        setPurchasedAt("");
    }

    function startEdit(a: Asset) {
        setCreated(null);
        setEditingId(a.id);
        setSelectedId(a.id);
        setName(a.name);
        setCategory(
            TOOL_CATEGORIES.includes(a.category as ToolCategory)
                ? (a.category as ToolCategory)
                : "G"
        );
        setSerialNumber(a.serialNumber || "");
        setBusKenteken(a.busKenteken || "");
        setKantoor(a.kantoor);
        setAssignedUserId(a.assignedUser?.id || "");
        setPhotoUrl(a.photoUrl || "");
        setPurchasedAt(
            a.purchasedAt ? a.purchasedAt.slice(0, 10) : ""
        );
        window.scrollTo({ top: 0, behavior: "smooth" });
    }

    function applyKenteken(plate: string) {
        setBusKenteken(plate);
        if (!plate) return;
        const match = users.find(
            (u) => (u.kenteken || "").toUpperCase() === plate.toUpperCase()
        );
        if (match) setAssignedUserId(match.id);
        setKantoor(false);
    }

    async function createAsset() {
        setSaving(true);
        setError("");
        setCreated(null);
        try {
            const res = await fetch("/api/gereedschap/assets", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    name,
                    category,
                    serialNumber: serialNumber || null,
                    busKenteken: busKenteken || null,
                    kantoor,
                    assignedUserId: assignedUserId || null,
                    photoUrl: photoUrl || null,
                    purchasedAt: purchasedAt || null,
                }),
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) {
                setError(data.error || "Aanmaken mislukt");
                return;
            }
            const asset = data.asset as Asset | undefined;
            if (asset?.id && asset.code) {
                setCreated({
                    id: asset.id,
                    code: asset.code,
                    qrPath: asset.qrPath || `/asset/${asset.code}`,
                    qrPngPath:
                        asset.qrPngPath ||
                        `/api/gereedschap/assets/${asset.id}/qr`,
                });
                setSelectedId(asset.id);
            }
            resetForm();
            await load();
        } finally {
            setSaving(false);
        }
    }

    async function saveEdit() {
        if (!editingId) return;
        setSaving(true);
        setError("");
        try {
            const res = await fetch(`/api/gereedschap/assets/${editingId}`, {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    name,
                    serialNumber: serialNumber || null,
                    busKenteken: busKenteken || null,
                    kantoor,
                    assignedUserId: assignedUserId || null,
                    photoUrl: photoUrl || null,
                }),
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) {
                setError(data.error || "Wijzigen mislukt");
                return;
            }
            resetForm();
            await load();
        } finally {
            setSaving(false);
        }
    }

    async function archiveAsset(id: string) {
        if (!confirm("Asset archiveren? Het verdwijnt uit het register en komt in het archief.")) return;
        const res = await fetch(`/api/gereedschap/assets/${id}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ archive: true }),
        });
        if (!res.ok) {
            const data = await res.json().catch(() => ({}));
            setError(data.error || "Archiveren mislukt");
            return;
        }
        await load();
    }

    if (forbidden) {
        return (
            <PageShell>
                <h1 className="text-2xl font-bold">Beheerportaal</h1>
                <p className="text-slate-600">
                    Geen overzichts- of beheerrechten. Vraag Dominic of Linda om
                    de capability{" "}
                    <code className="text-sm">overzichtAlleAssets</code> of{" "}
                    <code className="text-sm">gereedschapBeheer</code>.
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
                        Beheerportaal
                    </p>
                    <h1 className="text-2xl font-bold">Gereedschapsregister</h1>
                    <p className="text-sm text-slate-500">
                        Toevoegen, toewijzen, QR exporteren. Publieke status:{" "}
                        <code className="text-xs">/asset/MDB-G-00001</code>
                    </p>
                </div>
                <div className="flex flex-wrap gap-3 items-center">
                    <button
                        type="button"
                        onClick={() => {
                            setPrintIds([]);
                            setPrintOpen(true);
                        }}
                        className="text-sm rounded-lg bg-[#0066FF] px-3 py-1.5 font-semibold text-white"
                    >
                        QR-codes afdrukken
                    </button>
                    <a
                        href="/api/gereedschap/export?format=pdf"
                        className="text-sm rounded-lg border border-slate-200 px-3 py-1.5 hover:bg-slate-50"
                    >
                        PDF-overzicht
                    </a>
                    <Link
                        href="/gereedschap/archief"
                        className="text-sm text-[#0066FF] underline"
                    >
                        Archief
                    </Link>
                    <Link
                        href="/gereedschap"
                        className="text-sm text-[#0066FF] underline"
                    >
                        ← Hub
                    </Link>
                </div>
            </header>

            {error ? (
                <p className="rounded-xl border border-red-200 bg-red-50 p-3 text-red-700 text-sm">
                    {error}
                </p>
            ) : null}

            {created ? (
                <SpecPanel title="Gereedschap toegevoegd">
                    <p className="text-sm text-slate-700">
                        Code{" "}
                        <span className="font-mono font-semibold text-[#0066FF]">
                            {created.code}
                        </span>{" "}
                        is actief. QR wijst naar de publieke statuspagina.
                    </p>
                    <GereedschapQrPreview
                        code={created.code}
                        qrPath={created.qrPath}
                    />
                    <button
                        type="button"
                        className="mt-2 text-slate-500 underline text-left text-sm"
                        onClick={() => setCreated(null)}
                    >
                        Sluiten
                    </button>
                </SpecPanel>
            ) : null}

            {canManage ? (
                <SpecPanel
                    title={
                        editingId
                            ? "Gereedschap wijzigen"
                            : "Gereedschap toevoegen"
                    }
                >
                    <div className="grid gap-3 sm:grid-cols-2">
                        <label className="text-sm block sm:col-span-2">
                            <span className="text-gray-600">Naam *</span>
                            <input
                                className={specInputClassName}
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                            />
                        </label>
                        <label className="text-sm block">
                            <span className="text-gray-600">Categorie</span>
                            <select
                                className={specSelectClassName}
                                value={category}
                                disabled={Boolean(editingId)}
                                onChange={(e) =>
                                    setCategory(e.target.value as ToolCategory)
                                }
                            >
                                {TOOL_CATEGORIES.map((c) => (
                                    <option key={c} value={c}>
                                        MDB-{c} — {TOOL_CATEGORY_LABELS[c]}
                                    </option>
                                ))}
                            </select>
                        </label>
                        <label className="text-sm block">
                            <span className="text-gray-600">Aanschafdatum</span>
                            <input
                                type="date"
                                className={specInputClassName}
                                value={purchasedAt}
                                onChange={(e) => setPurchasedAt(e.target.value)}
                            />
                        </label>
                        <label className="text-sm block">
                            <span className="text-gray-600">Serienummer</span>
                            <input
                                className={specInputClassName}
                                value={serialNumber}
                                onChange={(e) => setSerialNumber(e.target.value)}
                            />
                        </label>
                        <label className="text-sm block">
                            <span className="text-gray-600">Bus-kenteken</span>
                            <select
                                className={specSelectClassName}
                                value={busKenteken}
                                onChange={(e) => applyKenteken(e.target.value)}
                            >
                                <option value="">— geen bus —</option>
                                {kentekens.map((k) => (
                                    <option key={k} value={k}>
                                        {k}
                                    </option>
                                ))}
                            </select>
                        </label>
                        <label className="text-sm block">
                            <span className="text-gray-600">Toegewezen aan</span>
                            <select
                                className={specSelectClassName}
                                value={assignedUserId}
                                onChange={(e) => {
                                    const id = e.target.value;
                                    setAssignedUserId(id);
                                    const u = users.find((x) => x.id === id);
                                    if (u?.kenteken) {
                                        setBusKenteken(u.kenteken);
                                        setKantoor(false);
                                    }
                                }}
                            >
                                <option value="">— niemand —</option>
                                {users.map((u) => (
                                    <option key={u.id} value={u.id}>
                                        {u.name || u.email}
                                    </option>
                                ))}
                            </select>
                        </label>
                        <GereedschapPhotoField
                            value={photoUrl}
                            onChange={setPhotoUrl}
                            disabled={saving}
                        />
                        <label className="flex items-center gap-2 text-sm">
                            <input
                                type="checkbox"
                                checked={kantoor}
                                onChange={(e) => {
                                    const on = e.target.checked;
                                    setKantoor(on);
                                    if (on) setBusKenteken("");
                                }}
                            />
                            Staat op kantoor
                        </label>
                    </div>
                    <div className="mt-4 flex flex-wrap gap-3 items-center">
                        <button
                            type="button"
                            disabled={saving || !name.trim()}
                            onClick={editingId ? saveEdit : createAsset}
                            className="rounded-xl bg-[#0066FF] px-5 py-3 text-white font-semibold disabled:opacity-50"
                        >
                            {saving
                                ? "Opslaan…"
                                : editingId
                                  ? "Wijzigingen opslaan"
                                  : "Gereedschap toevoegen + QR"}
                        </button>
                        {editingId ? (
                            <button
                                type="button"
                                className="text-sm text-slate-500 underline"
                                onClick={resetForm}
                            >
                                Annuleren
                            </button>
                        ) : null}
                    </div>
                </SpecPanel>
            ) : (
                <p className="text-sm text-slate-500 rounded-xl border border-slate-200 bg-white p-4">
                    Alleen-lezen overzicht (geen beheer-capability). Filters
                    en QR blijven beschikbaar.
                </p>
            )}

            <SpecPanel title="Register">
                <AssetFilters
                    value={filters}
                    onChange={setFilters}
                    kentekens={kentekens}
                />
                <div className="mt-4 overflow-x-auto">
                    {loading ? (
                        <p className="text-sm text-slate-500">Laden…</p>
                    ) : assets.length === 0 ? (
                        <p className="text-sm text-slate-500">
                            Geen assets gevonden.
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
                                        Bus
                                    </th>
                                    <th className="py-2 pr-3 hidden md:table-cell">
                                        Locatie
                                    </th>
                                    <th className="py-2 pr-3">Acties</th>
                                </tr>
                            </thead>
                            <tbody>
                                {assets.map((a) => (
                                    <tr
                                        key={a.id}
                                        className={`border-b border-slate-100 ${
                                            selectedId === a.id
                                                ? "bg-sky-50/60"
                                                : ""
                                        }`}
                                    >
                                        <td className="py-2 pr-2 align-middle">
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
                                            <Link href={a.qrPath}>{a.code}</Link>
                                            <div className="sm:hidden mt-1">
                                                <StatusBadge status={a.status} />
                                            </div>
                                        </td>
                                        <td className="py-2 pr-3">{a.name}</td>
                                        <td className="py-2 pr-3 hidden sm:table-cell">
                                            <StatusBadge status={a.status} />
                                        </td>
                                        <td className="py-2 pr-3 hidden md:table-cell">
                                            {a.busKenteken || "—"}
                                        </td>
                                        <td className="py-2 pr-3 hidden md:table-cell">
                                            {a.kantoor
                                                ? "Kantoor"
                                                : a.assignedUser?.name || "—"}
                                        </td>
                                        <td className="py-2 pr-3 space-x-2 whitespace-nowrap">
                                            <button
                                                type="button"
                                                className="text-[#0066FF] underline"
                                                onClick={() =>
                                                    downloadMdbQrSticker(
                                                        assetStatusUrl(a.code),
                                                        a.code
                                                    )
                                                }
                                            >
                                                QR PNG
                                            </button>
                                            <button
                                                type="button"
                                                className="text-[#0066FF] underline"
                                                onClick={() => {
                                                    setPrintIds([a.id]);
                                                    setPrintOpen(true);
                                                }}
                                            >
                                                QR vel
                                            </button>
                                            <Link
                                                className="text-[#0066FF] underline"
                                                href={`/gereedschap/keuring?asset=${a.code}`}
                                            >
                                                Keur
                                            </Link>
                                            {canManage ? (
                                                <>
                                                    <button
                                                        type="button"
                                                        className="text-[#0066FF] underline"
                                                        onClick={() =>
                                                            startEdit(a)
                                                        }
                                                    >
                                                        Wijzig
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className="text-red-600 underline"
                                                        onClick={() =>
                                                            archiveAsset(a.id)
                                                        }
                                                    >
                                                        Archiveer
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
            <GereedschapQrPrintDialog
                open={printOpen}
                onClose={() => setPrintOpen(false)}
                assets={assets}
                users={users}
                preselectedIds={printIds}
            />
        </PageShell>
    );
}
