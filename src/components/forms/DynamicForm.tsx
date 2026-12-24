"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";

import {
    FormDefinition,
    FormField,
    fieldIsVisible,
    isOptionalHoursOrTimeField
} from "@/constants/formDefinitions";
import {
    SpecFieldLabel,
    specInputClassName,
} from "@/components/ui/SpecLayout";
import VacationBalanceBar from "@/components/forms/VacationBalanceBar";
import { fileViewSrc } from "@/lib/attachments/fileViewSrc";
import { verlofSubtitle } from "@/lib/forms/formDisplay";
import {
    isVakantiedagen,
    leaveDaysFromData,
    vacationDaysForRequest,
    yearFromDateKey,
    type VacationBalance,
} from "@/lib/reports/vacation";

type VacationRequestRow = {
    id: string;
    status: string;
    from: string;
    to: string;
    type: string;
    reden: string;
    omvang: string;
    dagdeel?: string;
    year: number;
};

function statusChipClass(status: string): string {
    if (status === "geaccepteerd") {
        return "bg-green-100 text-green-700";
    }
    if (status === "afgewezen") {
        return "bg-red-100 text-red-700";
    }
    return "bg-amber-100 text-amber-700";
}



export type FormValues =
    Record<string,string>;



interface Props {

    definition:FormDefinition;

    onSubmit:(values:FormValues)=>Promise<void>;

    saving:boolean;

}



// ---------- handtekeningveld ----------

function SignatureField({

    value,

    onChange

}:{

    value:string;

    onChange:(value:string)=>void;

}){


    const canvasRef =
        useRef<HTMLCanvasElement | null>(null);


    const drawing =
        useRef(false);




    function position(
        event:React.PointerEvent
    ){

        const canvas =
            canvasRef.current!;

        const rect =
            canvas.getBoundingClientRect();

        return {
            x:
                (event.clientX - rect.left) *
                (canvas.width / rect.width),
            y:
                (event.clientY - rect.top) *
                (canvas.height / rect.height)
        };

    }


    function start(
        event:React.PointerEvent
    ){

        drawing.current = true;

        const context =
            canvasRef.current!.getContext("2d")!;

        const { x,y } =
            position(event);

        context.beginPath();

        context.moveTo(x,y);

    }


    function move(
        event:React.PointerEvent
    ){

        if(!drawing.current){
            return;
        }

        const context =
            canvasRef.current!.getContext("2d")!;

        const { x,y } =
            position(event);

        context.lineWidth = 2;

        context.lineCap = "round";

        context.lineTo(x,y);

        context.stroke();

    }


    function end(){

        if(!drawing.current){
            return;
        }

        drawing.current = false;

        onChange(
            canvasRef.current!.toDataURL("image/png")
        );

    }


    function clear(){

        const canvas =
            canvasRef.current!;

        canvas
        .getContext("2d")!
        .clearRect(0,0,canvas.width,canvas.height);

        onChange("");

    }




    return (

        <div>

            <canvas

                ref={canvasRef}

                width={500}

                height={180}

                onPointerDown={start}

                onPointerMove={move}

                onPointerUp={end}

                onPointerLeave={end}

                className="
                    w-full
                    max-w-md
                    border
                    rounded-xl
                    bg-white
                    touch-none
                "

            />

            <div className="
                flex
                gap-3
                mt-1
                items-center
            ">

                <button

                    type="button"

                    onClick={clear}

                    className="
                        text-sm
                        text-gray-500
                        underline
                    "

                >

                    Wissen

                </button>

                {
                    value && (

                        <span className="
                            text-sm
                            text-green-600
                        ">

                            ✓ Handtekening gezet

                        </span>

                    )
                }

            </div>

        </div>

    );

}



// ---------- fotoveld ----------

function PhotoField({

    value,

    onChange

}:{

    value:string;

    onChange:(value:string)=>void;

}){


    const [uploading,setUploading] =
        useState(false);


    const [error,setError] =
        useState("");


    const photoRef =
        useRef<HTMLInputElement | null>(null);




    async function upload(
        file:File
    ){

        setUploading(true);

        setError("");


        try {


            const body =
                new FormData();

            body.append("file",file);


            const response =
                await fetch(
                    "/api/upload",
                    {
                        method:"POST",
                        body
                    }
                );


            const data =
                await response.json();


            if(
                response.ok &&
                data.url
            ){

                onChange(data.url);

            } else {

                setError(
                    data?.error
                    ?
                    `Upload mislukt: ${data.error}`
                    :
                    "Upload mislukt"
                );

            }


        } catch(err){

            setError(
                "Upload mislukt (netwerk of server)."
            );
            console.error("Foto-upload fout:", err);

        } finally {

            setUploading(false);

        }


    }




    return (

        <div className="space-y-2">

            {
                value && (

                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img

                        src={fileViewSrc(value)}

                        alt="Foto"

                        className="
                            w-full max-w-2xl max-h-[32rem]
                            object-contain
                            rounded-xl
                            border
                        "

                    />

                )
            }

            <input

                ref={photoRef}

                type="file"

                accept="image/*"

                onChange={(e)=>{

                    const file =
                        e.target.files?.[0];

                    if(file){
                        upload(file);
                    }

                    e.target.value = "";

                }}

                className="hidden"

            />


            <button

                type="button"

                onClick={()=>photoRef.current?.click()}

                className="
                    w-full
                    rounded-xl
                    border border-dashed border-gray-300
                    bg-white
                    px-4
                    py-3
                    text-sm
                    font-medium
                    text-gray-700
                    hover:bg-gray-50
                    hover:border-[#0066FF]/40
                    transition
                "

            >

                📷 {value ? "Foto vervangen" : "Foto toevoegen"}

            </button>

            {
                uploading && (

                    <p className="
                        text-sm
                        text-gray-500
                    ">

                        Bezig met uploaden...

                    </p>

                )
            }

            {
                error && (

                    <p className="
                        text-sm
                        text-red-600
                    ">

                        {error}

                    </p>

                )
            }

        </div>

    );

}



// ---------- het formulier ----------

export default function DynamicForm({

    definition,

    onSubmit,

    saving

}:Props){


    const { data:session } =
        useSession();

    const monteurNaam =
        session?.user?.name ?? "";

    const [vacation, setVacation] =
        useState<VacationBalance | null>(null);
    const [requests, setRequests] =
        useState<VacationRequestRow[]>([]);
    const [pdfBusyYear, setPdfBusyYear] =
        useState<number | null>(null);

    const archiveYears = useMemo(() => {
        const current = new Date().getFullYear();
        const years: number[] = [];
        for (let year = current; year >= 2026; year -= 1) {
            years.push(year);
            if (years.length >= 5) {
                break;
            }
        }
        return years;
    }, []);

    const requestsByYear = useMemo(() => {
        const map = new Map<number, VacationRequestRow[]>();
        for (const row of requests) {
            const list = map.get(row.year) ?? [];
            list.push(row);
            map.set(row.year, list);
        }
        return map;
    }, [requests]);


    const [values,setValues] =
        useState<FormValues>(()=>{

            const start:FormValues = {};

            // Datum/tijd-velden standaard vullen met nu (lokale tijd),
            // in het formaat dat datetime-local verwacht: YYYY-MM-DDTHH:mm
            const now = new Date();
            const pad = (n:number)=> String(n).padStart(2,"0");
            const lokaleDatum =
                `${now.getFullYear()}-${pad(now.getMonth()+1)}-${pad(now.getDate())}`;

            const lokaalNu =
                `${lokaleDatum}T${pad(now.getHours())}:${pad(now.getMinutes())}`;

            for(const field of definition.fields){

                // Datum/tijd-velden standaard op nu.
                if(field.type === "datetime"){
                    start[field.id] = lokaalNu;
                }

                // Datumvelden met defaultToday standaard op vandaag.
                if(field.type === "date" && field.defaultToday){
                    start[field.id] = lokaleDatum;
                }

                if(field.defaultValue){
                    start[field.id] = field.defaultValue;
                }

            }

            return start;

        });

    const vacationYear = yearFromDateKey(values.eersteDag);

    useEffect(() => {
        if (definition.type !== "verlof") {
            return;
        }

        let cancelled = false;

        async function loadVacation() {
            const response = await fetch(
                `/api/forms/vacation?year=${vacationYear}`
            );
            if (!response.ok || cancelled) {
                return;
            }
            const data = await response.json();
            if (!cancelled) {
                setVacation(data);
                setRequests(
                    Array.isArray(data.requests) ? data.requests : []
                );
            }
        }

        loadVacation();

        return () => {
            cancelled = true;
        };
    }, [definition.type, vacationYear]);

    const thisRequestDays = useMemo(() => {
        if (definition.type !== "verlof") {
            return undefined;
        }
        if (!isVakantiedagen(values.typeVerlof)) {
            return undefined;
        }
        const range = leaveDaysFromData({
            eersteDag: values.eersteDag,
            laatsteDag: values.laatsteDag,
        });
        if (!range) {
            return 0;
        }
        return vacationDaysForRequest(
            range.from,
            range.to,
            vacationYear,
            values.omvang
        );
    }, [
        definition.type,
        values.typeVerlof,
        values.eersteDag,
        values.laatsteDag,
        values.omvang,
        vacationYear,
    ]);


    const [error,setError] =
        useState("");




    function set(
        id:string,
        value:string
    ){

        setValues(previous=>({
            ...previous,
            [id]:value
        }));

        setError("");

    }




    async function downloadVacationPdf(year: number) {
        setPdfBusyYear(year);
        try {
            const response = await fetch(
                `/api/forms/vacation/pdf?year=${year}`
            );
            if (!response.ok) {
                alert("Overzicht downloaden mislukt");
                return;
            }
            const blob = await response.blob();
            const url = URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.href = url;
            link.download = `vakantieoverzicht-${year}.pdf`;
            document.body.appendChild(link);
            link.click();
            link.remove();
            URL.revokeObjectURL(url);
        } finally {
            setPdfBusyYear(null);
        }
    }

    async function submit(){


        for(const field of definition.fields){

            if(!fieldIsVisible(field, values)){
                continue;
            }

            if(
                field.required &&
                !isOptionalHoursOrTimeField(field) &&
                !values[field.id]
            ){

                setError(
                    `Vul "${field.label}" in`
                );

                window.scrollTo({
                    top:0,
                    behavior:"smooth"
                });

                return;

            }


        }


        // Monteur-velden vullen met de naam van de ingelogde gebruiker,
        // zodat die wordt meegestuurd bij het opslaan.
        const teVersturen = { ...values };
        for(const field of definition.fields){
            if(field.type === "monteur"){
                teVersturen[field.id] = monteurNaam;
            }
        }

        for (const id of ["totaalUren", "vanTijd", "totTijd"] as const) {
            delete teVersturen[id];
        }
        if (!teVersturen.omvang) {
            teVersturen.omvang = "Hele dag";
        }
        if (!teVersturen.omvang.toLowerCase().startsWith("halve")) {
            delete teVersturen.dagdeel;
        }

        await onSubmit(teVersturen);


    }




    function renderField(
        field:FormField
    ){


        const value =
            values[field.id] ?? "";


        switch(field.type){


            case "monteur":

                return (

                    <div className="block space-y-1">

                        <SpecFieldLabel>
                            {field.label}
                        </SpecFieldLabel>

                        <p className={`${specInputClassName} bg-gray-50`}>
                            {monteurNaam || "—"}
                        </p>

                    </div>

                );


            case "datetime":

                return (

                    <label className="block min-w-0 w-full overflow-hidden space-y-1">

                        <SpecFieldLabel>
                            {field.label}
                            {field.required ? " *" : ""}
                        </SpecFieldLabel>

                        <input

                            type="datetime-local"

                            value={value}

                            onChange={(e)=>
                                set(field.id,e.target.value)
                            }

                            className={specInputClassName}

                        />

                    </label>

                );


            case "kop":

                return (

                    <h3 className="
                        bg-gray-100
                        font-bold
                        text-sm
                        rounded-lg
                        px-3
                        py-2
                        mt-2
                    ">

                        {field.label}

                    </h3>

                );


            case "text":
            case "number":

                return (

                    <label className="block space-y-1">

                        <SpecFieldLabel>
                            {field.label}
                            {field.required ? " *" : ""}
                        </SpecFieldLabel>

                        <input

                            type={field.type === "number" ? "number" : "text"}

                            inputMode={field.type === "number" ? "decimal" : undefined}

                            step={field.type === "number" ? "0.25" : undefined}

                            min={field.type === "number" ? "0" : undefined}

                            value={value}

                            onChange={(e)=>
                                set(field.id,e.target.value)
                            }

                            className={specInputClassName}

                        />

                    </label>

                );


            case "textarea":

                return (

                    <label className="block space-y-1">

                        <SpecFieldLabel>
                            {field.label}
                        </SpecFieldLabel>

                        <textarea

                            value={value}

                            onChange={(e)=>
                                set(field.id,e.target.value)
                            }

                            className={`${specInputClassName} min-h-20`}

                        />

                    </label>

                );


            case "date":
            case "time":

                return (

                    <label className="block min-w-0 w-full overflow-hidden space-y-1">

                        <SpecFieldLabel>
                            {field.label}
                            {field.required ? " *" : ""}
                        </SpecFieldLabel>

                        <input

                            type={field.type === "time" ? "time" : "date"}

                            value={value}

                            onChange={(e)=>
                                set(field.id,e.target.value)
                            }

                            className={specInputClassName}

                        />

                    </label>

                );


            case "money":

                return (

                    <label className="block space-y-1">

                        <SpecFieldLabel>
                            {field.label}
                            {field.required ? " *" : ""}
                        </SpecFieldLabel>

                        <div className="
                            flex
                            items-center
                            gap-2
                        ">

                            <span className="text-sm text-gray-600">€</span>

                            <input

                                inputMode="decimal"

                                value={value}

                                onChange={(e)=>
                                    set(field.id,e.target.value)
                                }

                                className={`${specInputClassName} w-40`}

                            />

                        </div>

                    </label>

                );


            case "janee": {

                const options =
                    field.nvt
                    ?
                    ["Ja","Nee","n.v.t."]
                    :
                    ["Ja","Nee"];

                return (

                    <div className="space-y-2">

                        <SpecFieldLabel>
                            {field.label}
                        </SpecFieldLabel>

                        <div className="
                            flex
                            gap-2
                        ">

                            {
                                options.map(option=>(

                                    <button

                                        key={option}

                                        type="button"

                                        onClick={()=>
                                            set(field.id,option)
                                        }

                                        className={`
                                            px-4
                                            py-2
                                            rounded-lg
                                            border
                                            text-sm
                                            font-medium
                                            transition
                                            ${
                                                value === option
                                                ?
                                                option === "Ja"
                                                ?
                                                "bg-emerald-600 border-emerald-600 text-white"
                                                :
                                                option === "Nee"
                                                ?
                                                "bg-[#0066FF] border-[#0066FF] text-white"
                                                :
                                                "bg-gray-500 border-gray-500 text-white"
                                                :
                                                "bg-white text-gray-700 border-gray-200 hover:bg-gray-50"
                                            }
                                        `}

                                    >

                                        {option}

                                    </button>

                                ))
                            }

                        </div>

                    </div>

                );

            }


            case "keuze":

                return (

                    <div className="space-y-2">

                        <SpecFieldLabel>
                            {field.label}
                            {field.required ? " *" : ""}
                        </SpecFieldLabel>

                        <div className="
                            flex
                            flex-col
                            sm:flex-row
                            sm:flex-wrap
                            gap-2
                        ">

                            {
                                (field.options ?? []).map((option)=>{

                                    const gekozen =
                                        value === option;

                                    return (

                                    <button

                                        key={option}

                                        type="button"

                                        onClick={()=>
                                            set(field.id,option)
                                        }

                                        className={`
                                            px-3
                                            py-2
                                            rounded-lg
                                            border
                                            text-sm
                                            text-left
                                            transition
                                            ${
                                                gekozen
                                                ?
                                                "bg-[#0066FF] border-[#0066FF] text-white font-medium"
                                                :
                                                "bg-white border-gray-200 text-gray-700 hover:bg-gray-50"
                                            }
                                        `}

                                    >

                                        {option}

                                    </button>

                                    );

                                })
                            }

                        </div>

                    </div>

                );


            case "foto":

                return (

                    <div className="space-y-1.5">

                        <SpecFieldLabel>
                            📷 {field.label}
                            {field.required ? " *" : ""}
                        </SpecFieldLabel>

                        <PhotoField

                            value={value}

                            onChange={(v)=>
                                set(field.id,v)
                            }

                        />

                    </div>

                );


            case "handtekening":

                return (

                    <div className="space-y-1.5">

                        <SpecFieldLabel>
                            ✍️ {field.label}
                            {field.required ? " *" : ""}
                        </SpecFieldLabel>

                        <SignatureField

                            value={value}

                            onChange={(v)=>
                                set(field.id,v)
                            }

                        />

                    </div>

                );


        }

    }




    return (

        <div className="space-y-4">


            {
                error && (

                    <p className="
                        bg-red-50
                        border
                        border-red-200
                        text-red-700
                        rounded-xl
                        p-3
                        text-sm
                    ">

                        {error}

                    </p>

                )
            }

            {definition.type === "verlof" ? (
                <div className="rounded-xl border border-gray-200 bg-gray-50 p-4 space-y-3">
                    {vacation ? (
                        <VacationBalanceBar
                            balance={vacation}
                            thisRequestDays={thisRequestDays}
                            showThisRequestPending={
                                isVakantiedagen(values.typeVerlof)
                            }
                        />
                    ) : (
                        <p className="text-sm text-gray-500">
                            Vakantiedagen laden...
                        </p>
                    )}
                    <button
                        type="button"
                        onClick={() => downloadVacationPdf(vacationYear)}
                        disabled={pdfBusyYear !== null}
                        className="
                            w-full rounded-xl border border-gray-300
                            bg-white px-4 py-2.5 text-sm font-semibold
                            text-gray-800 hover:bg-gray-50
                            disabled:opacity-50
                        "
                    >
                        {pdfBusyYear === vacationYear
                            ? "Overzicht maken..."
                            : "Overzicht PDF (12 maanden)"}
                    </button>
                </div>
            ) : null}


            {
                definition.fields.filter((field)=>
                    fieldIsVisible(field, values)
                ).map((field)=>(

                    <div key={field.id}>

                        {renderField(field)}

                    </div>

                ))
            }


            <button

                onClick={submit}

                disabled={saving}

                className="
                    w-full
                    bg-[#d6007e]
                    text-white
                    rounded-xl
                    px-5
                    py-3.5
                    text-sm
                    font-bold
                    hover:bg-[#b8006a]
                    disabled:opacity-50
                    transition
                "

            >

                {
                    saving
                    ?
                    "Bezig met opslaan..."
                    :
                    `✓ ${definition.label} indienen`
                }

            </button>

            {definition.type === "verlof" ? (
                <div className="rounded-xl border border-gray-200 bg-gray-50 p-4 space-y-3">
                    <h2 className="text-sm font-semibold text-gray-900">
                        Archief vakantieoverzichten
                    </h2>
                    {archiveYears.map((year) => {
                        const yearRequests = requestsByYear.get(year) ?? [];
                        return (
                            <div
                                key={year}
                                className="rounded-lg border border-gray-200 bg-white p-3 space-y-2"
                            >
                                <div className="flex items-center justify-between gap-3">
                                    <span className="text-sm font-semibold text-gray-800">
                                        {year}
                                    </span>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            downloadVacationPdf(year)
                                        }
                                        disabled={pdfBusyYear !== null}
                                        className="
                                            shrink-0 rounded-lg border border-gray-300
                                            bg-white px-3 py-1.5 text-xs font-semibold
                                            text-gray-800 hover:bg-gray-50
                                            disabled:opacity-50
                                        "
                                    >
                                        {pdfBusyYear === year
                                            ? "PDF maken..."
                                            : "12 maanden PDF"}
                                    </button>
                                </div>
                                {yearRequests.length === 0 ? (
                                    <p className="text-xs text-gray-500">
                                        Geen aanvragen in dit jaar.
                                    </p>
                                ) : (
                                    <ul className="divide-y divide-gray-100">
                                        {yearRequests.map((row) => (
                                            <li key={row.id} className="py-2">
                                                <Link
                                                    href={`/forms/${row.id}`}
                                                    className="block hover:bg-gray-50 rounded-md px-1 -mx-1"
                                                >
                                                    <p className="text-sm text-gray-900">
                                                        {verlofSubtitle({
                                                            typeVerlof:
                                                                row.type,
                                                            reden: row.reden,
                                                            omvang: row.omvang,
                                                            dagdeel: row.dagdeel,
                                                            eersteDag: row.from,
                                                            laatsteDag: row.to,
                                                        })}
                                                    </p>
                                                    <span
                                                        className={`
                                                            mt-1 inline-block rounded-full
                                                            px-2 py-0.5 text-xs
                                                            ${statusChipClass(row.status)}
                                                        `}
                                                    >
                                                        {row.status}
                                                    </span>
                                                </Link>
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </div>
                        );
                    })}
                </div>
            ) : null}


        </div>

    );

}
