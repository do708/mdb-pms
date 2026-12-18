"use client";

import { STAGIAIRE_WEEKDAY_OPTIONS } from "@/constants/staffKind";

export default function StagiaireDagenVelden({
    days,
    onChange,
}: {
    days: number[];
    onChange: (days: number[]) => void;
}) {
    function toggle(iso: number) {
        if (days.includes(iso)) {
            onChange(days.filter((d) => d !== iso));
        } else {
            onChange([...days, iso].sort((a, b) => a - b));
        }
    }

    return (
        <fieldset className="space-y-2">
            <legend className="text-sm text-gray-600">
                Stagedagen *
            </legend>
            <div className="flex flex-wrap gap-2">
                {STAGIAIRE_WEEKDAY_OPTIONS.map((opt) => {
                    const checked = days.includes(opt.iso);
                    return (
                        <label
                            key={opt.iso}
                            className={`
                                inline-flex items-center gap-1.5
                                rounded-xl border px-3 py-2 text-sm font-semibold
                                cursor-pointer select-none
                                ${
                                    checked
                                        ? "border-[#0066FF] bg-[#e8f0ff] text-[#0066FF]"
                                        : "border-slate-200 bg-white text-slate-600"
                                }
                            `}
                        >
                            <input
                                type="checkbox"
                                className="sr-only"
                                checked={checked}
                                onChange={() => toggle(opt.iso)}
                            />
                            {opt.label}
                        </label>
                    );
                })}
            </div>
            <p className="text-xs text-gray-400">
                Alleen op deze dagen inplanbaar. Kantoor krijgt een melding
                als de stagiair 2 dagen van tevoren nog niet is ingezet.
            </p>
        </fieldset>
    );
}
