"use client";

import { useEffect, useRef, useState } from "react";
import { useSession } from "next-auth/react";
import { Trash2 } from "lucide-react";
import {
    PageHeader,
    PageShell,
    SpecFieldLabel,
    SpecListRow,
    SpecPageCard,
    SpecPanel,
    specInputClassName,
    specSelectClassName,
} from "@/components/ui/SpecLayout";
import PakbonScanReviewDialog, {
    reviewItemsFromScan,
    type PakbonReviewItem,
} from "@/components/pakbon/PakbonScanReviewDialog";
import VoorraadAfdruk from "@/components/voorraad/VoorraadAfdruk";
import VoorraadKlantShell from "@/components/voorraad/VoorraadKlantShell";
import type { VoorraadPakbonDto } from "@/components/voorraad/PakbonnenBlok";
import { printVoorraadlijst } from "@/lib/voorraad/print";
import type { VoorraadItemDto } from "@/lib/voorraad/serialize";

interface TeKoppelenPakbon {
    id: string;
    originalName: string | null;
    filename: string | null;
    createdAt: string;
    viewUrl?: string;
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
    viewUrl?: string;
}

export default function PakbonnenPage() {
    const { data: session } = useSession();
    const role = session?.user?.role ?? "";
    const allowed =
        role === "admin" || role === "office" || role === "magazijn";

    const inputRef = useRef<HTMLInputElement | null>(null);
    const [dragging, setDragging] = useState(false);
    const [file, setFile] = useState<File | null>(null);
    const [customers, setCustomers] = useState<Klant[]>([]);
    const [teKoppelen, setTeKoppelen] = useState<TeKoppelenPakbon[]>([]);
    const [recent, setRecent] = useState<RecentePakbon[]>([]);
    const [customerId, setCustomerId] = useState("");
    const [project, setProject] = useState("");
    const [actievePakbonId, setActievePakbonId] = useState<string | null>(null);
    const [laatstePakbonId, setLaatstePakbonId] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);
    const [fase, setFase] = useState<"upload" | "scan" | "">("");
    const [error, setError] = useState("");
    const [ok, setOk] = useState("");
    const [voorraad, setVoorraad] = useState<VoorraadItemDto[]>([]);
    const [pakbonnen, setPakbonnen] = useState<VoorraadPakbonDto[]>([]);
    const [countedAt, setCountedAt] = useState<string | null>(null);
    const [voorraadLaden, setVoorraadLaden] = useState(false);
    const [reviewOpen, setReviewOpen] = useState(false);
    const [reviewPakbonId, setReviewPakbonId] = useState<string | null>(null);
    const [reviewCustomerId, setReviewCustomerId] = useState("");
    const [reviewPakbonNaam, setReviewPakbonNaam] = useState("");
    const [reviewWarning, setReviewWarning] = useState("");
    const [reviewError, setReviewError] = useState("");
    const [reviewItems, setReviewItems] = useState<PakbonReviewItem[]>([]);

    async function laadLijst() {
        const response = await fetch("/api/pakbonnen");
        if (!response.ok) {
            return;
        }
        const data = await response.json();
        setTeKoppelen(data.teKoppelen ?? []);
        setCustomers(data.customers ?? []);
        setRecent(data.pakbonnen ?? []);
    }

    async function laadVoorraad(id: string) {
        if (!id) {
            setVoorraad([]);
            setPakbonnen([]);
            setCountedAt(null);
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
            setCountedAt(data.stockCountedAt || null);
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

    function takeFiles(list: FileList | File[] | null) {
        const next = list ? Array.from(list)[0] : null;
        if (next) {
            setFile(next);
            setError("");
            setOk("");
        }
    }

    async function scanPakbon(pakbonId: string, klantId: string) {
        const controller = new AbortController();
        const timer = window.setTimeout(() => controller.abort(), 110_000);
        try {
            const response = await fetch(`/api/pakbonnen/${pakbonId}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    customerId: klantId,
                    scan: true,
                }),
                signal: controller.signal,
            });
            window.clearTimeout(timer);
            const data = await response.json().catch(() => ({}));
            if (!response.ok) {
                return {
                    added: 0,
                    found: 0,
                    items: [],
                    warning: data.error || "Scannen mislukt",
                };
            }
            return {
                added: Number(data.scan?.added) || 0,
                found: Number(data.scan?.found) || 0,
                warning: String(data.scan?.warning || ""),
                items: Array.isArray(data.scan?.items) ? data.scan.items : [],
            };
        } catch (err) {
            window.clearTimeout(timer);
            const aborted =
                err instanceof DOMException && err.name === "AbortError";
            return {
                added: 0,
                found: 0,
                items: [],
                warning: aborted
                    ? "Scannen duurde te lang. De pakbon is opgeslagen; probeer opnieuw te scannen of voeg de artikelen handmatig toe."
                    : "Scannen mislukt",
            };
        }
    }

    function openReview(input: {
        pakbonId: string;
        customerId: string;
        pakbonNaam: string;
        warning: string;
        items: Array<{
            articleCode?: string;
            brand?: string;
            type?: string;
            serialNumber?: string;
            description?: string;
            quantity?: number;
        }>;
    }) {
        setReviewPakbonId(input.pakbonId);
        setReviewCustomerId(input.customerId);
        setReviewPakbonNaam(input.pakbonNaam);
        setReviewWarning(input.warning);
        setReviewError("");
        setReviewItems(reviewItemsFromScan(input.items));
        setReviewOpen(true);
        setLaatstePakbonId(input.pakbonId);
        setCustomerId(input.customerId);
    }

    async function voegReviewToe() {
        if (!reviewPakbonId || !reviewCustomerId) return;
        setBusy(true);
        setError("");
        setReviewError("");
        try {
            const response = await fetch(`/api/pakbonnen/${reviewPakbonId}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    customerId: reviewCustomerId,
                    apply: true,
                    items: reviewItems.map((item) => ({
                        articleCode: item.articleCode,
                        brand: item.brand,
                        type: item.type,
                        serialNumber: item.serialNumber,
                        description: item.description,
                        quantity: item.serialNumber.trim() ? 1 : item.quantity,
                    })),
                }),
            });
            const data = await response.json().catch(() => ({}));
            if (!response.ok) {
                setReviewError(data.error || "Toevoegen mislukt");
                return;
            }
            const added = Number(data.scan?.added) || 0;
            setOk(
                added > 0
                    ? `${added} artikel${added === 1 ? "" : "en"} op de voorraadlijst gezet.`
                    : data.scan?.warning
                      || "Geen artikelen toegevoegd."
            );
            setReviewOpen(false);
            setReviewPakbonId(null);
            setReviewItems([]);
            setReviewWarning("");
            await laadLijst();
            await laadVoorraad(reviewCustomerId);
        } catch {
            setReviewError("Toevoegen mislukt");
        } finally {
            setBusy(false);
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
                    project,
                    scan: true,
                }),
            });
            const data = await response.json().catch(() => ({}));

            if (!response.ok) {
                setError(data.error || "Koppelen mislukt");
                return;
            }

            const items = Array.isArray(data.scan?.items) ? data.scan.items : [];
            setOk(
                `Pakbon gekoppeld aan ${gekozenKlant?.name || "de opdrachtgever"}. Controleer de artikelen voordat ze op de voorraadlijst komen.`
            );
            setProject("");
            setLaatstePakbonId(actievePakbonId);
            setActievePakbonId(null);
            await laadLijst();
            await laadVoorraad(customerId);
            openReview({
                pakbonId: actievePakbonId,
                customerId,
                pakbonNaam: "Gekoppelde pakbon",
                warning: String(data.scan?.warning || ""),
                items,
            });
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
        setFase("upload");
        setError("");
        setOk("");

        try {
            const body = new FormData();
            body.append("file", file);
            body.append("customerId", customerId);
            body.append("project", project);

            const controller = new AbortController();
            const timer = window.setTimeout(() => controller.abort(), 60_000);
            const response = await fetch("/api/pakbonnen", {
                method: "POST",
                body,
                signal: controller.signal,
            });
            window.clearTimeout(timer);
            const data = await response.json().catch(() => ({}));

            if (!response.ok) {
                setError(data.error || "Uploaden mislukt");
                return;
            }

            const pakbonId = String(data.pakbonId || "");
            const pakbonNaam = file.name;
            setFile(null);
            setProject("");
            setLaatstePakbonId(pakbonId || null);
            await laadLijst();

            setFase("scan");
            const scan = pakbonId
                ? await scanPakbon(pakbonId, customerId)
                : {
                      added: 0,
                      found: 0,
                      items: [],
                      warning: "Pakbon-id ontbreekt",
                  };
            setOk(
                `Pakbon opgeslagen bij ${gekozenKlant?.name || "de opdrachtgever"}. Controleer de artikelen voordat ze op de voorraadlijst komen.`
            );
            await laadLijst();
            await laadVoorraad(customerId);
            if (pakbonId) {
                openReview({
                    pakbonId,
                    customerId,
                    pakbonNaam,
                    warning: scan.warning,
                    items: scan.items,
                });
            }
        } catch (err) {
            const aborted =
                err instanceof DOMException && err.name === "AbortError";
            setError(
                aborted
                    ? "Uploaden duurde te lang. Als de pakbon al in de lijst staat, is het bestand opgeslagen."
                    : "Uploaden mislukt"
            );
            await laadLijst();
            if (customerId) await laadVoorraad(customerId);
        } finally {
            setBusy(false);
            setFase("");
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

    async function verwijderArtikel(itemId: string) {
        if (!customerId) return;
        setBusy(true);
        try {
            const res = await fetch(
                `/api/customers/${customerId}/voorraad/${itemId}`,
                { method: "DELETE" }
            );
            if (!res.ok) {
                const data = await res.json().catch(() => ({}));
                alert(data.error || "Verwijderen mislukt");
                return;
            }
            await laadVoorraad(customerId);
            await laadLijst();
        } finally {
            setBusy(false);
        }
    }

    async function verwijderLog(itemId: string, movementId: string) {
        if (!customerId) return;
        setBusy(true);
        try {
            const res = await fetch(
                `/api/customers/${customerId}/voorraad/${itemId}/log/${movementId}`,
                { method: "DELETE" }
            );
            if (!res.ok) {
                const data = await res.json().catch(() => ({}));
                alert(data.error || "Mutatie verwijderen mislukt");
                return;
            }
            await laadVoorraad(customerId);
        } finally {
            setBusy(false);
        }
    }

    async function markCounted() {
        if (!customerId) return;
        setBusy(true);
        try {
            const res = await fetch(`/api/customers/${customerId}/voorraad`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ counted: true }),
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) {
                alert(data.error || "Telling opslaan mislukt");
                return;
            }
            setCountedAt(data.stockCountedAt || new Date().toISOString());
        } finally {
            setBusy(false);
        }
    }

    async function verwijderPakbon(pakbonId: string) {
        setBusy(true);
        setError("");
        try {
            const res = await fetch(`/api/pakbonnen/${pakbonId}`, {
                method: "DELETE",
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) {
                setError(data.error || "Pakbon verwijderen mislukt");
                return;
            }
            if (actievePakbonId === pakbonId) setActievePakbonId(null);
            if (laatstePakbonId === pakbonId) setLaatstePakbonId(null);
            await laadLijst();
            if (customerId) await laadVoorraad(customerId);
        } catch {
            setError("Pakbon verwijderen mislukt");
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
            await laadLijst();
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
        <PageShell className="print:p-0 print:space-y-0">
            <div className="print:hidden space-y-6">
            <PageHeader
                title="Pakbon uploaden"
                subtitle="Koppel de pakbon aan een opdrachtgever en een project. Na het scannen controleer je de artikelen en serienummers, daarna zet je ze op de voorraadlijst."
            />

            <SpecPanel title="Opdrachtgever" tone="slate">
                <label className="block max-w-md">
                    <SpecFieldLabel>Naam opdrachtgever</SpecFieldLabel>
                    <select
                        value={customerId}
                        onChange={(e) => {
                            setCustomerId(e.target.value);
                            setOk("");
                            setError("");
                        }}
                        className={specSelectClassName}
                    >
                        <option value="">Kies een opdrachtgever</option>
                        {customers.map((klant) => (
                            <option key={klant.id} value={klant.id}>
                                {klant.name}
                            </option>
                        ))}
                    </select>
                </label>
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
                        PDF of foto. Kies de opdrachtgever, vul het project in
                        en controleer daarna de gescande artikelen.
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
                            const naam =
                                pakbon.originalName ||
                                pakbon.filename ||
                                "Pakbon";
                            return (
                                <div
                                    key={pakbon.id}
                                    className={`
                                        flex items-center gap-2 rounded-xl border px-3 py-2
                                        ${
                                            active
                                                ? "border-sky-400 bg-sky-50"
                                                : "border-slate-200 bg-white"
                                        }
                                    `}
                                >
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setActievePakbonId(
                                                active ? null : pakbon.id
                                            );
                                            setFile(null);
                                            setOk("");
                                            setError("");
                                        }}
                                        className="min-w-0 flex-1 text-left text-sm"
                                    >
                                        {naam}
                                    </button>
                                    <a
                                        href={
                                            pakbon.viewUrl ||
                                            `/api/pakbonnen/${pakbon.id}`
                                        }
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="shrink-0 text-xs font-semibold text-sky-700"
                                    >
                                        Openen
                                    </a>
                                    <button
                                        type="button"
                                        title="Pakbon verwijderen"
                                        disabled={busy}
                                        onClick={() => {
                                            if (
                                                !window.confirm(
                                                    `Pakbon ${naam} verwijderen? Het bestand wordt ook van de NAS gehaald.`
                                                )
                                            ) {
                                                return;
                                            }
                                            void verwijderPakbon(pakbon.id);
                                        }}
                                        className="shrink-0 rounded-lg p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
                                    >
                                        <Trash2
                                            className="h-4 w-4"
                                            aria-hidden
                                        />
                                        <span className="sr-only">
                                            Pakbon verwijderen
                                        </span>
                                    </button>
                                </div>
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
                {error ? (
                    <p className="text-sm text-red-600">{error}</p>
                ) : null}
                {ok ? (
                    <p className="text-sm text-emerald-700">{ok}</p>
                ) : null}
                {reviewPakbonId && !reviewOpen ? (
                    <button
                        type="button"
                        onClick={() => setReviewOpen(true)}
                        className="text-sm font-semibold text-sky-700"
                    >
                        Artikelen controleren
                    </button>
                ) : null}
                <button
                    type="button"
                    onClick={() => void opslaan()}
                    disabled={busy}
                    className="bg-[#d6007e] text-white rounded-xl px-5 py-2.5 font-semibold disabled:opacity-50"
                >
                    {busy
                        ? fase === "scan"
                            ? "Scannen…"
                            : fase === "upload"
                              ? "Uploaden…"
                              : "Bezig…"
                        : "Uploaden en scannen"}
                </button>
            </SpecPageCard>

            {customerId ? (
                <SpecPageCard>
                    <h2 className="font-semibold text-sm text-gray-800">
                        Voorraadlijst {gekozenKlant?.name || ""}
                    </h2>
                    <p className="text-xs text-gray-500">
                        Zelfde lijst als de voorraadpagina van de
                        opdrachtgever: artikelen wijzigen, aantallen
                        aanpassen en regels verwijderen.
                    </p>
                    {voorraadLaden ? (
                        <p className="text-sm text-slate-500">
                            Voorraad laden…
                        </p>
                    ) : (
                        <VoorraadKlantShell
                            items={voorraad}
                            pakbonnen={pakbonnen}
                            canEdit
                            busy={busy}
                            countedAt={countedAt}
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
                            onCountList={markCounted}
                            onPrint={printVoorraadlijst}
                            onDelete={verwijderArtikel}
                            onDeleteLog={verwijderLog}
                            onDeletePakbon={verwijderPakbon}
                        />
                    )}
                </SpecPageCard>
            ) : null}

            {recent.length > 0 ? (
                <SpecPageCard>
                    <h2 className="font-semibold text-sm text-gray-800">
                        Recente pakbonnen
                    </h2>
                    <div className="space-y-1">
                        {recent.map((pakbon) => {
                            const naam =
                                pakbon.originalName ||
                                pakbon.filename ||
                                "Pakbon";
                            return (
                                <SpecListRow
                                    key={pakbon.id}
                                    className="flex items-center justify-between gap-3"
                                >
                                    <div className="min-w-0">
                                        <a
                                            href={
                                                pakbon.viewUrl ||
                                                `/api/pakbonnen/${pakbon.id}`
                                            }
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="truncate text-sm font-medium text-sky-700 hover:underline"
                                        >
                                            {naam}
                                        </a>
                                        <p className="truncate text-xs text-gray-500">
                                            {pakbon.customerName || "—"}
                                            {pakbon.project
                                                ? ` · ${pakbon.project}`
                                                : ""}
                                            {` · ${new Date(
                                                pakbon.createdAt
                                            ).toLocaleDateString("nl-NL")}`}
                                            {` · ${pakbon.artikelCount} artikel${
                                                pakbon.artikelCount === 1
                                                    ? ""
                                                    : "en"
                                            }`}
                                        </p>
                                    </div>
                                    <div className="flex shrink-0 items-center gap-2">
                                        {pakbon.customerId ? (
                                            <button
                                                type="button"
                                                className="text-xs font-semibold text-sky-700"
                                                onClick={() => {
                                                    setCustomerId(
                                                        pakbon.customerId!
                                                    );
                                                    setLaatstePakbonId(
                                                        pakbon.id
                                                    );
                                                }}
                                            >
                                                Artikelen
                                            </button>
                                        ) : null}
                                        {pakbon.customerId
                                        && pakbon.artikelCount === 0 ? (
                                            <button
                                                type="button"
                                                className="text-xs font-semibold text-sky-700"
                                                disabled={busy}
                                                onClick={() => {
                                                    void (async () => {
                                                        setBusy(true);
                                                        setFase("scan");
                                                        setError("");
                                                        setOk("");
                                                        setCustomerId(
                                                            pakbon.customerId!
                                                        );
                                                        const scan =
                                                            await scanPakbon(
                                                                pakbon.id,
                                                                pakbon.customerId!
                                                            );
                                                        setOk(
                                                            "Controleer de artikelen voordat ze op de voorraadlijst komen."
                                                        );
                                                        await laadLijst();
                                                        await laadVoorraad(
                                                            pakbon.customerId!
                                                        );
                                                        openReview({
                                                            pakbonId: pakbon.id,
                                                            customerId:
                                                                pakbon.customerId!,
                                                            pakbonNaam: naam,
                                                            warning:
                                                                scan.warning,
                                                            items: scan.items,
                                                        });
                                                        setBusy(false);
                                                        setFase("");
                                                    })();
                                                }}
                                            >
                                                Opnieuw scannen
                                            </button>
                                        ) : null}
                                        <button
                                            type="button"
                                            title="Pakbon verwijderen"
                                            disabled={busy}
                                            onClick={() => {
                                                if (
                                                    !window.confirm(
                                                        `Pakbon ${naam} verwijderen? Het bestand wordt ook van de NAS gehaald.`
                                                    )
                                                ) {
                                                    return;
                                                }
                                                void verwijderPakbon(pakbon.id);
                                            }}
                                            className="rounded-lg p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
                                        >
                                            <Trash2
                                                className="h-4 w-4"
                                                aria-hidden
                                            />
                                            <span className="sr-only">
                                                Pakbon verwijderen
                                            </span>
                                        </button>
                                    </div>
                                </SpecListRow>
                            );
                        })}
                    </div>
                </SpecPageCard>
            ) : null}
            </div>
            {customerId ? (
                <VoorraadAfdruk
                    customerName={gekozenKlant?.name || ""}
                    countedAt={countedAt}
                    items={voorraad}
                />
            ) : null}
            <PakbonScanReviewDialog
                open={reviewOpen}
                pakbonNaam={reviewPakbonNaam}
                warning={reviewWarning}
                error={reviewError}
                items={reviewItems}
                busy={busy}
                onChange={setReviewItems}
                onClose={() => {
                    if (busy) return;
                    setReviewOpen(false);
                    setOk(
                        "Pakbon opgeslagen. Controleer de artikelen of voeg ze hieronder handmatig toe."
                    );
                }}
                onConfirm={() => void voegReviewToe()}
            />
        </PageShell>
    );
}
