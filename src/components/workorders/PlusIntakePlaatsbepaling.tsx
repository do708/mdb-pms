"use client";

import { useState } from "react";
import {
    chipIdleClassName,
    chipSelectedClassName,
    nestedCardClassName,
    pastelInputClassName,
} from "@/components/ui/SpecLayout";
import {
    PLUS_AFVOER,
    PLUS_BEUGEL,
    PLUS_BESTAANDE,
    PLUS_DEMONTAGE,
    PLUS_FORMATEN,
    PLUS_INDOOR_LOCATIES,
    PLUS_MEERWERK,
    PLUS_NIEUWE_INDOOR,
    PLUS_NIEUWE_OUTDOOR,
    PLUS_ORIENTATIE,
    PLUS_VERLENGING,
    PLUS_VOORZIENINGEN,
    plusIntakeAantallen,
    type PlusIntakeData,
    type PlusSchermPositie,
} from "@/lib/workorders/plusIntakePlaatsbepaling";

function Chip({
    value,
    options,
    onChange,
}: {
    value: string;
    options: readonly string[];
    onChange: (next: string) => void;
}) {
    return (
        <div className="flex flex-wrap gap-2">
            {options.map((optie) => (
                <button
                    key={optie}
                    type="button"
                    onClick={() =>
                        onChange(value === optie ? "" : optie)
                    }
                    className={
                        "rounded-lg px-3 py-1.5 border-2 text-sm font-medium "
                        + (value === optie
                            ? chipSelectedClassName
                            : chipIdleClassName)
                    }
                >
                    {optie}
                </button>
            ))}
        </div>
    );
}

function Veld({
    label,
    children,
}: {
    label: string;
    children: React.ReactNode;
}) {
    return (
        <div className="space-y-1.5">
            <p className="text-xs text-slate-600">{label}</p>
            {children}
        </div>
    );
}

function FotoVeld({
    workorderId,
    caption,
    url,
    onUrl,
}: {
    workorderId?: string;
    caption: string;
    url: string;
    onUrl: (next: string) => void;
}) {
    const [busy, setBusy] = useState(false);

    async function upload(file: File) {
        if (!workorderId) return;
        setBusy(true);
        try {
            const body = new FormData();
            body.append("photos", file);
            body.append("caption", caption);
            const res = await fetch(
                `/api/workorders/${workorderId}/photos`,
                { method: "POST", body }
            );
            const data = await res.json();
            const first = Array.isArray(data.photos) ? data.photos[0] : null;
            if (first?.url) {
                onUrl(first.url);
            }
        } finally {
            setBusy(false);
        }
    }

    return (
        <Veld label={`Foto — ${caption}`}>
            {url ? (
                <div className="space-y-1">
                    <img
                        src={url}
                        alt={caption}
                        className="max-h-40 rounded-lg border object-contain bg-slate-50"
                    />
                    <button
                        type="button"
                        className="text-xs text-red-600 font-semibold"
                        onClick={() => onUrl("")}
                    >
                        Foto verwijderen
                    </button>
                </div>
            ) : (
                <input
                    type="file"
                    accept="image/*"
                    disabled={!workorderId || busy}
                    onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) void upload(file);
                        e.target.value = "";
                    }}
                    className="text-sm"
                />
            )}
            {busy ? (
                <p className="text-xs text-slate-500">Uploaden…</p>
            ) : null}
        </Veld>
    );
}

function PositieBlok({
    titel,
    positie,
    outdoor,
    kassa,
    workorderId,
    onChange,
}: {
    titel: string;
    positie: PlusSchermPositie;
    outdoor?: boolean;
    kassa?: boolean;
    workorderId?: string;
    onChange: (next: PlusSchermPositie) => void;
}) {
    const [open, setOpen] = useState(
        Boolean(positie.bestaande || positie.nieuwe)
    );
    const patch = (p: Partial<PlusSchermPositie>) =>
        onChange({ ...positie, ...p });

    return (
        <div className={`${nestedCardClassName} p-3 space-y-3`}>
            <button
                type="button"
                className="flex w-full items-center justify-between text-left"
                onClick={() => setOpen((v) => !v)}
            >
                <span className="font-semibold text-sm text-slate-800">
                    {titel}
                </span>
                <span className="text-xs text-slate-500">
                    {open ? "Inklappen" : "Invullen"}
                </span>
            </button>
            {open ? (
                <div className="space-y-3">
                    <Veld label="Bestaande situatie (bij bestaand scherm: formaat + oriëntatie)">
                        <Chip
                            value={positie.bestaande}
                            options={PLUS_BESTAANDE}
                            onChange={(bestaande) => patch({ bestaande })}
                        />
                    </Veld>
                    {positie.bestaande === "Bestaand scherm" ? (
                        <>
                            <Veld label="Oriëntatie (bestaand)">
                                <Chip
                                    value={positie.bestaandeOrientatie}
                                    options={PLUS_ORIENTATIE}
                                    onChange={(bestaandeOrientatie) =>
                                        patch({ bestaandeOrientatie })
                                    }
                                />
                            </Veld>
                            <Veld label="Formaat scherm (bestaand)">
                                <Chip
                                    value={positie.bestaandeFormaat}
                                    options={PLUS_FORMATEN}
                                    onChange={(bestaandeFormaat) =>
                                        patch({ bestaandeFormaat })
                                    }
                                />
                            </Veld>
                        </>
                    ) : null}

                    <Veld label="Nieuwe situatie">
                        <Chip
                            value={positie.nieuwe}
                            options={
                                outdoor
                                    ? PLUS_NIEUWE_OUTDOOR
                                    : PLUS_NIEUWE_INDOOR
                            }
                            onChange={(nieuwe) => patch({ nieuwe })}
                        />
                    </Veld>
                    {positie.nieuwe
                    && !positie.nieuwe.toLowerCase().startsWith("geen") ? (
                        <>
                            <Veld label="Oriëntatie">
                                <Chip
                                    value={positie.nieuweOrientatie}
                                    options={PLUS_ORIENTATIE}
                                    onChange={(nieuweOrientatie) =>
                                        patch({ nieuweOrientatie })
                                    }
                                />
                            </Veld>
                            <Veld label="Formaat scherm">
                                <Chip
                                    value={positie.nieuweFormaat}
                                    options={PLUS_FORMATEN}
                                    onChange={(nieuweFormaat) =>
                                        patch({ nieuweFormaat })
                                    }
                                />
                            </Veld>
                        </>
                    ) : null}

                    {kassa ? (
                        <Veld label="Lijnkassa of zelfscan?">
                            <Chip
                                value={positie.lijnkassa}
                                options={["Lijnkassa", "Zelfscan"]}
                                onChange={(lijnkassa) => patch({ lijnkassa })}
                            />
                        </Veld>
                    ) : null}

                    {outdoor && titel.toLowerCase().includes("etalage") ? (
                        <Veld label='Is het eventueel mogelijk om een 75" scherm in behuizing te monteren? (ca. 178 × 104 × 18 cm)'>
                            <Chip
                                value={positie.mogelijk75}
                                options={["Ja", "Nee"]}
                                onChange={(mogelijk75) => patch({ mogelijk75 })}
                            />
                        </Veld>
                    ) : null}

                    {outdoor ? (
                        <Veld label="Verlenging of sprong naar de wand?">
                            <Chip
                                value={positie.verlenging}
                                options={PLUS_VERLENGING}
                                onChange={(verlenging) => patch({ verlenging })}
                            />
                            {positie.verlenging === "anders" ? (
                                <input
                                    value={positie.verlengingAnders}
                                    onChange={(e) =>
                                        patch({
                                            verlengingAnders: e.target.value,
                                        })
                                    }
                                    className={`w-full border rounded-lg p-2 mt-1 ${pastelInputClassName}`}
                                />
                            ) : null}
                        </Veld>
                    ) : null}

                    <Veld label="Nieuwe beugel nodig?">
                        <Chip
                            value={positie.beugel}
                            options={PLUS_BEUGEL}
                            onChange={(beugel) => patch({ beugel })}
                        />
                        {positie.beugel === "anders" ? (
                            <input
                                value={positie.beugelAnders}
                                onChange={(e) =>
                                    patch({ beugelAnders: e.target.value })
                                }
                                placeholder="Anders…"
                                className={`w-full border rounded-lg p-2 mt-1 ${pastelInputClassName}`}
                            />
                        ) : null}
                    </Veld>
                    <Veld label="Demontage bestaande setup nodig?">
                        <Chip
                            value={positie.demontage}
                            options={PLUS_DEMONTAGE}
                            onChange={(demontage) => patch({ demontage })}
                        />
                    </Veld>
                    <Veld label="Afvoeren bestaand scherm gewenst?">
                        <Chip
                            value={positie.afvoeren}
                            options={PLUS_AFVOER}
                            onChange={(afvoeren) => patch({ afvoeren })}
                        />
                    </Veld>
                    <Veld label="Meerwerk boven standaardkosten?">
                        <Chip
                            value={positie.meerwerk}
                            options={PLUS_MEERWERK}
                            onChange={(meerwerk) => patch({ meerwerk })}
                        />
                        {positie.meerwerk === "Meerwerk (toelichten)" ? (
                            <textarea
                                value={positie.meerwerkToelichting}
                                onChange={(e) =>
                                    patch({
                                        meerwerkToelichting: e.target.value,
                                    })
                                }
                                rows={2}
                                className={`w-full border rounded-lg p-2 mt-1 ${pastelInputClassName}`}
                            />
                        ) : null}
                    </Veld>
                    {outdoor ? (
                        <Veld label="Voorzieningen (stroom en netwerk)">
                            <Chip
                                value={positie.voorzieningen}
                                options={PLUS_VOORZIENINGEN}
                                onChange={(voorzieningen) =>
                                    patch({ voorzieningen })
                                }
                            />
                        </Veld>
                    ) : (
                        <>
                            <Veld label="Is er op deze positie 1× stroom aanwezig?">
                                <Chip
                                    value={positie.stroom}
                                    options={["Ja", "Nee"]}
                                    onChange={(stroom) => patch({ stroom })}
                                />
                            </Veld>
                            <Veld label="Is er op deze positie 1× netwerk aanwezig?">
                                <Chip
                                    value={positie.netwerk}
                                    options={["Ja", "Nee"]}
                                    onChange={(netwerk) => patch({ netwerk })}
                                />
                            </Veld>
                        </>
                    )}
                    <Veld label="Opmerkingen / overige bijzonderheden">
                        <textarea
                            value={positie.bijzonderheden}
                            onChange={(e) =>
                                patch({ bijzonderheden: e.target.value })
                            }
                            rows={2}
                            className={`w-full border rounded-lg p-2 ${pastelInputClassName}`}
                        />
                    </Veld>
                    <FotoVeld
                        workorderId={workorderId}
                        caption={`Foto scherm — ${titel}`}
                        url={positie.fotoUrl}
                        onUrl={(fotoUrl) => patch({ fotoUrl })}
                    />
                </div>
            ) : null}
        </div>
    );
}

export default function PlusIntakePlaatsbepaling({
    data,
    onChange,
    workorderId,
}: {
    data: PlusIntakeData;
    onChange: (next: PlusIntakeData) => void;
    workorderId?: string;
}) {
    const aantallen = plusIntakeAantallen(data);

    function set<K extends keyof PlusIntakeData>(
        key: K,
        value: PlusIntakeData[K]
    ) {
        onChange({ ...data, [key]: value });
    }

    return (
        <div className="space-y-4">
            <p className="text-sm font-semibold text-slate-800">
                Intake gegevens
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
                {(
                    [
                        ["winkelnummer", "Winkelnummer"],
                        ["winkelnaam", "Winkelnaam"],
                        ["adres", "Adres"],
                        ["format", "Format (2.0 / 2,5 / Briljant / coop ombouw)"],
                        ["datumIntake", "Datum intake"],
                        ["contactpersoon", "Contactpersoon tijdens intake"],
                        ["uitgevoerdMet", "Intake uitgevoerd met"],
                        ["uitgevoerdDoor", "Intake uitgevoerd door"],
                    ] as const
                ).map(([key, label]) => (
                    <label key={key} className="text-xs text-slate-600">
                        {label}
                        <input
                            type={key === "datumIntake" ? "date" : "text"}
                            value={data[key]}
                            onChange={(e) => set(key, e.target.value)}
                            className={`mt-0.5 w-full border rounded-lg p-2 text-sm ${pastelInputClassName}`}
                        />
                    </label>
                ))}
            </div>
            <Veld label="Locatie object">
                <Chip
                    value={data.locatieObject}
                    options={["Indoor", "Outdoor", "Beide"]}
                    onChange={(locatieObject) => set("locatieObject", locatieObject)}
                />
            </Veld>
            <Veld label="Rolsteiger nodig?">
                <Chip
                    value={data.rolsteiger}
                    options={["Ja", "Nee"]}
                    onChange={(rolsteiger) => set("rolsteiger", rolsteiger)}
                />
            </Veld>
            <Veld label="Ander bijzonder meerwerk?">
                <textarea
                    value={data.bijzonderMeerwerk}
                    onChange={(e) => set("bijzonderMeerwerk", e.target.value)}
                    rows={2}
                    className={`w-full border rounded-lg p-2 ${pastelInputClassName}`}
                />
            </Veld>
            <Veld label="Bijzondere situaties aanwezig niet hieronder beschreven?">
                <textarea
                    value={data.bijzondereSituaties}
                    onChange={(e) => set("bijzondereSituaties", e.target.value)}
                    rows={2}
                    className={`w-full border rounded-lg p-2 ${pastelInputClassName}`}
                />
            </Veld>
            <FotoVeld
                workorderId={workorderId}
                caption="Foto winkel — Entree"
                url={data.fotoEntreeUrl}
                onUrl={(fotoEntreeUrl) => set("fotoEntreeUrl", fotoEntreeUrl)}
            />

            <p className="text-sm font-semibold text-slate-800 pt-2">
                1. Etalage scherm
            </p>
            <PositieBlok
                titel="Etalage scherm"
                outdoor
                positie={data.etalage}
                workorderId={workorderId}
                onChange={(etalage) => set("etalage", etalage)}
            />

            <p className="text-sm font-semibold text-slate-800 pt-2">
                2. Tourniquet scherm
            </p>
            <PositieBlok
                titel="Tourniquet scherm"
                outdoor
                positie={data.tourniquet}
                workorderId={workorderId}
                onChange={(tourniquet) => set("tourniquet", tourniquet)}
            />

            <p className="text-sm font-semibold text-slate-800 pt-2">
                3. Indoor schermen
            </p>
            <div className="space-y-2">
                {PLUS_INDOOR_LOCATIES.map((loc) => (
                    <PositieBlok
                        key={loc.key}
                        titel={`Scherm locatie ${loc.label}`}
                        kassa={"kassa" in loc && loc.kassa}
                        positie={
                            data.indoor[loc.key]
                            || {
                                bestaande: "",
                                bestaandeOrientatie: "",
                                bestaandeFormaat: "",
                                nieuwe: "",
                                nieuweOrientatie: "",
                                nieuweFormaat: "",
                                beugel: "",
                                beugelAnders: "",
                                demontage: "",
                                afvoeren: "",
                                meerwerk: "",
                                meerwerkToelichting: "",
                                stroom: "",
                                netwerk: "",
                                voorzieningen: "",
                                bijzonderheden: "",
                                fotoUrl: "",
                                fotoCaption: "",
                                lijnkassa: "",
                                mogelijk75: "",
                                verlenging: "",
                                verlengingAnders: "",
                            }
                        }
                        workorderId={workorderId}
                        onChange={(positie) =>
                            set("indoor", {
                                ...data.indoor,
                                [loc.key]: positie,
                            })
                        }
                    />
                ))}
            </div>

            <FotoVeld
                workorderId={workorderId}
                caption="Plattegrond ingetekend"
                url={data.plattegrondUrl}
                onUrl={(plattegrondUrl) => set("plattegrondUrl", plattegrondUrl)}
            />

            <div className={`${nestedCardClassName} p-3 text-sm space-y-1`}>
                <p className="font-semibold">Akkoord — totalen</p>
                <p>Etalage schermen: {aantallen.etalage}</p>
                <p>Tourniquet schermen: {aantallen.tourniquet}</p>
                <p>Indoor schermen: {aantallen.indoor}</p>
                <p className="font-medium">
                    Totaal aantal schermen: {aantallen.totaal}
                </p>
            </div>
        </div>
    );
}
