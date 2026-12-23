"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import VoorraadLijst from "@/components/voorraad/VoorraadLijst";
import type { VoorraadItemDto } from "@/lib/voorraad/serialize";

function VoorraadPublicInner() {
    const params = useSearchParams();
    const token = params.get("client_id") || "";
    const [name, setName] = useState("");
    const [items, setItems] = useState<VoorraadItemDto[]>([]);
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(true);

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
        <div className="min-h-screen bg-slate-50 px-3 py-6 sm:px-6">
            <div className="mx-auto w-full max-w-4xl">
                <div className="mb-6 text-center">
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
                    <p className="mt-2 text-xs text-slate-500">
                        Overzicht van materiaal dat voor u op voorraad ligt.
                    </p>
                </div>
                <VoorraadLijst items={items} canEdit={false} />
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
