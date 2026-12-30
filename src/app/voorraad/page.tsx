"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import VoorraadAfdruk from "@/components/voorraad/VoorraadAfdruk";
import VoorraadKlantShell from "@/components/voorraad/VoorraadKlantShell";
import { printVoorraadlijst } from "@/lib/voorraad/print";
import type { VoorraadItemDto } from "@/lib/voorraad/serialize";
import type { VoorraadPakbonDto } from "@/components/voorraad/PakbonnenBlok";

function VoorraadPublicInner() {
    const params = useSearchParams();
    const token = params.get("client_id") || "";
    const [name, setName] = useState("");
    const [items, setItems] = useState<VoorraadItemDto[]>([]);
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(true);
    const [countedAt, setCountedAt] = useState<string | null>(null);
    const [pakbonnen, setPakbonnen] = useState<VoorraadPakbonDto[]>([]);

    useEffect(() => {
        if (!token) {
            setError("Deze voorraadlink is niet geldig.");
            setLoading(false);
            return;
        }
        void fetch(`/api/voorraad/${encodeURIComponent(token)}`)
            .then(async (res) => {
                const data = await res.json();
                if (!res.ok) {
                    setError(data.error || "Laden mislukt");
                    return;
                }
                setName(data.customer?.name || "");
                setItems(data.items || []);
                setCountedAt(data.stockCountedAt || null);
                setPakbonnen(Array.isArray(data.pakbonnen) ? data.pakbonnen : []);
            })
            .catch(() => setError("Laden mislukt"))
            .finally(() => setLoading(false));
    }, [token]);

    if (loading) {
        return (
            <div className="flex min-h-screen items-center justify-center text-slate-500">
                Laden…
            </div>
        );
    }

    if (error) {
        return (
            <div className="flex min-h-screen items-center justify-center p-6">
                <p className="max-w-md text-center text-slate-600">
                    {error} Neem contact op met MDB Networks.
                </p>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-slate-50 px-3 py-6 sm:px-6 print:min-h-0 print:bg-white print:p-0">
            <div className="mx-auto w-full max-w-6xl print:max-w-none">
                <div className="mb-6 text-center print:hidden">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                        src="/images/MDB-Logo.png"
                        alt="MDB Networks"
                        className="mx-auto mb-3 h-auto w-full max-w-[320px] object-contain"
                    />
                    <h1 className="text-xl font-bold text-slate-900">
                        Voorraadlijst
                    </h1>
                    <p className="mt-1 text-sm text-slate-600">{name}</p>
                </div>
                <VoorraadKlantShell
                    items={items}
                    pakbonnen={pakbonnen}
                    countedAt={countedAt}
                    onPrint={printVoorraadlijst}
                />
                <VoorraadAfdruk
                    customerName={name}
                    countedAt={countedAt}
                    items={items}
                />
            </div>
        </div>
    );
}

export default function VoorraadPublicPage() {
    return (
        <Suspense
            fallback={
                <div className="flex min-h-screen items-center justify-center text-slate-500">
                    Laden…
                </div>
            }
        >
            <VoorraadPublicInner />
        </Suspense>
    );
}
