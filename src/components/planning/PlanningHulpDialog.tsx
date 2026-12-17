"use client";

import { useState } from "react";
import { X } from "lucide-react";

export type PlanningHulpOption = {
    startAt: string;
    endAt: string;
    dates: string[];
    startTime: string;
    endTime: string;
    userIds: string[];
    names: string[];
    label: string;
};

export default function PlanningHulpDialog({
    open,
    onClose,
    onBooked,
}: {
    open: boolean;
    onClose: () => void;
    onBooked: () => void;
}) {
    const [query, setQuery] = useState("");
    const [aantalPersonen, setAantalPersonen] = useState("2");
    const [duur, setDuur] = useState("2");
    const [eenheid, setEenheid] = useState<"uren" | "dagen" | "weken">("dagen");
    const [loading, setLoading] = useState(false);
    const [bookingId, setBookingId] = useState<string | null>(null);
    const [error, setError] = useState("");
    const [options, setOptions] = useState<PlanningHulpOption[]>([]);
    const [parsed, setParsed] = useState<{
        aantalPersonen: number;
        duurUren: number;
    } | null>(null);

    if (!open) return null;

    async function zoek() {
        setLoading(true);
        setError("");
        setOptions([]);
        try {
            const response = await fetch("/api/planning/hulp", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    query,
                    aantalPersonen: Number(aantalPersonen) || undefined,
                    duur: Number(duur) || undefined,
                    eenheid,
                }),
            });
            const data = await response.json().catch(() => ({}));
            if (!response.ok) {
                setError(
                    typeof data.error === "string"
                        ? data.error
                        : "Zoeken mislukt"
                );
                return;
            }
            setParsed(data.query ?? null);
            setOptions(Array.isArray(data.options) ? data.options : []);
            if (!data.options?.length) {
                setError("Geen vrije plek gevonden in de komende 8 weken.");
            }
        } catch {
            setError("Zoeken mislukt");
        } finally {
            setLoading(false);
        }
    }

    async function schietIn(optie: PlanningHulpOption) {
        setBookingId(optie.label);
        setError("");
        try {
            const response = await fetch("/api/planning/hulp/boeken", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    userIds: optie.userIds,
                    dates: optie.dates,
                    startTime: optie.startTime,
                    endTime: optie.endTime,
                    title: "Gereserveerd (hulp bij plannen)",
                }),
            });
            const data = await response.json().catch(() => ({}));
            if (!response.ok) {
                setError(
                    typeof data.error === "string"
                        ? data.error
                        : "Inschieten mislukt"
                );
                return;
            }
            onBooked();
            onClose();
        } catch {
            setError("Inschieten mislukt");
        } finally {
            setBookingId(null);
        }
    }

    return (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-0 sm:items-center sm:p-4">
            <div className="flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl bg-white shadow-xl sm:rounded-2xl">
                <header className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                    <h2 className="text-lg font-bold text-slate-900">
                        Hulp bij plannen
                    </h2>
                    <button
                        type="button"
                        onClick={onClose}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
                        aria-label="Sluiten"
                    >
                        <X className="h-5 w-5" />
                    </button>
                </header>

                <div className="space-y-4 overflow-y-auto p-4">
                    <p className="text-sm text-slate-600">
                        Zoek het eerstvolgende gat, bijvoorbeeld: “2 man voor 2
                        dagen, zo snel mogelijk.”
                    </p>
                    <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-950">
                        Let op: alleen werkdagen (maandag t/m vrijdag) van 08:00
                        tot 16:00. Er wordt niet gepland na 16:00.
                    </p>
                    <label className="block">
                        <span className="text-xs font-medium text-slate-600">
                            Zoekvraag
                        </span>
                        <textarea
                            value={query}
                            onChange={(e) => setQuery(e.target.value)}
                            rows={2}
                            placeholder="Ik zoek 2 man voor 2 dagen…"
                            className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                        />
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                        <label className="block">
                            <span className="text-xs font-medium text-slate-600">
                                Personen
                            </span>
                            <input
                                type="number"
                                min={1}
                                max={20}
                                value={aantalPersonen}
                                onChange={(e) =>
                                    setAantalPersonen(e.target.value)
                                }
                                className="mt-1 w-full rounded-xl border border-slate-300 px-2 py-2 text-sm"
                            />
                        </label>
                        <label className="block">
                            <span className="text-xs font-medium text-slate-600">
                                Duur
                            </span>
                            <input
                                type="number"
                                min={1}
                                max={20}
                                value={duur}
                                onChange={(e) => setDuur(e.target.value)}
                                className="mt-1 w-full rounded-xl border border-slate-300 px-2 py-2 text-sm"
                            />
                        </label>
                        <label className="block">
                            <span className="text-xs font-medium text-slate-600">
                                Eenheid
                            </span>
                            <select
                                value={eenheid}
                                onChange={(e) =>
                                    setEenheid(
                                        e.target.value as typeof eenheid
                                    )
                                }
                                className="mt-1 w-full rounded-xl border border-slate-300 px-2 py-2 text-sm"
                            >
                                <option value="uren">uren</option>
                                <option value="dagen">dagen</option>
                                <option value="weken">weken</option>
                            </select>
                        </label>
                    </div>
                    <button
                        type="button"
                        disabled={loading}
                        onClick={() => void zoek()}
                        className="inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-[#0066FF] px-4 text-sm font-semibold text-white disabled:opacity-50"
                    >
                        {loading ? "Zoeken…" : "Zoeken"}
                    </button>

                    {parsed ? (
                        <p className="text-xs text-slate-500">
                            Gezocht: {parsed.aantalPersonen}{" "}
                            {parsed.aantalPersonen === 1 ? "man" : "mannen"},{" "}
                            {parsed.duurUren} uur (ma–vr 08:00–16:00).
                        </p>
                    ) : null}

                    {error ? (
                        <p className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                            {error}
                        </p>
                    ) : null}

                    <ul className="space-y-2">
                        {options.map((optie) => (
                            <li
                                key={optie.label}
                                className="rounded-xl border border-slate-200 p-3"
                            >
                                <p className="text-sm font-medium text-slate-900">
                                    {optie.label}
                                </p>
                                <button
                                    type="button"
                                    disabled={bookingId != null}
                                    onClick={() => void schietIn(optie)}
                                    className="mt-2 inline-flex min-h-10 items-center rounded-xl border border-[#0066FF] px-3 text-sm font-semibold text-[#0066FF] hover:bg-sky-50 disabled:opacity-50"
                                >
                                    {bookingId === optie.label
                                        ? "Bezig…"
                                        : "Inschieten"}
                                </button>
                            </li>
                        ))}
                    </ul>
                </div>
            </div>
        </div>
    );
}
