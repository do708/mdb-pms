"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useSession } from "next-auth/react";
import {
    PageHeader,
    PageShell,
    SpecFieldLabel,
    SpecListRow,
    SpecPageCard,
    SpecPanel,
    specInputClassName,
} from "@/components/ui/SpecLayout";
import VoorraadLijst from "@/components/voorraad/VoorraadLijst";
import PakbonnenBlok, {
    type VoorraadPakbonDto,
} from "@/components/voorraad/PakbonnenBlok";
import type { VoorraadItemDto } from "@/lib/voorraad/serialize";

interface Klus {
    id: string;
    number: string;
    title: string;
    status: string;
    plannedDate: string | null;
    city: string | null;
    customerId: string | null;
    customer: { id: string; name: string } | null;
    assignedUser: { name: string | null } | null;
}

interface TeKoppelenPakbon {
    id: string;
    originalName: string | null;
    filename: string | null;
    createdAt: string;
}

interface Klant {
    id: string;
    name: string;
}

interface RecentePakbon {
    id: string;
    originalName: string | null;
    filename: string | null;
    createdAt: string;
    customerId: string | null;
    customerName: string | null;
    artikelCount: number;
    project?: string;
}

export default function PakbonnenPage() {
    const { data: session } = useSession();
    const role = session?.user?.role ?? "";
    const allowed =
        role === "admin" || role === "office" || role === "magazijn";

    const inputRef = useRef<HTMLInputElement | null>(null);
    const [dragging, setDragging] = useState(false);
    const [file, setFile] = useState<File | null>(null);
    const [klussen, setKlussen] = useState<Klus[]>([]);
    const [customers, setCustomers] = useState<Klant[]>([]);
    const [teKoppelen, setTeKoppelen] = useState<TeKoppelenPakbon[]>([]);
    const [recent, setRecent] = useState<RecentePakbon[]>([]);
    const [customerId, setCustomerId] = useState("");
    const [project, setProject] = useState("");
    const [klantZoek, setKlantZoek] = useState("");
    const [actievePakbonId, setActievePakbonId] = useState<string | null>(null);
    const [laatstePakbonId, setLaatstePakbonId] = useState<string | null>(null);
    const [selected, setSelected] = useState<Record<string, boolean>>({});
    const [q, setQ] = useState("");
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const [ok, setOk] = useState("");
    const [voorraad, setVoorraad] = useState<VoorraadItemDto[]>([]);
    const [pakbonnen, setPakbonnen] = useState<VoorraadPakbonDto[]>([]);
    const [voorraadLaden, setVoorraadLaden] = useState(false);

    async function laadLijst() {
        const response = await fetch("/api/pakbonnen");
        if (!response.ok) {
            return;
        }
        const data = await response.json();
        setKlussen(data.workorders ?? []);
        setTeKoppelen(data.teKoppelen ?? []);
        setCustomers(data.customers ?? []);
        setRecent(data.pakbonnen ?? []);
    }

    async function laadVoorraad(id: string) {
        if (!id) {
            setVoorraad([]);
            setPakbonnen([]);
            return;
        }
        setVoorraadLaden(true);
        try {
            const res = await fetch(`/api/customers/${id}/voorraad`);
            const data = await res.json();
            if (!res.ok) {
                setError(data.error || "Voorraad laden mislukt");
                return;
            }
            setVoorraad(data.items ?? []);
            setPakbonnen(Array.isArray(data.pakbonnen) ? data.pakbonnen : []);
        } catch {
            setError("Voorraad laden mislukt");
        } finally {
            setVoorraadLaden(false);
        }
    }

    useEffect(() => {
        void laadLijst();
    }, []);

    useEffect(() => {
        void laadVoorraad(customerId);
    }, [customerId]);

    const gekozenKlant = customers.find((c) => c.id === customerId) || null;

    const klantenGefilterd = useMemo(() => {
        const needle = klantZoek.trim().toLowerCase();
        if (!needle) return customers;
        return customers.filter((c) => c.name.toLowerCase().includes(needle));
    }, [customers, klantZoek]);

    const gefilterd = useMemo(() => {
        const needle = q.trim().toLowerCase();
        return klussen.filter((klus) => {
            if (customerId && klus.customerId && klus.customerId !== customerId) {
                return false;
            }
            if (!needle) return true;
            return [
                klus.number,
                klus.title,
                klus.city,
                klus.customer?.name,
                klus.assignedUser?.name,
            ]
                .filter(Boolean)
                .join(" ")
                .toLowerCase()
                .includes(needle);
        });
    }, [klussen, q, customerId]);

    const gekozen = Object.entries(selected)
        .filter(([, on]) => on)
        .map(([id]) => id);

    function takeFiles(list: FileList | File[] | null) {
        const next = list ? Array.from(list)[0] : null;
        if (next) {
            setFile(next);
            setError("");
            setOk("");
        }
    }

    async function koppelBestaande() {
        if (!actievePakbonId) {
            setError("Kies eerst een pakbon om te koppelen");
            return;
        }
        if (!customerId) {
            setError("Kies eerst een opdrachtgever");
            return;
        }

        setBusy(true);
        setError("");
        setOk("");

        try {
            const response = await fetch(`/api/pakbonnen/${actievePakbonId}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    customerId,
                    workorderIds: gekozen,
                    project,
                    scan: true,
                }),
            });
            const data = await response.json().catch(() => ({}));

            if (!response.ok) {
                setError(data.error || "Koppelen mislukt");
                return;
            }

            const added = Number(data.scan?.added) || 0;
            setOk(
                added > 0
                    ? `Pakbon gekoppeld aan ${gekozenKlant?.name || "de opdrachtgever"}. ${added} artikel${added === 1 ? "" : "en"} op de voorraadlijst gezet.`
                    : `Pakbon gekoppeld aan ${gekozenKlant?.name || "de opdrachtgever"}. ${data.scan?.warning || "Voeg de artikelen hieronder toe."}`
            );
            setProject("");
            setLaatstePakbonId(actievePakbonId);
            setActievePakbonId(null);
            setSelected({});
            await laadLijst();
            await laadVoorraad(customerId);
        } catch {
            setError("Koppelen mislukt");
        } finally {
            setBusy(false);
        }
    }

    async function opslaan() {
        if (!customerId) {
            setError("Kies eerst een opdrachtgever");
            return;
        }
        if (!file) {
            setError("Sleep of kies eerst een pakbon");
            return;
        }

        setBusy(true);
        setError("");
        setOk("");

        try {
            const body = new FormData();
            body.append("file", file);
            body.append("customerId", customerId);
            body.append("project", project);
            for (const id of gekozen) {
                body.append("workorderIds", id);
            }

            const response = await fetch("/api/pakbonnen", {
                method: "POST",
                body,
            });
            const data = await response.json().catch(() => ({}));

            if (!response.ok) {
                setError(data.error || "Uploaden mislukt");
                return;
            }

            const added = Number(data.scan?.added) || 0;
            setOk(
                added > 0
                    ? `Pakbon opgeslagen bij ${gekozenKlant?.name || "de opdrachtgever"}. ${added} artikel${added === 1 ? "" : "en"} automatisch op de voorraadlijst gezet.`
                    : `Pakbon opgeslagen bij ${gekozenKlant?.name || "de opdrachtgever"}. ${data.scan?.warning || "Voeg de artikelen hieronder toe."}`
            );
            setFile(null);
            setProject("");
            setSelected({});
            setLaatstePakbonId(data.pakbonId || null);
            await laadLijst();
            await laadVoorraad(customerId);
        } catch {
            setError("Uploaden mislukt");
        } finally {
            setBusy(false);
        }
    }

    async function addArtikel(
        fields: {
            articleCode: string;
            brand: string;
            type: string;
            serialNumber: string;
            description: string;
        },
        quantity: number,
        serialNumbers?: string[]
    ) {
        if (!customerId) return;
        setBusy(true);
        try {
            const res = await fetch(`/api/customers/${customerId}/voorraad`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    ...fields,
                    quantity,
                    serialNumbers,
                    pakbonId: laatstePakbonId,
                }),
            });
            const data = await res.json();
            if (!res.ok) {
                alert(data.error || "Toevoegen mislukt");
                return;
            }
            await laadVoorraad(customerId);
            await laadLijst();
        } finally {
            setBusy(false);
        }
    }

    async function patchArtikel(itemId: string, body: Record<string, unknown>) {
        if (!customerId) return;
        setBusy(true);
        try {
            const res = await fetch(
                `/api/customers/${customerId}/voorraad/${itemId}`,
                {
                    method: "PATCH",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(body),
                }
            );
            const data = await res.json();
            if (!res.ok) {
                alert(data.error || "Bijwerken mislukt");
                return;
            }
            await laadVoorraad(customerId);
        } finally {
            setBusy(false);
        }
    }

    if (!allowed) {
        return (
            <PageShell>
                <p className="text-sm text-gray-500">Geen toegang</p>
            </PageShell>
        );
    }

    return (
        <PageShell>
            <PageHeader
                title="Pakbon uploaden"
                subtitle="Koppel de pakbon aan een opdrachtgever en een project. De scanner zet merk, type en serienummers automatisch op de voorraadlijst."
            />

            <SpecPanel title="Opdrachtgever" tone="slate">
                <label className="block max-w-md">
                    <SpecFieldLabel>Zoeken</SpecFieldLabel>
                    <input
                        value={klantZoek}
                        onChange={(e) => setKlantZoek(e.target.value)}
                        placeholder="Naam opdrachtgever"
                        className={specInputClassName}
                    />
                </label>
                <div className="max-h-48 space-y-1 overflow-y-auto">
                    {klantenGefilterd.map((klant) => {
                        const active = customerId === klant.id;
                        return (
                            <button
                                key={klant.id}
                                type="button"
                                onClick={() => {
                                    setCustomerId(klant.id);
                                    setSelected({});
                                    setOk("");
                                    setError("");
                                }}
                                className={`
                                    w-full rounded-xl border px-3 py-2 text-left text-sm
                                    ${
                                        active
                                            ? "border-sky-400 bg-sky-50"
                                            : "border-slate-200 bg-white"
                                    }
                                `}
                            >
                                {klant.name}
                            </button>
                        );
                    })}
                    {klantenGefilterd.length === 0 ? (
                        <p className="px-1 text-sm text-gray-400">
                            Geen opdrachtgever gevonden.
                        </p>
                    ) : null}
                </div>
            </SpecPanel>

            <SpecPanel title="Pakbon" tone="slate">
                <div
                    onDragOver={(e) => {
                        e.preventDefault();
                        setDragging(true);
                    }}
                    onDragLeave={() => setDragging(false)}
                    onDrop={(e) => {
                        e.preventDefault();
                        setDragging(false);
                        takeFiles(e.dataTransfer.files);
                    }}
                    onClick={() => inputRef.current?.click()}
                    className={`
                        cursor-pointer rounded-2xl border-2 border-dashed px-4 py-10
                        text-center transition
                        ${
                            dragging
                                ? "border-sky-400 bg-sky-50"
                                : "border-slate-300 bg-white hover:bg-slate-50"
                        }
                    `}
                >
                    <p className="text-sm font-medium text-slate-800">
                        Sleep de pakbon hierheen of klik om te kiezen
                    </p>
                    <p className="text-xs text-slate-500 mt-1">
                        PDF of foto. Daarna vraag je de opdrachtgever en het
                        project, en scant het systeem de artikelen.
                    </p>
                    {file ? (
                        <p className="text-sm text-sky-800 mt-3 font-medium">
                            Gekozen: {file.name}
                        </p>
                    ) : null}
                    <input
                        ref={inputRef}
                        type="file"
                        className="hidden"
                        onChange={(e) => {
                            takeFiles(e.target.files);
                            e.target.value = "";
                        }}
                    />
                </div>
            </SpecPanel>

            {teKoppelen.length > 0 ? (
                <SpecPageCard>
                    <h2 className="font-semibold text-sm text-gray-800">
                        Nog te koppelen pakbonnen
                    </h2>
                    <p className="text-xs text-gray-500">
                        Deze bestanden horen nog bij geen opdrachtgever. Kies
                        de opdrachtgever hierboven en koppel.
                    </p>
                    <div className="space-y-1">
                        {teKoppelen.map((pakbon) => {
                            const active = actievePakbonId === pakbon.id;
                            return (
                                <button
                                    key={pakbon.id}
                                    type="button"
                                    onClick={() => {
                                        setActievePakbonId(
                                            active ? null : pakbon.id
                                        );
                                        setFile(null);
                                        setOk("");
                                        setError("");
                                    }}
                                    className={`
                                        w-full text-left rounded-xl border px-3 py-2 text-sm
                                        ${
                                            active
                                                ? "border-sky-400 bg-sky-50"
                                                : "border-slate-200 bg-white"
                                        }
                                    `}
                                >
                                    {pakbon.originalName ||
                                        pakbon.filename ||
                                        "Pakbon"}
                                </button>
                            );
                        })}
                    </div>
                    {actievePakbonId ? (
                        <button
                            type="button"
                            onClick={() => void koppelBestaande()}
                            disabled={busy}
                            className="bg-[#d6007e] text-white rounded-xl px-5 py-2.5 font-semibold disabled:opacity-50"
                        >
                            {busy ? "Bezig…" : "Bestaande pakbon koppelen"}
                        </button>
                    ) : null}
                </SpecPageCard>
            ) : null}

            {file || actievePakbonId ? (
                <SpecPanel title="Aan welke opdrachtgever koppel je deze pakbon?" tone="slate">
                    <p className="text-sm text-slate-600">
                        {gekozenKlant
                            ? `Gekozen: ${gekozenKlant.name}. Vul het project of de opmerking in.`
                            : "Kies eerst de opdrachtgever hierboven."}
                    </p>
                    <label className="block max-w-xl">
                        <SpecFieldLabel>Project / opmerking</SpecFieldLabel>
                        <input
                            value={project}
                            onChange={(e) => setProject(e.target.value)}
                            placeholder="Bijvoorbeeld PLUS Capelle of opmerking van de levering"
                            className={specInputClassName}
                        />
                    </label>
                </SpecPanel>
            ) : null}

            <SpecPageCard>
                <h2 className="font-semibold text-sm text-gray-800">
                    Optioneel: koppelen aan klus(sen)
                </h2>
                <p className="text-xs text-gray-500">
                    Niet verplicht. Als je klussen aanvinkt, blijft de pakbon
                    ook zichtbaar op die werkbon.
                </p>
                <label className="block max-w-md">
                    <SpecFieldLabel>Zoeken</SpecFieldLabel>
                    <input
                        value={q}
                        onChange={(e) => setQ(e.target.value)}
                        placeholder="Nummer, locatie, opdrachtgever, monteur"
                        className={specInputClassName}
                    />
                </label>

                <div className="space-y-1 max-h-[280px] overflow-y-auto">
                    {gefilterd.map((klus) => {
                        const checked = Boolean(selected[klus.id]);
                        return (
                            <label key={klus.id} className="block">
                                <SpecListRow
                                    className={`
                                        flex items-center gap-3 cursor-pointer
                                        ${checked ? "bg-sky-50" : ""}
                                    `}
                                >
                                    <input
                                        type="checkbox"
                                        checked={checked}
                                        onChange={(e) =>
                                            setSelected((prev) => ({
                                                ...prev,
                                                [klus.id]: e.target.checked,
                                            }))
                                        }
                                        className="h-4 w-4 accent-sky-600"
                                    />
                                    <div className="min-w-0">
                                        <p className="text-sm font-medium truncate">
                                            {klus.number} — {klus.title}
                                        </p>
                                        <p className="text-xs text-gray-500 truncate">
                                            {klus.customer?.name ?? "—"}
                                            {klus.city ? ` · ${klus.city}` : ""}
                                            {klus.assignedUser?.name
                                                ? ` · ${klus.assignedUser.name}`
                                                : ""}
                                            {klus.plannedDate
                                                ? ` · ${new Date(
                                                      klus.plannedDate
                                                  ).toLocaleDateString("nl-NL")}`
                                                : ""}
                                        </p>
                                    </div>
                                </SpecListRow>
                            </label>
                        );
                    })}
                    {gefilterd.length === 0 ? (
                        <p className="text-sm text-gray-400 px-1">
                            Geen klussen zonder pakbon gevonden.
                        </p>
                    ) : null}
                </div>

                {error ? (
                    <p className="text-sm text-red-600">{error}</p>
                ) : null}
                {ok ? (
                    <p className="text-sm text-emerald-700">{ok}</p>
                ) : null}

                <button
                    type="button"
                    onClick={() => void opslaan()}
                    disabled={busy}
                    className="bg-[#d6007e] text-white rounded-xl px-5 py-2.5 font-semibold disabled:opacity-50"
                >
                    {busy
                        ? "Scannen…"
                        : "Uploaden, scannen en op voorraad zetten"}
                </button>
            </SpecPageCard>

            {customerId ? (
                <SpecPageCard>
                    <h2 className="font-semibold text-sm text-gray-800">
                        Voorraadlijst {gekozenKlant?.name || ""}
                    </h2>
                    <p className="text-xs text-gray-500">
                        Zet hier de artikelen van de pakbon op de lijst,
                        inclusief serienummers. De opdrachtgever ziet dezelfde
                        lijst.
                    </p>
                    {voorraadLaden ? (
                        <p className="text-sm text-slate-500">Voorraad laden…</p>
                    ) : (
                        <>
                            <PakbonnenBlok pakbonnen={pakbonnen} />
                            <VoorraadLijst
                                items={voorraad}
                                canEdit
                                busy={busy}
                                onAdd={addArtikel}
                                onUpdate={(itemId, fields) =>
                                    patchArtikel(itemId, fields)
                                }
                                onAdjust={(itemId, delta, destination, silent) =>
                                    patchArtikel(itemId, {
                                        delta,
                                        destination,
                                        ...(silent ? { silent: true } : {}),
                                    })
                                }
                            />
                        </>
                    )}
                </SpecPageCard>
            ) : null}

            {recent.length > 0 ? (
                <SpecPageCard>
                    <h2 className="font-semibold text-sm text-gray-800">
                        Recente pakbonnen
                    </h2>
                    <div className="space-y-1">
                        {recent.map((pakbon) => (
                            <SpecListRow
                                key={pakbon.id}
                                className="flex items-center justify-between gap-3"
                            >
                                <div className="min-w-0">
                                    <p className="truncate text-sm font-medium">
                                        {pakbon.originalName ||
                                            pakbon.filename ||
                                            "Pakbon"}
                                    </p>
                                    <p className="truncate text-xs text-gray-500">
                                        {pakbon.customerName || "—"}
                                        {pakbon.project
                                            ? ` · ${pakbon.project}`
                                            : ""}
                                        {` · ${new Date(
                                            pakbon.createdAt
                                        ).toLocaleDateString("nl-NL")}`}
                                        {` · ${pakbon.artikelCount} artikel${
                                            pakbon.artikelCount === 1 ? "" : "en"
                                        }`}
                                    </p>
                                </div>
                                {pakbon.customerId ? (
                                    <button
                                        type="button"
                                        className="shrink-0 text-xs font-semibold text-sky-700"
                                        onClick={() => {
                                            setCustomerId(pakbon.customerId!);
                                            setLaatstePakbonId(pakbon.id);
                                        }}
                                    >
                                        Artikelen
                                    </button>
                                ) : null}
                            </SpecListRow>
                        ))}
                    </div>
                </SpecPageCard>
            ) : null}
        </PageShell>
    );
}
