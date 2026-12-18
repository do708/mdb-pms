"use client";

import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { formatAmsterdamDateIso } from "@/lib/datetime/amsterdam";
import { countsTowardVerzuim } from "@/constants/staffKind";

type Engineer = { id: string; name: string | null; staffKind?: string | null };
type Conflict = {
    id: string;
    number: string;
    title: string;
    plannedDate: string | null;
    project: { number: string; name: string } | null;
};

export default function ZiekmeldingDialog({
    open,
    onClose,
    onSaved,
    engineers,
    defaultUserId,
    defaultFirstDay,
    defaultStartTime,
}: {
    open: boolean;
    onClose: () => void;
    onSaved: () => void;
    engineers: Engineer[];
    defaultUserId?: string;
    defaultFirstDay?: string;
    defaultStartTime?: string;
}) {
    const [userId, setUserId] = useState(defaultUserId || "");
    const [firstDay, setFirstDay] = useState(formatAmsterdamDateIso(new Date()));
    const [startTime, setStartTime] = useState("08:00");
    const [scope, setScope] = useState<"volledig" | "gedeeltelijk">("volledig");
    const [hours, setHours] = useState("4");
    const [expectedEnd, setExpectedEnd] = useState("");
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [conflicts, setConflicts] = useState<Conflict[]>([]);
    const [vacationOverlap, setVacationOverlap] = useState(false);
    const [sickId, setSickId] = useState<string | null>(null);
    const [replacements, setReplacements] = useState<Record<string, string>>({});

    useEffect(() => {
        if (open) {
            const eligible = engineers.filter((e) =>
                countsTowardVerzuim(e.staffKind)
            );
            const preferred =
                defaultUserId &&
                eligible.some((e) => e.id === defaultUserId)
                    ? defaultUserId
                    : eligible[0]?.id || "";
            setUserId(preferred);
            setFirstDay(
                defaultFirstDay || formatAmsterdamDateIso(new Date())
            );
            setStartTime(defaultStartTime || "08:00");
            setError("");
            setConflicts([]);
            setVacationOverlap(false);
            setSickId(null);
        }
    }, [open, defaultUserId, defaultFirstDay, defaultStartTime, engineers]);

    const eligibleEngineers = engineers.filter((e) =>
        countsTowardVerzuim(e.staffKind)
    );

    if (!open) return null;

    async function save() {
        setSaving(true);
        setError("");
        try {
            const response = await fetch("/api/ziekte", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    userId,
                    firstDay,
                    startTime,
                    scope,
                    hours: scope === "gedeeltelijk" ? Number(hours) : null,
                    expectedEnd: expectedEnd || null,
                }),
            });
            const data = await response.json().catch(() => ({}));
            if (!response.ok) {
                setError(data.error || "Opslaan mislukt");
                return;
            }
            setSickId(data.id);
            setConflicts(data.planningConflicts || []);
            setVacationOverlap(Boolean(data.vacationOverlap));
            if (!(data.planningConflicts || []).length) {
                onSaved();
                onClose();
            }
        } catch {
            setError("Opslaan mislukt");
        } finally {
            setSaving(false);
        }
    }

    async function assignReplacement(workorderId: string) {
        const next = replacements[workorderId];
        if (!next) return;
        const response = await fetch(`/api/workorders/${workorderId}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ assignedUserId: next }),
        });
        if (response.ok) {
            setConflicts((prev) => prev.filter((c) => c.id !== workorderId));
        }
    }

    return (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center sm:p-4">
            <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-2xl bg-white p-4 shadow-xl sm:rounded-2xl">
                <header className="mb-3 flex items-center justify-between">
                    <h2 className="text-lg font-bold">Ziekmelding</h2>
                    <button type="button" onClick={onClose} aria-label="Sluiten">
                        <X className="h-5 w-5" />
                    </button>
                </header>
                {error ? (
                    <p className="mb-3 rounded-xl border border-red-200 bg-red-50 p-2 text-sm text-red-700">
                        {error}
                    </p>
                ) : null}
                {vacationOverlap ? (
                    <p className="mb-3 rounded-xl border border-amber-200 bg-amber-50 p-2 text-sm text-amber-800">
                        Let op: deze periode overlapt met opgenomen vakantie.
                        Ziekte gaat niet van het vakantiesaldo af.
                    </p>
                ) : null}

                {!sickId ? (
                    <div className="space-y-3">
                        <label className="block text-sm">
                            Medewerker
                            <select
                                className="mt-1 w-full rounded-xl border p-2"
                                value={userId}
                                onChange={(e) => setUserId(e.target.value)}
                            >
                                {eligibleEngineers.map((e) => (
                                    <option key={e.id} value={e.id}>
                                        {e.name || e.id}
                                    </option>
                                ))}
                            </select>
                        </label>
                        <label className="block text-sm">
                            Eerste ziektedag
                            <input
                                type="date"
                                className="mt-1 w-full rounded-xl border p-2"
                                value={firstDay}
                                onChange={(e) => setFirstDay(e.target.value)}
                            />
                        </label>
                        <label className="block text-sm">
                            Begintijd
                            <input
                                type="time"
                                className="mt-1 w-full rounded-xl border p-2"
                                value={startTime}
                                onChange={(e) => setStartTime(e.target.value)}
                            />
                        </label>
                        <fieldset className="text-sm">
                            <legend className="mb-1">Omvang</legend>
                            <label className="mr-4">
                                <input
                                    type="radio"
                                    checked={scope === "volledig"}
                                    onChange={() => setScope("volledig")}
                                />{" "}
                                Volledig
                            </label>
                            <label>
                                <input
                                    type="radio"
                                    checked={scope === "gedeeltelijk"}
                                    onChange={() => setScope("gedeeltelijk")}
                                />{" "}
                                Gedeeltelijk
                            </label>
                        </fieldset>
                        {scope === "gedeeltelijk" ? (
                            <label className="block text-sm">
                                Ziekte-uren per dag
                                <input
                                    type="number"
                                    min={0.5}
                                    step={0.5}
                                    className="mt-1 w-full rounded-xl border p-2"
                                    value={hours}
                                    onChange={(e) => setHours(e.target.value)}
                                />
                            </label>
                        ) : null}
                        <label className="block text-sm">
                            Verwachte einddatum (optioneel)
                            <input
                                type="date"
                                className="mt-1 w-full rounded-xl border p-2"
                                value={expectedEnd}
                                onChange={(e) => setExpectedEnd(e.target.value)}
                            />
                        </label>
                        <button
                            type="button"
                            disabled={saving || !userId}
                            onClick={() => void save()}
                            className="w-full rounded-xl bg-red-600 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
                        >
                            {saving ? "Bezig…" : "Ziekmelden"}
                        </button>
                    </div>
                ) : (
                    <div className="space-y-3">
                        <p className="text-sm text-slate-700">
                            Ziekmelding is vastgelegd. De zieke monteur is van
                            overlappinge klussen gehaald; de agenda is
                            geblokkeerd tot betermelden.
                        </p>
                        {conflicts.length > 0 ? (
                            <div>
                                <p className="mb-2 text-sm font-semibold text-red-700">
                                    Deze klussen staan op het dashboard onder
                                    Opnieuw inplannen. Direct een vervanger
                                    kiezen kan hier:
                                </p>
                                <ul className="space-y-2">
                                    {conflicts.map((c) => (
                                        <li
                                            key={c.id}
                                            className="rounded-xl border border-red-100 p-2 text-sm"
                                        >
                                            <p className="font-medium">
                                                {c.number} · {c.title}
                                            </p>
                                            <div className="mt-1 flex gap-2">
                                                <select
                                                    className="flex-1 rounded-lg border p-1.5"
                                                    value={
                                                        replacements[c.id] || ""
                                                    }
                                                    onChange={(e) =>
                                                        setReplacements((p) => ({
                                                            ...p,
                                                            [c.id]: e.target.value,
                                                        }))
                                                    }
                                                >
                                                    <option value="">
                                                        Vervanger…
                                                    </option>
                                                    {engineers
                                                        .filter((e) => e.id !== userId)
                                                        .map((e) => (
                                                            <option
                                                                key={e.id}
                                                                value={e.id}
                                                            >
                                                                {e.name}
                                                            </option>
                                                        ))}
                                                </select>
                                                <button
                                                    type="button"
                                                    className="rounded-lg bg-[#0066FF] px-2 text-xs font-semibold text-white"
                                                    onClick={() =>
                                                        void assignReplacement(c.id)
                                                    }
                                                >
                                                    Toewijzen
                                                </button>
                                            </div>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        ) : (
                            <p className="text-sm text-slate-500">
                                Geen openstaande planning in deze periode.
                            </p>
                        )}
                        <button
                            type="button"
                            onClick={() => {
                                onSaved();
                                onClose();
                            }}
                            className="w-full rounded-xl border py-2.5 text-sm font-semibold"
                        >
                            Sluiten
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
}
