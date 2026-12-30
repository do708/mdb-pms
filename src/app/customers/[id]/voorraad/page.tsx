"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { PageHeader, PageShell } from "@/components/ui/SpecLayout";
import VoorraadAfdruk from "@/components/voorraad/VoorraadAfdruk";
import VoorraadKlantShell from "@/components/voorraad/VoorraadKlantShell";
import { printVoorraadlijst } from "@/lib/voorraad/print";
import type { VoorraadItemDto } from "@/lib/voorraad/serialize";
import type { VoorraadPakbonDto } from "@/components/voorraad/PakbonnenBlok";

export default function CustomerVoorraadPage() {
    const params = useParams();
    const id = params.id as string;
    const [name, setName] = useState("");
    const [items, setItems] = useState<VoorraadItemDto[]>([]);
    const [link, setLink] = useState("");
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);
    const [copied, setCopied] = useState(false);
    const [error, setError] = useState("");
    const [countedAt, setCountedAt] = useState<string | null>(null);
    const [pakbonnen, setPakbonnen] = useState<VoorraadPakbonDto[]>([]);

    const load = useCallback(async () => {
        const res = await fetch(`/api/customers/${id}/voorraad`);
        const data = await res.json();
        if (!res.ok) {
            setError(data.error || "Laden mislukt");
            setLoading(false);
            return;
        }
        setName(data.customer?.name || "");
        setItems(data.items || []);
        setLink(data.voorraadUrl || "");
        setCountedAt(data.stockCountedAt || null);
        setPakbonnen(Array.isArray(data.pakbonnen) ? data.pakbonnen : []);
        setError("");
        setLoading(false);
    }, [id]);

    useEffect(() => {
        void load();
    }, [load]);

    async function copyLink() {
        if (!link) return;
        try {
            await navigator.clipboard.writeText(link);
        } catch {
            window.prompt("Kopieer de voorraadlink:", link);
        }
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    }

    async function add(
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
        setBusy(true);
        try {
            const res = await fetch(`/api/customers/${id}/voorraad`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ ...fields, quantity, serialNumbers }),
            });
            const data = await res.json();
            if (!res.ok) {
                alert(data.error || "Toevoegen mislukt");
                return;
            }
            await load();
        } finally {
            setBusy(false);
        }
    }

    async function patch(itemId: string, body: Record<string, unknown>) {
        setBusy(true);
        try {
            const res = await fetch(
                `/api/customers/${id}/voorraad/${itemId}`,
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
            await load();
        } finally {
            setBusy(false);
        }
    }

    async function markCounted() {
        setBusy(true);
        try {
            const res = await fetch(`/api/customers/${id}/voorraad`, {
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

    async function removeLog(itemId: string, movementId: string) {
        setBusy(true);
        try {
            const res = await fetch(
                `/api/customers/${id}/voorraad/${itemId}/log/${movementId}`,
                { method: "DELETE" }
            );
            if (!res.ok) {
                const data = await res.json().catch(() => ({}));
                alert(data.error || "Mutatie verwijderen mislukt");
                return;
            }
            await load();
        } finally {
            setBusy(false);
        }
    }

    async function removePakbon(pakbonId: string) {
        setBusy(true);
        try {
            const res = await fetch(`/api/pakbonnen/${pakbonId}`, {
                method: "DELETE",
            });
            if (!res.ok) {
                const data = await res.json().catch(() => ({}));
                alert(data.error || "Pakbon verwijderen mislukt");
                return;
            }
            await load();
        } finally {
            setBusy(false);
        }
    }

    async function remove(itemId: string) {
        setBusy(true);
        try {
            const res = await fetch(
                `/api/customers/${id}/voorraad/${itemId}`,
                { method: "DELETE" }
            );
            if (!res.ok) {
                const data = await res.json().catch(() => ({}));
                alert(data.error || "Verwijderen mislukt");
                return;
            }
            await load();
        } finally {
            setBusy(false);
        }
    }

    return (
        <PageShell className="print:p-0 print:space-y-0">
            <div className="print:hidden space-y-6">
            <PageHeader
                title={`Voorraad · ${name || "Opdrachtgever"}`}
                subtitle="Houd bij hoeveel materiaal er op voorraad ligt. Bij afboeken geef je aan waar het naartoe is gegaan."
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
                            onClick={() => void copyLink()}
                            className="rounded-xl border border-gray-200 px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50"
                        >
                            {copied ? "✓ Link gekopieerd" : "Voorraadlink klant"}
                        </button>
                    </div>
                }
            />

            {error ? <p className="text-sm text-red-600">{error}</p> : null}
            {loading ? (
                <p className="text-sm text-slate-500">Voorraad laden…</p>
            ) : (
                <>
                <VoorraadKlantShell
                    items={items}
                    pakbonnen={pakbonnen}
                    canEdit
                    busy={busy}
                    onAdd={add}
                    onUpdate={(itemId, fields) => patch(itemId, fields)}
                    onAdjust={(itemId, delta, destination, silent) =>
                        patch(itemId, {
                            delta,
                            destination,
                            ...(silent ? { silent: true } : {}),
                        })
                    }
                    countedAt={countedAt}
                    onCountList={markCounted}
                    onPrint={printVoorraadlijst}
                    onDelete={remove}
                    onDeleteLog={removeLog}
                    onDeletePakbon={removePakbon}
                />
                </>
            )}
            </div>
            <VoorraadAfdruk
                customerName={name}
                countedAt={countedAt}
                items={items}
            />
        </PageShell>
    );
}
