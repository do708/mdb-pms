"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import WeekView from "@/components/planning/WeekView";
import { WorkorderStatusIconLegend } from "@/components/planning/PlanningStatusIcon";
import {
    compareStaffForPlanning,
    isSchedulableInWeek,
} from "@/constants/staffKind";
import { formatAmsterdamDateIso } from "@/lib/datetime/amsterdam";

function mondayOf(d: Date) {
    const x = new Date(d);
    x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
    x.setHours(0, 0, 0, 0);
    return x;
}

function formatNlDate(d: Date, opts: Intl.DateTimeFormatOptions) {
    return d.toLocaleDateString("nl-NL", opts);
}

export default function RoosterPublicPage() {
    const params = useParams();
    const token = String(params.token || "");
    const [items, setItems] = useState<any[]>([]);
    const [leave, setLeave] = useState<any[]>([]);
    const [events, setEvents] = useState<any[]>([]);
    const [allEngineers, setAllEngineers] = useState<
        {
            id: string;
            name: string | null;
            staffKind?: string;
            stagiaireUntil?: string | null;
            stagiaireDays?: unknown;
        }[]
    >([]);
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(true);
    const [weekStart, setWeekStart] = useState(() => mondayOf(new Date()));

    const weekIso = formatAmsterdamDateIso(weekStart);

    const load = useCallback(async () => {
        if (!token) {
            setError("Deze planninglink is niet geldig.");
            setLoading(false);
            return;
        }
        try {
            const res = await fetch(`/api/rooster/${encodeURIComponent(token)}`, {
                cache: "no-store",
            });
            const data = await res.json();
            if (!res.ok) {
                setError(data.error || "Laden mislukt");
                return;
            }
            setItems(data.workorders || []);
            setLeave(data.leave || []);
            setEvents(data.events || []);
            setAllEngineers(data.engineers || []);
            setError("");
        } catch {
            setError("Laden mislukt");
        } finally {
            setLoading(false);
        }
    }, [token]);

    useEffect(() => {
        void load();
    }, [load]);

    const engineers = useMemo(
        () =>
            allEngineers
                .filter((e) =>
                    isSchedulableInWeek(
                        e.staffKind,
                        e.stagiaireUntil,
                        weekIso,
                        e.stagiaireDays
                    )
                )
                .sort(compareStaffForPlanning),
        [allEngineers, weekIso]
    );

    function shiftWeek(delta: number) {
        setWeekStart((prev) => {
            const n = new Date(prev);
            n.setDate(n.getDate() + delta * 7);
            return n;
        });
    }

    if (loading) {
        return (
            <div className="flex min-h-screen items-center justify-center text-slate-500">
                Planning laden…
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

    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekEnd.getDate() + 5);

    return (
        <div className="min-h-screen bg-slate-50">
            <div className="border-b bg-white px-3 py-3 sm:px-6">
                <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                        src="/images/MDB-Logo.png"
                        alt="MDB Networks"
                        className="h-8 w-auto object-contain"
                    />
                    <h1 className="text-lg font-bold text-slate-900">
                        Planning
                    </h1>
                    <WorkorderStatusIconLegend />
                </div>
            </div>
            <div className="mx-auto max-w-[1600px] p-2 sm:p-4">
                <WeekView
                    items={items}
                    leave={leave}
                    events={events}
                    engineers={engineers}
                    lockColumnsToEngineers
                    weekStart={weekStart}
                    view="week"
                    readOnly
                    showStatusIcons
                    weekNavigation={{
                        rangeLabel: `${formatNlDate(weekStart, {
                            day: "numeric",
                            month: "long",
                        })} – ${formatNlDate(weekEnd, {
                            day: "numeric",
                            month: "long",
                            year: "numeric",
                        })}`,
                        onPrevious: () => shiftWeek(-1),
                        onNext: () => shiftWeek(1),
                        onToday: () => setWeekStart(mondayOf(new Date())),
                    }}
                />
            </div>
        </div>
    );
}
