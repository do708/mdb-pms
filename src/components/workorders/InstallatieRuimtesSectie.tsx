"use client";

import {
    AANSTURING_OPTIES,
    BEVESTIGING_OPTIES,
    PLAFOND_HOOGTE_OPTIES,
    SCHERM_FORMATEN,
    bevestigingDetailWeergave,
    bevestigingDetails,
    bevestigingSoortWeergave,
    aansturingWeergave,
    isAansturingMetApparaat,
    isPlayerAansturing,
    normaliseerBevestiging,
    normaliseerBevestigingDetail,
} from "@/lib/aanvraag/installatieTypes";
import {
    actieVanWerkzaamheid,
    itemPastBijWerkzaamheid,
    werkzaamheidVanActie,
    type OpleverWerkzaamheid,
} from "@/lib/workorders/opleverModules";
import SerialScanButton from "@/components/workorders/SerialScanButton";
import {
    CHIP_SELECTED_TONE,
    chipIdleClassName,
    chipSelectedClassName,
    nestedCardClassName,
    pastelInputClassName,
} from "@/components/ui/SpecLayout";
import {
    InstallatieRuimte,
    InstallatieScherm,
    KABEL_TRAJECT_P25,
    StroomInternetBlok,
    emptyRuimte,
    joinMerkType,
    normalizeMac,
    schermHeeftGegevens,
    specsVanScherm,
    syncSchermen,
} from "@/types/installatieRuimtes";

function VerplichtSter() {
    return (
        <>
            {" "}
            <span className="text-red-500">*</span>
        </>
    );
}

function Chips({
    options,
    value,
    onChange,
    selectedClass = chipSelectedClassName,
}: {
    options: readonly string[];
    value: string;
    onChange: (v: string) => void;
    selectedClass?: string;
}) {
    return (
        <div className="flex flex-wrap gap-2">
            {options.map((opt) => (
                <button
                    key={opt}
                    type="button"
                    onClick={() => onChange(value === opt ? "" : opt)}
                    className={
                        "rounded-lg px-3 py-2 border-2 text-sm font-medium "
                        +
                        (value === opt
                            ? selectedClass
                            : chipIdleClassName)
                    }
                >
                    {opt}
                </button>
            ))}
        </div>
    );
}

function JaNeeKleur({
    value,
    onChange,
    options,
}: {
    value: string;
    onChange: (v: string) => void;
    options: { value: string; label: string; kleur: "green" | "orange" | "sky" }[];
}) {
    const klasse = (kleur: string, active: boolean) => {
        if (!active) return chipIdleClassName;
        if (kleur === "orange") return CHIP_SELECTED_TONE.orange;
        if (kleur === "sky") return CHIP_SELECTED_TONE.sky;
        return CHIP_SELECTED_TONE.green;
    };

    return (
        <div className="flex flex-wrap gap-2">
            {options.map((opt) => (
                <button
                    key={opt.value}
                    type="button"
                    onClick={() =>
                        onChange(value === opt.value ? "" : opt.value)
                    }
                    className={
                        "rounded-lg px-3 py-2 border-2 text-sm font-medium "
                        + klasse(opt.kleur, value === opt.value)
                    }
                >
                    {opt.label}
                </button>
            ))}
        </div>
    );
}

export function HardwareKenmerkenTabel({
    titel,
    merk,
    type,
    serienummer,
    mac,
    onChange,
    requiredKenmerken = false,
    vierdeLabel = "MAC-adres",
    vierdePlaceholder = "Optioneel",
    normaliseerVierdeWaarde = true,
}: {
    titel: string;
    merk: string;
    type: string;
    serienummer: string;
    mac: string;
    onChange: (patch: {
        merk?: string;
        type?: string;
        serienummer?: string;
        mac?: string;
    }) => void;
    /** Merk, type en serienummer verplicht; MAC blijft optioneel. */
    requiredKenmerken?: boolean;
    vierdeLabel?: string;
    vierdePlaceholder?: string;
    normaliseerVierdeWaarde?: boolean;
}) {
    const scanMac =
        vierdeLabel.toLowerCase().includes("mac");

    const velden = [
        {
            key: "merk" as const,
            label: "Merk",
            value: merk,
            placeholder: "Merk",
            required: requiredKenmerken,
        },
        {
            key: "type" as const,
            label: "Type",
            value: type,
            placeholder: "Type",
            required: requiredKenmerken,
        },
        {
            key: "serienummer" as const,
            label: "Serienummer",
            value: serienummer,
            placeholder: "Serienummer",
            required: requiredKenmerken,
        },
        {
            key: "mac" as const,
            label: vierdeLabel,
            value: mac,
            placeholder: vierdePlaceholder,
            required: false,
        },
    ];

    return (
        <div className={`${nestedCardClassName} overflow-hidden`}>
            <p className="px-3 py-2 text-xs font-semibold text-slate-700 bg-black/5 border-b border-black/10">
                {titel}
            </p>
            <div className="grid grid-cols-1 gap-3 p-3 lg:hidden">
                {velden.map((veld) => (
                    <label key={veld.key} className="block min-w-0">
                        <span className="block text-xs font-medium text-gray-600">
                            {veld.label}
                            {veld.required ? <VerplichtSter /> : null}
                        </span>
                        <div className="mt-1 flex gap-2 min-w-0">
                            <input
                                value={veld.value}
                                onChange={(e) =>
                                    onChange({ [veld.key]: e.target.value })
                                }
                                onBlur={
                                    veld.key === "mac" && normaliseerVierdeWaarde
                                        ? (e) =>
                                              onChange({
                                                  mac: normalizeMac(
                                                      e.target.value
                                                  ),
                                              })
                                        : undefined
                                }
                                placeholder={veld.placeholder}
                                aria-required={veld.required || undefined}
                                autoCapitalize={
                                    veld.key === "mac" ? "characters" : undefined
                                }
                                spellCheck={
                                    veld.key === "mac" ? false : undefined
                                }
                                className={`w-full min-w-0 rounded-lg border border-black/10 ${pastelInputClassName} p-2.5 text-sm`}
                            />
                            {veld.key === "serienummer" ? (
                                <SerialScanButton
                                    onScan={(waarde) =>
                                        onChange({ serienummer: waarde })
                                    }
                                />
                            ) : null}
                            {veld.key === "mac" && scanMac ? (
                                <SerialScanButton
                                    onScan={(waarde) =>
                                        onChange({
                                            mac: normaliseerVierdeWaarde
                                                ? normalizeMac(waarde)
                                                : waarde,
                                        })
                                    }
                                />
                            ) : null}
                        </div>
                    </label>
                ))}
            </div>
            <div className="hidden lg:block overflow-x-auto">
                <table className="w-full table-fixed text-sm border-collapse">
                    <thead>
                        <tr>
                            <th className="border-b border-black/10 p-2 text-left font-medium text-gray-600">
                                Merk
                                {requiredKenmerken ? <VerplichtSter /> : null}
                            </th>
                            <th className="border-b border-slate-200 p-2 text-left font-medium text-gray-600">
                                Type
                                {requiredKenmerken ? <VerplichtSter /> : null}
                            </th>
                            <th className="border-b border-slate-200 p-2 text-left font-medium text-gray-600">
                                Serienummer
                                {requiredKenmerken ? <VerplichtSter /> : null}
                            </th>
                            <th className="border-b border-slate-200 p-2 text-left font-medium text-gray-600">
                                {vierdeLabel}
                            </th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr>
                            <td className="p-1.5 align-top">
                                <input
                                    value={merk}
                                    onChange={(e) =>
                                        onChange({ merk: e.target.value })
                                    }
                                    placeholder="Merk"
                                    aria-required={requiredKenmerken || undefined}
                                    className={`w-full border border-black/10 rounded-lg p-2 ${pastelInputClassName} text-sm`}
                                />
                            </td>
                            <td className="p-1.5 align-top">
                                <input
                                    value={type}
                                    onChange={(e) =>
                                        onChange({ type: e.target.value })
                                    }
                                    placeholder="Type"
                                    aria-required={requiredKenmerken || undefined}
                                    className={`w-full border border-black/10 rounded-lg p-2 ${pastelInputClassName} text-sm`}
                                />
                            </td>
                            <td className="p-1.5 align-top">
                                <div className="flex gap-1.5 min-w-0">
                                    <input
                                        value={serienummer}
                                        onChange={(e) =>
                                            onChange({
                                                serienummer: e.target.value,
                                            })
                                        }
                                        placeholder="Serienummer"
                                        aria-required={requiredKenmerken || undefined}
                                        className={`w-full min-w-0 border border-black/10 rounded-lg p-2 ${pastelInputClassName} text-sm`}
                                    />
                                    <SerialScanButton
                                        onScan={(waarde) =>
                                            onChange({ serienummer: waarde })
                                        }
                                    />
                                </div>
                            </td>
                            <td className="p-1.5 align-top">
                                <div className="flex gap-1.5 min-w-0">
                                <input
                                    value={mac}
                                    onChange={(e) =>
                                        onChange({ mac: e.target.value })
                                    }
                                    onBlur={
                                        normaliseerVierdeWaarde
                                            ? (e) =>
                                                  onChange({
                                                      mac: normalizeMac(
                                                          e.target.value
                                                      ),
                                                  })
                                            : undefined
                                    }
                                    placeholder={vierdePlaceholder}
                                    autoCapitalize="characters"
                                    spellCheck={false}
                                    className={`w-full min-w-0 border border-black/10 rounded-lg p-2 ${pastelInputClassName} text-sm`}
                                />
                                {scanMac ? (
                                    <SerialScanButton
                                        onScan={(waarde) =>
                                            onChange({
                                                mac: normaliseerVierdeWaarde
                                                    ? normalizeMac(waarde)
                                                    : waarde,
                                            })
                                        }
                                    />
                                ) : null}
                                </div>
                            </td>
                        </tr>
                    </tbody>
                </table>
            </div>
        </div>
    );
}

interface Props {
    ruimtes: InstallatieRuimte[];
    onRuimtesChange: (ruimtes: InstallatieRuimte[]) => void;
    stroom: StroomInternetBlok;
    onStroomChange: (v: StroomInternetBlok) => void;
    internet: StroomInternetBlok;
    onInternetChange: (v: StroomInternetBlok) => void;
    opmerkingen?: string;
    onOpmerkingenChange?: (v: string) => void;
    showOpmerkingen?: boolean;
    uploadFile: (file: File) => Promise<{ url: string; name: string } | null>;
    werkzaamheid?: OpleverWerkzaamheid;
    actieveWerkzaamheden?: OpleverWerkzaamheid[];
}

export default function InstallatieRuimtesSectie({
    ruimtes,
    onRuimtesChange,
    werkzaamheid,
    actieveWerkzaamheden = [],
    opmerkingen = "",
    onOpmerkingenChange,
    showOpmerkingen = false,
}: Props) {
    const actieve =
        werkzaamheid
            ? (actieveWerkzaamheden.length > 0
                ? actieveWerkzaamheden
                : [werkzaamheid])
            : actieveWerkzaamheden;

    const zichtbareRuimtes =
        werkzaamheid
            ? ruimtes.filter((ruimte) =>
                itemPastBijWerkzaamheid(
                    werkzaamheidVanActie(ruimte.actie),
                    werkzaamheid,
                    actieve
                )
            )
            : ruimtes;

    function commit(nextVisible: InstallatieRuimte[]) {
        if (!werkzaamheid) {
            onRuimtesChange(nextVisible);
            return;
        }

        const rest = ruimtes.filter((ruimte) =>
            !itemPastBijWerkzaamheid(
                werkzaamheidVanActie(ruimte.actie),
                werkzaamheid,
                actieve
            )
        );
        const tagged = nextVisible.map((ruimte) => ({
            ...ruimte,
            actie: actieVanWerkzaamheid(werkzaamheid),
        }));
        onRuimtesChange([...rest, ...tagged]);
    }

    const schermKaarten = zichtbareRuimtes.flatMap((ruimte) =>
        ruimte.schermen.map((scherm) => ({
            ruimteId: ruimte.id,
            scherm,
        }))
    );

    const hardwareStatusLabel =
        werkzaamheid === "demontage" ? "gedemonteerd" : "geïnstalleerd";

    function updateScherm(
        ruimteId: string,
        schermId: string,
        patch: Partial<InstallatieScherm>
    ) {
        commit(
            zichtbareRuimtes.map((r) => {
                if (r.id !== ruimteId) return r;
                return {
                    ...r,
                    schermen: r.schermen.map((s) =>
                        s.id === schermId ? { ...s, ...patch } : s
                    ),
                };
            })
        );
    }

    function patchSchermHardware(
        ruimteId: string,
        schermId: string,
        patch: Partial<
            Pick<
                InstallatieScherm,
                | "merk"
                | "type"
                | "serienummer"
                | "mac"
                | "playerMerk"
                | "playerType"
                | "playerSerienummer"
                | "playerMac"
            >
        >
    ) {
        const defined = Object.fromEntries(
            Object.entries(patch).filter(([, value]) => value !== undefined)
        ) as typeof patch;

        commit(
            zichtbareRuimtes.map((r) => {
                if (r.id !== ruimteId) return r;
                return {
                    ...r,
                    schermen: r.schermen.map((s) => {
                        if (s.id !== schermId) return s;
                        const next = { ...s, ...defined };
                        return {
                            ...next,
                            merkType: joinMerkType(
                                next.merk || "",
                                next.type || ""
                            ),
                            playerMerkType: joinMerkType(
                                next.playerMerk || "",
                                next.playerType || ""
                            ),
                        };
                    }),
                };
            })
        );
    }

    function addScherm() {
        if (zichtbareRuimtes.length === 0) {
            commit([emptyRuimte()]);
            return;
        }
        const last = zichtbareRuimtes[zichtbareRuimtes.length - 1];
        commit(
            zichtbareRuimtes.map((r) =>
                r.id === last.id
                    ? syncSchermen(r, r.aantalSchermen + 1)
                    : r
            )
        );
    }

    function removeScherm(ruimteId: string, schermId: string) {
        const next = zichtbareRuimtes
            .map((r) => {
                if (r.id !== ruimteId) return r;
                const schermen = r.schermen.filter((s) => s.id !== schermId);
                if (schermen.length === 0) return null;
                return {
                    ...r,
                    aantalSchermen: schermen.length,
                    schermen: schermen.map((s, i) => ({
                        ...s,
                        label: `Scherm ${i + 1}`,
                    })),
                };
            })
            .filter((r): r is InstallatieRuimte => r !== null);

        commit(
            next.length > 0 || werkzaamheid
                ? next
                : [emptyRuimte()]
        );
    }

    return (
        <div className="space-y-4">
            <div className="space-y-4">
                {schermKaarten.map(({ ruimteId, scherm }, index) => {
                    const detailOpties = bevestigingDetails(scherm.beugel);
                    const toonSchermTabel = Boolean(scherm.formaat);
                    const toonAansturingTabel = isAansturingMetApparaat(
                        scherm.aansturing
                    );
                    const bronnen =
                        index > 0
                            ? schermKaarten
                                  .slice(0, index)
                                  .map((kaart, bronIndex) => ({
                                      ...kaart,
                                      bronIndex,
                                  }))
                                  .filter((kaart) =>
                                      schermHeeftGegevens(kaart.scherm)
                                  )
                            : [];

                    return (
                        <div
                            key={scherm.id}
                            data-oplever-field={`scherm-${scherm.id}`}
                            className={`${nestedCardClassName} p-3 space-y-3`}
                        >
                            <div className="flex items-center justify-between gap-2">
                                <p className="font-semibold text-sm text-gray-800">
                                    Scherm {index + 1}
                                </p>
                                {schermKaarten.length > 1 ? (
                                    <button
                                        type="button"
                                        onClick={() =>
                                            removeScherm(ruimteId, scherm.id)
                                        }
                                        className="text-xs text-red-500"
                                    >
                                        Verwijderen
                                    </button>
                                ) : null}
                            </div>
                            <label className="block">
                                <span className="text-xs text-gray-600">
                                    Locatie scherm{" "}
                                    <span className="text-red-500">*</span>
                                </span>
                                <input
                                    value={scherm.locatie || ""}
                                    onChange={(e) =>
                                        updateScherm(ruimteId, scherm.id, {
                                            locatie: e.target.value,
                                        })
                                    }
                                    placeholder="Bijv. Entree / Vergaderruimte 1"
                                    className={`w-full border border-black/10 rounded-lg p-2 mt-0.5 ${pastelInputClassName} text-sm`}
                                />
                            </label>
                            {bronnen.length > 0 ? (
                                    <div className="flex flex-wrap gap-x-3 gap-y-1">
                                        {bronnen.map((bron) => (
                                            <button
                                                key={bron.scherm.id}
                                                type="button"
                                                onClick={() =>
                                                    updateScherm(
                                                        ruimteId,
                                                        scherm.id,
                                                        specsVanScherm(
                                                            bron.scherm
                                                        )
                                                    )
                                                }
                                                className="text-xs font-medium text-[#0066FF] hover:underline"
                                            >
                                                Neem over van scherm{" "}
                                                {bron.bronIndex + 1}
                                            </button>
                                        ))}
                                    </div>
                            ) : null}
                            <div className="space-y-1.5">
                                <span className="text-xs text-gray-600">
                                    Formaat / inch{" "}
                                    <span className="text-red-500">*</span>
                                </span>
                                <select
                                    value={scherm.formaat || ""}
                                    onChange={(e) =>
                                        updateScherm(ruimteId, scherm.id, {
                                            formaat: e.target.value,
                                            formaatAnders: "",
                                        })
                                    }
                                    className={`w-full border border-black/10 rounded-lg p-2.5 ${pastelInputClassName} text-sm`}
                                >
                                    <option value="">Kies formaat</option>
                                    {SCHERM_FORMATEN.map((f) => (
                                        <option key={f} value={f}>
                                            {f}
                                        </option>
                                    ))}
                                    <option value="Anders">Anders</option>
                                </select>
                                {scherm.formaat === "Anders" ? (
                                    <input
                                        type="text"
                                        value={scherm.formaatAnders || ""}
                                        onChange={(e) =>
                                            updateScherm(ruimteId, scherm.id, {
                                                formaatAnders: e.target.value,
                                            })
                                        }
                                        placeholder='Afwijkend formaat, bijv. 22"'
                                        className={`w-full rounded-lg border border-gray-300 px-3 py-2 text-sm ${pastelInputClassName}`}
                                    />
                                ) : null}
                            </div>

                            {toonSchermTabel ? (
                                <HardwareKenmerkenTabel
                                    titel={
                                        scherm.formaat === "Anders"
                                            ? `${scherm.formaatAnders || "Scherm"} — gegevens`
                                            : `${scherm.formaat} ${hardwareStatusLabel} — gegevens`
                                    }
                                    merk={scherm.merk || ""}
                                    type={scherm.type || ""}
                                    serienummer={scherm.serienummer || ""}
                                    mac={scherm.mac || ""}
                                    requiredKenmerken
                                    onChange={(patch) =>
                                        patchSchermHardware(
                                            ruimteId,
                                            scherm.id,
                                            patch
                                        )
                                    }
                                />
                            ) : null}

                            <div className="space-y-1.5">
                                <span className="text-xs text-gray-600">
                                    Bevestiging{" "}
                                    <span className="text-red-500">*</span>
                                </span>
                                <select
                                    value={normaliseerBevestiging(scherm.beugel)}
                                    onChange={(e) =>
                                        updateScherm(ruimteId, scherm.id, {
                                            beugel: e.target.value,
                                            bevestigingDetail: "",
                                            bevestigingAnders: "",
                                            plafondHoogte: "",
                                        })
                                    }
                                    className={`w-full border border-black/10 rounded-lg p-2.5 ${pastelInputClassName} text-sm`}
                                >
                                    <option value="">Kies bevestiging</option>
                                    {BEVESTIGING_OPTIES.map((b) => (
                                        <option key={b} value={b}>
                                            {bevestigingSoortWeergave(b)}
                                        </option>
                                    ))}
                                </select>
                                {detailOpties.length > 0 ? (
                                    <select
                                        value={normaliseerBevestigingDetail(
                                            scherm.bevestigingDetail
                                        )}
                                        onChange={(e) =>
                                            updateScherm(ruimteId, scherm.id, {
                                                bevestigingDetail: e.target.value,
                                                bevestigingAnders: "",
                                            })
                                        }
                                        className={`w-full border border-black/10 rounded-lg p-2.5 ${pastelInputClassName} text-sm`}
                                    >
                                        <option value="">
                                            Kies type
                                        </option>
                                        {detailOpties.map((d) => (
                                            <option key={d} value={d}>
                                                {bevestigingDetailWeergave(d)}
                                            </option>
                                        ))}
                                    </select>
                                ) : null}
                                {scherm.bevestigingDetail === "Anders" ? (
                                    <input
                                        type="text"
                                        value={scherm.bevestigingAnders || ""}
                                        onChange={(e) =>
                                            updateScherm(ruimteId, scherm.id, {
                                                bevestigingAnders: e.target.value,
                                            })
                                        }
                                        placeholder="Welke bevestiging?"
                                        className={`w-full rounded-lg border border-gray-300 px-3 py-2 text-sm ${pastelInputClassName}`}
                                    />
                                ) : null}
                                {normaliseerBevestiging(scherm.beugel) ===
                                "Plafondbeugel" ? (
                                    <select
                                        value={scherm.plafondHoogte || ""}
                                        onChange={(e) =>
                                            updateScherm(ruimteId, scherm.id, {
                                                plafondHoogte: e.target.value,
                                            })
                                        }
                                        className={`w-full border border-black/10 rounded-lg p-2.5 ${pastelInputClassName} text-sm`}
                                    >
                                        <option value="">
                                            Lengte plafondbeugel
                                        </option>
                                        {PLAFOND_HOOGTE_OPTIES.map((h) => (
                                            <option key={h} value={h}>
                                                {h}
                                            </option>
                                        ))}
                                    </select>
                                ) : null}
                            </div>

                            <div className="space-y-1.5">
                                <span className="text-xs text-gray-600">
                                    Aansturing{" "}
                                    <span className="text-red-500">*</span>
                                </span>
                                <select
                                    value={
                                        isPlayerAansturing(scherm.aansturing)
                                            ? "Player"
                                            : scherm.aansturing || ""
                                    }
                                    onChange={(e) =>
                                        updateScherm(ruimteId, scherm.id, {
                                            aansturing: e.target.value,
                                            aansturingAnders: "",
                                        })
                                    }
                                    className={`w-full border border-black/10 rounded-lg p-2.5 ${pastelInputClassName} text-sm`}
                                >
                                    <option value="">Kies aansturing</option>
                                    {AANSTURING_OPTIES.map((a) => (
                                        <option key={a} value={a}>
                                            {aansturingWeergave(a)}
                                        </option>
                                    ))}
                                </select>
                                {scherm.aansturing === "Anders" ? (
                                    <input
                                        type="text"
                                        value={scherm.aansturingAnders || ""}
                                        onChange={(e) =>
                                            updateScherm(ruimteId, scherm.id, {
                                                aansturingAnders: e.target.value,
                                            })
                                        }
                                        placeholder="Welke aansturing?"
                                        className={`w-full rounded-lg border border-gray-300 px-3 py-2 text-sm ${pastelInputClassName}`}
                                    />
                                ) : null}
                            </div>

                            {toonAansturingTabel ? (
                                <HardwareKenmerkenTabel
                                    titel={
                                        isPlayerAansturing(scherm.aansturing)
                                            ? "Aansturing (player)"
                                            : scherm.aansturing === "Anders"
                                              ? `Aansturing (${scherm.aansturingAnders || "anders"})`
                                              : `Aansturing (${scherm.aansturing})`
                                    }
                                    merk={scherm.playerMerk || ""}
                                    type={scherm.playerType || ""}
                                    serienummer={scherm.playerSerienummer || ""}
                                    mac={scherm.playerMac || ""}
                                    onChange={(patch) =>
                                        patchSchermHardware(ruimteId, scherm.id, {
                                            ...(patch.merk !== undefined
                                                ? { playerMerk: patch.merk }
                                                : {}),
                                            ...(patch.type !== undefined
                                                ? { playerType: patch.type }
                                                : {}),
                                            ...(patch.serienummer !== undefined
                                                ? {
                                                      playerSerienummer:
                                                          patch.serienummer,
                                                  }
                                                : {}),
                                            ...(patch.mac !== undefined
                                                ? { playerMac: patch.mac }
                                                : {}),
                                        })
                                    }
                                />
                            ) : null}

                            <div className="space-y-1.5">
                                <span className="text-xs text-gray-600">
                                    Oriëntatie{" "}
                                    <span className="text-red-500">*</span>
                                </span>
                                <Chips
                                    options={["Landscape", "Portrait"]}
                                    value={scherm.orientatie || ""}
                                    onChange={(v) =>
                                        updateScherm(ruimteId, scherm.id, {
                                            orientatie: v,
                                        })
                                    }
                                    selectedClass={chipSelectedClassName}
                                />
                            </div>

                            <div className="space-y-1.5">
                                <span className="text-xs text-gray-600">
                                    Stroom aanwezig binnen 3 meter?{" "}
                                    <span className="text-red-500">*</span>
                                </span>
                                <JaNeeKleur
                                    value={scherm.stroom || ""}
                                    onChange={(v) =>
                                        updateScherm(ruimteId, scherm.id, {
                                            stroom: v as InstallatieScherm["stroom"],
                                            stroomGerealiseerd: "",
                                            stroomMeter: "",
                                            stroomTraject: "",
                                        })
                                    }
                                    options={[
                                        { value: "Ja", label: "Ja", kleur: "green" },
                                        { value: "Nee", label: "Nee", kleur: "orange" },
                                    ]}
                                />
                                {scherm.stroom === "Nee" ? (
                                    <div className="pl-2 border-l-2 border-amber-200 space-y-2">
                                        <span className="text-xs text-gray-600">
                                            Heb je dit gerealiseerd?
                                        </span>
                                        <JaNeeKleur
                                            value={scherm.stroomGerealiseerd || ""}
                                            onChange={(v) =>
                                                updateScherm(ruimteId, scherm.id, {
                                                    stroomGerealiseerd:
                                                        v as InstallatieScherm["stroomGerealiseerd"],
                                                    stroomMeter: "",
                                                    stroomTraject: "",
                                                })
                                            }
                                            options={[
                                                { value: "Ja", label: "Ja", kleur: "green" },
                                                { value: "Nee", label: "Nee", kleur: "orange" },
                                            ]}
                                        />
                                        {scherm.stroomGerealiseerd === "Ja" ? (
                                            <>
                                                <label className="block">
                                                    <span className="text-xs text-gray-600">
                                                        Hoeveel meter?
                                                    </span>
                                                    <input
                                                        type="text"
                                                        inputMode="decimal"
                                                        value={scherm.stroomMeter || ""}
                                                        onChange={(e) =>
                                                            updateScherm(
                                                                ruimteId,
                                                                scherm.id,
                                                                { stroomMeter: e.target.value }
                                                            )
                                                        }
                                                        placeholder="Bijv. 8"
                                                        className={`w-full border border-black/10 rounded-lg p-2 mt-0.5 ${pastelInputClassName} text-sm`}
                                                    />
                                                </label>
                                                <Chips
                                                    options={KABEL_TRAJECT_P25}
                                                    value={scherm.stroomTraject || ""}
                                                    onChange={(v) =>
                                                        updateScherm(
                                                            ruimteId,
                                                            scherm.id,
                                                            { stroomTraject: v }
                                                        )
                                                    }
                                                />
                                            </>
                                        ) : null}
                                    </div>
                                ) : null}
                            </div>

                            <div className="space-y-1.5">
                                <span className="text-xs text-gray-600">
                                    Internet aanwezig binnen 3 meter?{" "}
                                    <span className="text-red-500">*</span>
                                </span>
                                <JaNeeKleur
                                    value={scherm.internet || ""}
                                    onChange={(v) =>
                                        updateScherm(ruimteId, scherm.id, {
                                            internet: v as InstallatieScherm["internet"],
                                            internetGerealiseerd: "",
                                            internetMeter: "",
                                            internetTraject: "",
                                        })
                                    }
                                    options={[
                                        { value: "Ja", label: "Ja", kleur: "green" },
                                        { value: "Wifi", label: "Wifi", kleur: "sky" },
                                        { value: "Nee", label: "Nee", kleur: "orange" },
                                    ]}
                                />
                                {scherm.internet === "Nee" ? (
                                    <div className="pl-2 border-l-2 border-amber-200 space-y-2">
                                        <span className="text-xs text-gray-600">
                                            Heb je dit gerealiseerd?
                                        </span>
                                        <JaNeeKleur
                                            value={scherm.internetGerealiseerd || ""}
                                            onChange={(v) =>
                                                updateScherm(ruimteId, scherm.id, {
                                                    internetGerealiseerd:
                                                        v as InstallatieScherm["internetGerealiseerd"],
                                                    internetMeter: "",
                                                    internetTraject: "",
                                                })
                                            }
                                            options={[
                                                { value: "Ja", label: "Ja", kleur: "green" },
                                                { value: "Nee", label: "Nee", kleur: "orange" },
                                            ]}
                                        />
                                        {scherm.internetGerealiseerd === "Ja" ? (
                                            <>
                                                <label className="block">
                                                    <span className="text-xs text-gray-600">
                                                        Hoeveel meter?
                                                    </span>
                                                    <input
                                                        type="text"
                                                        inputMode="decimal"
                                                        value={scherm.internetMeter || ""}
                                                        onChange={(e) =>
                                                            updateScherm(
                                                                ruimteId,
                                                                scherm.id,
                                                                { internetMeter: e.target.value }
                                                            )
                                                        }
                                                        placeholder="Bijv. 8"
                                                        className={`w-full border border-black/10 rounded-lg p-2 mt-0.5 ${pastelInputClassName} text-sm`}
                                                    />
                                                </label>
                                                <Chips
                                                    options={KABEL_TRAJECT_P25}
                                                    value={scherm.internetTraject || ""}
                                                    onChange={(v) =>
                                                        updateScherm(
                                                            ruimteId,
                                                            scherm.id,
                                                            { internetTraject: v }
                                                        )
                                                    }
                                                />
                                            </>
                                        ) : null}
                                    </div>
                                ) : null}
                            </div>
                        </div>
                    );
                })}

                <button
                    type="button"
                    onClick={addScherm}
                    className="
                        w-full rounded-xl border-2 border-dashed border-[#0066FF]/40
                        py-3 text-sm font-semibold text-[#0066FF]
                        hover:bg-[#0066FF]/5
                    "
                >
                    + Scherm toevoegen
                </button>
            </div>

            {showOpmerkingen && onOpmerkingenChange ? (
                <label className="block">
                    <span className="text-sm font-semibold text-gray-800">
                        Opmerkingen / notities
                    </span>
                    <textarea
                        rows={4}
                        value={opmerkingen}
                        onChange={(e) =>
                            onOpmerkingenChange(e.target.value)
                        }
                        placeholder="Bijzonderheden, oplevernotities of afwijkingen"
                        className={`w-full border rounded-xl p-3 mt-1 ${pastelInputClassName}`}
                    />
                </label>
            ) : null}
        </div>
    );
}
