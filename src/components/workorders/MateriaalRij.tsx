"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import type {
    KlaarzetMateriaal,
    MateriaalSoortKey,
    VoorraadGebruikPick,
} from "@/lib/klaarzetMateriaal";

type StockRow = {
    id: string;
    name: string;
    articleCode: string;
    brand: string;
    type: string;
    serialNumber: string;
    quantity: number;
};

type ProjectKeuze = {
    id: string;
    number: string;
    name: string;
};

function projectLabel(project: ProjectKeuze): string {
    return `${project.number} · ${project.name}`;
}

function artikelNaam(item: {
    brand?: string;
    type?: string;
    name?: string;
    articleCode?: string;
}): string {
    const merkType = [item.brand, item.type]
        .map((v) => (v || "").trim())
        .filter(Boolean)
        .join(" ");
    if (merkType) return merkType;
    return (item.name || item.articleCode || "Artikel").trim();
}

function Chip({
    active,
    disabled,
    children,
    onToggle,
    warn,
}: {
    active: boolean;
    disabled: boolean;
    children: ReactNode;
    onToggle: () => void;
    warn?: boolean;
}) {
    return (
        <button
            type="button"
            disabled={disabled}
            onClick={onToggle}
            className={`
                rounded px-1.5 py-0.5 text-[10px] font-semibold
                border transition whitespace-nowrap
                disabled:opacity-35 disabled:cursor-not-allowed
                ${
                    active
                        ? "bg-emerald-100 text-emerald-800 border-emerald-300"
                        : warn
                          ? "bg-white text-gray-600 border-red-300"
                          : "bg-white text-gray-600 border-gray-200 hover:border-gray-300"
                }
            `}
        >
            {children}
        </button>
    );
}

export default function MateriaalRij({
    label,
    plh,
    aantal,
    geleverd,
    geprepareerd,
    klaargezet,
    opLocatie,
    nativeOsFlow,
    uitVoorraad,
    picks,
    soort,
    workorderId,
    onAantal,
    onGeleverd,
    onGeprepareerd,
    onKlaargezet,
    onOpLocatie,
    onUitVoorraad,
    onKlaarzetMateriaal,
}: {
    label: string;
    plh: string;
    aantal: string;
    geleverd: boolean;
    geprepareerd?: boolean;
    klaargezet: boolean;
    opLocatie: boolean;
    nativeOsFlow?: boolean;
    uitVoorraad: boolean;
    picks: VoorraadGebruikPick[];
    soort: MateriaalSoortKey;
    workorderId: string;
    onAantal: (v: string) => void;
    onGeleverd: (v: boolean) => void;
    onGeprepareerd?: (v: boolean) => void;
    onKlaargezet: (v: boolean) => void;
    onOpLocatie: (v: boolean) => void;
    onUitVoorraad: (v: boolean) => void;
    onKlaarzetMateriaal: (km: KlaarzetMateriaal) => void;
}) {
    const ingevuld = aantal.trim() !== "";
    const geleverdEffectief = geleverd || uitVoorraad;
    const statusOk =
        opLocatie
        || (
            geleverdEffectief
            && klaargezet
            && (!nativeOsFlow || Boolean(geprepareerd))
        );
    const nietInOrde = ingevuld && !statusOk;

    const [pickerOpen, setPickerOpen] = useState(false);
    const [laden, setLaden] = useState(false);
    const [fout, setFout] = useState("");
    const [klant, setKlant] = useState<string | null>(null);
    const [project, setProject] = useState<ProjectKeuze | null>(null);
    const [projecten, setProjecten] = useState<ProjectKeuze[]>([]);
    const [projectId, setProjectId] = useState("");
    const [items, setItems] = useState<StockRow[]>([]);
    const [qtyById, setQtyById] = useState<Record<string, string>>({});
    const [bezigId, setBezigId] = useState<string | null>(null);
    const [bezigPick, setBezigPick] = useState<number | null>(null);
    const geleverdVoorUitVoorraad = useRef<boolean | null>(null);

    function markeerKlaarUitVoorraad() {
        if (!geleverd) {
            onGeleverd(true);
        }
        if (nativeOsFlow && onGeprepareerd && !geprepareerd) {
            onGeprepareerd(true);
        }
        if (!klaargezet) {
            onKlaargezet(true);
        }
    }

    function herstelGeleverdNaUitVoorraad() {
        const eerder = geleverdVoorUitVoorraad.current;
        geleverdVoorUitVoorraad.current = null;
        if (klaargezet || Boolean(geprepareerd)) {
            return;
        }
        if (eerder !== true) {
            onGeleverd(false);
        }
    }

    useEffect(() => {
        if (!uitVoorraad || !ingevuld) {
            return;
        }
        markeerKlaarUitVoorraad();
        // Alleen bijzetten wanneer Uit voorraad al aan staat.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [uitVoorraad, ingevuld]);

    async function openPicker() {
        setPickerOpen(true);
        setLaden(true);
        setFout("");
        try {
            const res = await fetch(
                `/api/workorders/${workorderId}/voorraad-gebruik`
            );
            const data = await res.json();
            if (!res.ok) {
                setFout(data?.error || "Voorraad laden mislukt");
                setItems([]);
                return;
            }
            setKlant(data.customerName || null);
            const gekoppeld =
                data.project && typeof data.project.id === "string"
                    ? (data.project as ProjectKeuze)
                    : null;
            const keuzes = Array.isArray(data.projects)
                ? (data.projects as ProjectKeuze[])
                : [];
            setProject(gekoppeld);
            setProjecten(keuzes);
            setProjectId(gekoppeld?.id || (keuzes.length === 1 ? keuzes[0].id : ""));
            const rows = Array.isArray(data.items) ? data.items : [];
            setItems(
                rows.map((row: StockRow) => ({
                    id: row.id,
                    name: row.name,
                    articleCode: row.articleCode || "",
                    brand: row.brand || "",
                    type: row.type || "",
                    serialNumber: row.serialNumber || "",
                    quantity: Number(row.quantity) || 0,
                }))
            );
        } catch {
            setFout("Voorraad laden mislukt");
        } finally {
            setLaden(false);
        }
    }

    async function gebruikItem(item: StockRow) {
        const raw = item.serialNumber ? "1" : (qtyById[item.id] ?? "1");
        const quantity = Math.round(Number(raw));
        if (!Number.isFinite(quantity) || quantity < 1) {
            setFout("Kies een geldig aantal");
            return;
        }
        if (quantity > item.quantity) {
            setFout(`Er zijn maar ${item.quantity} op voorraad`);
            return;
        }
        if (!project && projecten.length > 0 && !projectId) {
            setFout("Kies een project om dit daar te boeken en te loggen.");
            return;
        }
        setBezigId(item.id);
        setFout("");
        try {
            const res = await fetch(
                `/api/workorders/${workorderId}/voorraad-gebruik`,
                {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        itemId: item.id,
                        quantity,
                        soort,
                        projectId: project?.id || projectId || undefined,
                    }),
                }
            );
            const data = await res.json();
            if (!res.ok) {
                setFout(data?.error || "Bijwerken mislukt");
                return;
            }
            if (data.klaarzetMateriaal) {
                onKlaarzetMateriaal(data.klaarzetMateriaal);
            }
            if (data.project && typeof data.project.id === "string") {
                setProject(data.project as ProjectKeuze);
                setProjectId(data.project.id);
            }
            setItems((prev) =>
                prev.map((row) =>
                    row.id === item.id
                        ? {
                            ...row,
                            quantity: Math.max(0, row.quantity - quantity),
                        }
                        : row
                )
            );
        } catch {
            setFout("Bijwerken mislukt");
        } finally {
            setBezigId(null);
        }
    }

    async function verwijderPick(index: number) {
        setBezigPick(index);
        setFout("");
        try {
            const res = await fetch(
                `/api/workorders/${workorderId}/voorraad-gebruik`,
                {
                    method: "DELETE",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        soort,
                        pickIndex: index,
                    }),
                }
            );
            const data = await res.json();
            if (!res.ok) {
                setFout(data?.error || "Terugboeken mislukt");
                return;
            }
            if (data.klaarzetMateriaal) {
                onKlaarzetMateriaal(data.klaarzetMateriaal);
            }
            const qty = picks[index]?.quantity ?? 0;
            const itemId = picks[index]?.itemId;
            if (itemId && qty) {
                setItems((prev) =>
                    prev.map((row) =>
                        row.id === itemId
                            ? { ...row, quantity: row.quantity + qty }
                            : row
                    )
                );
            }
            const leftover = (data.klaarzetMateriaal?.[
                `${soort}VoorraadPicks`
            ] as unknown[]) ?? [];
            if (Array.isArray(leftover) && leftover.length === 0) {
                onUitVoorraad(false);
                herstelGeleverdNaUitVoorraad();
            }
        } catch {
            setFout("Terugboeken mislukt");
        } finally {
            setBezigPick(null);
        }
    }

    return (
        <div
            className={`
            flex flex-col gap-1 py-1.5
            border-b border-gray-100 last:border-0
            ${nietInOrde ? "bg-red-50/40 -mx-1 px-1 rounded" : ""}
        `}
        >
            <div className="flex items-center gap-2 min-w-0">
                <span className="w-[7.5rem] shrink-0 text-xs font-semibold text-gray-800">
                    {label}
                    {!ingevuld ? (
                        <span className="ml-1 font-normal text-gray-400">
                            n.v.t.
                        </span>
                    ) : null}
                </span>
                <input
                    type="text"
                    value={aantal}
                    onChange={(e) => onAantal(e.target.value)}
                    placeholder={plh}
                    className={`
                        min-w-0 flex-1 border rounded px-2 py-1 text-xs bg-white
                        placeholder:text-gray-400
                        ${nietInOrde ? "border-red-300" : "border-gray-200"}
                    `}
                />
            </div>

            <div className="grid grid-cols-3 gap-1 items-start sm:pl-[7.5rem]">
                <div className="justify-self-start flex flex-wrap items-center gap-1">
                    <Chip
                        active={geleverd && !uitVoorraad}
                        disabled={!ingevuld || opLocatie}
                        warn={
                            nietInOrde
                            && !geleverdEffectief
                            && !opLocatie
                        }
                        onToggle={() => onGeleverd(!geleverd)}
                    >
                        {nativeOsFlow ? "Binnengekomen" : "Geleverd"}
                    </Chip>
                    <Chip
                        active={uitVoorraad}
                        disabled={opLocatie}
                        warn={false}
                        onToggle={() => {
                            const next = !uitVoorraad;
                            onUitVoorraad(next);
                            if (next) {
                                geleverdVoorUitVoorraad.current = geleverd;
                                onGeleverd(true);
                                if (nativeOsFlow && onGeprepareerd) {
                                    onGeprepareerd(true);
                                }
                                onKlaargezet(true);
                                void openPicker();
                            } else {
                                setPickerOpen(false);
                                herstelGeleverdNaUitVoorraad();
                            }
                        }}
                    >
                        Uit voorraad
                    </Chip>
                    {nativeOsFlow && onGeprepareerd ? (
                        <Chip
                            active={Boolean(geprepareerd)}
                            disabled={!ingevuld || opLocatie}
                            warn={
                                nietInOrde
                                && !geprepareerd
                                && !opLocatie
                            }
                            onToggle={() => {
                                const next = !geprepareerd;
                                onGeprepareerd(next);
                                if (next) {
                                    onGeleverd(true);
                                }
                            }}
                        >
                            Geprepareerd
                        </Chip>
                    ) : null}
                </div>
                <div className="justify-self-center">
                    <Chip
                        active={klaargezet}
                        disabled={!ingevuld || opLocatie}
                        warn={nietInOrde && !klaargezet && !opLocatie}
                        onToggle={() => {
                            const next = !klaargezet;
                            onKlaargezet(next);
                            if (next) {
                                onGeleverd(true);
                            }
                        }}
                    >
                        Klaargezet
                    </Chip>
                </div>
                <div className="justify-self-end">
                    <Chip
                        active={opLocatie}
                        disabled={!ingevuld}
                        warn={nietInOrde && !opLocatie}
                        onToggle={() => onOpLocatie(!opLocatie)}
                    >
                        Op locatie
                    </Chip>
                </div>
            </div>

            {picks.length > 0 ? (
                <ul className="sm:pl-[7.5rem] text-[11px] text-gray-600 space-y-0.5">
                    {picks.map((pick, i) => (
                        <li
                            key={`${pick.itemId}-${i}`}
                            className="flex items-center gap-1.5"
                        >
                            <span className="min-w-0 flex-1">
                                {pick.quantity}× {pick.label} uit voorraad
                                {pick.projectLabel
                                    ? ` · geboekt op ${pick.projectLabel}`
                                    : ""}
                            </span>
                            <button
                                type="button"
                                title="Verwijderen en terug op voorraad"
                                disabled={bezigPick === i}
                                onClick={() => void verwijderPick(i)}
                                className="
                                    shrink-0 leading-none rounded
                                    px-1 text-sm text-gray-400
                                    hover:text-red-600 hover:bg-red-50
                                    disabled:opacity-40
                                "
                            >
                                ×
                            </button>
                        </li>
                    ))}
                </ul>
            ) : null}

            {pickerOpen ? (
                <div className="sm:pl-[7.5rem] rounded-lg border border-sky-200 bg-sky-50/60 p-2 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                        <p className="text-[11px] font-semibold text-sky-900">
                            {klant
                                ? `Voorraad ${klant}`
                                : "Voorraad opdrachtgever"}
                        </p>
                        <button
                            type="button"
                            className="text-[10px] text-sky-800 underline"
                            onClick={() => setPickerOpen(false)}
                        >
                            Sluiten
                        </button>
                    </div>
                    {project ? (
                        <p className="text-[11px] text-sky-900">
                            Wordt geboekt en gelogd op {projectLabel(project)}.
                        </p>
                    ) : projecten.length > 0 ? (
                        <label className="block text-[11px] text-sky-900">
                            Boek op project
                            <select
                                value={projectId}
                                onChange={(e) => setProjectId(e.target.value)}
                                className="mt-0.5 w-full rounded border border-sky-200 bg-white px-2 py-1 text-[11px]"
                            >
                                <option value="">Kies project</option>
                                {projecten.map((p) => (
                                    <option key={p.id} value={p.id}>
                                        {projectLabel(p)}
                                    </option>
                                ))}
                            </select>
                        </label>
                    ) : !laden ? (
                        <p className="text-[11px] text-gray-500">
                            Geen project van deze opdrachtgever. De afboeking
                            wordt alleen op de voorraad gelogd.
                        </p>
                    ) : null}
                    {laden ? (
                        <p className="text-[11px] text-gray-500">Laden…</p>
                    ) : null}
                    {fout ? (
                        <p className="text-[11px] text-red-700">{fout}</p>
                    ) : null}
                    {!laden && items.length === 0 && !fout ? (
                        <p className="text-[11px] text-gray-500">
                            Geen artikelen op de voorraadlijst van deze
                            opdrachtgever.
                        </p>
                    ) : null}
                    <ul className="space-y-1 max-h-56 overflow-y-auto">
                        {items.map((item) => (
                            <li
                                key={item.id}
                                className="flex items-center gap-2 rounded border border-white bg-white px-2 py-1"
                            >
                                <button
                                    type="button"
                                    disabled={
                                        item.quantity < 1
                                        || bezigId === item.id
                                    }
                                    onClick={() => void gebruikItem(item)}
                                    className="
                                        min-w-0 flex-1 text-left text-[11px]
                                        text-gray-800 disabled:opacity-40
                                    "
                                >
                                    <span className="font-semibold">
                                        {artikelNaam(item)}
                                    </span>
                                    {item.articleCode
                                    && !artikelNaam(item).includes(
                                        item.articleCode
                                    ) ? (
                                        <span className="ml-1 text-gray-500">
                                            {item.articleCode}
                                        </span>
                                    ) : null}
                                    {item.serialNumber ? (
                                        <span className="ml-1 font-mono text-gray-600">
                                            S/N {item.serialNumber}
                                        </span>
                                    ) : null}
                                    <span className="ml-1 text-gray-400">
                                        ({item.quantity} op voorraad)
                                    </span>
                                </button>
                                {item.serialNumber ? null : (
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
                                    className="w-12 border border-gray-200 rounded px-1 py-0.5 text-[11px]"
                                />
                                )}
                            </li>
                        ))}
                    </ul>
                    <p className="text-[10px] text-gray-500">
                        Klik op een artikel om het direct van de voorraad af te
                        boeken en op het project te loggen. Bij een serienummer
                        gaat het om dat ene stuk.
                    </p>
                </div>
            ) : null}
        </div>
    );
}
