"use client";

import { useEffect, useMemo, useState } from "react";
import { X } from "lucide-react";
import {
    STICKER_PRESETS,
    computeQrSheetLayout,
    type StickerPresetId,
} from "@/lib/gereedschap/qrSheetLayout";
import { TOOL_CATEGORIES, TOOL_CATEGORY_LABELS } from "@/constants/gereedschap";
import { normalizeKenteken, uniqueKentekens } from "@/constants/voertuigen";
import { specInputClassName, specSelectClassName } from "@/components/ui/SpecLayout";

type Asset = {
    id: string;
    code: string;
    name: string;
    category: string;
    busKenteken: string | null;
    assignedUser: { id: string; name: string | null } | null;
};

type UserOpt = { id: string; name: string | null };

export default function GereedschapQrPrintDialog({
    open,
    onClose,
    assets,
    users = [],
    preselectedIds = [],
}: {
    open: boolean;
    onClose: () => void;
    assets: Asset[];
    users?: UserOpt[];
    preselectedIds?: string[];
}) {
    const [allOn, setAllOn] = useState(preselectedIds.length === 0);
    const [filterUser, setFilterUser] = useState(false);
    const [filterBus, setFilterBus] = useState(false);
    const [filterType, setFilterType] = useState(false);
    const [filterCat, setFilterCat] = useState(false);
    const [filterManual, setFilterManual] = useState(preselectedIds.length > 0);
    const [filterUnassigned, setFilterUnassigned] = useState(false);
    const [userId, setUserId] = useState("");
    const [bus, setBus] = useState("");
    const [typeName, setTypeName] = useState("");
    const [category, setCategory] = useState("");
    const [picked, setPicked] = useState<string[]>(preselectedIds);
    const [preset, setPreset] = useState<StickerPresetId>("40");
    const [customW, setCustomW] = useState(40);
    const [customH, setCustomH] = useState(40);
    const [copies, setCopies] = useState(1);
    const [landscape, setLandscape] = useState(false);
    const [marginMm, setMarginMm] = useState(10);
    const [gapMm, setGapMm] = useState(2);
    const [startRow, setStartRow] = useState(1);
    const [startCol, setStartCol] = useState(1);
    const [showLogo, setShowLogo] = useState(true);
    const [showCut, setShowCut] = useState(true);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const [previewHtml, setPreviewHtml] = useState("");
    const [stats, setStats] = useState<{
        uniqueAssets: number;
        stickerCount: number;
        pageCount: number;
        perPage: number;
    } | null>(null);

    useEffect(() => {
        if (!open) return;
        setPicked(preselectedIds);
        setFilterManual(preselectedIds.length > 0);
        setAllOn(preselectedIds.length === 0);
        setPreviewHtml("");
        setStats(null);
        setError("");
    }, [open, preselectedIds]);

    const kentekens = uniqueKentekens(assets.map((a) => a.busKenteken));
    const names = useMemo(
        () => [...new Set(assets.map((a) => a.name).filter(Boolean))].sort(),
        [assets]
    );

    const filtered = useMemo(() => {
        return assets.filter((a) => {
            if (filterUser && userId && a.assignedUser?.id !== userId) return false;
            if (filterBus && bus && normalizeKenteken(a.busKenteken) !== bus) return false;
            if (filterType && typeName && a.name !== typeName) return false;
            if (filterCat && category && a.category !== category) return false;
            if (filterUnassigned && a.assignedUser) return false;
            if (filterManual && picked.length > 0 && !picked.includes(a.id)) {
                return false;
            }
            return true;
        });
    }, [
        assets,
        filterUser,
        userId,
        filterBus,
        bus,
        filterType,
        typeName,
        filterCat,
        category,
        filterUnassigned,
        filterManual,
        picked,
    ]);

    const size = STICKER_PRESETS.find((p) => p.id === preset) ?? STICKER_PRESETS[1];
    const stickerW = preset === "custom" ? customW : size.width;
    const stickerH = preset === "custom" ? customH : size.height;

    const layout = computeQrSheetLayout({
        landscape,
        stickerWidthMm: stickerW,
        stickerHeightMm: stickerH,
        marginMm,
        gapMm,
        copies,
        startRow,
        startCol,
        assetIds: filtered.map((a) => a.id),
    });

    const payload = () => ({
        assetIds: filtered.map((a) => a.id),
        landscape,
        stickerWidthMm: stickerW,
        stickerHeightMm: stickerH,
        marginMm,
        gapMm,
        copies,
        startRow,
        startCol,
        showLogo,
        showCut,
    });

    async function loadPreview() {
        setBusy(true);
        setError("");
        try {
            const res = await fetch("/api/gereedschap/qr-sheet", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ ...payload(), format: "html" }),
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) {
                setError(data.error || "Voorbeeld maken mislukt");
                return;
            }
            setPreviewHtml(data.html || "");
            setStats(data.stats || null);
        } catch {
            setError("Voorbeeld maken mislukt");
        } finally {
            setBusy(false);
        }
    }

    async function downloadPdf() {
        setBusy(true);
        setError("");
        try {
            const res = await fetch("/api/gereedschap/qr-sheet", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ ...payload(), format: "pdf" }),
            });
            if (!res.ok) {
                const data = await res.json().catch(() => ({}));
                setError(data.error || "PDF maken mislukt");
                return;
            }
            const blob = await res.blob();
            const href = URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = href;
            a.download = "MDB_Gereedschap_QR-stickers.pdf";
            a.click();
            URL.revokeObjectURL(href);
        } catch {
            setError("PDF maken mislukt");
        } finally {
            setBusy(false);
        }
    }

    async function printNow() {
        setBusy(true);
        setError("");
        try {
            const res = await fetch("/api/gereedschap/qr-sheet", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ ...payload(), format: "html" }),
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) {
                setError(data.error || "Afdrukken mislukt");
                return;
            }
            const w = window.open("", "_blank");
            if (!w) {
                setError("Pop-up geblokkeerd. Sta pop-ups toe of download de PDF.");
                return;
            }
            w.document.open();
            w.document.write(data.html);
            w.document.close();
            w.focus();
            w.onload = () => w.print();
            setTimeout(() => w.print(), 400);
        } catch {
            setError("Afdrukken mislukt");
        } finally {
            setBusy(false);
        }
    }

    function togglePick(id: string) {
        setPicked((prev) =>
            prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
        );
        setFilterManual(true);
        setAllOn(false);
    }

    if (!open) return null;

    const Chip = ({
        on,
        label,
        onClick,
    }: {
        on: boolean;
        label: string;
        onClick: () => void;
    }) => (
        <button
            type="button"
            onClick={onClick}
            className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${
                on
                    ? "bg-[#0066FF] text-white border-[#0066FF]"
                    : "bg-white text-slate-700 border-slate-300"
            }`}
        >
            {label}
        </button>
    );

    return (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center sm:p-4">
            <div className="flex max-h-[96vh] w-full max-w-5xl flex-col overflow-hidden rounded-t-2xl bg-white shadow-xl sm:rounded-2xl">
                <header className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                    <div>
                        <p className="text-xs font-semibold text-[#0066FF]">
                            MDB Networks | Gereedschapsbeheer
                        </p>
                        <h2 className="text-lg font-bold">QR-codes afdrukken</h2>
                    </div>
                    <button type="button" onClick={onClose} aria-label="Sluiten">
                        <X className="h-5 w-5" />
                    </button>
                </header>

                <div className="grid gap-4 overflow-y-auto p-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
                    <div className="space-y-3">
                        <p className="text-xs font-semibold uppercase text-slate-500">
                            Gereedschap selecteren op
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                            <Chip
                                on={allOn && !filterUser && !filterBus && !filterType && !filterCat && !filterManual && !filterUnassigned}
                                label="Alle gereedschappen"
                                onClick={() => {
                                    setAllOn(true);
                                    setFilterUser(false);
                                    setFilterBus(false);
                                    setFilterType(false);
                                    setFilterCat(false);
                                    setFilterManual(false);
                                    setFilterUnassigned(false);
                                    setPicked([]);
                                }}
                            />
                            <Chip on={filterUser} label="Per monteur" onClick={() => { setFilterUser((v) => !v); setAllOn(false); }} />
                            <Chip on={filterBus} label="Per bedrijfsauto" onClick={() => { setFilterBus((v) => !v); setAllOn(false); }} />
                            <Chip on={filterType} label="Per type" onClick={() => { setFilterType((v) => !v); setAllOn(false); }} />
                            <Chip on={filterCat} label="Per categorie" onClick={() => { setFilterCat((v) => !v); setAllOn(false); }} />
                            <Chip on={filterManual} label="Handmatige selectie" onClick={() => { setFilterManual((v) => !v); setAllOn(false); }} />
                            <Chip on={filterUnassigned} label="Niet toegewezen" onClick={() => { setFilterUnassigned((v) => !v); setAllOn(false); }} />
                        </div>

                        {filterUser ? (
                            <select className={specSelectClassName} value={userId} onChange={(e) => setUserId(e.target.value)}>
                                <option value="">Kies monteur</option>
                                {users.map((u) => (
                                    <option key={u.id} value={u.id}>{u.name || u.id}</option>
                                ))}
                            </select>
                        ) : null}
                        {filterBus ? (
                            <select className={specSelectClassName} value={bus} onChange={(e) => setBus(e.target.value)}>
                                <option value="">Kies kenteken</option>
                                {kentekens.map((k) => (
                                    <option key={k} value={k}>{k}</option>
                                ))}
                            </select>
                        ) : null}
                        {filterType ? (
                            <select className={specSelectClassName} value={typeName} onChange={(e) => setTypeName(e.target.value)}>
                                <option value="">Kies type / naam</option>
                                {names.map((n) => (
                                    <option key={n} value={n}>{n}</option>
                                ))}
                            </select>
                        ) : null}
                        {filterCat ? (
                            <select className={specSelectClassName} value={category} onChange={(e) => setCategory(e.target.value)}>
                                <option value="">Kies categorie</option>
                                {TOOL_CATEGORIES.map((c) => (
                                    <option key={c} value={c}>MDB-{c} — {TOOL_CATEGORY_LABELS[c]}</option>
                                ))}
                            </select>
                        ) : null}

                        {filterManual ? (
                            <div className="max-h-40 overflow-y-auto rounded-xl border border-slate-200 p-2 text-sm">
                                {filtered.map((a) => (
                                    <label key={a.id} className="flex items-center gap-2 py-0.5">
                                        <input
                                            type="checkbox"
                                            checked={picked.includes(a.id)}
                                            onChange={() => togglePick(a.id)}
                                        />
                                        <span className="font-mono text-[#0066FF]">{a.code}</span>
                                        <span className="truncate">{a.name}</span>
                                    </label>
                                ))}
                            </div>
                        ) : null}

                        <div className="grid grid-cols-2 gap-2">
                            <label className="text-xs">
                                Stickerformaat
                                <select className={specSelectClassName} value={preset} onChange={(e) => setPreset(e.target.value as StickerPresetId)}>
                                    {STICKER_PRESETS.map((p) => (
                                        <option key={p.id} value={p.id}>{p.label}</option>
                                    ))}
                                </select>
                            </label>
                            <label className="text-xs">
                                Papier
                                <select className={specSelectClassName} value={landscape ? "land" : "port"} onChange={(e) => setLandscape(e.target.value === "land")}>
                                    <option value="port">A4 – staand</option>
                                    <option value="land">A4 – liggend</option>
                                </select>
                            </label>
                            {preset === "custom" ? (
                                <>
                                    <label className="text-xs">Breedte mm
                                        <input type="number" className={specInputClassName} value={customW} onChange={(e) => setCustomW(Number(e.target.value))} />
                                    </label>
                                    <label className="text-xs">Hoogte mm
                                        <input type="number" className={specInputClassName} value={customH} onChange={(e) => setCustomH(Number(e.target.value))} />
                                    </label>
                                </>
                            ) : null}
                            <label className="text-xs">Exemplaren per QR
                                <input type="number" min={1} max={20} className={specInputClassName} value={copies} onChange={(e) => setCopies(Number(e.target.value))} />
                            </label>
                            <label className="text-xs">Marge mm
                                <input type="number" min={0} max={30} className={specInputClassName} value={marginMm} onChange={(e) => setMarginMm(Number(e.target.value))} />
                            </label>
                            <label className="text-xs">Tussenruimte mm
                                <input type="number" min={0} max={15} className={specInputClassName} value={gapMm} onChange={(e) => setGapMm(Number(e.target.value))} />
                            </label>
                            <label className="text-xs">Start rij
                                <input type="number" min={1} max={layout.rows} className={specInputClassName} value={startRow} onChange={(e) => setStartRow(Number(e.target.value))} />
                            </label>
                            <label className="text-xs">Start kolom
                                <input type="number" min={1} max={layout.cols} className={specInputClassName} value={startCol} onChange={(e) => setStartCol(Number(e.target.value))} />
                            </label>
                        </div>
                        <label className="flex items-center gap-2 text-sm">
                            <input type="checkbox" checked={showLogo} onChange={(e) => setShowLogo(e.target.checked)} />
                            MDB Networks-logo tonen
                        </label>
                        <label className="flex items-center gap-2 text-sm">
                            <input type="checkbox" checked={showCut} onChange={(e) => setShowCut(e.target.checked)} />
                            Snijlijnen tonen
                        </label>
                    </div>

                    <div className="space-y-3">
                        <div className="grid grid-cols-4 gap-2 text-center">
                            <Stat label="Gereedschappen" value={layout.uniqueAssets} />
                            <Stat label="Stickers" value={layout.stickerCount} />
                            <Stat label="Per A4" value={layout.perPage} />
                            <Stat label="A4-vellen" value={layout.pageCount} />
                        </div>
                        <p className="text-xs text-slate-500">
                            Afdrukvoorbeeld — A4 ({layout.pageWidthMm} × {layout.pageHeightMm} mm). {layout.cols}×{layout.rows} stickers per vel. Print op 100% / ware grootte.
                        </p>
                        <div className="overflow-auto rounded-xl border border-slate-200 bg-slate-50 p-2">
                            {previewHtml ? (
                                <iframe
                                    title="QR afdrukvoorbeeld"
                                    srcDoc={previewHtml}
                                    className="h-[420px] w-full bg-white"
                                />
                            ) : (
                                <p className="p-8 text-center text-sm text-slate-500">
                                    Kies filters en tik op Afdrukvoorbeeld.
                                </p>
                            )}
                        </div>
                        {error ? (
                            <p className="rounded-xl border border-red-200 bg-red-50 p-2 text-sm text-red-700">{error}</p>
                        ) : null}
                        {stats ? (
                            <p className="text-xs text-slate-500">
                                Voorbeeld: {stats.uniqueAssets} codes, {stats.stickerCount} stickers, {stats.pageCount} vel.
                            </p>
                        ) : null}
                        <div className="flex flex-wrap gap-2">
                            <button type="button" disabled={busy || filtered.length === 0} onClick={() => void loadPreview()} className="rounded-xl bg-[#0066FF] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
                                {busy ? "Bezig…" : "Afdrukvoorbeeld"}
                            </button>
                            <button type="button" disabled={busy || filtered.length === 0} onClick={() => void downloadPdf()} className="rounded-xl border border-[#0066FF] px-4 py-2 text-sm font-semibold text-[#0066FF] disabled:opacity-50">
                                PDF downloaden
                            </button>
                            <button type="button" disabled={busy || filtered.length === 0} onClick={() => void printNow()} className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-800 disabled:opacity-50">
                                Direct afdrukken
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}

function Stat({ label, value }: { label: string; value: number }) {
    return (
        <div className="rounded-xl border border-slate-200 bg-slate-50 px-2 py-2">
            <p className="text-[10px] uppercase tracking-wide text-slate-500">{label}</p>
            <p className="text-lg font-bold text-slate-900">{value}</p>
        </div>
    );
}
