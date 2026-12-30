"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import {
    BEUGEL_TYPES,
    SCHERM_FORMATEN,
    ExtraKosten,
    HardwareRegel,
    OpleverData,
    SchermBlok,
    emptyExtraKosten,
    emptySchermBlok,
    emptyAudioTypeBlok,
    emptyKioskBlok,
    KIOSK_FORMATEN,
    AudioTypeBlok,
    KioskBlok,
    mergeOpleverData,
    enforceVoorrijtariefTravelRules,
    normalizeOpleverMacs,
    parseAantal,
    resizeMateriaalItems,
    resizeMediaplayerItems,
    snsVanItems,
    type MateriaalStuk
} from "@/types/oplever";

import {
    CustomerFormSchema
} from "@/types/customerForms";

import CustomerFormSection from "./CustomerFormSection";
import InstallatieRuimtesSectie, {
    HardwareKenmerkenTabel
} from "./InstallatieRuimtesSectie";
import { prefillRuimtesVanAanvraag } from "@/lib/aanvraag/prefillRuimtesVanAanvraag";
import { writeOpleverDraft } from "@/lib/workorders/opleverDraftCache";
import {
    NATIVE_OS_AANSTURING_OPTIES,
    aansturingWeergave,
    telNativeOsAansturing,
} from "@/lib/aanvraag/installatieTypes";
import {
    normalizeMac,
    emptyExtra,
    emptyRuimte,
} from "@/types/installatieRuimtes";
import { VideowallLijst } from "@/components/aanvraag/VideowallSpecificatie";
import {
    alleVideowallItems,
    videowallHeeftInhoud,
    videowallItemsVanBlok,
    videowallItemsVoorType,
    videowallPaneelAantal,
} from "@/lib/aanvraag/videowallItems";
import {
    CHIP_SELECTED_TONE,
    chipIdleClassName,
    chipSelectedClassName,
    nestedCardClassName,
    pastelInputClassName
} from "@/components/ui/SpecLayout";
import {
    actieveWerkzaamheden,
    actieveVideowallWerkzaamheden,
    actieVanWerkzaamheid,
    fallbackWerkzaamheid,
    heeftGroep,
    heeftModule,
    isPlusIntakeWerkbon,
    installatieStatusVanWerkzaamheid,
    isOpleverWerkzaamheid,
    modulesVanLegacyForm,
    resolvedWerkzaamheid,
    toonChecklist,
    toonInstallatie,
    vakTitel,
    videowallStorageKey,
    VIDEOWALL_SOORTEN,
    type OpleverModule,
    type OpleverWerkzaamheid,
    type VideowallSoort,
} from "@/lib/workorders/opleverModules";
import {
    EVALUE8_SECTIES,
    EVALUE8_SPARE_TYPES,
} from "@/lib/workorders/evalue8Formulier";
import PlusIntakePlaatsbepaling from "@/components/workorders/PlusIntakePlaatsbepaling";
import { emptyPlusIntakeData } from "@/lib/workorders/plusIntakePlaatsbepaling";
import {
    eersteOntbrekendeOpleverVeld,
    scrollNaarOpleverVeld,
} from "@/lib/workorders/opleverVerplichteVelden";



interface Props {

    workorderId?:string;

    initial:unknown;

    // Naam van monteur 1 (de toegewezen monteur), voor de urenlabels
    monteur1Name?:string | null;

    // Namen van de extra monteurs (uit het klaarzetten), voor monteur 2-4
    extraEngineerNames?:string[];

    // Per-opdrachtgever vragen (uit Customer.formSchema)
    customerSchema?:CustomerFormSchema | null;

    // Naam van de opdrachtgever (voor de kop van het klantspecifieke blok)
    customerName?:string | null;

    // Ingebed in een groter formulier: geen eigen opslaanknop,
    // wijzigingen gaan via onChange omhoog naar de parent.
    embedded?:boolean;

    onChange?:(data:OpleverData)=>void;

    /** Aangevinkte onderdelen vanuit het klaarzetten. */
    modules?:OpleverModule[];

    /** @deprecated Gebruik modules. Fallback voor oude schermen. */
    variant?:"volledig" | "uren" | "evalue8";

    /** Berekende rit zaak ↔ klus (bij voorrijtarief Nee) */
    plannedRoundTripKm?:number | null;

    plannedReisuren?:number | null;

    /** Aanvraag-specificaties voor prefill van ruimtes/schermen */
    aanvraagSpecificaties?:unknown;

    /** Foutmelding van de parent (bijv. bij afronden). */
    error?:string;

    /** Bijv. foto's: tussen afronding en handtekening. */
    beforeHandtekening?:ReactNode;

    /** Bijv. Verstuur-knop onder de handtekening. */
    afterHandtekening?:ReactNode;

    plusIntakePrefill?:{
        winkelnaam?:string | null;
        adres?:string | null;
    };

    onVerstuurWerkbon?:()=>void;

    versturenBusy?:boolean;

}



// ---------- kleine bouwstenen ----------

function JaNee({

    value,

    onChange,

    labels = ["Ja","Nee"],

    compact = false,

    jaKleur = "green",

    neeKleur = "sky"

}:{

    value:boolean | null;

    onChange:(value:boolean)=>void;

    labels?:[string,string] | string[];

    compact?:boolean;

    jaKleur?:"green" | "red" | "orange" | "sky";

    neeKleur?:"green" | "red" | "orange" | "sky";

}){

    const size =
        compact
        ?
        "px-2.5 py-0.5 text-xs"
        :
        "px-4 py-1.5 text-sm";

    const kleurKlasse = (kleur:string)=>{
        if(kleur === "red") return CHIP_SELECTED_TONE.red;
        if(kleur === "orange") return CHIP_SELECTED_TONE.orange;
        if(kleur === "sky") return CHIP_SELECTED_TONE.sky;
        if(kleur === "yellow") return CHIP_SELECTED_TONE.yellow;
        return CHIP_SELECTED_TONE.green;
    };

    return (

        <div className="flex gap-2">

            <button

                type="button"

                onClick={()=>onChange(true)}

                className={`
                    ${size}
                    rounded-full
                    border
                    font-medium
                    transition
                    ${
                        value === true
                        ?
                        kleurKlasse(jaKleur)
                        :
                        chipIdleClassName
                    }
                `}

            >
                {labels[0]}
            </button>

            <button

                type="button"

                onClick={()=>onChange(false)}

                className={`
                    ${size}
                    rounded-full
                    border
                    font-medium
                    transition
                    ${
                        value === false
                        ?
                        kleurKlasse(neeKleur)
                        :
                        chipIdleClassName
                    }
                `}

            >
                {labels[1]}
            </button>

        </div>

    );

}

type JaNeeNvtWaarde = "" | "Ja" | "Nee" | "n.v.t.";

function JaNeeNvt({
    value,
    onChange
}:{
    value:JaNeeNvtWaarde;
    onChange:(value:Exclude<JaNeeNvtWaarde, "">)=>void;
}){
    const opties:Exclude<JaNeeNvtWaarde, "">[] = ["Ja", "Nee", "n.v.t."];
    return (
        <div className="flex flex-wrap gap-2">
            {opties.map((optie)=>(
                <button
                    key={optie}
                    type="button"
                    onClick={()=>onChange(optie)}
                    className={`
                        px-4 py-1.5 text-sm rounded-full border font-medium transition
                        ${
                            value === optie
                            ?
                            optie === "Ja"
                                ? CHIP_SELECTED_TONE.green
                                : optie === "Nee"
                                    ? CHIP_SELECTED_TONE.sky
                                    : CHIP_SELECTED_TONE.yellow
                            :
                            chipIdleClassName
                        }
                    `}
                >
                    {optie}
                </button>
            ))}
        </div>
    );
}



const KEUZE_KLEUREN:Record<string,string> = {
    green: CHIP_SELECTED_TONE.green,
    orange: CHIP_SELECTED_TONE.orange,
    red: CHIP_SELECTED_TONE.red,
    sky: CHIP_SELECTED_TONE.sky,
    yellow: CHIP_SELECTED_TONE.yellow
};

function Keuze({

    value,

    options,

    onChange,

    kleuren

}:{

    value:string;

    options:readonly string[];

    onChange:(value:string)=>void;

    kleuren?:Record<string,string>;

}){

    const korteOpties =
        options.length <= 3 &&
        options.every((option) => option.length <= 10);

    return (

        <div className={`
            flex
            gap-2
            ${korteOpties ? "flex-nowrap" : "flex-wrap"}
        `}>

            {
                options.map((option)=>{

                    const actiefKlasse =
                        kleuren && kleuren[option]
                        ?
                        KEUZE_KLEUREN[kleuren[option]]
                        :
                        chipSelectedClassName;

                    return (

                        <button

                            key={option}

                            type="button"

                            onClick={()=>onChange(option)}

                            className={`
                                rounded-full
                                border
                                font-medium
                                transition
                                leading-snug
                                text-center
                                ${
                                    korteOpties
                                    ?
                                    "flex-1 min-w-0 px-2 sm:px-4 py-1.5 text-sm"
                                    :
                                    "px-2.5 sm:px-3.5 py-1.5 text-[11px] sm:text-sm max-w-full"
                                }
                                ${
                                    value === option
                                    ?
                                    actiefKlasse
                                    :
                                    chipIdleClassName
                                }
                            `}

                        >
                            {option}
                        </button>

                    );

                })
            }

        </div>

    );

}



// Eén regel in de audio-lijst: label links, aantal-veld rechts.

// Eén aanvinkbare eValue8-regel met toelichting en aantal of uren.
function EValue8Regel({
    naam,
    toelichting,
    item,
    onChange,
    aantalLabel = "Aantal",
    placeholder = "",
    fieldId,
}:{
    naam:string;
    toelichting:string;
    item:{ aan:boolean; aantal:string };
    onChange:(item:{ aan:boolean; aantal:string })=>void;
    aantalLabel?: string;
    placeholder?: string;
    fieldId?: string;
}){

    return (
        <div
            data-oplever-field={fieldId || undefined}
            className={`
            rounded-xl
            border
            p-3
            transition
            ${
                item.aan
                ?
                "bg-sky-50 border-sky-300"
                :
                "bg-white border-slate-200"
            }
        `}>

            <div className="
                flex
                flex-col
                gap-3
                sm:flex-row
                sm:items-start
                sm:justify-between
                min-w-0
            ">

                <label className="
                    flex
                    items-start
                    gap-3
                    cursor-pointer
                    flex-1
                    min-w-0
                ">
                    <input
                        type="checkbox"
                        checked={item.aan}
                        onChange={(e)=>
                            onChange({
                                aan:e.target.checked,
                                aantal:e.target.checked ? (item.aantal || "1") : ""
                            })
                        }
                        className="w-4 h-4 mt-0.5 shrink-0"
                    />

                    <span className="min-w-0">
                        <span className="
                            block
                            text-sm
                            font-medium
                            text-slate-800
                        ">
                            {naam}
                        </span>
                        {toelichting ? (
                        <span className="
                            block
                            text-xs
                            text-slate-500
                        ">
                            {toelichting}
                        </span>
                        ) : null}
                    </span>
                </label>


                {
                    item.aan && (
                        <div className="
                            flex
                            items-center
                            gap-2
                            pl-7
                            sm:pl-0
                            sm:shrink-0
                            min-w-0
                        ">
                            <span className="text-xs text-slate-500 shrink-0">
                                {aantalLabel}:
                            </span>
                            <input
                                inputMode="decimal"
                                value={item.aantal}
                                placeholder={placeholder}
                                onChange={(e)=>
                                    onChange({
                                        aan:item.aan,
                                        aantal:e.target.value
                                    })
                                }
                                className="w-24 max-w-full min-w-0 border rounded-lg p-1.5 text-sm box-border"
                            />
                        </div>
                    )
                }

            </div>

        </div>
    );
}



// Inline handtekening-vak: tekenen met vinger/pen/muis, opslaan als data-URL.
function HandtekeningVak({
    value,
    onChange
}:{
    value:string;
    onChange:(dataUrl:string)=>void;
}){

    const canvasRef =
        useRef<HTMLCanvasElement | null>(null);

    const tekenen =
        useRef(false);


    // Bestaande handtekening terugtekenen bij laden.
    useEffect(()=>{
        const canvas = canvasRef.current;
        if(!canvas || !value){
            return;
        }
        const ctx = canvas.getContext("2d");
        if(!ctx){
            return;
        }
        const img = new Image();
        img.onload = ()=>{
            ctx.clearRect(0,0,canvas.width,canvas.height);
            ctx.drawImage(img,0,0,canvas.width,canvas.height);
        };
        img.src = value;
    // eslint-disable-next-line react-hooks/exhaustive-deps
    },[]);


    function pos(event:React.PointerEvent<HTMLCanvasElement>){
        const canvas = canvasRef.current;
        if(!canvas){
            return { x:0, y:0 };
        }
        const rect = canvas.getBoundingClientRect();
        return {
            x:(event.clientX - rect.left) * (canvas.width / rect.width),
            y:(event.clientY - rect.top) * (canvas.height / rect.height)
        };
    }


    function start(event:React.PointerEvent<HTMLCanvasElement>){
        event.preventDefault();
        const canvas = canvasRef.current;
        const ctx = canvas?.getContext("2d");
        if(!canvas || !ctx){
            return;
        }
        canvas.setPointerCapture(event.pointerId);
        const { x, y } = pos(event);
        ctx.beginPath();
        ctx.moveTo(x, y);
        tekenen.current = true;
    }


    function beweeg(event:React.PointerEvent<HTMLCanvasElement>){
        if(!tekenen.current){
            return;
        }
        event.preventDefault();
        const ctx = canvasRef.current?.getContext("2d");
        if(!ctx){
            return;
        }
        const { x, y } = pos(event);
        ctx.lineWidth = 2;
        ctx.lineCap = "round";
        ctx.strokeStyle = "#0f172a";
        ctx.lineTo(x, y);
        ctx.stroke();
    }


    function stop(){
        if(!tekenen.current){
            return;
        }
        tekenen.current = false;
        const canvas = canvasRef.current;
        if(canvas){
            onChange(canvas.toDataURL("image/png"));
        }
    }


    function wissen(){
        const canvas = canvasRef.current;
        const ctx = canvas?.getContext("2d");
        if(canvas && ctx){
            ctx.clearRect(0,0,canvas.width,canvas.height);
            onChange("");
        }
    }


    return (
        <div>
            <canvas
                ref={canvasRef}
                width={600}
                height={200}
                onPointerDown={start}
                onPointerMove={beweeg}
                onPointerUp={stop}
                onPointerCancel={stop}
                style={{ touchAction:"none" }}
                className="
                    border
                    rounded-xl
                    w-full
                    h-40
                    bg-gray-50
                "
            />
            <button
                type="button"
                onClick={wissen}
                className="
                    mt-2
                    text-sm
                    text-slate-500
                    hover:text-slate-700
                "
            >
                Wissen
            </button>
        </div>
    );
}



function AudioRegel({
    label,
    value,
    onChange
}:{
    label:string;
    value:string;
    onChange:(value:string)=>void;
}){
    return (
        <div className="
            flex
            items-center
            gap-3
            py-1.5
        ">
            <span className="
                text-sm
                text-slate-700
                flex-1
            ">
                {label}
            </span>
            <input
                inputMode="numeric"
                value={value}
                placeholder="Aantal"
                onChange={(e)=>onChange(e.target.value)}
                className={`w-20 border border-black/10 rounded-lg p-1.5 text-sm ${pastelInputClassName}`}
            />
        </div>
    );
}


function MateriaalStukkenOnderAantal({
    aantal,
    items,
    onChange,
    requiredSn = true,
    snOnly = false
}:{
    aantal:string;
    items:MateriaalStuk[] | undefined;
    onChange:(next:MateriaalStuk[])=>void;
    requiredSn?:boolean;
    snOnly?:boolean;
}){
    const n = parseAantal(aantal);

    if(n <= 0){
        return null;
    }

    const fields = resizeMateriaalItems(items, n);

    return (
        <div className="pl-2 ml-1 border-l-2 border-slate-200 space-y-2 pb-2">
            {fields.map((stuk, i)=>(
                <div
                    key={i}
                    className={`grid grid-cols-1 gap-2 md:items-end ${snOnly ? "md:grid-cols-1" : "md:grid-cols-3"}`}
                >
                    {snOnly ? null : (
                    <>
                    <label className="flex-1 min-w-0">
                        <span className="text-xs text-gray-600">
                            Merk
                        </span>
                        <input
                            value={stuk.merk}
                            onChange={(e)=>{
                                const next = [...fields];
                                next[i] = { ...next[i], merk: e.target.value };
                                onChange(next);
                            }}
                            placeholder="Merk"
                            className={`w-full border rounded-lg p-1.5 mt-0.5 text-sm ${pastelInputClassName}`}
                        />
                    </label>
                    <label className="flex-1 min-w-0">
                        <span className="text-xs text-gray-600">
                            Type
                        </span>
                        <input
                            value={stuk.type}
                            onChange={(e)=>{
                                const next = [...fields];
                                next[i] = { ...next[i], type: e.target.value };
                                onChange(next);
                            }}
                            placeholder="Type"
                            className={`w-full border rounded-lg p-1.5 mt-0.5 text-sm ${pastelInputClassName}`}
                        />
                    </label>
                    </>
                    )}
                    <label className="flex-1 min-w-0">
                        <span className="text-xs text-gray-600">
                            S/N {i + 1}:
                            {requiredSn ? (
                                <>
                                    {" "}
                                    <span className="text-red-500">*</span>
                                </>
                            ) : null}
                        </span>
                        <input
                            value={stuk.sn}
                            onChange={(e)=>{
                                const next = [...fields];
                                next[i] = { ...next[i], sn: e.target.value };
                                onChange(next);
                            }}
                            placeholder="Serienummer"
                            className={`w-full border rounded-lg p-1.5 mt-0.5 text-sm ${pastelInputClassName}`}
                        />
                    </label>
                </div>
            ))}
        </div>
    );
}


function AudioVakInhoud({
    blok,
    onChange,
    toonSpeakerKabel = false
}:{
    blok:AudioTypeBlok;
    onChange:(next:AudioTypeBlok)=>void;
    toonSpeakerKabel?:boolean;
}){
    function patch(next:Partial<AudioTypeBlok>){
        onChange({
            ...blok,
            ...next
        });
    }

    return (
        <div className="space-y-3">
            <div className={`${nestedCardClassName} p-3 space-y-2`}>
                <AudioRegel
                    label="Audiospeler"
                    value={blok.speler}
                    onChange={(v)=>
                        patch({
                            speler:v,
                            spelerItems:resizeMateriaalItems(
                                blok.spelerItems,
                                parseAantal(v)
                            )
                        })
                    }
                />
                <MateriaalStukkenOnderAantal
                    aantal={blok.speler}
                    items={blok.spelerItems}
                    onChange={(items)=>patch({ spelerItems:items })}
                />
            </div>
            <div className={`${nestedCardClassName} p-3 space-y-2`}>
                <AudioRegel
                    label="Versterker"
                    value={blok.versterker}
                    onChange={(v)=>
                        patch({
                            versterker:v,
                            versterkerItems:resizeMateriaalItems(
                                blok.versterkerItems,
                                parseAantal(v)
                            )
                        })
                    }
                />
                <MateriaalStukkenOnderAantal
                    aantal={blok.versterker}
                    items={blok.versterkerItems}
                    onChange={(items)=>patch({ versterkerItems:items })}
                />
            </div>
            <div className={`${nestedCardClassName} p-3 space-y-2`}>
                <AudioRegel
                    label="Volumeregelaar"
                    value={blok.volumeregelaar}
                    onChange={(v)=>
                        patch({
                            volumeregelaar:v,
                            volumeregelaarItems:resizeMateriaalItems(
                                blok.volumeregelaarItems,
                                parseAantal(v)
                            )
                        })
                    }
                />
                <MateriaalStukkenOnderAantal
                    aantal={blok.volumeregelaar}
                    items={blok.volumeregelaarItems}
                    onChange={(items)=>patch({ volumeregelaarItems:items })}
                    requiredSn={false}
                />
            </div>
            <div className={`${nestedCardClassName} p-3 space-y-2`}>
                <AudioRegel
                    label="Speakers"
                    value={blok.speakers}
                    onChange={(v)=>patch({ speakers:v })}
                />
                {parseInt(String(blok.speakers ?? "").trim(), 10) > 0 ? (
                    <div className="pl-2 ml-1 border-l-2 border-slate-200 space-y-0.5">
                        <AudioRegel
                            label="Aantal wand"
                            value={blok.speakersWand}
                            onChange={(v)=>patch({ speakersWand:v })}
                        />
                        <AudioRegel
                            label="Aantal plafond"
                            value={blok.speakersPlafond}
                            onChange={(v)=>patch({ speakersPlafond:v })}
                        />
                        <AudioRegel
                            label="Aantal subwoofers"
                            value={blok.speakersSubwoofers}
                            onChange={(v)=>patch({ speakersSubwoofers:v })}
                        />
                    </div>
                ) : null}
            </div>
            {toonSpeakerKabel ? (
                <div className={`${nestedCardClassName} p-3 space-y-2`}>
                    <span className="text-sm text-slate-700 block">
                        Zelf speakerkabel getrokken?
                    </span>
                    <JaNee
                        value={blok.speakerKabelZelf}
                        onChange={(v)=>patch({ speakerKabelZelf:v })}
                    />
                    {blok.speakerKabelZelf === true ? (
                        <AudioRegel
                            label="Aantal meter"
                            value={blok.speakerKabelMeter}
                            onChange={(v)=>patch({ speakerKabelMeter:v })}
                        />
                    ) : null}
                </div>
            ) : null}
        </div>
    );
}


function eersteSwitchSn(d:OpleverData):string {
    return (
        [
            ...(d.materialen.switch5portSn || []),
            ...(d.materialen.switch8portSn || []),
            ...(d.materialen.switch5portPoeSn || [])
        ].find((s)=>s.trim()) || ""
    );
}


function Veld({

    label,

    value,

    onChange,

    small = false

}:{

    label:string;

    value:string;

    onChange:(value:string)=>void;

    small?:boolean;

}){

    return (

        <label className={`block ${small ? "w-36" : ""}`}>

            <span className="
                block
                text-sm
                text-gray-600
                min-h-[2.5rem]
            ">

                {label}

            </span>

            <input

                value={value}

                onChange={(e)=>onChange(e.target.value)}

                className={`
                    w-full
                    border
                    rounded-xl
                    p-2
                    ${pastelInputClassName}
                `}

            />

        </label>

    );

}



function Vraag({

    label,

    children,
    fieldId,

}:{

    label:string;

    children:React.ReactNode;
    fieldId?: string;

}){

    return (

        <div
            data-oplever-field={fieldId || undefined}
            className="
            flex
            flex-col
            sm:flex-row
            sm:items-center
            sm:justify-between
            gap-2
            sm:gap-4
            border-b
            border-slate-100
            py-2.5
        ">

            <p className="
                text-sm
                text-slate-700
                sm:flex-1
            ">

                {label}

            </p>

            <div className="sm:flex-shrink-0">

                {children}

            </div>

        </div>

    );

}



// Uitklapbare subsectie: onder de vraag een klein +/- knopje.
// Klik + om de detailvelden te tonen, - om ze weer te verbergen.
function UitklapVraag({
    label,
    actief,
    onToggle,
    children,
    kleur = "bg-sky-50 border-sky-200"
}:{
    label:string;
    actief:boolean;
    onToggle:(actief:boolean)=>void;
    children:React.ReactNode;
    kleur?:string;
}){

    return (

        <div className={`rounded-xl border shadow-sm ${kleur}`}>

            <div className="
                flex
                items-center
                gap-3
                px-3
                pt-3
                pb-2
            ">

                <p className="
                    text-sm
                    font-medium
                    text-slate-800
                    flex-1
                ">
                    {label}
                </p>

                <button
                    type="button"
                    onClick={()=>onToggle(!actief)}
                    title={actief ? "Inklappen" : "Toevoegen"}
                    className={`
                        w-7
                        h-7
                        rounded-lg
                        flex
                        items-center
                        justify-center
                        text-lg
                        leading-none
                        transition
                        ${
                            actief
                            ?
                            "bg-white/70 border border-black/10 text-slate-700"
                            :
                            "border border-black/15 text-slate-600 hover:bg-white/50"
                        }
                    `}
                >
                    {actief ? "–" : "+"}
                </button>

            </div>

            {
                actief && (
                    <div className="px-3 pb-3 space-y-3">
                        {children}
                    </div>
                )
            }

        </div>

    );

}


function parseGekozenOpties(waarde:string):string[] {
    if(!waarde.trim()){
        return [];
    }
    return waarde.split(",").map((s)=>s.trim()).filter(Boolean);
}

function videowallVeldenVan(
    i:OpleverData["installatie"]
):Record<string,string> {
    const v = { ...(i.videowallVelden || {}) };
    if(!v.configuratie){
        const h = (i.videowallHorizontaal || "").trim();
        const vert = (i.videowallVerticaal || "").trim();
        if(h || vert){
            v.configuratie = [h, vert].filter(Boolean).join("x");
        } else if(i.videowallConfiguratie){
            v.configuratie = i.videowallConfiguratie;
        }
    }
    if(!v.formaat && i.videowallFormaat){
        v.formaat = i.videowallFormaat;
    }
    if(!v.formaatAnders && i.videowallFormaatAnders){
        v.formaatAnders = i.videowallFormaatAnders;
    }
    if(!v.orientatie && i.videowallOrientatie){
        v.orientatie = i.videowallOrientatie;
    }
    return v;
}

function patchVideowallVelden(
    draft:OpleverData,
    patch:Record<string,string>
){
    const next = {
        ...(draft.installatie.videowallVelden || {}),
        ...patch
    };
    draft.installatie.videowallVelden = next;
    if(patch.configuratie !== undefined){
        draft.installatie.videowallConfiguratie = patch.configuratie;
        const match = patch.configuratie.match(/(\d+)\s*[x×]\s*(\d+)/i);
        if(match){
            draft.installatie.videowallHorizontaal = match[1];
            draft.installatie.videowallVerticaal = match[2];
            draft.installatie.videowallAantal = String(
                Number(match[1]) * Number(match[2])
            );
        }
    }
    if(patch.formaat !== undefined){
        draft.installatie.videowallFormaat = patch.formaat;
    }
    if(patch.formaatAnders !== undefined){
        draft.installatie.videowallFormaatAnders = patch.formaatAnders;
    }
    if(patch.orientatie !== undefined){
        draft.installatie.videowallOrientatie =
            patch.orientatie === "Landscape" || patch.orientatie === "Portrait"
            ? patch.orientatie
            : "";
    }
}

function kioskSoortVanBlok(
    blok:KioskBlok,
    actieve:readonly OpleverWerkzaamheid[]
):OpleverWerkzaamheid {
    if(isOpleverWerkzaamheid(blok.soort)){
        return resolvedWerkzaamheid(blok.soort, actieve);
    }

    if(blok.status === "Gedemonteerd"){
        return resolvedWerkzaamheid("demontage", actieve);
    }

    if(blok.status === "Geïnstalleerd"){
        const voorkeur =
            actieve.includes("montage")
            ?
            "montage"
            :
            "hermontage";
        return resolvedWerkzaamheid(voorkeur, actieve);
    }

    return fallbackWerkzaamheid(actieve);
}

function videowallVeldenVoorSoort(
    i:OpleverData["installatie"],
    soort:VideowallSoort,
    type:OpleverWerkzaamheid,
    actieve:readonly OpleverWerkzaamheid[]
):Record<string,string> {
    const storageKey = videowallStorageKey(soort, type);
    const stored = i.videowallPerType?.[storageKey] || i.videowallPerType?.[type];
    if(stored && Object.keys(stored).length > 0){
        const veldType = (stored.type || "").trim();
        if(!veldType || veldType === (soort === "led" ? "LED" : "LCD")){
            return stored;
        }
        if(soort === "lcd" && veldType === "LED"){
            return {};
        }
        if(soort === "led" && veldType === "LCD"){
            return {};
        }
        return stored;
    }

    const legacy = videowallVeldenVan(i);
    const heeftLegacy = Object.values(legacy).some((v)=>String(v || "").trim());
    if(!heeftLegacy){
        return {};
    }

    const legacySoort =
        (legacy.type || "").trim() === "LED" ? "led" : "lcd";
    if(legacySoort !== soort){
        return {};
    }

    const legacyType =
        i.videowallStatus === "Gedemonteerd"
        ?
        "demontage"
        :
        i.videowallStatus === "Geïnstalleerd"
        ?
        (actieve.includes("montage") ? "montage" : "hermontage")
        :
        fallbackWerkzaamheid(actieve);

    if(resolvedWerkzaamheid(legacyType, actieve) !== type){
        return {};
    }

    return legacy;
}

function videowallLijstVoorSoort(
    i:OpleverData["installatie"],
    soort:VideowallSoort,
    type:OpleverWerkzaamheid,
    actieve:readonly OpleverWerkzaamheid[]
):Record<string,string>[] {
    const storageKey = videowallStorageKey(soort, type);
    const stored = videowallItemsVoorType(i, storageKey);
    if(stored.length > 0){
        return stored.map((item)=>({
            ...item,
            type: soort === "led" ? "LED" : "LCD"
        }));
    }
    const legacyItems = videowallItemsVoorType(i, type).filter((item)=>{
        const veldType = (item.type || "").trim();
        if(soort === "led"){
            return veldType === "LED";
        }
        return veldType !== "LED";
    });
    if(legacyItems.length > 0){
        return legacyItems.map((item)=>({
            ...item,
            type: soort === "led" ? "LED" : "LCD"
        }));
    }
    const single = videowallVeldenVoorSoort(i, soort, type, actieve);
    if(videowallHeeftInhoud(single)){
        return [{
            ...single,
            type: soort === "led" ? "LED" : "LCD"
        }];
    }
    return [{ type: soort === "led" ? "LED" : "LCD" }];
}

function schrijfVideowallLijst(
    draft:OpleverData,
    soort:VideowallSoort,
    type:OpleverWerkzaamheid,
    items:Record<string,string>[],
    videowallTypes:readonly OpleverWerkzaamheid[],
    status:"" | "Geïnstalleerd" | "Gedemonteerd"
){
    const typeVeld = soort === "led" ? "LED" : "LCD";
    const lijst = (items.length > 0 ? items : [{}]).map((item)=>({
        ...item,
        type: typeVeld
    }));
    const eerste = lijst[0] || { type: typeVeld };
    const storageKey = videowallStorageKey(soort, type);
    draft.installatie.videowall = true;
    draft.installatie.videowallStatus = status;
    draft.installatie.videowallItemsPerType = {
        ...draft.installatie.videowallItemsPerType,
        [storageKey]:lijst
    };
    draft.installatie.videowallPerType = {
        ...draft.installatie.videowallPerType,
        [storageKey]:eerste
    };
    if(
        videowallTypes.length === 1
        ||
        type === fallbackWerkzaamheid(videowallTypes)
    ){
        draft.installatie.videowallVelden = eerste;
        patchVideowallVelden(draft, eerste);
    }
}

function audioBlokVanLegacy(
    i:OpleverData["installatie"]
):AudioTypeBlok {
    return {
        speler:i.audioSpeler,
        versterker:i.audioVersterker,
        volumeregelaar:i.audioVolumeregelaar,
        speakers:i.audioSpeakers,
        speakersWand:i.audioSpeakersWand,
        speakersPlafond:i.audioSpeakersPlafond,
        speakersSubwoofers:i.audioSpeakersSubwoofers,
        speakerKabelZelf:i.audioSpeakerKabelZelf,
        speakerKabelMeter:i.audioSpeakerKabelMeter,
        spelerItems:i.audioSpelerItems,
        versterkerItems:i.audioVersterkerItems,
        volumeregelaarItems:i.audioVolumeregelaarItems
    };
}

function schrijfAudioBlokNaarLegacy(
    draft:OpleverData,
    blok:AudioTypeBlok
){
    draft.installatie.audioSpeler = blok.speler;
    draft.installatie.audioVersterker = blok.versterker;
    draft.installatie.audioVolumeregelaar = blok.volumeregelaar;
    draft.installatie.audioSpeakers = blok.speakers;
    draft.installatie.audioSpeakersWand = blok.speakersWand;
    draft.installatie.audioSpeakersPlafond = blok.speakersPlafond;
    draft.installatie.audioSpeakersSubwoofers = blok.speakersSubwoofers;
    draft.installatie.audioSpeakerKabelZelf = blok.speakerKabelZelf;
    draft.installatie.audioSpeakerKabelMeter = blok.speakerKabelMeter;
    draft.installatie.audioSpelerItems = blok.spelerItems;
    draft.installatie.audioVersterkerItems = blok.versterkerItems;
    draft.installatie.audioVolumeregelaarItems = blok.volumeregelaarItems;
}

function audioVoorType(
    i:OpleverData["installatie"],
    type:OpleverWerkzaamheid,
    actieve:readonly OpleverWerkzaamheid[]
):AudioTypeBlok {
    const stored = i.audioPerType?.[type];
    if(stored){
        return {
            ...emptyAudioTypeBlok(),
            ...stored
        };
    }

    const heeftLegacy =
        Boolean(
            i.audioSpeler
            || i.audioVersterker
            || i.audioVolumeregelaar
            || i.audioSpeakers
            || i.audioSpeakersWand
            || i.audioSpeakersPlafond
            || i.audioSpeakersSubwoofers
            || i.audioSpeakerKabelZelf !== null
            || i.audioSpeakerKabelMeter
        );

    if(!heeftLegacy){
        return emptyAudioTypeBlok();
    }

    const legacyType =
        i.audioStatus === "Gedemonteerd"
        ?
        "demontage"
        :
        i.audioStatus === "Geïnstalleerd"
        ?
        (actieve.includes("montage") ? "montage" : "hermontage")
        :
        fallbackWerkzaamheid(actieve);

    if(resolvedWerkzaamheid(legacyType, actieve) !== type){
        return emptyAudioTypeBlok();
    }

    return audioBlokVanLegacy(i);
}

function aantalMediaplayersVoorType(
    i:OpleverData["installatie"],
    type:OpleverWerkzaamheid,
    actieve:readonly OpleverWerkzaamheid[]
):string {
    const stored = i.mediaplayersPerType?.[type];
    if(typeof stored === "string" && stored.trim()){
        return stored;
    }

    if(!(i.aantalMediaplayers || "").trim()){
        return stored ?? "";
    }

    const legacyType =
        i.mediaplayers === "Gedemonteerd"
        ?
        "demontage"
        :
        i.mediaplayers === "Geïnstalleerd"
        ?
        (actieve.includes("montage") ? "montage" : "hermontage")
        :
        fallbackWerkzaamheid(actieve);

    if(resolvedWerkzaamheid(legacyType, actieve) !== type){
        return "";
    }

    return i.aantalMediaplayers;
}

function ModuleKaart({
    titel,
    kleur,
    children,
    fieldId,
}:{
    titel?:string;
    kleur:string;
    children:React.ReactNode;
    fieldId?: string;
}){
    return (
        <div
            className={`rounded-xl border shadow-sm ${kleur}`}
            data-oplever-field={fieldId || undefined}
        >
            {titel ? (
            <div className="px-3 pt-3 pb-2 border-b border-black/5">
                <span className="font-medium text-gray-800">
                    {titel}
                </span>
            </div>
            ) : null}
            <div className="px-3 py-3 space-y-3">
                {children}
            </div>
        </div>
    );
}



// Checklist-vraag: label boven, antwoord (en eventuele reden/sub-vraag) eronder.
function ChecklistVraag({
    label,
    children,
    kleur = "bg-slate-50 border-slate-200",
    fieldId,
}:{
    label:string;
    children:React.ReactNode;
    kleur?:string;
    fieldId?: string;
}){
    return (
        <div
            className={`rounded-xl border shadow-sm py-3 px-3 space-y-3 ${kleur}`}
            data-oplever-field={fieldId || undefined}
        >
            <p className="text-sm text-slate-700">
                {label}
            </p>
            {children}
        </div>
    );
}



// Reden-tekstvak dat onder een antwoord verschijnt.
function RedenVeld({
    value,
    onChange
}:{
    value:string;
    onChange:(value:string)=>void;
}){
    return (
        <div className="mt-1">
            <span className="block text-sm text-slate-600 mb-1">Reden:</span>
            <textarea
                rows={2}
                value={value}
                onChange={(e)=>onChange(e.target.value)}
                className={`w-full border border-black/10 rounded-xl p-2.5 text-sm ${pastelInputClassName}`}
            />
        </div>
    );
}



function ExtraDienstenKeuzes({
    extra,
    onChange
}:{
    extra:OpleverData["installatie"]["extra"];
    onChange:(next:OpleverData["installatie"]["extra"])=>void;
}){
    return (
        <div className="space-y-3">
            {(
                [
                    ["afval", "afvalAantal", "Afval/verpakking afvoeren"],
                    ["afvoerTm50", "afvoerTm50Aantal", 'Oud scherm afvoeren (t/m 50")'],
                    ["afvoerVanaf50", "afvoerVanaf50Aantal", 'Oud scherm afvoeren (vanaf 50")'],
                ] as const
            ).map(([key, aantalKey, label]) => (
                <div
                    key={key}
                    className="flex items-center gap-3 rounded-xl border border-black/10 px-3 py-2.5 bg-white/40"
                >
                    <label className="flex items-center gap-3 flex-1 min-w-0 cursor-pointer">
                        <input
                            type="checkbox"
                            checked={extra[key]}
                            onChange={(e) =>
                                onChange({
                                    ...extra,
                                    [key]: e.target.checked,
                                    [aantalKey]: e.target.checked
                                        ? extra[aantalKey]
                                        : "",
                                })
                            }
                            className="h-4 w-4 accent-[#0066FF] shrink-0"
                        />
                        <span className="text-sm text-gray-800">
                            {label}
                        </span>
                    </label>
                    {extra[key] ? (
                        <input
                            inputMode="numeric"
                            value={extra[aantalKey]}
                            placeholder="Aantal"
                            onChange={(e) =>
                                onChange({
                                    ...extra,
                                    [aantalKey]: e.target.value,
                                })
                            }
                            className={`w-20 shrink-0 border border-black/10 rounded-lg p-1.5 text-sm ${pastelInputClassName}`}
                        />
                    ) : null}
                </div>
            ))}
        </div>
    );
}


function Kop({

    children

}:{

    children:React.ReactNode;

}){

    return (

        <h3 className="
            flex
            items-center
            gap-2.5
            font-semibold
            text-[15px]
            text-slate-800
            border-b
            border-slate-200
            pb-2
            mb-5
        ">

            <span className="
                inline-block
                w-1
                h-5
                rounded-full
                bg-[#d6007e]
            "></span>

            {children}

        </h3>

    );

}



// ---------- extra kosten (Parkeren / Materiaal / Sejour) ----------

function ExtraKostenChip({
    label,
    value,
    onChange
}:{
    label:string;
    value:ExtraKosten;
    onChange:(value:ExtraKosten)=>void;
}){
    return (
        <button
            type="button"
            onClick={()=>
                onChange(
                    value.actief
                    ?
                    emptyExtraKosten()
                    :
                    { ...value, actief:true }
                )
            }
            className={`
                px-2.5
                py-1
                rounded-full
                border
                text-xs
                font-medium
                whitespace-nowrap
                transition
                ${
                    value.actief
                    ?
                    chipSelectedClassName
                    :
                    chipIdleClassName
                }
            `}
        >
            {label}
        </button>
    );
}

function ExtraKostenDetails({
    label,
    value,
    onChange
}:{
    label:string;
    value:ExtraKosten;
    onChange:(value:ExtraKosten)=>void;
}){
    return (
        <div className="
            border
            border-black/10
            rounded-lg
            px-3
            py-2
            bg-white/40
            space-y-2
            w-full
            min-w-0
        ">
            <p className="text-xs font-medium text-slate-600">
                {label}
            </p>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                <div className="flex items-center gap-1.5">
                    <span className="text-sm text-gray-500">€</span>
                    <input
                        inputMode="decimal"
                        value={value.kosten}
                        placeholder="0,00"
                        onChange={(e)=>
                            onChange({
                                ...value,
                                kosten:e.target.value
                            })
                        }
                        className={`w-24 max-w-full border rounded-lg p-1.5 text-sm ${pastelInputClassName}`}
                    />
                </div>
                <div className="flex items-center gap-1.5 min-w-0">
                    <span className="text-xs text-gray-500 shrink-0">
                        Voorgeschoten?
                    </span>
                    <JaNee
                        compact
                        value={value.voorgeschoten}
                        onChange={(v)=>
                            onChange({
                                ...value,
                                voorgeschoten:v
                            })
                        }
                    />
                </div>
            </div>
            {
                value.voorgeschoten === true && (
                    <p className="text-[11px] leading-snug text-orange-600">
                        * Vergeet het formulier &apos;Bon declareren&apos; niet.
                    </p>
                )
            }
        </div>
    );
}


function KioskBlokken({
    blokken,
    onChange,
    vasteStatus
}:{
    blokken:KioskBlok[];
    onChange:(blokken:KioskBlok[])=>void;
    /** Uit werkbon-modules; verbergt de geïnstalleerd/gedemonteerd-vraag. */
    vasteStatus?:"" | "Geïnstalleerd" | "Gedemonteerd";
}){
    function patch(index:number, next:Partial<KioskBlok>){
        onChange(
            blokken.map((blok, i)=>
                i === index
                ?
                {
                    ...blok,
                    ...next,
                    ...(vasteStatus ? { status:vasteStatus } : {})
                }
                :
                blok
            )
        );
    }

    return (
        <div className="space-y-3">
            {
                blokken.map((blok, index)=>(
                    <div
                        key={index}
                        className={`${nestedCardClassName} p-3 space-y-3`}
                    >
                        <div className="flex items-center justify-between gap-2">
                            <p className="font-semibold text-sm text-gray-800">
                                Kiosk {index + 1}
                            </p>
                            {
                                blokken.length > 1 && (
                                    <button
                                        type="button"
                                        onClick={()=>
                                            onChange(
                                                blokken.filter((_, i)=>i !== index)
                                            )
                                        }
                                        className="text-xs text-red-500"
                                    >
                                        Verwijderen
                                    </button>
                                )
                            }
                        </div>
                        <label className="block">
                            <span className="text-xs text-gray-600">
                                Locatie{" "}
                                <span className="text-red-500">*</span>
                            </span>
                            <input
                                value={blok.omschrijving}
                                placeholder="Bijv. Entree / Balie"
                                onChange={(e)=>
                                    patch(index, {
                                        omschrijving:e.target.value
                                    })
                                }
                                className={`w-full border rounded-lg p-2 mt-0.5 text-sm ${pastelInputClassName}`}
                            />
                        </label>
                        {
                            !vasteStatus && (
                                <Keuze
                                    value={blok.status}
                                    options={["Geïnstalleerd", "Gedemonteerd"]}
                                    onChange={(v)=>
                                        patch(index, {
                                            status:v as KioskBlok["status"]
                                        })
                                    }
                                />
                            )
                        }
                        <div className="space-y-1.5">
                            <span className="text-xs text-gray-600">
                                Formaat / inch{" "}
                                <span className="text-red-500">*</span>
                            </span>
                            <Keuze
                                value={blok.formaat}
                                options={[...KIOSK_FORMATEN, "Anders"]}
                                onChange={(v)=>
                                    patch(index, {
                                        formaat:v,
                                        formaatAnders:
                                            v === "Anders"
                                            ? blok.formaatAnders
                                            : ""
                                    })
                                }
                            />
                            {
                                blok.formaat === "Anders" && (
                                    <input
                                        value={blok.formaatAnders}
                                        placeholder='Afwijkend formaat, bijv. 32"'
                                        onChange={(e)=>
                                            patch(index, {
                                                formaatAnders:e.target.value
                                            })
                                        }
                                        className={`w-full border rounded-lg p-2 text-sm ${pastelInputClassName}`}
                                    />
                                )
                            }
                        </div>
                        {
                            blok.formaat ? (
                                <HardwareKenmerkenTabel
                                    titel={
                                        (
                                            blok.formaat === "Anders"
                                            ? (blok.formaatAnders || "Kiosk")
                                            : blok.formaat
                                        )
                                        + " — gegevens"
                                    }
                                    merk={blok.merk || ""}
                                    type={blok.type || ""}
                                    serienummer={blok.serienummer || ""}
                                    mac={blok.mac || ""}
                                    requiredKenmerken
                                    onChange={(hardware)=>
                                        patch(index, hardware)
                                    }
                                />
                            ) : null
                        }
                        <div className="space-y-1.5">
                            <span className="text-xs text-gray-600">
                                Oriëntatie{" "}
                                <span className="text-red-500">*</span>
                            </span>
                            <Keuze
                                value={blok.orientatie}
                                options={["Horizontaal", "Verticaal"]}
                                onChange={(v)=>
                                    patch(index, {
                                        orientatie:
                                            v as KioskBlok["orientatie"]
                                    })
                                }
                            />
                        </div>
                    </div>
                ))
            }
            <button
                type="button"
                onClick={()=>onChange([
                    ...blokken,
                    {
                        ...emptyKioskBlok(),
                        ...(vasteStatus ? { status:vasteStatus } : {})
                    }
                ])}
                className="text-sm font-semibold text-[#0066FF]"
            >
                + Kiosk toevoegen
            </button>
        </div>
    );
}



// ---------- schermblok (herhaalbaar per formaat) ----------

function SchermBlokken({

    blokken,

    onChange

}:{

    blokken:SchermBlok[];

    onChange:(blokken:SchermBlok[])=>void;

}){


    function update(
        index:number,
        patch:Partial<SchermBlok>
    ){

        onChange(
            blokken.map(
                (blok,i)=>
                    i === index
                    ?
                    { ...blok, ...patch }
                    :
                    blok
            )
        );

    }




    return (

        <div className="space-y-4">


            {
                blokken.map((blok,index)=>(


                    <div

                        key={index}

                        className="
                            border
                            rounded-xl
                            p-4
                            bg-gray-50
                            space-y-3
                        "

                    >


                        <div className="
                            flex
                            justify-between
                            items-center
                        ">

                            <p className="
                                font-bold
                                text-sm
                            ">

                                Scherm {index + 1}

                            </p>

                            <button

                                type="button"

                                onClick={()=>
                                    onChange(
                                        blokken.filter(
                                            (_,i)=>i !== index
                                        )
                                    )
                                }

                                className="
                                    text-sm
                                    text-red-500
                                    underline
                                "

                            >

                                Verwijderen

                            </button>

                        </div>


                        <div className="space-y-2">
                            <p className="text-sm text-gray-600">Wat is er met dit scherm gedaan?</p>
                            <Keuze
                                value={blok.status}
                                options={[
                                    "Nieuw gemonteerd",
                                    "Hergebruikt gemonteerd",
                                    "Gedemonteerd"
                                ]}
                                onChange={(v)=>
                                    update(index,{
                                        status:v as SchermBlok["status"]
                                    })
                                }
                            />
                        </div>


                        <div className="
                            grid
                            grid-cols-1
                            sm:grid-cols-2
                            gap-3
                        ">

                            <div>
                                <span className="
                                    block
                                    text-sm
                                    text-gray-600
                                    min-h-[2.5rem]
                                ">
                                    Welk formaat scherm?
                                </span>

                                <select
                                    value={blok.formaat}
                                    onChange={(e)=>
                                        update(index,{ formaat:e.target.value })
                                    }
                                    className={`w-full border rounded-xl p-2 ${pastelInputClassName}`}
                                >
                                    <option value="">— Kies —</option>
                                    {
                                        SCHERM_FORMATEN.map(f=>(
                                            <option key={f} value={f}>{f}</option>
                                        ))
                                    }
                                </select>

                                {
                                    blok.formaat === "Anders" && (
                                        <input
                                            value={blok.formaatAnders}
                                            placeholder="Eigen formaat"
                                            onChange={(e)=>
                                                update(index,{ formaatAnders:e.target.value })
                                            }
                                            className={`w-full border rounded-xl p-2 mt-2 ${pastelInputClassName}`}
                                        />
                                    )
                                }
                            </div>

                            <Veld

                                label="Hoeveel schermen van dit formaat?"

                                value={blok.aantal}

                                onChange={(v)=>
                                    update(index,{ aantal:v })
                                }

                            />

                        </div>


                        <div className="space-y-2">

                            <p className="text-sm">

                                Oriëntatie:

                            </p>

                            <Keuze

                                value={blok.orientatie}

                                options={["Landscape","Portrait"]}

                                onChange={(v)=>
                                    update(index,{
                                        orientatie:
                                            v as SchermBlok["orientatie"]
                                    })
                                }

                            />

                        </div>


                        <div className="space-y-2">

                            <p className="text-sm">

                                Type beugel:

                            </p>

                            <Keuze

                                value={blok.typeBeugel}

                                options={BEUGEL_TYPES}

                                onChange={(v)=>
                                    update(index,{ typeBeugel:v })
                                }

                            />

                            {
                                blok.typeBeugel === "Anders" && (
                                    <input
                                        value={blok.beugelAnders}
                                        placeholder="Welke beugel?"
                                        onChange={(e)=>
                                            update(index,{ beugelAnders:e.target.value })
                                        }
                                        className={`w-full sm:w-72 border rounded-xl p-2 ${pastelInputClassName}`}
                                    />
                                )
                            }

                        </div>


                    </div>


                ))
            }


            <button

                type="button"

                onClick={()=>
                    onChange([
                        ...blokken,
                        emptySchermBlok()
                    ])
                }

                className="
                    text-sm
                    border
                    border-dashed
                    rounded-xl
                    px-4
                    py-2
                    text-gray-600
                    hover:bg-gray-50
                "

            >

                ＋ Nog een scherm toevoegen

            </button>


        </div>

    );

}



// ---------- het formulier ----------

export default function OpleverForm({

    workorderId,

    initial,

    monteur1Name,

    extraEngineerNames = [],

    customerSchema = null,

    customerName = null,

    embedded = false,

    onChange,

    modules: modulesProp,

    variant = "volledig"

    ,

    plannedRoundTripKm = null,

    plannedReisuren = null,

    aanvraagSpecificaties,

    error,

    beforeHandtekening,

    afterHandtekening

    ,

    plusIntakePrefill,

    onVerstuurWerkbon,

    versturenBusy

}:Props){


    const [data,setData] =
        useState<OpleverData>(()=>{

            const merged = mergeOpleverData(initial);

            // Extra monteurs uit het klaarzetten voorvullen (alleen als leeg)
            if(extraEngineerNames[0] && !merged.tarief.monteur2){
                merged.tarief.monteur2 = extraEngineerNames[0];
            }
            if(extraEngineerNames[1] && !merged.tarief.monteur3){
                merged.tarief.monteur3 = extraEngineerNames[1];
            }
            if(extraEngineerNames[2] && !merged.tarief.monteur4){
                merged.tarief.monteur4 = extraEngineerNames[2];
            }

            // Prefill ruimtes/schermen vanuit aanvraag als er nog niets is ingevuld
            const ruimtesLeeg =
                merged.installatie.ruimtes.length <= 1
                && !merged.installatie.ruimtes[0]?.naam
                && !merged.installatie.ruimtes[0]?.werkzaamheid;

            if(ruimtesLeeg && aanvraagSpecificaties){
                const prefill = prefillRuimtesVanAanvraag(aanvraagSpecificaties);
                if(prefill){
                    merged.installatie.ruimtes = prefill.ruimtes;
                    if(!merged.installatie.stroomBlok.aanwezig){
                        merged.installatie.stroomBlok = prefill.stroomBlok;
                    }
                    if(!merged.installatie.internetBlok.aanwezig){
                        merged.installatie.internetBlok = prefill.internetBlok;
                    }
                }
            }

            const startModules =
                modulesProp
                ??
                modulesVanLegacyForm(
                    variant === "uren"
                    ?
                    "uren"
                    :
                    variant === "evalue8"
                    ?
                    "evalue8"
                    :
                    "digital_signage"
                );

            if(heeftGroep(startModules, "kiosk")){
                const kioskTypes =
                    actieveWerkzaamheden("kiosk", startModules);

                merged.installatie.kiosk = true;

                if(kioskTypes.length === 1){
                    merged.installatie.kioskStatus =
                        installatieStatusVanWerkzaamheid(kioskTypes[0]);
                }

                if(merged.installatie.kioskBlokken.length === 0){
                    merged.installatie.kioskBlokken =
                        kioskTypes.map((type)=>({
                            ...emptyKioskBlok(),
                            soort:type,
                            status:installatieStatusVanWerkzaamheid(type)
                        }));
                }else if(kioskTypes.length === 1){
                    merged.installatie.kioskBlokken =
                        merged.installatie.kioskBlokken.map((blok)=>({
                            ...blok,
                            soort:kioskTypes[0],
                            status:installatieStatusVanWerkzaamheid(kioskTypes[0])
                        }));
                }
            }

            if(heeftGroep(startModules, "videowall") && aanvraagSpecificaties){
                const envelope =
                    aanvraagSpecificaties && typeof aanvraagSpecificaties === "object"
                    ? aanvraagSpecificaties as Record<string, unknown>
                    : {};
                const specs =
                    (envelope.specificaties && typeof envelope.specificaties === "object"
                        ? envelope.specificaties as Record<string, unknown>
                        : envelope);
                const fromAanvraag = videowallItemsVanBlok(specs.videowall);
                if(fromAanvraag.some(videowallHeeftInhoud)){
                    merged.installatie.videowall = true;
                    for(const soort of VIDEOWALL_SOORTEN){
                        const types =
                            actieveVideowallWerkzaamheden(soort.key, startModules);
                        if(types.length === 0){
                            continue;
                        }
                        const typeVeld = soort.typeVeld;
                        const items = fromAanvraag.filter((item)=>{
                            const veldType = (item.type || "").trim();
                            if(soort.key === "led"){
                                return veldType === "LED";
                            }
                            return veldType !== "LED";
                        });
                        if(!items.some(videowallHeeftInhoud)){
                            continue;
                        }
                        const fallback = fallbackWerkzaamheid(types);
                        const storageKey = videowallStorageKey(soort.key, fallback);
                        const existing =
                            merged.installatie.videowallItemsPerType?.[storageKey]
                            || [];
                        const heeftBestaand =
                            existing.some(videowallHeeftInhoud)
                            || videowallHeeftInhoud(
                                merged.installatie.videowallPerType?.[storageKey] || {}
                            );
                        if(heeftBestaand){
                            continue;
                        }
                        const tagged = items.map((item)=>({
                            ...item,
                            type: typeVeld
                        }));
                        merged.installatie.videowallItemsPerType = {
                            ...merged.installatie.videowallItemsPerType,
                            [storageKey]:tagged
                        };
                        merged.installatie.videowallPerType = {
                            ...merged.installatie.videowallPerType,
                            [storageKey]:tagged[0] || { type: typeVeld }
                        };
                        merged.installatie.videowallVelden = tagged[0] || {};
                    }
                }
            }

            const schermenTypes =
                actieveWerkzaamheden("schermen", startModules);

            if(schermenTypes.length > 0){
                const fallback =
                    fallbackWerkzaamheid(schermenTypes);
                let ruimtes =
                    merged.installatie.ruimtes.map((ruimte)=>(
                        ruimte.actie
                        ?
                        ruimte
                        :
                        {
                            ...ruimte,
                            actie:actieVanWerkzaamheid(fallback)
                        }
                    ));

                for(const type of schermenTypes){
                    const actie = actieVanWerkzaamheid(type);
                    if(!ruimtes.some((ruimte)=>ruimte.actie === actie)){
                        ruimtes = [
                            ...ruimtes,
                            {
                                ...emptyRuimte(),
                                actie
                            }
                        ];
                    }
                }

                merged.installatie.ruimtes = ruimtes;
            }

            return merged;

        });


    // Hoeveel monteur-blokken tonen we? Alleen monteur 1 + degenen die al
    // een naam hebben (uit het klaarzetten of eerder ingevuld). Minimaal 1.
    const [zichtbareMonteurs,setZichtbareMonteurs] =
        useState<number>(()=>{
            const merged = mergeOpleverData(initial);
            let n = 1;
            if(merged.tarief.monteur2 || extraEngineerNames[0]) n = 2;
            if(merged.tarief.monteur3 || extraEngineerNames[1]) n = 3;
            if(merged.tarief.monteur4 || extraEngineerNames[2]) n = 4;
            return n;
        });


    const [engineers,setEngineers] =
        useState<{
            id:string;
            name:string | null;
        }[]>([]);


    const [saving,setSaving] =
        useState(false);


    const [message,setMessage] =
        useState("");


    const [formError,setFormError] =
        useState("");




    useEffect(()=>{


        async function load(){


            const response =
                await fetch("/api/engineers");


            const engineersData =
                await response.json();


            setEngineers(
                Array.isArray(engineersData)
                ?
                engineersData
                :
                []
            );


        }


        load();


    },[]);




    // De parent op de hoogte brengen ná het renderen (niet tijdens),
    // om "setState tijdens render" te voorkomen.
    useEffect(()=>{

        const next = normalizeOpleverMacs(structuredClone(data));
        if(onChange){
            onChange(next);
        }
        if(workorderId){
            writeOpleverDraft(workorderId, next);
        }

    // eslint-disable-next-line react-hooks/exhaustive-deps
    },[data]);




    function update(
        mutate:(draft:OpleverData)=>void
    ){

        setData(previous=>{

            const next =
                structuredClone(previous);

            mutate(next);

            return next;

        });

        setMessage("");

        setFormError("");

    }


    const nativeOsAantallen = useMemo(() => {
        const aansturingen: string[] = [];
        for (const ruimte of data.installatie.ruimtes) {
            for (const scherm of ruimte.schermen) {
                if (scherm.aansturing) {
                    aansturingen.push(scherm.aansturing);
                }
            }
        }
        for (const wall of alleVideowallItems(data.installatie)) {
            const aansturing = wall.aansturing || "";
            if (!aansturing) {
                continue;
            }
            const n = Math.max(1, videowallPaneelAantal(wall) || 1);
            for (let i = 0; i < n; i++) {
                aansturingen.push(aansturing);
            }
        }
        return telNativeOsAansturing(aansturingen);
    }, [
        data.installatie.ruimtes,
        data.installatie.videowallVelden,
        data.installatie.videowallPerType,
        data.installatie.videowallItemsPerType,
        data.installatie.videowallAantal,
    ]);


    const nativeOsAantallenSleutel =
        `${nativeOsAantallen.Tizen}-${nativeOsAantallen.webOS}-${nativeOsAantallen.Android}`;
    const vorigeNativeOsAantallen = useRef(nativeOsAantallen);

    useEffect(() => {
        setData((previous) => {
            const huidig = previous.checklist.mediaplayerLocaties || {};
            const next = { ...huidig };
            let changed = false;
            for (const os of NATIVE_OS_AANSTURING_OPTIES) {
                const aantal = nativeOsAantallen[os];
                if (aantal > 0) {
                    const auto = String(aantal);
                    const vorigeAuto = String(
                        vorigeNativeOsAantallen.current[os]
                    );
                    if (
                        next[os] === undefined
                        || next[os] === ""
                        || next[os] === vorigeAuto
                    ) {
                        if (next[os] !== auto) {
                            next[os] = auto;
                            changed = true;
                        }
                    }
                } else if (next[os] !== undefined) {
                    delete next[os];
                    changed = true;
                }
            }
            if (
                next["Tizen/WebOS/Android"] !== undefined
                && NATIVE_OS_AANSTURING_OPTIES.some(
                    (os) => nativeOsAantallen[os] > 0
                )
            ) {
                delete next["Tizen/WebOS/Android"];
                changed = true;
            }
            if (!changed) {
                return previous;
            }
            const draft = structuredClone(previous);
            draft.checklist.mediaplayerLocaties = next;
            return draft;
        });
        vorigeNativeOsAantallen.current = nativeOsAantallen;
    }, [nativeOsAantallen, nativeOsAantallenSleutel]);


    async function save(){


        if(!workorderId){
            return;
        }


        const ontbrekend = eersteOntbrekendeOpleverVeld(
            data,
            modulesProp
            ??
            modulesVanLegacyForm(
                variant === "uren"
                ? "uren"
                : variant === "evalue8"
                ? "evalue8"
                : "digital_signage"
            )
        );

        if (ontbrekend) {
            setFormError(ontbrekend.message);
            alert(ontbrekend.message);
            scrollNaarOpleverVeld(ontbrekend.field);
            return;
        }


        setSaving(true);

        setMessage("");

        setFormError("");


        try {


            const response =
                await fetch(

                    `/api/workorders/${workorderId}/form`,

                    {

                        method:"PUT",

                        headers:{
                            "Content-Type":"application/json"
                        },

                        body:JSON.stringify({
                            formData:normalizeOpleverMacs(structuredClone(data))
                        })

                    }

                );


            const payload =
                await response.json().catch(()=>null);

            if(!response.ok){

                setFormError(
                    typeof payload?.error === "string"
                    ? payload.error
                    : "Opslaan mislukt"
                );

                window.scrollTo({ top:0, behavior:"smooth" });

                return;

            }

            setMessage("Opleverformulier opgeslagen");


        } finally {

            setSaving(false);

        }


    }




    const t = data.tarief;

    const i = data.installatie;

    const modules =
        modulesProp
        ??
        modulesVanLegacyForm(
            variant === "uren"
            ?
            "uren"
            :
            variant === "evalue8"
            ?
            "evalue8"
            :
            "digital_signage"
        );

    const toonUren =
        heeftModule(modules, "uren");

    const toonKilometers =
        heeftModule(modules, "kilometers");

    const toonExtraKosten =
        heeftModule(modules, "extra_kosten");

    const schermenTypes =
        actieveWerkzaamheden("schermen", modules);

    const videowallPerSoort = VIDEOWALL_SOORTEN.map((soort)=>({
        ...soort,
        types: actieveVideowallWerkzaamheden(soort.key, modules)
    }));

    const kioskTypes =
        actieveWerkzaamheden("kiosk", modules);

    const mediaplayersTypes =
        actieveWerkzaamheden("mediaplayers", modules);

    const audioTypes =
        actieveWerkzaamheden("audio", modules);

    useEffect(()=>{
        const kioskMoetOpen =
            kioskTypes.length > 0
            &&
            data.installatie.kiosk !== true;

        const kioskMoetBlok =
            kioskTypes.length > 0
            &&
            kioskTypes.some((type)=>
                !data.installatie.kioskBlokken.some((blok)=>
                    kioskSoortVanBlok(blok, kioskTypes) === type
                )
            );

        const kioskEnkeleStatus =
            kioskTypes.length === 1
            ?
            installatieStatusVanWerkzaamheid(kioskTypes[0])
            :
            "";

        const kioskMoetStatus =
            Boolean(kioskEnkeleStatus)
            &&
            (
                data.installatie.kioskStatus !== kioskEnkeleStatus
                ||
                data.installatie.kioskBlokken.some((blok)=>
                    blok.status !== kioskEnkeleStatus
                    ||
                    blok.soort !== kioskTypes[0]
                )
            );

        const fallbackScherm =
            schermenTypes.length > 0
            ?
            fallbackWerkzaamheid(schermenTypes)
            :
            "montage";

        const schermenMoetenTag =
            schermenTypes.length > 0
            &&
            data.installatie.ruimtes.some((ruimte)=>!ruimte.actie);

        const schermenMoetenVak =
            schermenTypes.some((type)=>{
                const actie = actieVanWerkzaamheid(type);
                return !data.installatie.ruimtes.some((ruimte)=>
                    ruimte.actie
                    ?
                    ruimte.actie === actie
                    :
                    actieVanWerkzaamheid(fallbackScherm) === actie
                );
            });

        if(
            !kioskMoetOpen
            &&
            !kioskMoetBlok
            &&
            !kioskMoetStatus
            &&
            !schermenMoetenTag
            &&
            !schermenMoetenVak
        ){
            return;
        }

        update((draft)=>{
            if(kioskTypes.length > 0){
                draft.installatie.kiosk = true;

                if(kioskEnkeleStatus){
                    draft.installatie.kioskStatus = kioskEnkeleStatus;
                    draft.installatie.kioskBlokken =
                        draft.installatie.kioskBlokken.map((blok)=>({
                            ...blok,
                            soort:kioskTypes[0],
                            status:kioskEnkeleStatus
                        }));
                }

                const bestaande = draft.installatie.kioskBlokken;
                const extra = kioskTypes
                    .filter((type)=>
                        !bestaande.some((blok)=>
                            kioskSoortVanBlok(blok, kioskTypes) === type
                        )
                    )
                    .map((type)=>({
                        ...emptyKioskBlok(),
                        soort:type,
                        status:installatieStatusVanWerkzaamheid(type)
                    }));

                if(extra.length > 0){
                    draft.installatie.kioskBlokken = [
                        ...bestaande,
                        ...extra
                    ];
                }
            }

            if(schermenTypes.length > 0){
                let ruimtes =
                    draft.installatie.ruimtes.map((ruimte)=>(
                        ruimte.actie
                        ?
                        ruimte
                        :
                        {
                            ...ruimte,
                            actie:actieVanWerkzaamheid(fallbackScherm)
                        }
                    ));

                for(const type of schermenTypes){
                    const actie = actieVanWerkzaamheid(type);
                    if(!ruimtes.some((ruimte)=>ruimte.actie === actie)){
                        ruimtes = [
                            ...ruimtes,
                            {
                                ...emptyRuimte(),
                                actie
                            }
                        ];
                    }
                }

                draft.installatie.ruimtes = ruimtes;
            }
        });
    }, [
        modules,
        kioskTypes,
        schermenTypes,
        data.installatie.kiosk,
        data.installatie.kioskStatus,
        data.installatie.kioskBlokken,
        data.installatie.ruimtes
    ]);

    async function uploadSchermFoto(file:File):Promise<{ url:string; name:string } | null>{
        if(!workorderId){
            return null;
        }

        if(!file.type.startsWith("image/")){
            return null;
        }

        const fd = new FormData();
        fd.append("file", file);

        try {
            const res = await fetch(`/api/workorders/${workorderId}/attachments`, {
                method:"POST",
                body:fd
            });
            const att = await res.json();
            if(res.ok && att.url){
                return {
                    url:att.url,
                    name:att.originalName || file.name
                };
            }
        } catch {
            // stil falen; monteur kan opnieuw proberen
        }

        return null;
    }


    const m = data.materialen;

    const c = data.checklist;




    function MonteurUren({

        nummer,

        naam,

        naamVeld,

        urenVeld,

        onRemove

    }:{

        nummer:number;

        naam?:string | null;

        naamVeld?:"monteur2" | "monteur3" | "monteur4";

        urenVeld:"urenMonteur1" | "urenMonteur2" | "urenMonteur3" | "urenMonteur4";

        onRemove?:()=>void;

    }){

        return (

            <div className="
                relative
                border
                rounded-xl
                p-3
                space-y-2
            ">

                {
                    onRemove && (
                        <button
                            type="button"
                            onClick={onRemove}
                            title="Monteur verwijderen"
                            className="
                                absolute
                                top-1.5
                                right-2
                                text-slate-400
                                hover:text-red-500
                                text-lg
                                leading-none
                            "
                        >
                            ×
                        </button>
                    )
                }


                <p className="
                    text-sm
                    font-bold
                ">

                    Monteur {nummer}

                </p>


                {
                    naamVeld
                    ?
                    (

                        <select

                            value={t[naamVeld]}

                            onChange={(e)=>
                                update(draft=>{
                                    draft.tarief[naamVeld] =
                                        e.target.value;
                                })
                            }

                            className="
                                w-full
                                border
                                rounded-xl
                                p-2
                                bg-white
                                text-sm
                            "

                        >

                            <option value="">

                                — Geen —

                            </option>

                            {
                                engineers.map(engineer=>(

                                    <option

                                        key={engineer.id}

                                        value={engineer.name ?? ""}

                                    >

                                        {engineer.name}

                                    </option>

                                ))
                            }

                        </select>

                    )
                    :
                    (

                        <div className="
                            w-full
                            border
                            border-transparent
                            rounded-xl
                            p-2
                            text-sm
                            bg-gray-50
                        ">

                            {naam ?? "—"}

                        </div>

                    )
                }


                <label className="block">

                    <span className="
                        text-xs
                        text-gray-500
                    ">

                        Uren (regiebasis)

                    </span>

                    <input

                        inputMode="decimal"

                        value={t[urenVeld]}

                        onChange={(e)=>
                            update(draft=>{
                                draft.tarief[urenVeld] =
                                    e.target.value;
                            })
                        }

                        className="
                            w-full
                            border
                            rounded-xl
                            p-2
                            mt-1
                        "

                    />

                </label>


            </div>

        );

    }




    const getoondeFout =
        error || formError;


    return (

        <section className="
            bg-white
            rounded-2xl
            border
            border-slate-200
            shadow-sm
            p-6
            sm:p-8
            space-y-8
        ">

            {
                getoondeFout && (
                    <p className="
                        bg-red-100
                        border
                        border-red-300
                        text-red-700
                        rounded-xl
                        p-3
                    ">
                        {getoondeFout}
                    </p>
                )
            }


            <div className="
                border-b
                border-slate-200
                pb-4
                mb-2
            ">

                <h2 className="
                    text-lg
                    font-bold
                    text-slate-900
                    whitespace-nowrap
                    tracking-tight
                ">

                    Opleverformulier

                </h2>

            </div>




            {/* ================= Klantspecifiek (bovenaan) ================= */}

            {
                customerSchema && (

                    <div className="
                        border
                        border-blue-200
                        rounded-2xl
                        p-5
                        bg-blue-50/40
                    ">

                        <h3 className="
                            flex
                            items-center
                            gap-2.5
                            font-semibold
                            text-[15px]
                            text-slate-800
                            border-b
                            border-blue-200
                            pb-2
                            mb-5
                        ">

                            <span className="
                                inline-block
                                w-1
                                h-5
                                rounded-full
                                bg-blue-600
                            "></span>

                            Opdrachtgever-specifiek{customerName ? ` — ${customerName}` : ""}

                            <span className="
                                text-xs
                                font-normal
                                text-slate-400
                                ml-1
                            ">
                                alleen voor deze opdrachtgever
                            </span>

                        </h3>

                        <CustomerFormSection
                            schema={customerSchema}
                            values={data.custom}
                            onChange={(fieldId, value)=>{
                                update(draft=>{
                                    draft.custom = {
                                        ...draft.custom,
                                        [fieldId]:value
                                    };
                                });
                            }}
                        />

                    </div>

                )
            }




            {/* ================= Tarief, uren & installatie ================= */}

            <div>

                {
                    (toonUren || toonKilometers) && (
                <p className="
                    text-[13px]
                    font-semibold
                    text-slate-700
                    bg-slate-50
                    border-l-2
                    border-blue-500
                    px-3
                    py-1.5
                    rounded-r
                    mb-3
                ">

                    Tarief &amp; Uren

                </p>
                    )
                }


                {
                    toonKilometers && (
                <div className="
                    flex
                    flex-wrap
                    items-end
                    gap-4
                    border-b
                    border-dashed
                    pb-3
                    mb-3
                ">

                    <div>

                        <span className="
                            block
                            text-sm
                            text-gray-600
                            min-h-[2.5rem]
                        ">
                            Voorrijtarief?
                        </span>

                        <JaNee

                            value={t.voorrijtarief}

                            labels={["Vast","KM's + Uren"]}

                            onChange={(v)=>
                                update(draft=>{
                                    draft.tarief.voorrijtarief = v;
                                    enforceVoorrijtariefTravelRules(
                                        draft,
                                        null,
                                        null,
                                        true
                                    );
                                })
                            }

                        />

                    </div>

                    {
                        t.voorrijtarief === false && (

                            <>

                    <Veld

                        small

                        label="Aantal gereden kilometers?"

                        value={t.kilometers}

                        onChange={(v)=>
                            update(draft=>{
                                draft.tarief.kilometers = v;
                                if(v.trim()){
                                    draft.tarief.voorrijtarief = false;
                                }
                            })
                        }

                    />

                    <Veld

                        small

                        label="Reisuren:"

                        value={t.reisuren}

                        onChange={(v)=>
                            update(draft=>{
                                draft.tarief.reisuren = v;
                                if(v.trim()){
                                    draft.tarief.voorrijtarief = false;
                                }
                            })
                        }

                    />

                            </>

                        )
                    }

                </div>
                    )
                }


                {
                    toonUren && (
                <div className="
                    grid
                    grid-cols-1
                    md:grid-cols-2
                    gap-3
                    border-b
                    border-dashed
                    pb-3
                    mb-3
                ">

                    <MonteurUren

                        nummer={1}

                        naam={monteur1Name}

                        urenVeld="urenMonteur1"

                    />

                    {
                        zichtbareMonteurs >= 2 && (
                            <MonteurUren
                                nummer={2}
                                naamVeld="monteur2"
                                urenVeld="urenMonteur2"
                                onRemove={
                                    zichtbareMonteurs === 2
                                    ?
                                    ()=>{
                                        update(draft=>{
                                            draft.tarief.monteur2 = "";
                                            draft.tarief.urenMonteur2 = "";
                                        });
                                        setZichtbareMonteurs(1);
                                    }
                                    :
                                    undefined
                                }
                            />
                        )
                    }

                    {
                        zichtbareMonteurs >= 3 && (
                            <MonteurUren
                                nummer={3}
                                naamVeld="monteur3"
                                urenVeld="urenMonteur3"
                                onRemove={
                                    zichtbareMonteurs === 3
                                    ?
                                    ()=>{
                                        update(draft=>{
                                            draft.tarief.monteur3 = "";
                                            draft.tarief.urenMonteur3 = "";
                                        });
                                        setZichtbareMonteurs(2);
                                    }
                                    :
                                    undefined
                                }
                            />
                        )
                    }

                    {
                        zichtbareMonteurs >= 4 && (
                            <MonteurUren
                                nummer={4}
                                naamVeld="monteur4"
                                urenVeld="urenMonteur4"
                                onRemove={()=>{
                                    update(draft=>{
                                        draft.tarief.monteur4 = "";
                                        draft.tarief.urenMonteur4 = "";
                                    });
                                    setZichtbareMonteurs(3);
                                }}
                            />
                        )
                    }

                {
                    zichtbareMonteurs < 4 && (
                        <button
                            type="button"
                            onClick={()=>setZichtbareMonteurs(n=>Math.min(4, n + 1))}
                            className="
                                text-sm
                                text-blue-600
                                hover:underline
                                md:col-span-2
                            "
                        >
                            + Monteur toevoegen
                        </button>
                    )
                }

                </div>
                    )
                }


                {
                    toonExtraKosten && (
                <div className="
                    border-b
                    border-dashed
                    pb-3
                    mb-3
                    space-y-2
                ">

                    <p className="text-sm text-slate-700 whitespace-nowrap">
                        Heb je extra kosten gemaakt?
                    </p>
                    <div className="flex items-center gap-1.5">
                        <ExtraKostenChip
                            label="Parkeren"
                            value={t.parkeerkosten}
                            onChange={(v)=>
                                update(draft=>{
                                    draft.tarief.parkeerkosten = v;
                                })
                            }
                        />
                        <ExtraKostenChip
                            label="Materiaal"
                            value={t.materiaalkosten}
                            onChange={(v)=>
                                update(draft=>{
                                    draft.tarief.materiaalkosten = v;
                                })
                            }
                        />
                        <ExtraKostenChip
                            label="Sejour"
                            value={t.sejour}
                            onChange={(v)=>
                                update(draft=>{
                                    draft.tarief.sejour = v;
                                })
                            }
                        />
                    </div>

                    {
                        (t.parkeerkosten.actief || t.materiaalkosten.actief || t.sejour.actief) && (
                            <div className="space-y-2 min-w-0">
                                {
                                    t.parkeerkosten.actief && (
                                        <ExtraKostenDetails
                                            label="Parkeren"
                                            value={t.parkeerkosten}
                                            onChange={(v)=>
                                                update(draft=>{
                                                    draft.tarief.parkeerkosten = v;
                                                })
                                            }
                                        />
                                    )
                                }
                                {
                                    t.materiaalkosten.actief && (
                                        <ExtraKostenDetails
                                            label="Materiaal"
                                            value={t.materiaalkosten}
                                            onChange={(v)=>
                                                update(draft=>{
                                                    draft.tarief.materiaalkosten = v;
                                                })
                                            }
                                        />
                                    )
                                }
                                {
                                    t.sejour.actief && (
                                        <ExtraKostenDetails
                                            label="Sejour"
                                            value={t.sejour}
                                            onChange={(v)=>
                                                update(draft=>{
                                                    draft.tarief.sejour = v;
                                                })
                                            }
                                        />
                                    )
                                }
                            </div>
                        )
                    }

                </div>
                    )
                }

{
    heeftModule(modules, "plus_intake") && (
                    <ModuleKaart
                        fieldId="plus-intake"
                        titel="PLUS intake werkbon"
                        kleur="bg-white border-slate-200"
                    >
                        <PlusIntakePlaatsbepaling
                            workorderId={workorderId}
                            data={data.plusIntake || emptyPlusIntakeData()}
                            prefillWinkelnaam={plusIntakePrefill?.winkelnaam}
                            prefillAdres={plusIntakePrefill?.adres}
                            prefillMonteur={monteur1Name}
                            onVerstuur={onVerstuurWerkbon}
                            versturenBusy={versturenBusy}
                            onChange={(plusIntake)=>
                                update((draft)=>{
                                    draft.plusIntake = plusIntake;
                                })
                            }
                        />
                    </ModuleKaart>
    )
}

{
                  toonInstallatie(modules) && !heeftModule(modules, "plus_intake") && (
                    <>

                <Kop>Installatie werkzaamheden</Kop>

                <div className="space-y-4 mb-3">

                    {
                    schermenTypes.map((type)=>(
                    <ModuleKaart
                        key={`schermen-${type}`}
                        titel={vakTitel("Scherm", type)}
                        kleur="bg-sky-50 border-sky-200"
                    >
                        <InstallatieRuimtesSectie
                            ruimtes={i.ruimtes}
                            werkzaamheid={type}
                            actieveWerkzaamheden={schermenTypes}
                            onRuimtesChange={(ruimtes)=>
                                update(draft=>{
                                    draft.installatie.ruimtes = ruimtes;
                                    draft.installatie.nieuweSchermen = true;
                                })
                            }
                            stroom={i.stroomBlok}
                            onStroomChange={(v)=>
                                update(draft=>{
                                    draft.installatie.stroomBlok = v;
                                })
                            }
                            internet={i.internetBlok}
                            onInternetChange={(v)=>
                                update(draft=>{
                                    draft.installatie.internetBlok = v;
                                })
                            }
                            uploadFile={uploadSchermFoto}
                        />
                        {type === "montage" ? (
                            <div className="mt-4 space-y-3 border-t border-sky-200 pt-3">
                                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                                    Extra controles
                                </p>
                                {(
                                    [
                                        ["schermAanUitTijd", "Aan-tijd en uit-tijd staan op de juiste dagen en tijden"],
                                        ["schermUitschakelenGeenSignaal", "Uitschakelen bij geen signaal staat op UIT"],
                                        ["schermHelderheidAutomatisch", "Helderheidregeling staat op Automatisch"],
                                        ["schermStiltemodus", "Stiltemodus staat aan"],
                                    ] as const
                                ).map(([veld, label])=>(
                                    <div key={veld} className="space-y-1.5">
                                        <p className="text-sm text-slate-700">{label}</p>
                                        <JaNeeNvt
                                            value={c[veld]}
                                            onChange={(v)=>
                                                update(draft=>{
                                                    draft.checklist[veld] = v;
                                                })
                                            }
                                        />
                                    </div>
                                ))}
                            </div>
                        ) : null}
                    </ModuleKaart>
                    ))
                    }

                    {
                    videowallPerSoort.flatMap(({ key: soort, label, typeVeld, types })=>
                        types.map((type)=>{
                        const status =
                            installatieStatusVanWerkzaamheid(type);
                        const items =
                            videowallLijstVoorSoort(i, soort, type, types);

                        return (
                    <ModuleKaart
                        key={`videowall-${soort}-${type}`}
                        fieldId="videowall"
                        titel={vakTitel(label, type)}
                        kleur="bg-emerald-50 border-emerald-200"
                    >
                        <VideowallLijst
                            items={items}
                            showOpleverDetails
                            formaatAlsSelect
                            lockedType={typeVeld}
                            onItemsChange={(volgende)=>
                                update(draft=>{
                                    schrijfVideowallLijst(
                                        draft,
                                        soort,
                                        type,
                                        volgende,
                                        types,
                                        status
                                    );
                                })
                            }
                        />
                    </ModuleKaart>
                        );
                    })
                    )}

                    {
                    kioskTypes.map((type)=>{
                        const status =
                            installatieStatusVanWerkzaamheid(type);
                        const blokken =
                            i.kioskBlokken.filter((blok)=>
                                kioskSoortVanBlok(blok, kioskTypes) === type
                            );

                        return (
                    <ModuleKaart
                        key={`kiosk-${type}`}
                        fieldId="kiosk"
                        titel={vakTitel("Kiosk", type)}
                        kleur="bg-amber-50 border-amber-200"
                    >
                            <KioskBlokken
                                blokken={blokken}
                                vasteStatus={status}
                                onChange={(volgende)=>
                                    update(draft=>{
                                        const rest =
                                            draft.installatie.kioskBlokken.filter(
                                                (blok)=>
                                                    kioskSoortVanBlok(
                                                        blok,
                                                        kioskTypes
                                                    ) !== type
                                            );
                                        draft.installatie.kiosk = true;
                                        if(kioskTypes.length === 1){
                                            draft.installatie.kioskStatus = status;
                                        }
                                        draft.installatie.kioskBlokken = [
                                            ...rest,
                                            ...volgende.map((blok)=>({
                                                ...blok,
                                                soort:type,
                                                status
                                            }))
                                        ];
                                    })
                                }
                            />
                    </ModuleKaart>
                        );
                    })
                    }

                    {
                    mediaplayersTypes.map((type)=>{
                        const status =
                            installatieStatusVanWerkzaamheid(type);
                        const aantal =
                            aantalMediaplayersVoorType(
                                i,
                                type,
                                mediaplayersTypes
                            );
                        const items = resizeMediaplayerItems(
                            i.mediaplayersItemsPerType?.[type],
                            parseAantal(aantal)
                        );

                        return (
                    <ModuleKaart
                        key={`mediaplayers-${type}`}
                        fieldId="mediaplayers"
                        titel={vakTitel("Mediaplayers", type)}
                        kleur="bg-violet-50 border-violet-200"
                    >
                        <label className="block space-y-1 max-w-[9rem]">
                            <span className="block text-xs font-medium text-gray-600">
                                Aantal
                            </span>
                            <input
                                inputMode="numeric"
                                value={aantal}
                                placeholder="0"
                                onChange={(e)=>
                                    update(draft=>{
                                        const value = e.target.value;
                                        const nextItems =
                                            resizeMediaplayerItems(
                                                draft.installatie
                                                    .mediaplayersItemsPerType
                                                    ?.[type],
                                                parseAantal(value)
                                            );
                                        draft.installatie.mediaplayersPerType = {
                                            ...draft.installatie.mediaplayersPerType,
                                            [type]:value
                                        };
                                        draft.installatie.mediaplayersItemsPerType = {
                                            ...draft.installatie.mediaplayersItemsPerType,
                                            [type]:nextItems
                                        };
                                        if(
                                            mediaplayersTypes.length === 1
                                            ||
                                            type === fallbackWerkzaamheid(mediaplayersTypes)
                                        ){
                                            draft.installatie.mediaplayers = status;
                                            draft.installatie.aantalMediaplayers = value;
                                        }
                                    })
                                }
                                className={`w-24 border border-black/10 rounded-lg p-2 text-sm ${pastelInputClassName}`}
                            />
                        </label>
                        {items.map((item, index)=>(
                            <div
                                key={index}
                                className={`${nestedCardClassName} p-3 space-y-2`}
                            >
                                <p className="font-semibold text-sm text-gray-800">
                                    Player {index + 1}
                                </p>
                                <label className="block">
                                    <span className="text-xs text-gray-600">
                                        Locatie{" "}
                                        <span className="text-red-500">*</span>
                                    </span>
                                    <input
                                        value={item.locatie}
                                        placeholder="Bijv. Entree / Serverruimte"
                                        onChange={(e)=>{
                                            const locatie = e.target.value;
                                            update(draft=>{
                                                const huidige =
                                                    draft.installatie.mediaplayersItemsPerType[type]
                                                    ?? items;
                                                draft.installatie.mediaplayersItemsPerType = {
                                                    ...draft.installatie.mediaplayersItemsPerType,
                                                    [type]:huidige.map((row, i)=>
                                                        i === index
                                                        ? { ...row, locatie }
                                                        : row
                                                    )
                                                };
                                            });
                                        }}
                                        className={`w-full border rounded-lg p-2 mt-0.5 text-sm ${pastelInputClassName}`}
                                    />
                                </label>
                                <HardwareKenmerkenTabel
                                    titel="Player — gegevens"
                                    merk={item.merk}
                                    type={item.type}
                                    serienummer={item.serienummer}
                                    mac={item.mac}
                                    requiredKenmerken
                                    onChange={(patch)=>{
                                        update(draft=>{
                                            const huidige =
                                                draft.installatie.mediaplayersItemsPerType[type]
                                                ?? items;
                                            draft.installatie.mediaplayersItemsPerType = {
                                                ...draft.installatie.mediaplayersItemsPerType,
                                                [type]:huidige.map((row, i)=>
                                                    i === index
                                                    ? { ...row, ...patch }
                                                    : row
                                                )
                                            };
                                        });
                                    }}
                                />
                            </div>
                        ))}
                    </ModuleKaart>
                        );
                    })
                    }

                    {
                    audioTypes.map((type)=>{
                        const status =
                            installatieStatusVanWerkzaamheid(type);
                        const blok =
                            audioVoorType(i, type, audioTypes);

                        return (
                    <ModuleKaart
                        key={`audio-${type}`}
                        titel={vakTitel("Audio", type)}
                        kleur="bg-rose-50 border-rose-200"
                    >
                        <AudioVakInhoud
                            blok={blok}
                            toonSpeakerKabel={type === "montage"}
                            onChange={(next)=>
                                update(draft=>{
                                    draft.installatie.audio = true;
                                    draft.installatie.audioStatus = status;
                                    draft.installatie.audioPerType = {
                                        ...draft.installatie.audioPerType,
                                        [type]:next
                                    };
                                    if(
                                        audioTypes.length === 1
                                        ||
                                        type === fallbackWerkzaamheid(audioTypes)
                                    ){
                                        schrijfAudioBlokNaarLegacy(draft, next);
                                    }
                                })
                            }
                        />
                    </ModuleKaart>
                        );
                    })
                    }

                    {
                    heeftModule(modules, "project") && (
                    <ModuleKaart
                        titel="Project (offerte-basis)"
                        kleur="bg-violet-50 border-violet-200"
                    >
                        <span className="text-sm text-gray-700 block">
                            Is het een project?
                        </span>
                        <JaNee
                            value={i.isProject}
                            onChange={(v)=>
                                update(draft=>{
                                    draft.installatie.isProject = v;
                                })
                            }
                        />
                        {
                            i.isProject === true && (
                                <label className="block">
                                    <span className="text-xs text-gray-600">
                                        Projectnummer
                                    </span>
                                    <input
                                        value={i.projectNummer}
                                        placeholder="Projectnummer"
                                        onChange={(e)=>
                                            update(draft=>{
                                                draft.installatie.projectNummer =
                                                    e.target.value;
                                            })
                                        }
                                        className={`w-full border border-black/10 rounded-lg p-2 mt-0.5 ${pastelInputClassName}`}
                                    />
                                </label>
                            )
                        }
                    </ModuleKaart>
                    )
                    }

                    {
                    heeftModule(modules, "evalue8") && (
                    <ModuleKaart
                        kleur="bg-indigo-50 border-indigo-200"
                    >
                        {EVALUE8_SECTIES.map((sectie) => (
                            <div key={sectie.titel}>
                                <p className="text-[13px] font-semibold text-slate-700 bg-white/70 border-l-2 border-indigo-500 px-3 py-1.5 rounded-r mb-1">
                                    {sectie.titel}
                                </p>
                                {sectie.vraag ? (
                                    <p className="text-xs text-slate-500 mb-2">
                                        {sectie.vraag}
                                    </p>
                                ) : null}
                                <div className="space-y-2">
                                    {sectie.regels.map((regel) => (
                                        <EValue8Regel
                                            key={regel.key}
                                            fieldId={`evalue8-${regel.key}`}
                                            naam={regel.naam}
                                            toelichting={regel.toelichting}
                                            aantalLabel={
                                                regel.invoer === "uren"
                                                    ? "Aantal gewerkte uren"
                                                    : "Aantal"
                                            }
                                            placeholder={
                                                regel.invoer === "uren"
                                                    ? "Bijv. 1.30"
                                                    : ""
                                            }
                                            item={
                                                data.evalue8[regel.key] ?? {
                                                    aan: false,
                                                    aantal: "",
                                                }
                                            }
                                            onChange={(item) =>
                                                update((draft) => {
                                                    draft.evalue8 = {
                                                        ...draft.evalue8,
                                                        [regel.key]: item,
                                                    };
                                                })
                                            }
                                        />
                                    ))}
                                </div>
                            </div>
                        ))}

                        <div>
                            <p className="text-[13px] font-semibold text-slate-700 bg-white/70 border-l-2 border-indigo-500 px-3 py-1.5 rounded-r mb-2">
                                Reserveapparatuur (spare players)
                            </p>

                            <Vraag
                                fieldId="evalue8-spare"
                                label="Is er reserveapparatuur geïnstalleerd?"
                            >
                                <JaNee
                                    value={data.evalue8SparePlayer}
                                    onChange={(v) =>
                                        update((draft) => {
                                            draft.evalue8SparePlayer = v;
                                        })
                                    }
                                />
                            </Vraag>

                            {data.evalue8SparePlayer === true ? (
                                <div
                                    className="mt-3 space-y-3"
                                    data-oplever-field="evalue8-spare-type"
                                >
                                    <p className="text-xs font-medium text-slate-600">
                                        Welk type reserveapparatuur is
                                        geïnstalleerd? Meerdere antwoorden
                                        mogelijk.
                                    </p>
                                    {EVALUE8_SPARE_TYPES.map((type) => {
                                        const veld =
                                            type.key === "btr5"
                                                ? data.evalue8SpareBtr5
                                                : type.key === "gd"
                                                  ? data.evalue8SpareGd
                                                  : type.key === "kiosk156"
                                                    ? data.evalue8SpareKiosk156
                                                    : data.evalue8SpareKiosk21;
                                        return (
                                            <EValue8Regel
                                                key={type.key}
                                                naam={type.naam}
                                                toelichting=""
                                                item={{
                                                    aan: veld.trim() !== "",
                                                    aantal: veld,
                                                }}
                                                onChange={(item) =>
                                                    update((draft) => {
                                                        const next = item.aan
                                                            ? item.aantal || "1"
                                                            : "";
                                                        if (type.key === "btr5") {
                                                            draft.evalue8SpareBtr5 =
                                                                next;
                                                        } else if (
                                                            type.key === "gd"
                                                        ) {
                                                            draft.evalue8SpareGd =
                                                                next;
                                                        } else if (
                                                            type.key ===
                                                            "kiosk156"
                                                        ) {
                                                            draft.evalue8SpareKiosk156 =
                                                                next;
                                                        } else {
                                                            draft.evalue8SpareKiosk21 =
                                                                next;
                                                        }
                                                    })
                                                }
                                            />
                                        );
                                    })}

                                    <Vraag
                                        fieldId="evalue8-spare-melding"
                                        label="Is de installatie van de reserveapparatuur gemeld bij eValue8?"
                                    >
                                        <JaNee
                                            value={data.evalue8SpareMelding}
                                            onChange={(v) =>
                                                update((draft) => {
                                                    draft.evalue8SpareMelding =
                                                        v;
                                                })
                                            }
                                        />
                                    </Vraag>
                                </div>
                            ) : null}
                        </div>
                    </ModuleKaart>
                    )
                    }

                </div>

                    </>
                  )
                }




                <ModuleKaart
                    titel="Opmerkingen installatie"
                    kleur="bg-slate-50 border-slate-200"
                >
                    <textarea

                        value={i.opmerkingen}

                        onChange={(e)=>
                            update(draft=>{
                                draft.installatie.opmerkingen =
                                    e.target.value;
                            })
                        }

                        className={`w-full border border-black/10 rounded-xl p-3 min-h-24 ${pastelInputClassName}`}

                    />
                </ModuleKaart>

            </div>




            {
              false && variant === "volledig" && (
                <>

            {/* ================= Hardware geïnstalleerd/gedemonteerd ================= */}

            <div>

                <Kop>Hardware geïnstalleerd / gedemonteerd</Kop>

                {/* Mobiel: gestapelde kaarten */}
                <div className="md:hidden space-y-3">
                    {data.hardware.length === 0 ? (
                        <p className="border rounded-xl p-3 text-center text-gray-400 text-sm">
                            Nog geen hardware toegevoegd
                        </p>
                    ) : (
                        data.hardware.map((regel, index) => (
                            <div
                                key={index}
                                className="border rounded-xl p-3 space-y-2 bg-white min-w-0"
                            >
                                <div className="flex items-center justify-between gap-2">
                                    <span className="text-xs font-semibold text-gray-500">
                                        Regel {index + 1}
                                    </span>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            update((draft) => {
                                                draft.hardware.splice(index, 1);
                                            })
                                        }
                                        className="text-red-500 text-lg leading-none px-2 py-1"
                                        title="Regel verwijderen"
                                    >
                                        ×
                                    </button>
                                </div>

                                <label className="block min-w-0">
                                    <span className="text-xs text-gray-500">
                                        Geïnstalleerd / gedemonteerd
                                    </span>
                                    <select
                                        value={regel.actie}
                                        onChange={(e) =>
                                            update((draft) => {
                                                draft.hardware[index].actie =
                                                    e.target
                                                        .value as HardwareRegel["actie"];
                                            })
                                        }
                                        className="w-full max-w-full min-w-0 p-2 mt-0.5 rounded-lg bg-white border"
                                    >
                                        <option value="">—</option>
                                        <option value="Geïnstalleerd">
                                            Geïnstalleerd
                                        </option>
                                        <option value="Gedemonteerd">
                                            Gedemonteerd
                                        </option>
                                    </select>
                                </label>

                                <label className="block min-w-0">
                                    <span className="text-xs text-gray-500">
                                        Benaming
                                    </span>
                                    <input
                                        value={regel.benaming}
                                        onChange={(e) =>
                                            update((draft) => {
                                                draft.hardware[index].benaming =
                                                    e.target.value;
                                            })
                                        }
                                        className="w-full max-w-full min-w-0 p-2 mt-0.5 rounded-lg bg-white border"
                                        placeholder="bijv. Scherm 1"
                                    />
                                </label>

                                <div className="grid grid-cols-2 gap-2 min-w-0">
                                    <label className="block min-w-0">
                                        <span className="text-xs text-gray-500">
                                            Merk
                                        </span>
                                        <input
                                            value={regel.merk}
                                            onChange={(e) =>
                                                update((draft) => {
                                                    draft.hardware[index].merk =
                                                        e.target.value;
                                                })
                                            }
                                            className="w-full max-w-full min-w-0 p-2 mt-0.5 rounded-lg bg-white border"
                                        />
                                    </label>
                                    <label className="block min-w-0">
                                        <span className="text-xs text-gray-500">
                                            Type
                                        </span>
                                        <input
                                            value={regel.type}
                                            onChange={(e) =>
                                                update((draft) => {
                                                    draft.hardware[index].type =
                                                        e.target.value;
                                                })
                                            }
                                            className="w-full max-w-full min-w-0 p-2 mt-0.5 rounded-lg bg-white border"
                                        />
                                    </label>
                                </div>

                                <label className="block min-w-0">
                                    <span className="text-xs text-gray-500">
                                        Serienummer
                                    </span>
                                    <input
                                        value={regel.serienummer}
                                        onChange={(e) =>
                                            update((draft) => {
                                                draft.hardware[
                                                    index
                                                ].serienummer = e.target.value;
                                            })
                                        }
                                        className="w-full max-w-full min-w-0 p-2 mt-0.5 rounded-lg bg-white border"
                                    />
                                </label>

                                <label className="block min-w-0">
                                    <span className="text-xs text-gray-500">
                                        MAC Address
                                    </span>
                                    <input
                                        value={regel.macAddress}
                                        onChange={(e) =>
                                            update((draft) => {
                                                draft.hardware[
                                                    index
                                                ].macAddress = e.target.value;
                                            })
                                        }
                                        onBlur={(e) =>
                                            update((draft) => {
                                                draft.hardware[
                                                    index
                                                ].macAddress = normalizeMac(
                                                    e.target.value
                                                );
                                            })
                                        }
                                        autoCapitalize="characters"
                                        spellCheck={false}
                                        className="w-full max-w-full min-w-0 p-2 mt-0.5 rounded-lg bg-white border"
                                    />
                                </label>
                            </div>
                        ))
                    )}
                </div>

                {/* Desktop: tabel */}
                <div className="hidden md:block overflow-x-auto">

                    <table className="w-full text-sm border-collapse table-fixed">

                        <thead>

                            <tr className="bg-gray-50">

                                <th style={{width:"14%"}} className="border p-2 text-left font-medium text-gray-600">
                                    Geïnstalleerd / gedemonteerd
                                </th>

                                <th style={{width:"12%"}} className="border p-2 text-left font-medium text-gray-600">
                                    Benaming
                                </th>

                                <th style={{width:"12%"}} className="border p-2 text-left font-medium text-gray-600">
                                    Merk
                                </th>

                                <th style={{width:"14%"}} className="border p-2 text-left font-medium text-gray-600">
                                    Type
                                </th>

                                <th style={{width:"22%"}} className="border p-2 text-left font-medium text-gray-600">
                                    Serienummer
                                </th>

                                <th style={{width:"22%"}} className="border p-2 text-left font-medium text-gray-600">
                                    MAC Address
                                </th>

                                <th style={{width:"4%"}} className="border p-2"></th>

                            </tr>

                        </thead>

                        <tbody>

                            {
                                data.hardware.map((regel,index)=>(

                                    <tr key={index}>

                                        <td className="border p-1">
                                            <select
                                                value={regel.actie}
                                                onChange={(e)=>update(draft=>{
                                                    draft.hardware[index].actie =
                                                        e.target.value as HardwareRegel["actie"];
                                                })}
                                                className="w-full p-1.5 rounded-lg bg-white"
                                            >
                                                <option value="">—</option>
                                                <option value="Geïnstalleerd">Geïnstalleerd</option>
                                                <option value="Gedemonteerd">Gedemonteerd</option>
                                            </select>
                                        </td>

                                        <td className="border p-1">
                                            <input
                                                value={regel.benaming}
                                                onChange={(e)=>update(draft=>{
                                                    draft.hardware[index].benaming = e.target.value;
                                                })}
                                                className="w-full p-1.5 rounded-lg bg-white"
                                                placeholder="bijv. Scherm 1"
                                            />
                                        </td>

                                        <td className="border p-1">
                                            <input
                                                value={regel.merk}
                                                onChange={(e)=>update(draft=>{
                                                    draft.hardware[index].merk = e.target.value;
                                                })}
                                                className="w-full p-1.5 rounded-lg bg-white"
                                            />
                                        </td>

                                        <td className="border p-1">
                                            <input
                                                value={regel.type}
                                                onChange={(e)=>update(draft=>{
                                                    draft.hardware[index].type = e.target.value;
                                                })}
                                                className="w-full p-1.5 rounded-lg bg-white"
                                            />
                                        </td>

                                        <td className="border p-1">
                                            <input
                                                value={regel.serienummer}
                                                onChange={(e)=>update(draft=>{
                                                    draft.hardware[index].serienummer = e.target.value;
                                                })}
                                                className="w-full p-1.5 rounded-lg bg-white"
                                            />
                                        </td>

                                        <td className="border p-1">
                                            <input
                                                value={regel.macAddress}
                                                onChange={(e)=>update(draft=>{
                                                    draft.hardware[index].macAddress = e.target.value;
                                                })}
                                                onBlur={(e)=>update(draft=>{
                                                    draft.hardware[index].macAddress = normalizeMac(
                                                        e.target.value
                                                    );
                                                })}
                                                autoCapitalize="characters"
                                                spellCheck={false}
                                                className="w-full p-1.5 rounded-lg bg-white"
                                            />
                                        </td>

                                        <td className="border p-1 text-center">
                                            <button
                                                type="button"
                                                onClick={()=>update(draft=>{
                                                    draft.hardware.splice(index,1);
                                                })}
                                                className="text-red-500 hover:text-red-700"
                                                title="Regel verwijderen"
                                            >
                                                ×
                                            </button>
                                        </td>

                                    </tr>

                                ))
                            }

                            {
                                data.hardware.length === 0 && (
                                    <tr>
                                        <td colSpan={7} className="border p-3 text-center text-gray-400">
                                            Nog geen hardware toegevoegd
                                        </td>
                                    </tr>
                                )
                            }

                        </tbody>

                    </table>

                </div>


                <button
                    type="button"
                    onClick={()=>update(draft=>{
                        draft.hardware.push({
                            actie:"",
                            benaming:"",
                            merk:"",
                            type:"",
                            serienummer:"",
                            macAddress:""
                        });
                    })}
                    className="
                        mt-3
                        text-sm
                        border
                        border-dashed
                        rounded-xl
                        px-4
                        py-2
                        text-gray-600
                        hover:bg-gray-50
                    "
                >
                    + Regel toevoegen
                </button>

            </div>

                </>
              )
            }


            {!heeftModule(modules, "plus_intake") && (
            <>


            {/* ================= Gebruikte materialen ================= */}

            <div className="space-y-4">

                <div data-oplever-field="materiaal-serienummers">
                <Kop>Gebruikte materialen</Kop>


                <UitklapVraag
                    label="1. Extra HDMI kabels/splitters gebruikt?"
                    kleur="bg-sky-50 border-sky-200"
                    actief={m.extraHdmiKabels === true}
                    onToggle={(v)=>
                        update(draft=>{
                            draft.materialen.extraHdmiKabels = v;
                        })
                    }
                >
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 pt-1">HDMI kabels (aantal per lengte)</p>
                    <AudioRegel label="1 meter" value={m.hdmi1m} onChange={(v)=>update(d=>{d.materialen.hdmi1m=v;})} />
                    <AudioRegel label="2 meter" value={m.hdmi2m} onChange={(v)=>update(d=>{d.materialen.hdmi2m=v;})} />
                    <AudioRegel label="3 meter" value={m.hdmi3m} onChange={(v)=>update(d=>{d.materialen.hdmi3m=v;})} />
                    <AudioRegel label="5 meter" value={m.hdmi5m} onChange={(v)=>update(d=>{d.materialen.hdmi5m=v;})} />
                    <AudioRegel label="7,5 meter" value={m.hdmi75m} onChange={(v)=>update(d=>{d.materialen.hdmi75m=v;})} />
                    <AudioRegel label="10 meter" value={m.hdmi10m} onChange={(v)=>update(d=>{d.materialen.hdmi10m=v;})} />

                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 pt-1">HDMI splitters (aantal)</p>
                    <AudioRegel
                        label="1x2 (1 ingang, 2 uitgangen)"
                        value={m.hdmiSplitter1x2}
                        onChange={(v)=>update(d=>{
                            d.materialen.hdmiSplitter1x2=v;
                            d.materialen.hdmiSplitter1x2Items=resizeMateriaalItems(
                                d.materialen.hdmiSplitter1x2Items,
                                parseAantal(v)
                            );
                            d.materialen.hdmiSplitter1x2Sn=snsVanItems(
                                d.materialen.hdmiSplitter1x2Items
                            );
                        })}
                    />
                    <MateriaalStukkenOnderAantal
                        aantal={m.hdmiSplitter1x2}
                        items={m.hdmiSplitter1x2Items}
                        onChange={(items)=>update(d=>{
                            d.materialen.hdmiSplitter1x2Items=items;
                            d.materialen.hdmiSplitter1x2Sn=snsVanItems(items);
                        })}
                    />
                    <AudioRegel
                        label="1x4 (1 ingang, 4 uitgangen)"
                        value={m.hdmiSplitter1x4}
                        onChange={(v)=>update(d=>{
                            d.materialen.hdmiSplitter1x4=v;
                            d.materialen.hdmiSplitter1x4Items=resizeMateriaalItems(
                                d.materialen.hdmiSplitter1x4Items,
                                parseAantal(v)
                            );
                            d.materialen.hdmiSplitter1x4Sn=snsVanItems(
                                d.materialen.hdmiSplitter1x4Items
                            );
                        })}
                    />
                    <MateriaalStukkenOnderAantal
                        aantal={m.hdmiSplitter1x4}
                        items={m.hdmiSplitter1x4Items}
                        onChange={(items)=>update(d=>{
                            d.materialen.hdmiSplitter1x4Items=items;
                            d.materialen.hdmiSplitter1x4Sn=snsVanItems(items);
                        })}
                    />
                </UitklapVraag>


                <UitklapVraag
                    label="2. Extra patchkabels gebruikt"
                    kleur="bg-emerald-50 border-emerald-200"
                    actief={m.extraPatchkabels === true}
                    onToggle={(v)=>
                        update(draft=>{
                            draft.materialen.extraPatchkabels = v;
                        })
                    }
                >
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 pt-1">Aantal per lengte</p>
                    <AudioRegel label="Patchkabel 1 meter" value={m.patch1} onChange={(v)=>update(d=>{d.materialen.patch1=v;})} />
                    <AudioRegel label="Patchkabel 2 meter" value={m.patch2} onChange={(v)=>update(d=>{d.materialen.patch2=v;})} />
                    <AudioRegel label="Patchkabel 3 meter" value={m.patch3} onChange={(v)=>update(d=>{d.materialen.patch3=v;})} />
                    <AudioRegel label="Patchkabel 5 meter" value={m.patch5} onChange={(v)=>update(d=>{d.materialen.patch5=v;})} />
                    <AudioRegel label="Patchkabel 7,5 meter" value={m.patch75} onChange={(v)=>update(d=>{d.materialen.patch75=v;})} />
                    <AudioRegel label="Patchkabel 10 meter" value={m.patch10} onChange={(v)=>update(d=>{d.materialen.patch10=v;})} />
                </UitklapVraag>


                <UitklapVraag
                    label="3. Extra switches gebruikt"
                    kleur="bg-amber-50 border-amber-200"
                    actief={m.extraSwitches === true}
                    onToggle={(v)=>
                        update(draft=>{
                            draft.materialen.extraSwitches = v;
                        })
                    }
                >
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 pt-1">Switches (aantal per type)</p>
                    <AudioRegel
                        label="5 poorten, gigabit"
                        value={m.switch5port}
                        onChange={(v)=>update(d=>{
                            d.materialen.switch5port=v;
                            d.materialen.switch5portItems=resizeMateriaalItems(
                                d.materialen.switch5portItems,
                                parseAantal(v)
                            );
                            d.materialen.switch5portSn=snsVanItems(
                                d.materialen.switch5portItems
                            );
                            d.materialen.switchSerienummer=eersteSwitchSn(d);
                        })}
                    />
                    <MateriaalStukkenOnderAantal
                        aantal={m.switch5port}
                        items={m.switch5portItems}
                        onChange={(items)=>update(d=>{
                            d.materialen.switch5portItems=items;
                            d.materialen.switch5portSn=snsVanItems(items);
                            d.materialen.switchSerienummer=eersteSwitchSn(d);
                        })}
                    />
                    <AudioRegel
                        label="8 poorten, gigabit"
                        value={m.switch8port}
                        onChange={(v)=>update(d=>{
                            d.materialen.switch8port=v;
                            d.materialen.switch8portItems=resizeMateriaalItems(
                                d.materialen.switch8portItems,
                                parseAantal(v)
                            );
                            d.materialen.switch8portSn=snsVanItems(
                                d.materialen.switch8portItems
                            );
                            d.materialen.switchSerienummer=eersteSwitchSn(d);
                        })}
                    />
                    <MateriaalStukkenOnderAantal
                        aantal={m.switch8port}
                        items={m.switch8portItems}
                        onChange={(items)=>update(d=>{
                            d.materialen.switch8portItems=items;
                            d.materialen.switch8portSn=snsVanItems(items);
                            d.materialen.switchSerienummer=eersteSwitchSn(d);
                        })}
                    />
                    <AudioRegel
                        label="5 poorten, PoE gigabit"
                        value={m.switch5portPoe}
                        onChange={(v)=>update(d=>{
                            d.materialen.switch5portPoe=v;
                            d.materialen.switch5portPoeItems=resizeMateriaalItems(
                                d.materialen.switch5portPoeItems,
                                parseAantal(v)
                            );
                            d.materialen.switch5portPoeSn=snsVanItems(
                                d.materialen.switch5portPoeItems
                            );
                            d.materialen.switchSerienummer=eersteSwitchSn(d);
                        })}
                    />
                    <MateriaalStukkenOnderAantal
                        aantal={m.switch5portPoe}
                        items={m.switch5portPoeItems}
                        onChange={(items)=>update(d=>{
                            d.materialen.switch5portPoeItems=items;
                            d.materialen.switch5portPoeSn=snsVanItems(items);
                            d.materialen.switchSerienummer=eersteSwitchSn(d);
                        })}
                    />
                </UitklapVraag>


                <UitklapVraag
                    label="4. Extra UTP kabel getrokken"
                    kleur="bg-violet-50 border-violet-200"
                    actief={m.utpGetrokken === true}
                    onToggle={(v)=>
                        update(draft=>{
                            draft.materialen.utpGetrokken = v;
                        })
                    }
                >
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 pt-1">UTP-kabels (aantal per type)</p>
                    <AudioRegel label="Type 2 (tot 20 meter)" value={m.utpType2} onChange={(v)=>update(d=>{d.materialen.utpType2=v;})} />
                    <AudioRegel label="Type 3 (tot 30 meter)" value={m.utpType3} onChange={(v)=>update(d=>{d.materialen.utpType3=v;})} />
                    <AudioRegel label="Type 4 (tot 40 meter)" value={m.utpType4} onChange={(v)=>update(d=>{d.materialen.utpType4=v;})} />
                    <AudioRegel label="Type 5 (tot 50 meter)" value={m.utpType5} onChange={(v)=>update(d=>{d.materialen.utpType5=v;})} />
                    <AudioRegel label="Type 6 (tot 60 meter)" value={m.utpType6} onChange={(v)=>update(d=>{d.materialen.utpType6=v;})} />
                    <AudioRegel label="Type 7 (tot 70 meter)" value={m.utpType7} onChange={(v)=>update(d=>{d.materialen.utpType7=v;})} />
                </UitklapVraag>


                <UitklapVraag
                    label="5. Extra stroomkabel getrokken"
                    kleur="bg-rose-50 border-rose-200"
                    actief={m.stroomkabelGetrokken === true}
                    onToggle={(v)=>
                        update(draft=>{
                            draft.materialen.stroomkabelGetrokken = v;
                        })
                    }
                >
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 pt-1">Stroomkabels (aantal per type)</p>
                    <AudioRegel label="Type 1 (tot 10 meter)" value={m.stroomType1} onChange={(v)=>update(d=>{d.materialen.stroomType1=v;})} />
                    <AudioRegel label="Type 2 (tot 20 meter)" value={m.stroomType2} onChange={(v)=>update(d=>{d.materialen.stroomType2=v;})} />
                    <AudioRegel label="Type 3 (tot 30 meter)" value={m.stroomType3} onChange={(v)=>update(d=>{d.materialen.stroomType3=v;})} />
                </UitklapVraag>


                <UitklapVraag
                    label="6. Verlengsnoeren (stekkerdozen) gebruikt"
                    kleur="bg-teal-50 border-teal-200"
                    actief={m.verlengsnoeren === true}
                    onToggle={(v)=>
                        update(draft=>{
                            draft.materialen.verlengsnoeren = v;
                        })
                    }
                >
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 pt-1">Aantal per soort</p>
                    <AudioRegel label="3-voudig, 1,5 meter" value={m.verleng15} onChange={(v)=>update(d=>{d.materialen.verleng15=v;})} />
                    <AudioRegel label="3-voudig, 3 meter" value={m.verleng3} onChange={(v)=>update(d=>{d.materialen.verleng3=v;})} />
                    <AudioRegel label="3-voudig, 5 meter" value={m.verleng5} onChange={(v)=>update(d=>{d.materialen.verleng5=v;})} />
                </UitklapVraag>


                <UitklapVraag
                    label="7. Extra seriële en/of USB speakers gebruikt"
                    kleur="bg-indigo-50 border-indigo-200"
                    actief={m.extraSpeakers === true}
                    onToggle={(v)=>
                        update(draft=>{
                            draft.materialen.extraSpeakers = v;
                        })
                    }
                >
                    <AudioRegel label="USB Speakers" value={m.usbSpeakers} onChange={(v)=>update(d=>{d.materialen.usbSpeakers=v;})} />

                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 pt-1">RS232 kabel (aantal per lengte)</p>
                    <AudioRegel label="1 meter" value={m.rs232_1m} onChange={(v)=>update(d=>{d.materialen.rs232_1m=v;})} />
                    <AudioRegel label="5 meter" value={m.rs232_5m} onChange={(v)=>update(d=>{d.materialen.rs232_5m=v;})} />
                    <AudioRegel label="10 meter" value={m.rs232_10m} onChange={(v)=>update(d=>{d.materialen.rs232_10m=v;})} />
                </UitklapVraag>


                <UitklapVraag
                    label="8. Multicast set"
                    kleur="bg-yellow-50 border-yellow-200"
                    actief={m.multicast === true}
                    onToggle={(v)=>
                        update(draft=>{
                            draft.materialen.multicast = v ? true : false;
                            if(v){
                                draft.materialen.multicastZenders = "1";
                                draft.materialen.multicastZenderItems =
                                    resizeMateriaalItems(
                                        draft.materialen.multicastZenderItems,
                                        1
                                    );
                                draft.materialen.multicastZenderSns = snsVanItems(
                                    draft.materialen.multicastZenderItems
                                );
                            }
                        })
                    }
                >
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 pt-1">
                        Zender 1 — merk, type en S/N
                    </p>
                    <MateriaalStukkenOnderAantal
                        aantal="1"
                        items={m.multicastZenderItems}
                        onChange={(items)=>update((d)=>{
                            d.materialen.multicastZenders = "1";
                            d.materialen.multicastZenderItems=items;
                            d.materialen.multicastZenderSns=snsVanItems(items);
                            d.materialen.multicastZenderSn=
                                items.find((s)=>s.sn.trim())?.sn || "";
                            const zender = items[0];
                            d.materialen.multicastOntvangerItems =
                                d.materialen.multicastOntvangerItems.map((row)=>({
                                    ...row,
                                    merk: zender?.merk || "",
                                    type: zender?.type || ""
                                }));
                        })}
                    />
                    <AudioRegel
                        label="Ontvangers"
                        value={m.multicastOntvangers}
                        onChange={(v)=>update(draft=>{
                            draft.materialen.multicastOntvangers=v;
                            const zender =
                                draft.materialen.multicastZenderItems[0];
                            draft.materialen.multicastOntvangerItems=
                                resizeMateriaalItems(
                                    draft.materialen.multicastOntvangerItems,
                                    parseAantal(v)
                                ).map((row)=>({
                                    ...row,
                                    merk: zender?.merk || "",
                                    type: zender?.type || ""
                                }));
                            draft.materialen.multicastOntvangerSns=snsVanItems(
                                draft.materialen.multicastOntvangerItems
                            );
                            draft.materialen.multicastOntvangerSn=
                                draft.materialen.multicastOntvangerSns.find((s)=>s.trim()) || "";
                        })}
                    />
                    <p className="text-xs text-slate-500">
                        Alleen S/N — merk en type zijn gelijk aan de zender.
                    </p>
                    <MateriaalStukkenOnderAantal
                        aantal={m.multicastOntvangers}
                        items={m.multicastOntvangerItems}
                        snOnly
                        onChange={(items)=>update((d)=>{
                            const zender =
                                d.materialen.multicastZenderItems[0];
                            const next = items.map((row)=>({
                                ...row,
                                merk: zender?.merk || "",
                                type: zender?.type || ""
                            }));
                            d.materialen.multicastOntvangerItems=next;
                            d.materialen.multicastOntvangerSns=snsVanItems(next);
                            d.materialen.multicastOntvangerSn=
                                next.find((s)=>s.sn.trim())?.sn || "";
                        })}
                    />
                </UitklapVraag>


                <ModuleKaart
                    titel="Opmerkingen"
                    kleur="bg-slate-50 border-slate-200"
                >
                    <textarea

                        value={m.opmerkingen}

                        onChange={(e)=>
                            update(draft=>{
                                draft.materialen.opmerkingen =
                                    e.target.value;
                            })
                        }

                        className={`w-full border rounded-xl p-3 min-h-24 ${pastelInputClassName}`}

                    />
                </ModuleKaart>

                </div>
            </div>




            {
                toonChecklist(modules) && (
            <>
            {/* ================= Checklist ================= */}

            <div>

                <Kop>Checklist *</Kop>

                <p className="text-xs text-slate-500 -mt-1 mb-2">
                    Alle checklistvragen zijn verplicht.
                </p>

                <div className="space-y-3">
                <ChecklistVraag
                    fieldId="checklist-werkend"
                    label="1. Is de installatie werkend opgeleverd?"
                    kleur="bg-sky-50 border-sky-200"
                >
                    <JaNee
                        value={c.werkendOpgeleverd}
                        jaKleur="green"
                        neeKleur="red"
                        onChange={(v)=>update(draft=>{
                            draft.checklist.werkendOpgeleverd = v;
                        })}
                    />
                    {
                        c.werkendOpgeleverd === false && (
                            <RedenVeld
                                value={c.redenWerkend}
                                onChange={(v)=>update(draft=>{
                                    draft.checklist.redenWerkend = v;
                                })}
                            />
                        )
                    }
                </ChecklistVraag>


                {/* 2. Lichtnet schakelbaar */}
                <ChecklistVraag
                    fieldId="checklist-lichtnet"
                    label="2. Is de hardware aangesloten op het lichtnet of een ander schakelstroompunt dat handmatig uit te zetten is?"
                    kleur="bg-emerald-50 border-emerald-200"
                >
                    <JaNee
                        value={c.lichtnetSchakelbaar}
                        jaKleur="red"
                        neeKleur="green"
                        onChange={(v)=>update(draft=>{
                            draft.checklist.lichtnetSchakelbaar = v;
                        })}
                    />
                    {
                        c.lichtnetSchakelbaar === true && (
                            <RedenVeld
                                value={c.redenLichtnet}
                                onChange={(v)=>update(draft=>{
                                    draft.checklist.redenLichtnet = v;
                                })}
                            />
                        )
                    }
                </ChecklistVraag>


                {/* 3. WiFi */}
                <ChecklistVraag
                    fieldId="checklist-wifi"
                    label="3. WiFi verbinding van toepassing?"
                    kleur="bg-amber-50 border-amber-200"
                >
                    <JaNee
                        value={c.wifiVanToepassing}
                        jaKleur="orange"
                        neeKleur="green"
                        onChange={(v)=>update(draft=>{
                            draft.checklist.wifiVanToepassing = v;
                        })}
                    />
                    {
                        c.wifiVanToepassing === true && (
                            <div className="
                                mt-3
                                rounded-xl
                                bg-slate-50
                                border
                                border-slate-100
                                p-3
                                space-y-2
                            ">
                                <p className="text-sm text-slate-600">
                                    Is de WiFi verbinding op moment van installatie sterk genoeg?
                                </p>
                                <Keuze
                                    value={c.wifiSterkte}
                                    options={["Ja","Matig","Slecht"]}
                                    kleuren={{
                                        "Ja":"green",
                                        "Matig":"orange",
                                        "Slecht":"red"
                                    }}
                                    onChange={(v)=>update(draft=>{
                                        draft.checklist.wifiSterkte =
                                            v as OpleverData["checklist"]["wifiSterkte"];
                                    })}
                                />
                            </div>
                        )
                    }
                </ChecklistVraag>


                {/* 4. Remote Services */}
                <ChecklistVraag
                    fieldId="checklist-remote"
                    label="4. Zijn de schermen gekoppeld aan remote services?"
                    kleur="bg-violet-50 border-violet-200"
                >
                    <JaNeeNvt
                        value={c.remoteServices}
                        onChange={(v)=>update(draft=>{
                            draft.checklist.remoteServices = v;
                            if(v !== "Ja"){
                                draft.checklist.remoteServicesVerbinding = "";
                                draft.checklist.remoteServicesWifiAdapter = null;
                            }
                            if(v !== "Nee"){
                                draft.checklist.redenRemote = "";
                            }
                        })}
                    />
                    {
                        c.remoteServices === "Ja" && (
                            <div className="
                                mt-3
                                rounded-xl
                                bg-slate-50
                                border
                                border-slate-100
                                p-3
                                space-y-3
                            ">
                                <p
                                    className="text-sm text-slate-600"
                                    data-oplever-field="checklist-remote-verbinding"
                                >
                                    Bekabeld of WiFi
                                </p>
                                <Keuze
                                    value={c.remoteServicesVerbinding}
                                    options={["Bekabeld","WiFi"]}
                                    kleuren={{
                                        "Bekabeld":"sky",
                                        "WiFi":"orange"
                                    }}
                                    onChange={(v)=>update(draft=>{
                                        draft.checklist.remoteServicesVerbinding =
                                            v as OpleverData["checklist"]["remoteServicesVerbinding"];
                                        if(v !== "WiFi"){
                                            draft.checklist.remoteServicesWifiAdapter = null;
                                        }
                                    })}
                                />
                                {
                                    c.remoteServicesVerbinding === "WiFi" && (
                                        <div
                                            className="space-y-2"
                                            data-oplever-field="checklist-remote-wifi"
                                        >
                                            <p className="text-sm text-slate-600">
                                                Heb je hiervoor een wifi-adapter geplaatst?
                                            </p>
                                            <JaNee
                                                value={c.remoteServicesWifiAdapter}
                                                jaKleur="green"
                                                neeKleur="red"
                                                onChange={(v)=>update(draft=>{
                                                    draft.checklist.remoteServicesWifiAdapter = v;
                                                })}
                                            />
                                        </div>
                                    )
                                }
                            </div>
                        )
                    }
                    {
                        c.remoteServices === "Nee" && (
                            <RedenVeld
                                value={c.redenRemote}
                                onChange={(v)=>update(draft=>{
                                    draft.checklist.redenRemote = v;
                                })}
                            />
                        )
                    }
                </ChecklistVraag>


                {/* 5. Locatie mediaplayer */}
                <ChecklistVraag
                    label="5. Wat is de locatie van de mediaplayer(s)?"
                    kleur="bg-rose-50 border-rose-200"
                >
                    <p className="text-sm text-slate-500 -mt-1">
                        Meerdere locaties mogelijk — vink aan en vul het aantal in.
                    </p>
                    <div className="space-y-2">
                        {
                            [
                                "Achter het scherm",
                                "In de patchkast",
                                "Boven het plafond",
                                "Kiosk",
                                ...NATIVE_OS_AANSTURING_OPTIES.filter((os) =>
                                    nativeOsAantallen[os] > 0
                                    || c.mediaplayerLocaties[os] !== undefined
                                ),
                                ...(
                                    c.mediaplayerLocaties["Tizen/WebOS/Android"] !== undefined
                                    && !NATIVE_OS_AANSTURING_OPTIES.some(
                                        (os) => nativeOsAantallen[os] > 0
                                    )
                                    ? ["Tizen/WebOS/Android"]
                                    : []
                                ),
                                "Anders"
                            ].map((locatie)=>{

                                const actief =
                                    c.mediaplayerLocaties[locatie] !== undefined;

                                return (
                                    <div
                                        key={locatie}
                                        className="flex items-center gap-2 min-w-0"
                                    >
                                        <button
                                            type="button"
                                            onClick={()=>update(draft=>{
                                                const huidig = { ...draft.checklist.mediaplayerLocaties };
                                                if(huidig[locatie] !== undefined){
                                                    delete huidig[locatie];
                                                } else {
                                                    huidig[locatie] = "";
                                                }
                                                draft.checklist.mediaplayerLocaties = huidig;
                                            })}
                                            className={`
                                                flex
                                                items-center
                                                gap-2
                                                px-4
                                                py-1.5
                                                rounded-full
                                                border
                                                text-sm
                                                text-left
                                                min-w-0
                                                flex-1
                                                transition
                                                ${
                                                    actief
                                                    ?
                                                    chipSelectedClassName
                                                    :
                                                    chipIdleClassName
                                                }
                                            `}
                                        >
                                            <span className="w-3 shrink-0">{actief ? "✓" : ""}</span>
                                            <span className="truncate">
                                                {aansturingWeergave(locatie)}
                                            </span>
                                        </button>

                                        {actief ? (
                                            <input
                                                inputMode="numeric"
                                                value={c.mediaplayerLocaties[locatie] ?? ""}
                                                placeholder="Aantal"
                                                onChange={(e)=>update(draft=>{
                                                    draft.checklist.mediaplayerLocaties = {
                                                        ...draft.checklist.mediaplayerLocaties,
                                                        [locatie]:e.target.value
                                                    };
                                                })}
                                                className={`w-20 shrink-0 border border-black/10 rounded-lg p-1.5 text-sm ${pastelInputClassName}`}
                                            />
                                        ) : null}
                                    </div>
                                );

                            })
                        }
                    </div>
                </ChecklistVraag>


                {/* 6. Afvalverwijdering */}
                <ChecklistVraag
                    fieldId="checklist-afval"
                    label="6. Afvalverwijdering?"
                    kleur="bg-teal-50 border-teal-200"
                >
                    <JaNee
                        value={c.afvalverwijdering}
                        jaKleur="red"
                        neeKleur="green"
                        onChange={(v)=>update(draft=>{
                            draft.checklist.afvalverwijdering = v;
                            if(v === false){
                                draft.installatie.extra = emptyExtra();
                            }
                        })}
                    />
                    {
                        c.afvalverwijdering === true && (
                            <ExtraDienstenKeuzes
                                extra={i.extra}
                                onChange={(next)=>update(draft=>{
                                    draft.installatie.extra = next;
                                })}
                            />
                        )
                    }
                </ChecklistVraag>

                </div>

            </div>
            </>
                )
            }

            </>
            )}


            {!isPlusIntakeWerkbon(modules) && (
            <>
            {/* ================= Afronding / oplevering ================= */}

            <div>

                <Kop>Afronding</Kop>

                <div className="space-y-4">

                    <div
                        data-oplever-field="afronding-gereed"
                        className="
                        rounded-xl
                        border
                        border-gray-200
                        p-4
                        bg-gray-50
                    ">

                        <span className="text-sm font-medium text-gray-700 mb-2 block">
                            Werkzaamheden gereed?
                        </span>

                        <div className="flex flex-col sm:flex-row gap-3">

                            <button
                                type="button"
                                onClick={()=>update(draft=>{
                                    draft.afronding.werkzaamhedenGereed = "gereed";
                                })}
                                className={
                                    "flex-1 rounded-xl py-3 px-3 font-bold border-2 transition "
                                    +
                                    (
                                        data.afronding.werkzaamhedenGereed === "gereed"
                                        ?
                                        "bg-green-600 text-white border-green-600"
                                        :
                                        "bg-white text-green-700 border-green-300"
                                    )
                                }
                            >
                                ✓ Gereed
                            </button>

                            <button
                                type="button"
                                onClick={()=>update(draft=>{
                                    draft.afronding.werkzaamhedenGereed = "niet_gereed";
                                })}
                                className={
                                    "flex-1 rounded-xl py-3 px-3 font-bold border-2 transition "
                                    +
                                    (
                                        data.afronding.werkzaamhedenGereed === "niet_gereed"
                                        ?
                                        "bg-red-600 text-white border-red-600"
                                        :
                                        "bg-white text-red-700 border-red-300"
                                    )
                                }
                            >
                                ✕ Niet gereed
                            </button>

                        </div>


                        {
                            data.afronding.werkzaamhedenGereed === "niet_gereed" && (

                                <label
                                    className="block mt-4"
                                    data-oplever-field="afronding-niet-gereed"
                                >

                                    <span className="text-sm font-medium text-gray-700 mb-1 block">
                                        Omschrijving — wat moet er nog gebeuren en welke materialen zijn nodig?
                                    </span>

                                    <textarea
                                        rows={4}
                                        value={data.afronding.nietGereedOmschrijving}
                                        onChange={(e)=>update(draft=>{
                                            draft.afronding.nietGereedOmschrijving = e.target.value;
                                        })}
                                        placeholder="Bijv. nog 1 scherm ophangen, ontbrekende muurbeugel bestellen, retour voor nieuwe afspraak"
                                        className="
                                            w-full
                                            border
                                            rounded-xl
                                            p-3
                                        "
                                    />

                                    <span className="block text-xs text-gray-500 mt-1">
                                        Bij het afronden gaat er automatisch een melding naar kantoor
                                        (dashboard + e-mail naar projects@mdb-networks.nl) om de klus
                                        opnieuw in te plannen en materiaal te bestellen.
                                    </span>

                                </label>

                            )
                        }

                    </div>


                    <div className="
                        rounded-xl
                        border
                        border-gray-200
                        p-4
                        bg-gray-50
                        space-y-3
                    ">

                        <span className="text-sm font-medium text-gray-700 block">
                            Meerwerk gehad?
                        </span>

                        <JaNee
                            value={data.afronding.meerwerkGehad}
                            onChange={(v)=>update(draft=>{
                                draft.afronding.meerwerkGehad = v;
                                if(v !== true){
                                    draft.afronding.meerwerkUren = "";
                                    draft.afronding.meerwerkOpmerkingen = "";
                                }
                            })}
                        />

                        {
                            data.afronding.meerwerkGehad === true && (
                                <>
                                    <Veld
                                        label="Aantal uren meerwerk"
                                        value={data.afronding.meerwerkUren}
                                        onChange={(v)=>update(draft=>{
                                            draft.afronding.meerwerkUren = v;
                                        })}
                                    />
                                    <label className="block">
                                        <span className="text-sm font-medium text-gray-700 mb-1 block">
                                            Opmerkingen meerwerk
                                        </span>
                                        <textarea
                                            rows={3}
                                            value={data.afronding.meerwerkOpmerkingen}
                                            onChange={(e)=>update(draft=>{
                                                draft.afronding.meerwerkOpmerkingen = e.target.value;
                                            })}
                                            className={`w-full border rounded-xl p-3 ${pastelInputClassName}`}
                                        />
                                    </label>
                                </>
                            )
                        }

                    </div>


                    {
                        heeftGroep(modules, "mediaplayers") && (
                    <label className="block">

                        <span className="text-sm font-medium text-gray-700 mb-1 block">
                            Netwerkverbinding mediaspelers gecontroleerd door
                        </span>

                        <input
                            value={data.afronding.netwerkGecontroleerdDoor}
                            placeholder="Naam"
                            onChange={(e)=>update(draft=>{
                                draft.afronding.netwerkGecontroleerdDoor = e.target.value;
                            })}
                            className="w-full border rounded-xl p-3"
                        />

                    </label>
                        )
                    }

                </div>

            </div>


            {beforeHandtekening}


            {/* ================= Handtekening voor akkoord ================= */}

            <div>

                <Kop>Handtekening voor akkoord</Kop>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">

                    <label className="block">

                        <span className="text-sm font-medium text-gray-700 mb-1 block">
                            Naam contactpersoon
                        </span>

                        <input
                            value={data.afronding.contactpersoon}
                            placeholder="Naam contactpersoon"
                            onChange={(e)=>update(draft=>{
                                draft.afronding.contactpersoon = e.target.value;
                            })}
                            className="w-full border rounded-xl p-3"
                        />

                    </label>


                    <div className="block">

                        <span className="text-sm font-medium text-gray-700 mb-1 block">
                            Handtekening voor akkoord
                        </span>

                        <HandtekeningVak
                            value={data.afronding.handtekening}
                            onChange={(dataUrl)=>update(draft=>{
                                draft.afronding.handtekening = dataUrl;
                            })}
                        />

                    </div>

                </div>

            </div>


            {afterHandtekening}

            </>
            )}

            {
                !embedded && message && (

                    <p className={
                        message.includes("mislukt")
                        ?
                        "text-red-600"
                        :
                        "text-green-600"
                    }>

                        {message}

                    </p>

                )
            }


            {
                !embedded && (

                    <button

                        onClick={save}

                        disabled={saving}

                        className="
                            bg-black
                            text-white
                            rounded-xl
                            px-5
                            py-3
                            disabled:opacity-50
                        "

                    >

                        {
                            saving
                            ?
                            "Bezig..."
                            :
                            "Opleverformulier opslaan"
                        }

                    </button>

                )
            }


        </section>

    );

}
