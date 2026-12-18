"use client";

import { useCallback, useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { PageShell, SpecPanel } from "@/components/ui/SpecLayout";
import { formatAmsterdamDateNl } from "@/lib/datetime/amsterdam";
import ZiekmeldingDialog from "@/components/ziekte/ZiekmeldingDialog";
import BeterMeldenDialog from "@/components/ziekte/BeterMeldenDialog";

type Rij = {
    userId: string;
    name: string;
    meldingen: number;
    dagen: number;
    uren: number;
    percentage: number;
    gemiddeldeDuur: number;
    status: string;
};

const MONTHS = ["jan","feb","mrt","apr","mei","jun","jul","aug","sep","okt","nov","dec"];

export default function ZiekteverzuimPage() {
    const { data: session } = useSession();
    const can = session?.user?.role === "admin" || session?.user?.role === "office";
    const yearNow = new Date().getFullYear();
    const [year, setYear] = useState(yearNow);
    const [userId, setUserId] = useState("");
    const [quarter, setQuarter] = useState("");
    const [month, setMonth] = useState("");
    const [from, setFrom] = useState("");
    const [to, setTo] = useState("");
    const [data, setData] = useState<{
        rijen: Rij[];
        totaal: { meldingen: number; dagen: number; uren: number; percentage: number; gemiddeldeDuur: number };
        perMaand: { maand: number; uren: number }[];
        vorigJaarPerMaand: { maand: number; uren: number }[];
        year: number;
    } | null>(null);
    const [engineers, setEngineers] = useState<{ id: string; name: string | null; staffKind?: string | null }[]>([]);
    const [actief, setActief] = useState<{ id: string; userId: string; userName: string | null; firstDay: string; status: string }[]>([]);
    const [meldingen, setMeldingen] = useState<{
        id: string;
        userName: string | null;
        firstDay: string;
        recoveredAt: string | null;
        status: string;
    }[]>([]);
    const [dialog, setDialog] = useState(false);
    const [beterId, setBeterId] = useState<string | null>(null);
    const [deletingId, setDeletingId] = useState<string | null>(null);

    const load = useCallback(async () => {
        const q = new URLSearchParams({ year: String(year) });
        if (userId) q.set("userId", userId);
        if (quarter) q.set("quarter", quarter);
        if (month) q.set("month", month);
        if (from && to) {
            q.set("from", from);
            q.set("to", to);
        }
        const res = await fetch(`/api/ziekte/rapportage?${q}`);
        const json = await res.json();
        if (res.ok) setData(json);
        const sick = await fetch("/api/ziekte?status=actief");
        const list = await sick.json();
        if (Array.isArray(list)) setActief(list);
        const all = await fetch("/api/ziekte");
        const alle = await all.json();
        if (Array.isArray(alle)) setMeldingen(alle);
    }, [year, userId, quarter, month, from, to]);

    useEffect(() => {
        if (!can) return;
        void load();
        void fetch("/api/engineers")
            .then((r) => r.json())
            .then((d) =>
                setEngineers(
                    Array.isArray(d)
                        ? d.filter((e: { staffKind?: string | null }) => e.staffKind !== "inlener")
                        : []
                )
            );
    }, [can, load]);

    async function verwijderMelding(id: string, naam: string | null) {
        if (
            !window.confirm(
                `Ziekmelding van ${naam || "deze medewerker"} verwijderen?`
            )
        ) {
            return;
        }
        setDeletingId(id);
        try {
            const res = await fetch(`/api/ziekte/${id}`, { method: "DELETE" });
            if (!res.ok) {
                const err = await res.json().catch(() => ({}));
                alert(
                    typeof err.error === "string"
                        ? err.error
                        : "Verwijderen mislukt"
                );
                return;
            }
            await load();
        } finally {
            setDeletingId(null);
        }
    }

    if (!can) {
        return (
            <PageShell>
                <p className="p-4 text-sm text-slate-500">Geen toegang.</p>
            </PageShell>
        );
    }

    const maxBar = Math.max(
        1,
        ...(data?.perMaand.map((m) => m.uren) ?? []),
        ...(data?.vorigJaarPerMaand.map((m) => m.uren) ?? [])
    );

    const qs = new URLSearchParams({ year: String(year) });
    if (userId) qs.set("userId", userId);

    return (
        <PageShell className="space-y-4 pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <h1 className="text-xl font-bold text-slate-900">Ziekteverzuim</h1>
                <div className="flex flex-wrap gap-2">
                    <button
                        type="button"
                        onClick={() => setDialog(true)}
                        className="rounded-xl bg-red-600 px-3 py-2 text-sm font-semibold text-white"
                    >
                        Ziekmelding
                    </button>
                    <a
                        className="rounded-xl border px-3 py-2 text-sm font-semibold"
                        href={`/api/ziekte/export?${qs}&format=xlsx`}
                    >
                        Excel
                    </a>
                    <a
                        className="rounded-xl border px-3 py-2 text-sm font-semibold"
                        href={`/api/ziekte/export?${qs}&format=pdf`}
                    >
                        PDF
                    </a>
                </div>
            </div>

            <SpecPanel title="Filters" tone="slate">
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-6">
                    <label className="text-xs">
                        Jaar
                        <select className="mt-0.5 w-full rounded-lg border p-2" value={year} onChange={(e) => setYear(Number(e.target.value))}>
                            {[yearNow, yearNow - 1, yearNow - 2].map((y) => (
                                <option key={y}>{y}</option>
                            ))}
                        </select>
                    </label>
                    <label className="text-xs">
                        Kwartaal
                        <select className="mt-0.5 w-full rounded-lg border p-2" value={quarter} onChange={(e) => { setQuarter(e.target.value); setMonth(""); }}>
                            <option value="">Heel jaar</option>
                            <option value="1">Q1</option>
                            <option value="2">Q2</option>
                            <option value="3">Q3</option>
                            <option value="4">Q4</option>
                        </select>
                    </label>
                    <label className="text-xs">
                        Maand
                        <input type="month" className="mt-0.5 w-full rounded-lg border p-2" value={month} onChange={(e) => { setMonth(e.target.value); setQuarter(""); }} />
                    </label>
                    <label className="text-xs">
                        Van
                        <input type="date" className="mt-0.5 w-full rounded-lg border p-2" value={from} onChange={(e) => setFrom(e.target.value)} />
                    </label>
                    <label className="text-xs">
                        Tot
                        <input type="date" className="mt-0.5 w-full rounded-lg border p-2" value={to} onChange={(e) => setTo(e.target.value)} />
                    </label>
                    <label className="text-xs">
                        Medewerker
                        <select className="mt-0.5 w-full rounded-lg border p-2" value={userId} onChange={(e) => setUserId(e.target.value)}>
                            <option value="">Iedereen</option>
                            {engineers.map((e) => (
                                <option key={e.id} value={e.id}>{e.name}</option>
                            ))}
                        </select>
                    </label>
                </div>
            </SpecPanel>

            {actief.length > 0 ? (
                <SpecPanel title="Actieve ziekmeldingen" tone="amber">
                    <ul className="space-y-2">
                        {actief.map((z) => (
                            <li key={z.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                                <span>
                                    <strong>{z.userName}</strong> vanaf{" "}
                                    {formatAmsterdamDateNl(z.firstDay)} ({z.status === "gedeeltelijk_hersteld" ? "gedeeltelijk" : "ziek"})
                                </span>
                                <div className="flex flex-wrap gap-2">
                                <button
                                    type="button"
                                    className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white"
                                    onClick={() => setBeterId(z.id)}
                                >
                                    Beter melden
                                </button>
                                <button
                                    type="button"
                                    className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
                                    disabled={deletingId === z.id}
                                    onClick={() =>
                                        void verwijderMelding(z.id, z.userName)
                                    }
                                >
                                    Verwijderen
                                </button>
                                </div>
                            </li>
                        ))}
                    </ul>
                </SpecPanel>
            ) : null}

            {meldingen.filter((z) => z.firstDay.startsWith(String(year))).length > 0 ? (
                <SpecPanel title="Ziekmeldingen" tone="white">
                    <ul className="divide-y divide-slate-100">
                        {meldingen
                            .filter((z) => z.firstDay.startsWith(String(year)))
                            .map((z) => (
                            <li
                                key={z.id}
                                className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm"
                            >
                                <span>
                                    <strong>{z.userName || "Medewerker"}</strong>
                                    {" · "}
                                    {formatAmsterdamDateNl(z.firstDay)}
                                    {z.recoveredAt
                                        ? ` t/m ${formatAmsterdamDateNl(z.recoveredAt)}`
                                        : " (open)"}
                                    {" · "}
                                    {z.status === "hersteld"
                                        ? "Hersteld"
                                        : z.status === "gedeeltelijk_hersteld"
                                          ? "Gedeeltelijk"
                                          : "Ziek"}
                                </span>
                                <button
                                    type="button"
                                    className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
                                    disabled={deletingId === z.id}
                                    onClick={() =>
                                        void verwijderMelding(z.id, z.userName)
                                    }
                                >
                                    Verwijderen
                                </button>
                            </li>
                        ))}
                    </ul>
                </SpecPanel>
            ) : null}

            <SpecPanel title={`Jaaroverzicht ${data?.year ?? year}`} tone="white">
                <div className="overflow-x-auto">
                    <table className="w-full min-w-[40rem] text-left text-sm">
                        <thead>
                            <tr className="border-b text-xs uppercase text-slate-500">
                                <th className="py-2">Medewerker</th>
                                <th>Ziekmeldingen</th>
                                <th>Ziektedagen</th>
                                <th>Ziekte-uren</th>
                                <th>Verzuim %</th>
                                <th>Status</th>
                            </tr>
                        </thead>
                        <tbody>
                            {(data?.rijen ?? []).map((r) => (
                                <tr key={r.userId} className="border-b border-slate-100">
                                    <td className="py-2 font-medium">{r.name}</td>
                                    <td>{r.meldingen}</td>
                                    <td>{r.dagen}</td>
                                    <td>{r.uren}</td>
                                    <td>{r.percentage.toFixed(2).replace(".", ",")}%</td>
                                    <td>
                                        <span className={r.status === "Beschikbaar" ? "text-emerald-700" : "font-semibold text-red-600"}>
                                            {r.status}
                                        </span>
                                    </td>
                                </tr>
                            ))}
                            {data?.totaal ? (
                                <tr className="font-semibold">
                                    <td className="py-2">Totaal</td>
                                    <td>{data.totaal.meldingen}</td>
                                    <td>{data.totaal.dagen}</td>
                                    <td>{data.totaal.uren}</td>
                                    <td>{data.totaal.percentage.toFixed(2).replace(".", ",")}%</td>
                                    <td></td>
                                </tr>
                            ) : null}
                        </tbody>
                    </table>
                </div>
                {data?.totaal ? (
                    <p className="mt-2 text-xs text-slate-500">
                        Gemiddelde duur {data.totaal.gemiddeldeDuur} dagen per melding.
                        Verzuim % = ziekte-uren ÷ roosteruren (40-urige week = 2.080 uur/jaar, feestdagen uitgesloten).
                    </p>
                ) : null}
            </SpecPanel>

            <SpecPanel title="Maandelijks verzuim (uren)" tone="slate">
                <div className="flex h-40 items-end gap-1">
                    {(data?.perMaand ?? []).map((m) => (
                        <div key={m.maand} className="flex flex-1 flex-col items-center gap-1">
                            <div
                                className="w-full rounded-t bg-[#0066FF]"
                                style={{ height: `${(m.uren / maxBar) * 100}%`, minHeight: m.uren ? 4 : 0 }}
                                title={`${MONTHS[m.maand - 1]}: ${m.uren} u`}
                            />
                            <span className="text-[10px] text-slate-500">{MONTHS[m.maand - 1]}</span>
                        </div>
                    ))}
                </div>
                <p className="mt-3 text-xs font-medium text-slate-600">Vergelijking vorig jaar</p>
                <div className="flex h-24 items-end gap-1">
                    {(data?.vorigJaarPerMaand ?? []).map((m) => (
                        <div key={m.maand} className="flex flex-1 flex-col items-center">
                            <div
                                className="w-full rounded-t bg-slate-400"
                                style={{ height: `${(m.uren / maxBar) * 100}%`, minHeight: m.uren ? 3 : 0 }}
                            />
                        </div>
                    ))}
                </div>
            </SpecPanel>

            <ZiekmeldingDialog
                open={dialog}
                onClose={() => setDialog(false)}
                onSaved={() => void load()}
                engineers={engineers}
            />
            <BeterMeldenDialog
                open={Boolean(beterId)}
                sickLeaveId={beterId}
                onClose={() => setBeterId(null)}
                onSaved={() => void load()}
            />
        </PageShell>
    );
}
