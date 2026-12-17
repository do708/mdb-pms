"use client";

import { useEffect, useState } from "react";
import ZiekmeldingDialog from "@/components/ziekte/ZiekmeldingDialog";
import BeterMeldenDialog from "@/components/ziekte/BeterMeldenDialog";

export default function AfwezigheidPanel({
    userId,
    userName,
    canEdit,
}: {
    userId: string;
    userName?: string | null;
    canEdit: boolean;
}) {
    const [regels, setRegels] = useState<{ label: string; dagen: number; uren: number }[]>([]);
    const [actief, setActief] = useState<{ id: string; status: string } | null>(null);
    const [dialog, setDialog] = useState(false);
    const [beter, setBeter] = useState(false);
    const [eligible, setEligible] = useState(true);

    async function load() {
        const year = new Date().getFullYear();
        const res = await fetch(`/api/ziekte/afwezigheid?userId=${userId}&year=${year}`);
        const data = await res.json();
        if (res.ok) {
            setEligible(data.eligible !== false);
            setRegels(data.regels || []);
        }
        const sick = await fetch(`/api/ziekte?userId=${userId}&status=actief`);
        const list = await sick.json();
        setActief(Array.isArray(list) && list[0] ? list[0] : null);
    }

    useEffect(() => {
        void load();
    }, [userId]);

    return (
        <section className="space-y-3 rounded-2xl border bg-white p-4">
            <div className="flex items-center justify-between gap-2">
                <h2 className="text-lg font-bold">Afwezigheid</h2>
                {canEdit && eligible ? (
                    <div className="flex gap-2">
                        {actief ? (
                            <button
                                type="button"
                                className="rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white"
                                onClick={() => setBeter(true)}
                            >
                                Beter melden
                            </button>
                        ) : (
                            <button
                                type="button"
                                className="rounded-xl bg-red-600 px-3 py-1.5 text-xs font-semibold text-white"
                                onClick={() => setDialog(true)}
                            >
                                Ziekmelding
                            </button>
                        )}
                    </div>
                ) : null}
            </div>
            <p className="text-xs text-slate-500">
                {eligible
                    ? "Ziekteverzuim telt niet mee voor het vakantiesaldo."
                    : "Verzuim geldt niet voor inleners."}
            </p>
            {canEdit && actief ? (
                <button
                    type="button"
                    className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50"
                    onClick={async () => {
                        if (
                            !window.confirm(
                                `Ziekmelding van ${userName || "deze medewerker"} verwijderen?`
                            )
                        ) {
                            return;
                        }
                        const res = await fetch(`/api/ziekte/${actief.id}`, {
                            method: "DELETE",
                        });
                        if (!res.ok) {
                            alert("Verwijderen mislukt");
                            return;
                        }
                        await load();
                    }}
                >
                    Ziekmelding verwijderen
                </button>
            ) : null}
            {eligible ? (
            <table className="w-full text-sm">
                <thead>
                    <tr className="text-left text-xs uppercase text-slate-500">
                        <th className="py-1">Registratie</th>
                        <th>Dagen</th>
                        <th>Uren</th>
                    </tr>
                </thead>
                <tbody>
                    {regels.map((r) => (
                        <tr key={r.label} className="border-t border-slate-100">
                            <td className="py-1.5">{r.label}</td>
                            <td>{r.dagen}</td>
                            <td>{r.uren}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
            ) : null}
            <ZiekmeldingDialog
                open={dialog}
                onClose={() => setDialog(false)}
                onSaved={() => void load()}
                engineers={[{ id: userId, name: userName || "Medewerker" }]}
                defaultUserId={userId}
            />
            <BeterMeldenDialog
                open={beter}
                sickLeaveId={actief?.id ?? null}
                onClose={() => setBeter(false)}
                onSaved={() => void load()}
            />
        </section>
    );
}
