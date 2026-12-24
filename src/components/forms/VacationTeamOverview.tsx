"use client";

import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { ChevronDown, ChevronRight } from "lucide-react";

import VacationBalanceBar from "@/components/forms/VacationBalanceBar";
import {
    SpecFieldLabel,
    SpecPanel,
    specSelectClassName,
} from "@/components/ui/SpecLayout";
import type { VacationBalance } from "@/lib/reports/vacation";

type TeamBalance = VacationBalance & {
    carryToNextYear: number | null;
    carryToNextYearSet: boolean;
};

type TeamResponse = {
    year: number;
    entitledBase: number;
    years: number[];
    balances: TeamBalance[];
};

export default function VacationTeamOverview() {
    const { data: session, status } = useSession();
    const role = session?.user?.role;
    const canSee =
        role === "admin" || role === "office";

    const [expanded, setExpanded] = useState(false);
    const [year, setYear] = useState(() => new Date().getFullYear());
    const [data, setData] = useState<TeamResponse | null>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [drafts, setDrafts] = useState<Record<string, string>>({});
    const [savingId, setSavingId] = useState<string | null>(null);
    const [saveError, setSaveError] = useState("");

    useEffect(() => {
        if (status !== "authenticated" || !canSee || !expanded) {
            return;
        }

        let cancelled = false;
        setLoading(true);
        setError("");

        async function load() {
            const response = await fetch(
                `/api/forms/vacation/team?year=${year}`
            );
            if (cancelled) {
                return;
            }
            if (!response.ok) {
                setError(
                    response.status === 403
                        ? ""
                        : "Vakantieoverzicht laden mislukt."
                );
                setData(null);
                setLoading(false);
                return;
            }
            const json = (await response.json()) as TeamResponse;
            setData(json);
            const nextDrafts: Record<string, string> = {};
            for (const row of json.balances) {
                const value =
                    row.carryToNextYearSet && row.carryToNextYear != null
                        ? String(row.carryToNextYear)
                        : String(row.remaining);
                nextDrafts[row.userId] = value;
            }
            setDrafts(nextDrafts);
            setLoading(false);
        }

        load();
        return () => {
            cancelled = true;
        };
    }, [status, canSee, year, expanded]);

    async function saveCarry(balance: TeamBalance) {
        const raw = drafts[balance.userId] ?? "";
        const days = Math.round(Number(raw.replace(",", ".")) * 2) / 2;
        setSaveError("");
        setSavingId(balance.userId);
        try {
            const res = await fetch("/api/forms/vacation/carryover", {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    userId: balance.userId,
                    intoYear: year + 1,
                    days,
                }),
            });
            const json = await res.json().catch(() => ({}));
            if (!res.ok) {
                setSaveError(
                    typeof json.error === "string"
                        ? json.error
                        : "Vastleggen mislukt"
                );
                return;
            }
            setData((prev) => {
                if (!prev) return prev;
                return {
                    ...prev,
                    balances: prev.balances.map((row) =>
                        row.userId === balance.userId
                            ? {
                                ...row,
                                carryToNextYear: days,
                                carryToNextYearSet: true,
                            }
                            : row
                    ),
                };
            });
        } finally {
            setSavingId(null);
        }
    }

    if (status !== "authenticated" || !canSee) {
        return null;
    }

    const yearOptions = data?.years?.length
        ? data.years
        : [year];
    const title = `Vakantiedagen ${data?.year ?? year}`;

    return (
        <SpecPanel
            title={
                <button
                    type="button"
                    onClick={() => setExpanded((value) => !value)}
                    className="flex items-center gap-1.5 text-left"
                    aria-expanded={expanded}
                >
                    {expanded ? (
                        <ChevronDown
                            size={16}
                            className="shrink-0 text-gray-500"
                            aria-hidden
                        />
                    ) : (
                        <ChevronRight
                            size={16}
                            className="shrink-0 text-gray-500"
                            aria-hidden
                        />
                    )}
                    <span>{title}</span>
                </button>
            }
            hint={
                expanded
                    ? `Alleen eigen monteurs en office. 31 dagen per jaar. Restant van ${year} kun je hier per persoon vastleggen voor ${year + 1}.`
                    : "Klik om het overzicht per medewerker te tonen."
            }
            actions={
                expanded ? (
                    <label className="block min-w-[7rem]">
                        <SpecFieldLabel>Jaar</SpecFieldLabel>
                        <select
                            value={year}
                            onChange={(e) => setYear(Number(e.target.value))}
                            className={specSelectClassName}
                        >
                            {yearOptions.map((option) => (
                                <option key={option} value={option}>
                                    {option}
                                </option>
                            ))}
                        </select>
                    </label>
                ) : null
            }
        >
            {expanded ? (
                <>
                    {loading && (
                        <p className="text-sm text-gray-500">Laden...</p>
                    )}
                    {error ? (
                        <p className="text-sm text-amber-800">{error}</p>
                    ) : null}
                    {saveError ? (
                        <p className="text-sm text-red-700">{saveError}</p>
                    ) : null}
                    {!loading && data && data.balances.length === 0 ? (
                        <p className="text-sm text-gray-500">
                            Geen eigen monteurs of office-medewerkers.
                        </p>
                    ) : null}
                    {!loading && data && data.balances.length > 0 ? (
                        <div className="grid gap-4 sm:grid-cols-2">
                            {data.balances.map((balance) => (
                                <div
                                    key={balance.userId}
                                    className="rounded-xl border border-gray-100 p-3 space-y-2"
                                >
                                    <p className="text-sm font-medium text-gray-900">
                                        {balance.name}
                                    </p>
                                    <VacationBalanceBar balance={balance} />
                                    <div className="flex flex-wrap items-end gap-2 pt-1">
                                        <label className="min-w-[8rem]">
                                            <span className="block text-[11px] text-gray-500 mb-0.5">
                                                Meenemen naar {year + 1}
                                            </span>
                                            <input
                                                type="number"
                                                min={0}
                                                max={93}
                                                step={0.5}
                                                value={
                                                    drafts[balance.userId]
                                                    ?? ""
                                                }
                                                onChange={(e) =>
                                                    setDrafts((prev) => ({
                                                        ...prev,
                                                        [balance.userId]:
                                                            e.target.value,
                                                    }))
                                                }
                                                className="
                                                    w-24 rounded-lg border
                                                    border-gray-200 px-2 py-1
                                                    text-sm
                                                "
                                            />
                                        </label>
                                        <button
                                            type="button"
                                            disabled={
                                                savingId === balance.userId
                                            }
                                            onClick={() =>
                                                void saveCarry(balance)
                                            }
                                            className="
                                                rounded-lg bg-sky-700 px-3 py-1.5
                                                text-xs font-semibold text-white
                                                disabled:opacity-50
                                            "
                                        >
                                            {savingId === balance.userId
                                                ? "Bezig…"
                                                : "Vastleggen"}
                                        </button>
                                        {balance.carryToNextYearSet ? (
                                            <span className="text-[11px] text-emerald-800">
                                                {balance.carryToNextYear} dag
                                                {balance.carryToNextYear === 1
                                                    ? ""
                                                    : "en"}{" "}
                                                naar {year + 1}
                                            </span>
                                        ) : (
                                            <span className="text-[11px] text-gray-400">
                                                Nog niet vastgelegd
                                            </span>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    ) : null}
                </>
            ) : null}
        </SpecPanel>
    );
}
