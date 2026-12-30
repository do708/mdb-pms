"use client";

import { useEffect, useRef, useState } from "react";
import {
    nestedCardClassName,
    pastelInputClassName,
    specSelectClassName,
} from "@/components/ui/SpecLayout";
import { fileViewSrc } from "@/lib/attachments/fileViewSrc";
import {
    PLUS_AFVOER_INDOOR,
    PLUS_DEMONTAGE_INDOOR,
    PLUS_ETALAGE_BESTAANDE,
    PLUS_ETALAGE_NIEUWE,
    PLUS_INDOOR_BEUGEL,
    PLUS_INDOOR_BESTAANDE,
    PLUS_INDOOR_LOCATIES,
    PLUS_INDOOR_NIEUWE,
    PLUS_JA_NEE,
    PLUS_JA_NEE_ONBEKEND,
    PLUS_LOCATIE_OBJECT,
    PLUS_OUTDOOR_BEUGEL,
    PLUS_PLAFOND_MATERIAAL,
    PLUS_PLAFOND_MEERWERK,
    PLUS_TOURNIQUET_NIEUWE,
    PLUS_VLOER_MATERIAAL,
    amsterdamDatumInput,
    isPlusAnders,
    nieuwPlusScherm,
    plusIndoorLocatieLabel,
    plusIntakeAantallen,
    plusIntakeSamenvatting,
    type PlusIntakeData,
    type PlusSchermPositie,
} from "@/lib/workorders/plusIntakePlaatsbepaling";

type Variant = "etalage" | "tourniquet" | "indoor";

function keuzeWaarde(
    value: string,
    options: readonly string[]
): string {
    const gevonden = options.find(
        (optie) => optie.toLowerCase() === value.trim().toLowerCase()
    );
    return gevonden || value;
}

function Keuze({
    value,
    options,
    onChange,
    placeholder = "Kies…",
    tone,
}: {
    value: string;
    options: readonly string[];
    onChange: (next: string) => void;
    placeholder?: string;
    tone?: "jaNee" | "jaNeeOnbekend" | "jaNeeOranje" | "meerwerk" | "boren" | "vloerverwarming" | "obstakel";
}) {
    const canonical = keuzeWaarde(value, options);
    const extra =
        value && !options.some(
            (optie) => optie.toLowerCase() === value.trim().toLowerCase()
        )
            ? value
            : "";

    const groen = "border-emerald-300 bg-emerald-100";
    const rood = "border-red-300 bg-red-100";
    const oranje = "border-amber-300 bg-amber-100";
    const leeg = "border-slate-200 bg-white";

    let vak = leeg;
    if (tone === "boren") {
        if (canonical === "Ja") vak = groen;
        else if (canonical === "Nee") vak = rood;
        else if (canonical === "Onbekend") vak = oranje;
    } else if (tone === "vloerverwarming") {
        if (canonical === "Ja") vak = rood;
        else if (canonical === "Nee") vak = groen;
        else if (canonical === "Onbekend") vak = oranje;
    } else if (tone === "obstakel") {
        if (canonical === "Ja") vak = oranje;
    } else if (tone === "meerwerk") {
        if (canonical === "Ja") vak = oranje;
        else if (canonical === "Nee") vak = groen;
    } else if (tone === "jaNeeOranje" || tone === "jaNeeOnbekend") {
        if (canonical === "Ja") vak = groen;
        else if (canonical === "Nee") vak = oranje;
        else if (canonical === "Onbekend") vak = oranje;
    } else if (tone === "jaNee") {
        if (canonical === "Ja") vak = groen;
        else if (canonical === "Nee") vak = rood;
    }

    return (
        <div className={`rounded-lg border-2 p-0.5 ${vak}`}>
            <select
                value={canonical || extra}
                onChange={(e) => onChange(e.target.value)}
                className={`${specSelectClassName} bg-transparent text-slate-800 border-0 shadow-none mt-0`}
            >
                <option value="">{placeholder}</option>
                {extra ? <option value={extra}>{extra}</option> : null}
                {options.map((optie) => (
                    <option key={optie} value={optie}>
                        {optie}
                    </option>
                ))}
            </select>
        </div>
    );
}

function Veld({
    label,
    hint,
    children,
}: {
    label: string;
    hint?: string;
    children: React.ReactNode;
}) {
    return (
        <div className="space-y-1.5">
            <p className="text-xs font-medium text-slate-700">
                {/[?:.]$/.test(label.trim()) ? label : `${label}:`}
            </p>
            {hint ? (
                <p className="text-xs text-slate-500">{hint}</p>
            ) : null}
            {children}
        </div>
    );
}

function WitRegel({ groot }: { groot?: boolean }) {
    return <div className={groot ? "h-6" : "h-3"} aria-hidden />;
}

function Sectie({
    kleur,
    children,
}: {
    kleur: "blauw" | "geel" | "roze";
    children: React.ReactNode;
}) {
    const cls =
        kleur === "blauw"
            ? "bg-sky-50 border-sky-200"
            : kleur === "geel"
                ? "bg-amber-50 border-amber-200"
                : "bg-pink-50 border-pink-200";
    return (
        <div className={`rounded-xl border p-3 space-y-3 ${cls}`}>
            {children}
        </div>
    );
}

function Header({ children }: { children: React.ReactNode }) {
    return (
        <p className="text-sm font-semibold text-slate-800 border-b border-black/10 pb-1">
            {children}
        </p>
    );
}

function FotoVeld({
    workorderId,
    caption,
    url,
    onUrl,
    verplicht,
    fieldId,
}: {
    workorderId?: string;
    caption: string;
    url: string;
    onUrl: (next: string) => void;
    verplicht?: boolean;
    fieldId?: string;
}) {
    const [busy, setBusy] = useState(false);
    const cameraRef = useRef<HTMLInputElement>(null);
    const fileRef = useRef<HTMLInputElement>(null);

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
        <div data-oplever-field={fieldId}>
        <Veld
            label={
                verplicht && !url
                    ? `${caption} (verplicht)`
                    : verplicht
                        ? `${caption} *`
                        : caption
            }
        >
            {url ? (
                <div className="space-y-1">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                        src={fileViewSrc(url)}
                        alt={caption}
                        className="max-h-48 w-full rounded-lg border object-contain bg-slate-50"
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
                <div className="flex flex-wrap gap-2">
                    <input
                        ref={cameraRef}
                        type="file"
                        accept="image/*"
                        capture="environment"
                        className="hidden"
                        disabled={!workorderId || busy}
                        onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) void upload(file);
                            e.target.value = "";
                        }}
                    />
                    <input
                        ref={fileRef}
                        type="file"
                        accept="image/*"
                        className="hidden"
                        disabled={!workorderId || busy}
                        onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) void upload(file);
                            e.target.value = "";
                        }}
                    />
                    <button
                        type="button"
                        disabled={!workorderId || busy}
                        onClick={() => cameraRef.current?.click()}
                        className="rounded-lg border-2 border-slate-300 bg-white px-3 py-2 text-sm font-medium"
                    >
                        Camera
                    </button>
                    <button
                        type="button"
                        disabled={!workorderId || busy}
                        onClick={() => fileRef.current?.click()}
                        className="rounded-lg border-2 border-slate-300 bg-white px-3 py-2 text-sm font-medium"
                    >
                        Upload
                    </button>
                </div>
            )}
            {busy ? (
                <p className="text-xs text-slate-500">Uploaden…</p>
            ) : null}
            {verplicht && !url ? (
                <p className="text-xs font-medium text-red-600">
                    {caption} is verplicht.
                </p>
            ) : null}
        </Veld>
        </div>
    );
}

function PlusHandtekening({
    value,
    onChange,
}: {
    value: string;
    onChange: (dataUrl: string) => void;
}) {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const tekenen = useRef(false);

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas || !value) return;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        const img = new Image();
        img.onload = () => {
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        };
        img.src = value;
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    function pos(event: React.PointerEvent<HTMLCanvasElement>) {
        const canvas = canvasRef.current;
        if (!canvas) return { x: 0, y: 0 };
        const rect = canvas.getBoundingClientRect();
        return {
            x: (event.clientX - rect.left) * (canvas.width / rect.width),
            y: (event.clientY - rect.top) * (canvas.height / rect.height),
        };
    }

    function start(event: React.PointerEvent<HTMLCanvasElement>) {
        event.preventDefault();
        const canvas = canvasRef.current;
        const ctx = canvas?.getContext("2d");
        if (!canvas || !ctx) return;
        canvas.setPointerCapture(event.pointerId);
        const { x, y } = pos(event);
        ctx.beginPath();
        ctx.moveTo(x, y);
        tekenen.current = true;
    }

    function beweeg(event: React.PointerEvent<HTMLCanvasElement>) {
        if (!tekenen.current) return;
        event.preventDefault();
        const ctx = canvasRef.current?.getContext("2d");
        if (!ctx) return;
        const { x, y } = pos(event);
        ctx.lineTo(x, y);
        ctx.strokeStyle = "#111";
        ctx.lineWidth = 2.2;
        ctx.lineCap = "round";
        ctx.stroke();
    }

    function stop() {
        if (!tekenen.current) return;
        tekenen.current = false;
        const canvas = canvasRef.current;
        if (canvas) onChange(canvas.toDataURL("image/png"));
    }

    function wissen() {
        const canvas = canvasRef.current;
        const ctx = canvas?.getContext("2d");
        if (!canvas || !ctx) return;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        onChange("");
    }

    return (
        <div className="space-y-1">
            <canvas
                ref={canvasRef}
                width={640}
                height={220}
                className="w-full max-w-lg h-36 bg-white border-2 border-dashed border-slate-300 rounded-lg touch-none"
                onPointerDown={start}
                onPointerMove={beweeg}
                onPointerUp={stop}
                onPointerCancel={stop}
            />
            <button
                type="button"
                className="text-xs text-slate-600 font-semibold"
                onClick={wissen}
            >
                Handtekening wissen
            </button>
        </div>
    );
}

function OutdoorPlafondVloer({
    positie,
    patch,
}: {
    positie: PlusSchermPositie;
    patch: (p: Partial<PlusSchermPositie>) => void;
}) {
    return (
        <>
            <WitRegel />
            <Header>Plafond / vloer:</Header>
            <Veld label="Materiaal vloer">
                <Keuze
                    value={positie.materiaalVloer}
                    options={PLUS_VLOER_MATERIAAL}
                    onChange={(materiaalVloer) => patch({ materiaalVloer })}
                />
                {isPlusAnders(positie.materiaalVloer) ? (
                    <input
                        value={positie.materiaalVloerAnders}
                        onChange={(e) =>
                            patch({ materiaalVloerAnders: e.target.value })
                        }
                        placeholder="Anders…"
                        className={`w-full border rounded-lg p-2 mt-1 ${pastelInputClassName}`}
                    />
                ) : null}
            </Veld>
            <Veld label="Boren in vloer toegestaan?">
                <Keuze
                    value={positie.borenVloer}
                    options={PLUS_JA_NEE_ONBEKEND}
                    tone="boren"
                    onChange={(borenVloer) => patch({ borenVloer })}
                />
            </Veld>
            <Veld label="Vloerverwarming aanwezig?">
                <Keuze
                    value={positie.vloerverwarming}
                    options={PLUS_JA_NEE_ONBEKEND}
                    tone="vloerverwarming"
                    onChange={(vloerverwarming) => patch({ vloerverwarming })}
                />
            </Veld>
            <WitRegel />
            <Veld label="Hoogte tot systeemplafond" hint="In centimeters.">
                <input
                    inputMode="numeric"
                    value={positie.hoogteSysteemPlafond}
                    onChange={(e) =>
                        patch({ hoogteSysteemPlafond: e.target.value })
                    }
                    className={`w-full border rounded-lg p-2 ${pastelInputClassName}`}
                />
            </Veld>
            <Veld label="Hoogte tot bouwkundig plafond" hint="In centimeters.">
                <input
                    inputMode="numeric"
                    value={positie.hoogteBouwkundigPlafond}
                    onChange={(e) =>
                        patch({ hoogteBouwkundigPlafond: e.target.value })
                    }
                    className={`w-full border rounded-lg p-2 ${pastelInputClassName}`}
                />
            </Veld>
            <Veld label="Materiaal bouwkundig plafond">
                <Keuze
                    value={positie.materiaalPlafond}
                    options={PLUS_PLAFOND_MATERIAAL}
                    onChange={(materiaalPlafond) => patch({ materiaalPlafond })}
                />
                {isPlusAnders(positie.materiaalPlafond) ? (
                    <input
                        value={positie.materiaalPlafondAnders}
                        onChange={(e) =>
                            patch({ materiaalPlafondAnders: e.target.value })
                        }
                        placeholder="Anders…"
                        className={`w-full border rounded-lg p-2 mt-1 ${pastelInputClassName}`}
                    />
                ) : null}
            </Veld>
            <Veld label="Meerwerk">
                <Keuze
                    value={positie.meerwerkPlafond}
                    options={PLUS_PLAFOND_MEERWERK}
                    onChange={(meerwerkPlafond) => patch({ meerwerkPlafond })}
                />
                {isPlusAnders(positie.meerwerkPlafond) ? (
                    <input
                        value={positie.meerwerkPlafondAnders}
                        onChange={(e) =>
                            patch({ meerwerkPlafondAnders: e.target.value })
                        }
                        placeholder="Anders…"
                        className={`w-full border rounded-lg p-2 mt-1 ${pastelInputClassName}`}
                    />
                ) : null}
            </Veld>
        </>
    );
}

function OutdoorVoorziening({
    positie,
    patch,
    workorderId,
    titel,
}: {
    positie: PlusSchermPositie;
    patch: (p: Partial<PlusSchermPositie>) => void;
    workorderId?: string;
    titel: string;
}) {
    return (
        <>
            <WitRegel />
            <Header>Voorziening:</Header>
            <Veld
                label="Vrije WCD aanwezig (binnen 3 meter)?"
                hint={
                    positie.wcd === "Nee"
                        ? "Markering aanbrengen en foto van de markering toevoegen."
                        : undefined
                }
            >
                <Keuze
                    value={positie.wcd}
                    options={PLUS_JA_NEE_ONBEKEND}
                    tone="jaNeeOranje"
                    onChange={(wcd) => patch({ wcd })}
                />
            </Veld>
            {positie.wcd === "Nee" ? (
                <FotoVeld
                    workorderId={workorderId}
                    caption={`Foto markering WCD — ${titel}`}
                    url={positie.wcdFotoUrl}
                    onUrl={(wcdFotoUrl) => patch({ wcdFotoUrl })}
                />
            ) : null}
            <Veld
                label="Vrije netwerkaansluiting aanwezig (binnen 3 meter)?"
                hint={
                    positie.netwerk === "Nee"
                        ? "Markering aanbrengen en foto van de markering toevoegen."
                        : undefined
                }
            >
                <Keuze
                    value={positie.netwerk}
                    options={PLUS_JA_NEE_ONBEKEND}
                    tone="jaNeeOranje"
                    onChange={(netwerk) => patch({ netwerk })}
                />
            </Veld>
            {positie.netwerk === "Nee" ? (
                <FotoVeld
                    workorderId={workorderId}
                    caption={`Foto markering netwerk — ${titel}`}
                    url={positie.netwerkFotoUrl}
                    onUrl={(netwerkFotoUrl) => patch({ netwerkFotoUrl })}
                />
            ) : null}
            <WitRegel />
            <Veld label="Obstakels aanwezig op plaats van scherm?">
                <Keuze
                    value={positie.obstakels}
                    options={PLUS_JA_NEE}
                    tone="obstakel"
                    onChange={(obstakels) => patch({ obstakels })}
                />
            </Veld>
            {positie.obstakels === "Ja" ? (
                <FotoVeld
                    workorderId={workorderId}
                    caption={`Foto obstakel — ${titel}`}
                    url={positie.obstakelFotoUrl}
                    onUrl={(obstakelFotoUrl) => patch({ obstakelFotoUrl })}
                />
            ) : null}
        </>
    );
}

function SchermKaart({
    titel,
    variant,
    positie,
    workorderId,
    onChange,
    onRemove,
    kanVerwijderen,
}: {
    titel: string;
    variant: Variant;
    positie: PlusSchermPositie;
    workorderId?: string;
    onChange: (next: PlusSchermPositie) => void;
    onRemove: () => void;
    kanVerwijderen: boolean;
}) {
    const patch = (p: Partial<PlusSchermPositie>) =>
        onChange({ ...positie, ...p });
    const outdoor = variant !== "indoor";

    return (
        <div className={`${nestedCardClassName} p-3 space-y-3`}>
            <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-sm text-slate-800">
                    {titel}
                </span>
                {kanVerwijderen ? (
                    <button
                        type="button"
                        className="text-xs text-red-600 font-semibold"
                        onClick={onRemove}
                    >
                        Verwijderen
                    </button>
                ) : null}
            </div>

            {variant === "indoor" ? (
                <Veld label="Schermlocatie">
                    <select
                        value={positie.locatieKey}
                        onChange={(e) =>
                            patch({ locatieKey: e.target.value })
                        }
                        className={`w-full border rounded-lg p-2 ${pastelInputClassName}`}
                    >
                        <option value="">Kies locatie…</option>
                        {PLUS_INDOOR_LOCATIES.map((loc) => (
                            <option key={loc.key} value={loc.key}>
                                {loc.label}
                            </option>
                        ))}
                    </select>
                    {positie.locatieKey === "anders" ? (
                        <input
                            value={positie.locatieAnders}
                            onChange={(e) =>
                                patch({ locatieAnders: e.target.value })
                            }
                            placeholder="Overige locatie…"
                            className={`w-full border rounded-lg p-2 mt-1 ${pastelInputClassName}`}
                        />
                    ) : null}
                </Veld>
            ) : null}

            <Header>Situatie:</Header>
            <Veld label="Bestaande situatie (is er al een scherm aanwezig?)">
                <Keuze
                    value={positie.bestaande}
                    options={
                        outdoor
                            ? PLUS_ETALAGE_BESTAANDE
                            : PLUS_INDOOR_BESTAANDE
                    }
                    onChange={(bestaande) => patch({ bestaande })}
                />
                {isPlusAnders(positie.bestaande) ? (
                    <input
                        value={positie.bestaandeAnders}
                        onChange={(e) =>
                            patch({ bestaandeAnders: e.target.value })
                        }
                        placeholder="Anders…"
                        className={`w-full border rounded-lg p-2 mt-1 ${pastelInputClassName}`}
                    />
                ) : null}
            </Veld>

            {variant === "tourniquet" ? (
                <Veld label="Lexaan-element aanwezig?">
                    <Keuze
                        value={positie.lexaan}
                        options={PLUS_JA_NEE}
                        tone="jaNeeOranje"
                        onChange={(lexaan) => patch({ lexaan })}
                    />
                </Veld>
            ) : null}

            <Veld label="Nieuwe situatie">
                <Keuze
                    value={positie.nieuwe}
                    options={
                        variant === "etalage"
                            ? PLUS_ETALAGE_NIEUWE
                            : variant === "tourniquet"
                                ? PLUS_TOURNIQUET_NIEUWE
                                : PLUS_INDOOR_NIEUWE
                    }
                    onChange={(nieuwe) => patch({ nieuwe })}
                />
            </Veld>

            {variant === "etalage" ? (
                <Veld
                    label='Is het eventueel mogelijk om een 75" scherm in behuizing te monteren?'
                    hint="Formaat ca. 178 × 104 × 18 cm."
                >
                    <Keuze
                        value={positie.mogelijk75}
                        options={PLUS_JA_NEE}
                        onChange={(mogelijk75) => patch({ mogelijk75 })}
                    />
                </Veld>
            ) : null}

            <Veld label="Nieuwe beugel nodig?">
                <Keuze
                    value={positie.beugel}
                    options={
                        outdoor ? PLUS_OUTDOOR_BEUGEL : PLUS_INDOOR_BEUGEL
                    }
                    onChange={(beugel) => patch({ beugel })}
                />
                {isPlusAnders(positie.beugel) ? (
                    <input
                        value={positie.beugelAnders}
                        onChange={(e) =>
                            patch({ beugelAnders: e.target.value })
                        }
                        placeholder="Anders / zie bijlage…"
                        className={`w-full border rounded-lg p-2 mt-1 ${pastelInputClassName}`}
                    />
                ) : null}
            </Veld>

            {outdoor ? (
                <>
                    <OutdoorPlafondVloer positie={positie} patch={patch} />
                    <OutdoorVoorziening
                        positie={positie}
                        patch={patch}
                        workorderId={workorderId}
                        titel={titel}
                    />
                </>
            ) : (
                <>
                    <Veld label="Demontage gewenst?">
                        <Keuze
                            value={positie.demontage}
                            options={PLUS_DEMONTAGE_INDOOR}
                            onChange={(demontage) => patch({ demontage })}
                        />
                    </Veld>
                    <Veld label="Afvoeren bestaande schermen gewenst?">
                        <Keuze
                            value={positie.afvoeren}
                            options={PLUS_AFVOER_INDOOR}
                            onChange={(afvoeren) => patch({ afvoeren })}
                        />
                    </Veld>
                    <Veld label="Meerwerk?">
                        <Keuze
                            value={positie.meerwerk}
                            options={PLUS_JA_NEE}
                            tone="meerwerk"
                            onChange={(meerwerk) => patch({ meerwerk })}
                        />
                        {positie.meerwerk === "Ja" ? (
                            <textarea
                                value={positie.meerwerkToelichting}
                                onChange={(e) =>
                                    patch({
                                        meerwerkToelichting: e.target.value,
                                    })
                                }
                                rows={2}
                                placeholder="Toelichting meerwerk…"
                                className={`w-full border rounded-lg p-2 mt-1 ${pastelInputClassName}`}
                            />
                        ) : null}
                    </Veld>
                    <Veld
                        label="Is er op deze positie 1× stroom aanwezig?"
                        hint={
                            positie.stroom === "Nee"
                                ? "Foto van de positie toevoegen."
                                : undefined
                        }
                    >
                        <Keuze
                            value={positie.stroom}
                            options={PLUS_JA_NEE}
                            tone="jaNeeOranje"
                            onChange={(stroom) => patch({ stroom })}
                        />
                    </Veld>
                    {positie.stroom === "Nee" ? (
                        <FotoVeld
                            workorderId={workorderId}
                            caption={`Foto geen stroom — ${titel}`}
                            url={positie.stroomFotoUrl}
                            onUrl={(stroomFotoUrl) => patch({ stroomFotoUrl })}
                        />
                    ) : null}
                    <Veld
                        label="Is er op deze positie 1× netwerk aanwezig?"
                        hint={
                            positie.netwerk === "Nee"
                                ? "Foto van de positie toevoegen."
                                : undefined
                        }
                    >
                        <Keuze
                            value={positie.netwerk}
                            options={PLUS_JA_NEE}
                            tone="jaNeeOranje"
                            onChange={(netwerk) => patch({ netwerk })}
                        />
                    </Veld>
                    {positie.netwerk === "Nee" ? (
                        <FotoVeld
                            workorderId={workorderId}
                            caption={`Foto geen netwerk — ${titel}`}
                            url={positie.netwerkFotoUrl}
                            onUrl={(netwerkFotoUrl) =>
                                patch({ netwerkFotoUrl })
                            }
                        />
                    ) : null}
                </>
            )}

            <Veld label="Opmerkingen">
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
                caption={`Foto locatie ${titel}`}
                url={positie.fotoUrl}
                verplicht
                fieldId={`plus-foto-locatie-${positie.id || titel}`}
                onUrl={(fotoUrl) => patch({ fotoUrl })}
            />
        </div>
    );
}

function SchermGroep({
    kop,
    variant,
    schermen,
    workorderId,
    kleur,
    onChange,
}: {
    kop: string;
    variant: Variant;
    schermen: PlusSchermPositie[];
    workorderId?: string;
    kleur: "geel" | "roze";
    onChange: (next: PlusSchermPositie[]) => void;
}) {
    const label =
        variant === "etalage"
            ? "Etalagescherm"
            : variant === "tourniquet"
                ? "Tourniquetscherm"
                : "Indoorscherm";

    const knopKleur =
        kleur === "geel"
            ? "border-amber-400 bg-amber-100/80 text-amber-950"
            : "border-pink-300 bg-pink-50/80 text-pink-900";

    return (
        <Sectie kleur={kleur}>
        <section className="space-y-3 break-before-page">
            <p className="text-base font-bold text-slate-900">{kop}</p>
            <button
                type="button"
                onClick={() => onChange([...schermen, nieuwPlusScherm()])}
                className={`w-full rounded-lg border-2 border-dashed px-3 py-3 text-sm font-semibold ${knopKleur}`}
            >
                + Voeg {label} toe
            </button>
            {schermen.length === 0 ? (
                <p className="text-sm text-slate-600">
                    Nog geen {label.toLowerCase()} toegevoegd. Alleen toevoegen als dit scherm van toepassing is.
                </p>
            ) : null}
            {schermen.map((scherm, index) => (
                <SchermKaart
                    key={scherm.id || index}
                    titel={
                        variant === "indoor"
                            ? plusIndoorLocatieLabel(
                                scherm.locatieKey,
                                scherm.locatieAnders
                            ) || `Indoorscherm ${index + 1}`
                            : `${label} ${index + 1}`
                    }
                    variant={variant}
                    positie={scherm}
                    workorderId={workorderId}
                    kanVerwijderen
                    onChange={(next) =>
                        onChange(
                            schermen.map((item, i) =>
                                i === index ? next : item
                            )
                        )
                    }
                    onRemove={() =>
                        onChange(schermen.filter((_, i) => i !== index))
                    }
                />
            ))}
        </section>
        </Sectie>
    );
}

export default function PlusIntakePlaatsbepaling({
    data,
    onChange,
    workorderId,
    prefillWinkelnaam,
    prefillAdres,
    prefillMonteur,
    onVerstuur,
    versturenBusy,
}: {
    data: PlusIntakeData;
    onChange: (next: PlusIntakeData) => void;
    workorderId?: string;
    prefillWinkelnaam?: string | null;
    prefillAdres?: string | null;
    prefillMonteur?: string | null;
    onVerstuur?: () => void;
    versturenBusy?: boolean;
}) {
    const aantallen = plusIntakeAantallen(data);
    const samenvatting = plusIntakeSamenvatting(data);

    useEffect(() => {
        const patch: Partial<PlusIntakeData> = {};
        if (!data.winkelnaam && prefillWinkelnaam) {
            patch.winkelnaam = prefillWinkelnaam;
        }
        if (!data.adres && prefillAdres) {
            patch.adres = prefillAdres;
        }
        if (!data.uitgevoerdDoor && prefillMonteur) {
            patch.uitgevoerdDoor = prefillMonteur;
        }
        if (!data.datumIntake) {
            patch.datumIntake = amsterdamDatumInput();
        }
        if (Object.keys(patch).length === 0) return;
        onChange({ ...data, ...patch });
        // Alleen bij eerste openen / prefill.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    function set<K extends keyof PlusIntakeData>(
        key: K,
        value: PlusIntakeData[K]
    ) {
        onChange({ ...data, [key]: value });
    }

    const object = (data.locatieObject || "").trim().toLowerCase();
    const toonOutdoor = object === "outdoor" || object === "beide";
    const toonIndoor = object === "indoor" || object === "beide";
    const heeftLocatie = toonOutdoor || toonIndoor;

    return (
        <div className="space-y-4">
        <Sectie kleur="blauw">
            <label className="text-xs text-slate-600 block">
                Winkelnummer:
                <input
                    value={data.winkelnummer}
                    onChange={(e) => set("winkelnummer", e.target.value)}
                    className={`mt-0.5 w-full border rounded-lg p-2 text-sm ${pastelInputClassName}`}
                />
            </label>
            <label className="text-xs text-slate-600 block">
                Winkelnaam:
                <input
                    value={data.winkelnaam}
                    onChange={(e) => set("winkelnaam", e.target.value)}
                    className={`mt-0.5 w-full border rounded-lg p-2 text-sm ${pastelInputClassName}`}
                />
            </label>
            <WitRegel />
            <label className="text-xs text-slate-600 block">
                Adres:
                <input
                    value={data.adres}
                    onChange={(e) => set("adres", e.target.value)}
                    className={`mt-0.5 w-full border rounded-lg p-2 text-sm ${pastelInputClassName}`}
                />
            </label>
            <WitRegel />
            <Veld label="Locatie object">
                <Keuze
                    value={data.locatieObject}
                    options={PLUS_LOCATIE_OBJECT}
                    onChange={(locatieObject) =>
                        set("locatieObject", locatieObject)
                    }
                />
            </Veld>
        </Sectie>

            {!heeftLocatie ? (
                <p className="text-sm text-slate-600">
                    Kies eerst locatie object: Indoor, Outdoor of Beide.
                </p>
            ) : (
            <>
                        {toonOutdoor ? (
                            <SchermGroep
                                kop="1. Etalagescherm"
                                variant="etalage"
                                kleur="geel"
                                schermen={data.etalageSchermen}
                                workorderId={workorderId}
                                onChange={(etalageSchermen) =>
                                    set("etalageSchermen", etalageSchermen)
                                }
                            />
                        ) : null}
                        {toonOutdoor ? (
                            <SchermGroep
                                kop="2. Tourniquetscherm"
                                variant="tourniquet"
                                kleur="geel"
                                schermen={data.tourniquetSchermen}
                                workorderId={workorderId}
                                onChange={(tourniquetSchermen) =>
                                    set("tourniquetSchermen", tourniquetSchermen)
                                }
                            />
                        ) : null}
                        {toonIndoor ? (
                            <SchermGroep
                                kop="3. Indoorscherm"
                                variant="indoor"
                                kleur="roze"
                                schermen={data.indoorSchermen}
                                workorderId={workorderId}
                                onChange={(indoorSchermen) =>
                                    set("indoorSchermen", indoorSchermen)
                                }
                            />
                        ) : null}
            </>
            )}

        <Sectie kleur="blauw">
            <label className="text-xs text-slate-600 block">
                Intake uitgevoerd door:
                <input
                    value={data.uitgevoerdDoor}
                    onChange={(e) => set("uitgevoerdDoor", e.target.value)}
                    className={`mt-0.5 w-full border rounded-lg p-2 text-sm ${pastelInputClassName}`}
                />
            </label>
            <label className="text-xs text-slate-600 block">
                Contactpersoon tijdens intake:
                <input
                    value={data.contactpersoon}
                    onChange={(e) => set("contactpersoon", e.target.value)}
                    className={`mt-0.5 w-full border rounded-lg p-2 text-sm ${pastelInputClassName}`}
                />
            </label>
            <label className="text-xs text-slate-600 block">
                Datum intake:
                <input
                    type="date"
                    value={data.datumIntake}
                    onChange={(e) => set("datumIntake", e.target.value)}
                    className={`mt-0.5 w-full border rounded-lg p-2 text-sm ${pastelInputClassName}`}
                />
            </label>
            <WitRegel groot />
            <FotoVeld
                workorderId={workorderId}
                caption="Foto winkel - Entree"
                url={data.fotoEntreeUrl}
                verplicht
                fieldId="plus-foto-entree"
                onUrl={(fotoEntreeUrl) => set("fotoEntreeUrl", fotoEntreeUrl)}
            />
        </Sectie>

            {heeftLocatie ? (
            <>
            <section className="space-y-2">
                <Header>Plattegrond:</Header>
                <FotoVeld
                    workorderId={workorderId}
                    caption="Foto plattegrond:"
                    url={data.plattegrondUrl}
                    onUrl={(plattegrondUrl) => set("plattegrondUrl", plattegrondUrl)}
                />
            </section>

            <section className={`${nestedCardClassName} p-3 space-y-2 overflow-x-auto`}>
                <Header>Totaal:</Header>
                <p className="text-sm">
                    Ingevulde schermen:{" "}
                    <strong>{aantallen.totaal}</strong>
                    {` (etalage ${aantallen.etalage}, tourniquet ${aantallen.tourniquet}, indoor ${aantallen.indoor})`}
                </p>
                {samenvatting.length > 0 ? (
                    <table className="w-full text-xs border-collapse min-w-[640px]">
                        <thead>
                            <tr className="text-left text-slate-600">
                                <th className="p-1 border-b">Type</th>
                                <th className="p-1 border-b">Locatie</th>
                                <th className="p-1 border-b">Bestaand</th>
                                <th className="p-1 border-b">Nieuw</th>
                                <th className="p-1 border-b">Beugel</th>
                                <th className="p-1 border-b">Stroom</th>
                                <th className="p-1 border-b">Netwerk</th>
                            </tr>
                        </thead>
                        <tbody>
                            {samenvatting.map((rij, i) => (
                                <tr key={`${rij.type}-${rij.locatie}-${i}`}>
                                    <td className="p-1 border-b">{rij.type}</td>
                                    <td className="p-1 border-b">{rij.locatie}</td>
                                    <td className="p-1 border-b">{rij.bestaande}</td>
                                    <td className="p-1 border-b">{rij.nieuwe}</td>
                                    <td className="p-1 border-b">{rij.beugel}</td>
                                    <td className="p-1 border-b">{rij.stroom}</td>
                                    <td className="p-1 border-b">{rij.netwerk}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                ) : (
                    <p className="text-xs text-slate-500">
                        Nog geen schermen ingevuld.
                    </p>
                )}
            </section>

            <section className="space-y-2">
                <Header>Ondertekend door:</Header>
                <label className="text-xs text-slate-600 block">
                    Naam CP:
                    <input
                        value={data.naamCp}
                        onChange={(e) => set("naamCp", e.target.value)}
                        className={`mt-0.5 w-full border rounded-lg p-2 text-sm ${pastelInputClassName}`}
                    />
                </label>
                <Veld label="Handtekening">
                    <PlusHandtekening
                        value={data.handtekening}
                        onChange={(handtekening) =>
                            set("handtekening", handtekening)
                        }
                    />
                </Veld>
            </section>

            {onVerstuur ? (
                <button
                    type="button"
                    onClick={onVerstuur}
                    disabled={versturenBusy}
                    className="
                        w-full bg-[#d6007e] text-white
                        rounded-lg px-4 py-2.5
                        text-sm font-semibold
                        disabled:opacity-50
                    "
                >
                    {versturenBusy ? "Bezig…" : "Verstuur"}
                </button>
            ) : null}
            </>
            ) : null}
        </div>
    );
}
