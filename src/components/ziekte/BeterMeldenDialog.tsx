"use client";

import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { formatAmsterdamDateIso } from "@/lib/datetime/amsterdam";

export default function BeterMeldenDialog({
    open,
    sickLeaveId,
    defaultDate,
    onClose,
    onSaved,
}: {
    open: boolean;
    sickLeaveId: string | null;
    defaultDate?: string | null;
    onClose: () => void;
    onSaved: () => void;
}) {
    const [date, setDate] = useState(formatAmsterdamDateIso(new Date()));
    const [time, setTime] = useState("08:00");
    const [status, setStatus] = useState<"hersteld" | "gedeeltelijk_hersteld">(
        "hersteld"
    );
    const [hours, setHours] = useState("4");
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");

    useEffect(() => {
        if (!open) return;
        setDate(defaultDate || formatAmsterdamDateIso(new Date()));
        setTime("08:00");
        setStatus("hersteld");
        setHours("4");
        setError("");
    }, [open, defaultDate, sickLeaveId]);

    if (!open || !sickLeaveId) return null;

    async function save() {
        setSaving(true);
        setError("");
        try {
            const response = await fetch(`/api/ziekte/${sickLeaveId}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    recoveredAt: date,
                    recoveredTime: time,
                    status,
                    hours: status === "gedeeltelijk_hersteld" ? Number(hours) : null,
                    scope:
                        status === "gedeeltelijk_hersteld"
                            ? "gedeeltelijk"
                            : "volledig",
                }),
            });
            const data = await response.json().catch(() => ({}));
            if (!response.ok) {
                setError(data.error || "Opslaan mislukt");
                return;
            }
            onSaved();
            onClose();
        } catch {
            setError("Opslaan mislukt");
        } finally {
            setSaving(false);
        }
    }

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
            <div className="w-full max-w-md rounded-2xl bg-white p-4 shadow-xl">
                <header className="mb-3 flex items-center justify-between">
                    <h2 className="text-lg font-bold">Beter melden</h2>
                    <button type="button" onClick={onClose} aria-label="Sluiten">
                        <X className="h-5 w-5" />
                    </button>
                </header>
                {error ? (
                    <p className="mb-2 text-sm text-red-600">{error}</p>
                ) : null}
                <label className="mb-2 block text-sm">
                    Vanaf datum
                    <input
                        type="date"
                        className="mt-1 w-full rounded-xl border p-2"
                        value={date}
                        onChange={(e) => setDate(e.target.value)}
                    />
                </label>
                <label className="mb-2 block text-sm">
                    Tijdstip
                    <input
                        type="time"
                        className="mt-1 w-full rounded-xl border p-2"
                        value={time}
                        onChange={(e) => setTime(e.target.value)}
                    />
                </label>
                <fieldset className="mb-3 text-sm">
                    <label className="mr-4">
                        <input
                            type="radio"
                            checked={status === "hersteld"}
                            onChange={() => setStatus("hersteld")}
                        />{" "}
                        Volledig beschikbaar
                    </label>
                    <label>
                        <input
                            type="radio"
                            checked={status === "gedeeltelijk_hersteld"}
                            onChange={() => setStatus("gedeeltelijk_hersteld")}
                        />{" "}
                        Gedeeltelijk
                    </label>
                </fieldset>
                {status === "gedeeltelijk_hersteld" ? (
                    <label className="mb-3 block text-sm">
                        Nog ziekte-uren per dag
                        <input
                            type="number"
                            className="mt-1 w-full rounded-xl border p-2"
                            value={hours}
                            onChange={(e) => setHours(e.target.value)}
                        />
                    </label>
                ) : null}
                <button
                    type="button"
                    disabled={saving}
                    onClick={() => void save()}
                    className="w-full rounded-xl bg-emerald-600 py-2.5 text-sm font-semibold text-white"
                >
                    {saving ? "Bezig…" : "Beter melden"}
                </button>
            </div>
        </div>
    );
}
