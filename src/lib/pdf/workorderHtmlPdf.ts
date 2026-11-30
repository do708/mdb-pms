import { launchBrowserForPdf } from "@/lib/pdf/launchBrowserForPdf";
import { generateOpleverPdf } from "@/lib/pdf/opleverPdf";
import { mdbLogoDataUrl } from "@/lib/pdf/mdbBrand";


import {
    ExtraKosten,
    MateriaalStuk,
    OpleverData,
    SchermBlok,
    mergeOpleverData,
    parseAantal,
    resizeMateriaalItems,
    resizeMediaplayerItems,
    type AudioTypeBlok,
} from "@/types/oplever";
import {
    summarizeVoorziening,
    werkzaamheidLabel,
    beugelLabel,
    schermHeeftGegevens,
    splitMerkType,
} from "@/types/installatieRuimtes";
import {
    OPLEVER_WERKZAAMHEDEN,
    installatieStatusVanWerkzaamheid,
    isOpleverWerkzaamheid,
    vakTitel,
    werkzaamheidVanActie,
} from "@/lib/workorders/opleverModules";
import {
    EVALUE8_SECTIES,
    EVALUE8_SPARE_TYPES,
} from "@/lib/workorders/evalue8Formulier";
import {
    aantalPanelenVanConfiguratie,
    panelenUitVelden,
    syncVideowallPanelen,
} from "@/lib/workorders/videowallPanelen";
import {
    alleVideowallItems,
    videowallItemsVoorType,
} from "@/lib/aanvraag/videowallItems";
import {
    aansturingWeergave,
    bevestigingDetailWeergave,
    bevestigingSoortWeergave,
} from "@/lib/aanvraag/installatieTypes";



// ---------- formatters (nl-NL) ----------

function formatDate(
    date:Date | null | undefined
):string {

    if(!date) return "—";

    return date.toLocaleDateString("nl-NL",{
        day:"2-digit",
        month:"2-digit",
        year:"numeric"
    });

}


function formatDateTime(
    date:Date | null | undefined
):string {

    if(!date) return "—";

    return `${formatDate(date)} ${date.toLocaleTimeString("nl-NL",{
        hour:"2-digit",
        minute:"2-digit"
    })}`;

}


function formatNumber(
    value:number | null | undefined,
    decimals = 0
):string {

    if(
        value === null ||
        value === undefined
    ){
        return "—";
    }

    return new Intl.NumberFormat("nl-NL",{
        minimumFractionDigits:decimals,
        maximumFractionDigits:decimals
    }).format(value);

}


function esc(
    value:string | null | undefined
):string {

    return (value ?? "")
        .replace(/&/g,"&amp;")
        .replace(/</g,"&lt;")
        .replace(/>/g,"&gt;")
        .replace(/"/g,"&quot;");

}


function safeAssetUrl(
    value:string | null | undefined
):string {
    const url = (value || "").trim();
    if(!url){
        return "";
    }
    if(url.startsWith("/")){
        return url;
    }
    if(/^https?:\/\//i.test(url)){
        return url;
    }
    if(/^data:image\/(?:png|jpe?g|webp|gif|svg\+xml);base64,/i.test(url)){
        return url;
    }
    return "";
}


function resolveAssetUrl(
    value:string | null | undefined,
    appUrl:string
):string {
    const safe = safeAssetUrl(value);
    if(!safe || !safe.startsWith("/")){
        return safe;
    }
    try {
        return new URL(safe, appUrl).toString();
    } catch {
        return "";
    }
}


function uniqueNames(
    ...values:(string | null | undefined)[]
):string[] {

    const seen = new Set<string>();
    const names:string[] = [];

    for(const value of values){
        const name = (value || "").trim();
        if(!name){
            continue;
        }
        const key = name.toLowerCase();
        if(seen.has(key)){
            continue;
        }
        seen.add(key);
        names.push(name);
    }

    return names;

}


function extraDienstRegel(
    aan:boolean | undefined,
    label:string,
    aantal:string | undefined
):string {

    if(!aan){
        return "";
    }

    const n = (aantal || "").trim();

    return n ? `${label} (${n})` : label;

}


function formatMateriaalStukken(
    amount:string,
    items:MateriaalStuk[] | undefined,
    sns:unknown
):string {

    const snArr = Array.isArray(sns)
        ? sns.map((s)=>typeof s === "string" ? s : "")
        : [];

    const rows =
        Array.isArray(items) && items.length > 0
        ? items
        : snArr.map((sn)=>({ merk:"", type:"", sn }));

    const details = rows
        .map((row, i)=>{
            const sn = (row.sn || snArr[i] || "").trim();
            return [
                row.merk?.trim(),
                row.type?.trim(),
                sn ? `S/N ${i + 1}: ${sn}` : ""
            ].filter(Boolean).join(" · ");
        })
        .filter(Boolean);

    return details.length ? `${amount} (${details.join("; ")})` : amount;

}

function materiaalStukTabelrijen(
    onderdeel:string,
    aantal:string,
    items:MateriaalStuk[] | undefined
):(string)[][] {
    if(!(aantal || "").trim() && !(items && items.some((row)=>row.merk || row.type || row.sn))){
        return [];
    }
    const n = Math.max(parseAantal(aantal), items?.length ?? 0, 1);
    const rows = resizeMateriaalItems(items, n);
    return rows.map((row, i)=>[
        i === 0 ? onderdeel : "",
        i === 0 ? (aantal || String(n)) : "",
        row.merk,
        row.type,
        row.sn,
    ]);
}

function audioMontageTabel(blok:AudioTypeBlok):string {
    const rows:(string)[][] = [
        ...materiaalStukTabelrijen("Audiospeler", blok.speler, blok.spelerItems),
        ...materiaalStukTabelrijen("Versterker", blok.versterker, blok.versterkerItems),
        ...materiaalStukTabelrijen("Volumeregelaar", blok.volumeregelaar, blok.volumeregelaarItems),
    ];
    if((blok.speakers || "").trim()){
        rows.push(["Speakers", blok.speakers, "", "", ""]);
    }
    if((blok.speakersWand || "").trim()){
        rows.push(["Aantal wand", blok.speakersWand, "", "", ""]);
    }
    if((blok.speakersPlafond || "").trim()){
        rows.push(["Aantal plafond", blok.speakersPlafond, "", "", ""]);
    }
    if((blok.speakersSubwoofers || "").trim()){
        rows.push(["Aantal subwoofers", blok.speakersSubwoofers, "", "", ""]);
    }
    if(blok.speakerKabelZelf === true){
        rows.push([
            "Speakerkabel (zelf getrokken)",
            blok.speakerKabelMeter ? `${blok.speakerKabelMeter} m` : "Ja",
            "",
            "",
            "",
        ]);
    } else if(blok.speakerKabelZelf === false){
        rows.push(["Speakerkabel (zelf getrokken)", "Nee", "", "", ""]);
    }

    return dataTable(
        ["Onderdeel","Aantal","Merk","Type","S/N"],
        rows,
        "data-table",
        ["24%","12%","20%","22%","22%"]
    );
}




export interface WorkorderHtmlPdfInput {

    number:string;

    title:string;

    status:string;

    description:string | null;

    plannedDate:Date | null;

    workDate:Date | null;

    createdAt:Date;

    projectName:string;

    customerOrderNumber?:string | null;

    customer:{
        name:string;
        address:string | null;
        phone:string | null;
        email:string | null;
    };

    engineerName:string | null;

    extraEngineerNames?:string[];

    hours:{
        date:Date | null;
        hours:number;
        travelTime:number;
        kilometers:number;
        hotel:boolean;
    }[];

    hardware:{
        name:string;
        brand:string | null;
        model:string | null;
        serialNumber:string | null;
        quantity:number;
        location:string | null;
        status:string;
    }[];

    photos:{ url:string; caption:string | null }[];

    signatureUrl:string | null;

    signedBy:string | null;

    signedAt?:Date | null;

    formData:unknown;

    // Per-opdrachtgever schema (voor de labels van de extra velden)
    customerSchema?:unknown;

}




// ---------- oplever-bouwstenen ----------

function chipSvg(
    label:string,
    kind:"yes" | "no" | "warn" | "empty"
):string {

    const fill =
        kind === "yes"
        ? "#d1fae5"
        : kind === "no"
        ? "#fee2e2"
        : kind === "warn"
        ? "#ffedd5"
        : "#e2e8f0";
    const color =
        kind === "yes"
        ? "#047857"
        : kind === "no"
        ? "#b91c1c"
        : kind === "warn"
        ? "#c2410c"
        : "#475569";

    return `<span class="chip" style="background:${fill};color:${color};border-color:${fill}">${esc(label)}</span>`;

}


function pill(
    value:boolean | null,
    tone:{
        ja?:"yes" | "no" | "warn" | "empty";
        nee?:"yes" | "no" | "warn" | "empty";
    } = {}
):string {

    if(value === true){
        return chipSvg("Ja", tone.ja ?? "yes");
    }

    if(value === false){
        return chipSvg("Nee", tone.nee ?? "no");
    }

    return chipSvg("—","empty");

}


function choicePill(
    value:string
):string {

    if(!value){
        return chipSvg("—","empty");
    }

    if(value === "n.v.t."){
        return chipSvg(value, "empty");
    }

    if(value === "Matig"){
        return chipSvg(value, "warn");
    }

    const negative =
        value === "Nee" ||
        value === "Slecht";

    return chipSvg(value, negative ? "no" : "yes");

}


function row(
    label:string,
    answer:string
):string {

    return `<tr>
        <td class="q">${esc(label)}</td>
        <td class="a">${answer}</td>
    </tr>`;

}


function valueOrEmpty(value:unknown):string {
    return value === null || value === undefined ? "" : String(value).trim();
}


function dataTable(
    headers:string[],
    rows:(string | number | null | undefined)[][],
    className = "data-table",
    colWidths:string[] = []
):string {
    const filledRows = rows.filter((cells)=>
        cells.some((cell)=>valueOrEmpty(cell))
    );

    if(filledRows.length === 0){
        return "";
    }

    const colgroup = colWidths.length === headers.length
        ? `<colgroup>${colWidths.map((width)=>`<col style="width:${width}" />`).join("")}</colgroup>`
        : "";

    return `<table class="${className}">
      ${colgroup}
      <thead><tr>${headers.map((header)=>`<th>${esc(header)}</th>`).join("")}</tr></thead>
      <tbody>
        ${filledRows.map((cells)=>`<tr>${cells.map((cell)=>`<td>${esc(valueOrEmpty(cell))}</td>`).join("")}</tr>`).join("")}
      </tbody>
    </table>`;
}


function cardSection(
    title:string,
    content:string
):string {
    if(!content.trim()){
        return "";
    }
    return `<div class="section module-card">
      <div class="section-title">${esc(title)}</div>
      ${content}
    </div>`;
}


function schermTabel(
    ruimtes:OpleverData["installatie"]["ruimtes"]
):string {
    const schermRows:(string | number)[][] = [];
    const playerRows:(string | number)[][] = [];

    for(const ruimte of ruimtes){
        const ruimteBevestiging = ruimte.beugelType
            ? `${beugelLabel(ruimte.beugelType)}${ruimte.beugelMaat ? ` (${ruimte.beugelMaat})` : ""}`
            : "";

        for(const [schermIndex, scherm] of (ruimte.schermen || []).filter(schermHeeftGegevens).entries()){
            const formaat = scherm.formaat === "Anders"
                ? (scherm.formaatAnders || "Anders")
                : scherm.formaat;
            const bevestiging = [
                bevestigingSoortWeergave(scherm.beugel) || scherm.beugel,
                bevestigingDetailWeergave(scherm.bevestigingDetail),
                scherm.bevestigingAnders,
                scherm.plafondHoogte,
                ruimteBevestiging,
            ].filter(Boolean).join(" · ");
            const schermLabel = scherm.label || `Scherm ${schermIndex + 1}`;

            schermRows.push([
                schermLabel,
                scherm.locatie,
                formaat,
                scherm.merk || splitMerkType(scherm.merkType || "").merk,
                scherm.type || splitMerkType(scherm.merkType || "").type,
                bevestiging,
                scherm.serienummer,
                scherm.mac,
            ]);

            const aansturing =
                scherm.aansturing === "Anders"
                ? (scherm.aansturingAnders || "Anders")
                : aansturingWeergave(scherm.aansturing);
            const playerMerk =
                scherm.playerMerk || splitMerkType(scherm.playerMerkType || "").merk;
            const playerType =
                scherm.playerType || splitMerkType(scherm.playerMerkType || "").type;
            if(
                aansturing
                || playerMerk
                || playerType
                || scherm.playerSerienummer
                || scherm.playerMac
            ){
                playerRows.push([
                    schermLabel,
                    aansturing,
                    playerMerk,
                    playerType,
                    scherm.playerSerienummer,
                    scherm.playerMac,
                ]);
            }
        }
    }

    return [
        dataTable(
            ["Scherm","Locatie","Formaat","Merk","Type","Bevestiging","S/N","MAC"],
            schermRows,
            "data-table screen-table",
            ["8%","12%","7%","11%","11%","23%","14%","14%"]
        ),
        playerRows.length > 0
            ? `<p class="table-sub">Player / aansturing</p>${dataTable(
                ["Scherm","Aansturing","Merk","Type","S/N","MAC"],
                playerRows,
                "data-table player-table",
                ["10%","16%","14%","14%","23%","23%"]
              )}`
            : "",
    ].join("");
}


function qaBlock(
    title:string,
    rowsHtml:string,
    keepPage = false
):string {

    if(!rowsHtml.includes("<tr>")){
        return "";
    }

    return `
  <div class="section${keepPage ? " keep-page" : ""}">
    <div class="section-title">${title}</div>
    <table class="qa">
      ${rowsHtml}
    </table>
  </div>`;

}


function textAnswer(
    value:string
):string {

    return value
    ?
    `<span class="txt">${esc(value)}</span>`
    :
    chipSvg("—","empty");

}




function opleverSections(
    data:OpleverData,
    monteur1:string | null,
    extraEngineerNames:string[] = []
):{ modules:string; checklist:string } {

    const t = data.tarief;

    const i = data.installatie;

    const m = data.materialen;

    const c = data.checklist;


    // ---- uren per monteur ----

    const monteurs:[string,string][] = [];

    if(t.urenMonteur1 || monteur1){
        monteurs.push([
            monteur1 ?? "Monteur 1",
            t.urenMonteur1
        ]);
    }

    if(t.monteur2 || extraEngineerNames[0]){
        monteurs.push([
            t.monteur2 || extraEngineerNames[0],
            t.urenMonteur2
        ]);
    }

    if(t.monteur3 || extraEngineerNames[1]){
        monteurs.push([
            t.monteur3 || extraEngineerNames[1],
            t.urenMonteur3
        ]);
    }

    if(t.monteur4 || extraEngineerNames[2]){
        monteurs.push([
            t.monteur4 || extraEngineerNames[2],
            t.urenMonteur4
        ]);
    }


    const urenRows =
        monteurs
        .filter(([,uren])=>uren)
        .map(([naam,uren])=>
            row(
                `Uren ${naam} (regiebasis)`,
                textAnswer(`${uren} uur`)
            )
        )
        .join("");


    // ---- extra kosten ----

    const kosten:[string,ExtraKosten][] = [
        ["Parkeerkosten",t.parkeerkosten],
        ["Materiaal",t.materiaalkosten],
        ["Sejour",t.sejour]
    ];

    const kostenRows =
        kosten
        .filter(([,blok])=>blok.actief && blok.kosten)
        .map(([label,blok])=>
            row(
                `${label}${blok.voorgeschoten === true ? " (voorgeschoten)" : ""}`,
                textAnswer(`€ ${blok.kosten}`)
            )
        )
        .join("");


    // ---- schermblokken ----

    function schermBlokken(
        titel:string,
        blokken:SchermBlok[]
    ):string {

        return blokken
        .filter(blok=>
            blok.status ||
            blok.formaat ||
            blok.aantal
        )
        .map((blok,index)=>{

            const parts:string[] = [];

            const formaatWaarde =
                blok.formaat === "Anders"
                ?
                (blok.formaatAnders || "Anders")
                :
                blok.formaat;

            const beugelWaarde =
                blok.typeBeugel === "Anders"
                ?
                (blok.beugelAnders || "Anders")
                :
                blok.typeBeugel;

            if(blok.status) parts.push(`Status: ${blok.status}`);

            if(formaatWaarde) parts.push(`Formaat: ${formaatWaarde}`);

            if(blok.aantal) parts.push(`Aantal: ${blok.aantal}`);

            if(blok.orientatie) parts.push(`Oriëntatie: ${blok.orientatie}`);

            if(beugelWaarde) parts.push(`Beugel: ${beugelWaarde}`);

            if(blok.tilhulp !== null) parts.push(`Tilhulp: ${blok.tilhulp ? "Ja" : "Nee"}`);

            if(blok.bekabeling) parts.push(`Bekabeling: ${blok.bekabeling}`);

            if(blok.aantalIngesteld) parts.push(`Ingesteld: ${blok.aantalIngesteld}`);

            return row(
                `${titel} ${index + 1}`,
                textAnswer(parts.join(" · "))
            );

        })
        .join("");

    }


    const hoeveelheden = (
        items:[string, string | number | null | undefined][]
    ):[string,string][] =>
        items
            .filter(([,amount])=>valueOrEmpty(amount))
            .map(([name,amount])=>[name, String(amount)]);

    const beugelRegels = hoeveelheden([
        ["Muurbeugel",m.muurbeugel],
        ["Zwenkbeugel",m.zwenkbeugel],
        ["Plafondbeugel 150cm",m.plafond150],
        ["Plafondbeugel 300cm",m.plafond300],
        ["Vloerstandaard",m.vloerstandaard],
        ["Beugel overig",m.overigBeugel],
    ]);

    const patchRegels = hoeveelheden([
        ["Patchkabel 1 m",m.patch1],
        ["Patchkabel 2 m",m.patch2],
        ["Patchkabel 3 m",m.patch3],
        ["Patchkabel 5 m",m.patch5],
        ["Patchkabel 7,5 m",m.patch75],
        ["Patchkabel 10 m",m.patch10],
    ]);

    const verlengRegels = hoeveelheden([
        ["Verlengsnoer 3-voudig 1,5 m",m.verleng15],
        ["Verlengsnoer 3-voudig 3 m",m.verleng3],
        ["Verlengsnoer 3-voudig 5 m",m.verleng5],
    ]);

    const hdmiKabelRegels = hoeveelheden([
        ["HDMI 1 m",m.hdmi1m],
        ["HDMI 2 m",m.hdmi2m],
        ["HDMI 3 m",m.hdmi3m],
        ["HDMI 5 m",m.hdmi5m],
        ["HDMI 7,5 m",m.hdmi75m],
        ["HDMI 10 m",m.hdmi10m],
    ]);


    const hdmiSplitterRegels = hoeveelheden([
        ["HDMI splitter 1x2", m.hdmiSplitter1x2],
        ["HDMI splitter 1x4", m.hdmiSplitter1x4],
    ]);

    const switchRegels = hoeveelheden([
        ["Switch 5 poorten gigabit", m.switch5port],
        ["Switch 8 poorten gigabit", m.switch8port],
        ["Switch 5 poorten PoE gigabit", m.switch5portPoe],
    ]);

    const utpRegels = hoeveelheden([
        ["UTP type 2 (20 m)",m.utpType2],
        ["UTP type 3 (30 m)",m.utpType3],
        ["UTP type 4 (40 m)",m.utpType4],
        ["UTP type 5 (50 m)",m.utpType5],
        ["UTP type 6 (60 m)",m.utpType6],
        ["UTP type 7 (70 m)",m.utpType7],
    ]);

    const stroomRegels = hoeveelheden([
        ["Stroomkabel type 1 (10 m)",m.stroomType1],
        ["Stroomkabel type 2 (20 m)",m.stroomType2],
        ["Stroomkabel type 3 (30 m)",m.stroomType3],
    ]);

    const rs232Regels = hoeveelheden([
        ["RS232 1 m",m.rs232_1m],
        ["RS232 5 m",m.rs232_5m],
        ["RS232 10 m",m.rs232_10m],
    ]);

    const materiaalRegels:[string,string][] = [
        ...(m.nieuweBeugels === true
            ? [[
                "TV-beugels gemonteerd",
                m.bestaandeBeugels === true ? "Bestaand" : "Nieuw",
            ] as [string,string]]
            : []),
        ...(m.nieuweBeugels === true ? beugelRegels : []),
        ...(m.extraHdmiKabels === true ? hdmiKabelRegels : []),
        ...(m.extraHdmiKabels === true ? hdmiSplitterRegels : []),
        ...(m.extraPatchkabels === true ? patchRegels : []),
        ...(m.extraSwitches === true ? switchRegels : []),
        ...(m.utpGetrokken === true ? utpRegels : []),
        ...(m.stroomkabelGetrokken === true ? stroomRegels : []),
        ...(m.verlengsnoeren === true ? verlengRegels : []),
        ...(m.extraSpeakers === true ? rs232Regels : []),
        ...(m.extraSpeakers === true ? hoeveelheden([["USB-speakers", m.usbSpeakers]]) : []),
        ...(m.multicast === true ? hoeveelheden([
            ["Multicast zender", m.multicastZenders || "1"],
            ["Multicast ontvangers", m.multicastOntvangers],
        ]) : []),
    ];


    const filledRuimtes =
        Array.isArray(i.ruimtes)
        ?
        i.ruimtes.filter((r)=>
            r.werkzaamheid
            ||
            (r.naam || "").trim()
            ||
            (r.schermen || []).some((s)=>schermHeeftGegevens(s))
        )
        :
        [];

    const schermenPdfByType =
        filledRuimtes.length > 0
        ? OPLEVER_WERKZAAMHEDEN.map((item)=>{
            const ruimtes = filledRuimtes.filter((r)=>
                (werkzaamheidVanActie(r.actie) || "montage") === item.key
            );
            if(ruimtes.length === 0){
                return "";
            }
            return cardSection(vakTitel("Scherm", item.key), schermTabel(ruimtes));
          }).join("")
        : qaBlock("Schermen", `
      ${i.nieuweSchermen === true ? row("Schermen",pill(i.nieuweSchermen)) : ""}
      ${i.nieuweSchermen === true ? schermBlokken("Scherm",i.nieuweFormaten) : ""}
      ${i.hergebruikteSchermen === true && i.hergebruikteFormaten.length > 0 ? schermBlokken("Scherm",i.hergebruikteFormaten) : ""}
        `);

    const videowallRowsVanVelden = (vIn:Record<string,string>)=>{
        const v = { ...vIn };
        if(!v.configuratie && (i.videowallHorizontaal || i.videowallVerticaal)){
            v.configuratie = `${i.videowallHorizontaal || "?"} x ${i.videowallVerticaal || "?"}`;
        }
        if(!v.formaat && i.videowallFormaat){
            v.formaat = i.videowallFormaat === "Anders" ? (i.videowallFormaatAnders || "Anders") : i.videowallFormaat;
        }
        if(!v.orientatie && i.videowallOrientatie){
            v.orientatie = i.videowallOrientatie;
        }
        const typeLabel = v.type === "LED" ? "LED videowall" : v.type === "LCD" ? "LCD videowall" : "";
        const formaat = v.formaat === "Anders" ? (v.formaatAnders || "Anders") : v.formaat;
        const panelen = syncVideowallPanelen(
            panelenUitVelden(v),
            aantalPanelenVanConfiguratie(v.configuratie || "")
        );
        const paneelRows = panelen.map((paneel, index) => {
            const tekst = [
                paneel.merk,
                paneel.type,
                paneel.serienummer ? `S/N ${paneel.serienummer}` : "",
                paneel.mac ? `MAC ${paneel.mac}` : "",
            ].filter(Boolean).join(" · ");
            if (!tekst) {
                return "";
            }
            return row(`Scherm ${index + 1}`, textAnswer(tekst));
        }).join("");
        const aansturingTekst =
            v.aansturing === "Anders"
            ? (v.aansturingAnders || "Anders")
            : aansturingWeergave(v.aansturing || "");
        const playerTekst = [
            v.playerMerk,
            v.playerType,
            v.playerSerienummer ? `S/N ${v.playerSerienummer}` : "",
            v.playerMac ? `MAC ${v.playerMac}` : "",
        ].filter(Boolean).join(" · ");
        const controllerTekst = [
            v.controllerMerk,
            v.controllerType,
            v.controllerSerienummer ? `S/N ${v.controllerSerienummer}` : "",
            v.controllerIp ? `IP ${v.controllerIp}` : "",
        ].filter(Boolean).join(" · ");
        return [
            typeLabel ? row("Type videowall", textAnswer(typeLabel)) : "",
            (v.locatie || v.opmerking) ? row("Locatie", textAnswer(v.locatie || v.opmerking)) : "",
            v.configuratie ? row("Configuratie", textAnswer(v.configuratie)) : "",
            v.afmeting ? row("Afmeting", textAnswer(v.afmeting)) : "",
            v.cabinetAfmeting ? row("Cabinet-afmeting", textAnswer(v.cabinetAfmeting)) : "",
            v.resolutiePerCabinet ? row("Resolutie per cabinet", textAnswer(v.resolutiePerCabinet)) : "",
            v.aantalCabinetten ? row("Aantal cabinetten", textAnswer(v.aantalCabinetten)) : "",
            formaat ? row("Formaat", textAnswer(formaat)) : "",
            aansturingTekst ? row("Aansturing", textAnswer(aansturingTekst)) : "",
            playerTekst ? row("Aansturing (apparaat)", textAnswer(playerTekst)) : "",
            controllerTekst ? row("Controller", textAnswer(controllerTekst)) : "",
            v.orientatie ? row("Oriëntatie", textAnswer(v.orientatie)) : "",
            v.stroom ? row("Stroom binnen 3 meter?", textAnswer(v.stroom)) : "",
            v.internet ? row("Internet binnen 3 meter?", textAnswer(v.internet)) : "",
            paneelRows
        ].join("");
    };

    const videowallTypes = OPLEVER_WERKZAAMHEDEN
        .map((item)=>item.key)
        .filter((type)=>{
            const items = videowallItemsVoorType(i, type);
            if(items.some((item)=>Object.values(item).some((v)=>String(v || "").trim()))){
                return true;
            }
            const velden = i.videowallPerType?.[type];
            return Boolean(velden && Object.values(velden).some((v)=>String(v || "").trim()));
        });

    const videowallPdfBlocks =
        videowallTypes.length > 0
        ? videowallTypes.map((type)=>{
            const items = videowallItemsVoorType(i, type);
            const lijst = items.length > 0
                ? items
                : [i.videowallPerType?.[type] || {}];
            const meerdere = lijst.length > 1;
            return lijst.map((velden, index)=>
                qaBlock(
                    meerdere
                        ? `${vakTitel("Videowall", type)} ${index + 1}`
                        : vakTitel("Videowall", type),
                    videowallRowsVanVelden(velden)
                )
            ).join("");
          }).join("")
        : alleVideowallItems(i).length > 0
        ? alleVideowallItems(i).map((velden, index, all)=>
            qaBlock(
                all.length > 1 ? `Videowall ${index + 1}` : "Videowall",
                videowallRowsVanVelden(velden)
            )
          ).join("")
        : qaBlock(
            "Videowall",
            i.videowall === true ? videowallRowsVanVelden(i.videowallVelden || {}) : ""
          );

    const kioskPdfBlocks =
        i.kiosk === true
        ? OPLEVER_WERKZAAMHEDEN.map((item)=>{
            const blokken = (i.kioskBlokken || []).filter((kb)=>{
                const soort =
                    isOpleverWerkzaamheid(kb.soort)
                    ? kb.soort
                    : kb.status === "Gedemonteerd"
                      ? "demontage"
                      : kb.status === "Geïnstalleerd"
                        ? "montage"
                        : "";
                return (
                    (kb.status || kb.omschrijving || kb.aantal || kb.formaat || kb.merk)
                    &&
                    (soort || "montage") === item.key
                );
            });
            if(blokken.length === 0){
                return "";
            }
            return cardSection(
                vakTitel("Kiosk", item.key),
                dataTable(
                    ["Kiosk","Locatie / omschrijving","Formaat","Oriëntatie","Merk","Type","Serienummer","MAC","Aantal"],
                    blokken.map((kb,ki)=>[
                        `Kiosk ${ki + 1}`,
                        kb.omschrijving,
                        kb.formaat === "Anders" ? (kb.formaatAnders || "Anders") : kb.formaat,
                        kb.orientatie,
                        kb.merk,
                        kb.type,
                        kb.serienummer,
                        kb.mac,
                        kb.aantal,
                    ])
                )
            );
          }).join("")
        : "";

    const mediaplayersPdfBlocks =
        OPLEVER_WERKZAAMHEDEN.map((item)=>{
            const aantal = i.mediaplayersPerType?.[item.key];
            if(!(aantal || "").trim()){
                return "";
            }
            const items = resizeMediaplayerItems(
                i.mediaplayersItemsPerType?.[item.key],
                parseAantal(aantal)
            );
            return cardSection(
                vakTitel("Mediaplayers", item.key),
                dataTable(
                    ["Player","Locatie","Merk","Type","Serienummer","MAC"],
                    items.map((player,index)=>[
                        `Player ${index + 1}`,
                        player.locatie,
                        player.merk,
                        player.type,
                        player.serienummer,
                        player.mac,
                    ])
                )
            );
        }).join("")
        || qaBlock("Mediaplayers", [
            i.mediaplayers ? row("Mediaplayers",choicePill(i.mediaplayers)) : "",
            i.mediaplayers && i.aantalMediaplayers ? row("Aantal mediaplayers",textAnswer(i.aantalMediaplayers)) : ""
        ].join(""));

    const audioBlokHeeftGegevens = (blok:AudioTypeBlok | undefined)=>
        Boolean(
            blok &&
            (blok.speler || blok.versterker || blok.volumeregelaar || blok.speakers
                || blok.speakersWand || blok.speakersPlafond || blok.speakersSubwoofers
                || blok.speakerKabelZelf !== null || blok.speakerKabelMeter)
        );

    const audioPdfVanBlok = (blok:AudioTypeBlok, titel:string, status?:string)=>
        cardSection(
            titel,
            [
                status ? `<p class="table-sub">${esc(status)}</p>` : "",
                audioMontageTabel(blok)
            ].join("")
        );

    const audioTypes = OPLEVER_WERKZAAMHEDEN
        .map((item)=>item.key)
        .filter((type)=>{
            const blok = i.audioPerType?.[type];
            return audioBlokHeeftGegevens(blok);
        });

    const audioPdfBlocks =
        audioTypes.length > 0
        ? audioTypes.map((type)=>
            audioPdfVanBlok(
                i.audioPerType?.[type] as AudioTypeBlok,
                vakTitel("Audio", type),
                installatieStatusVanWerkzaamheid(type)
            )
          ).join("")
        : i.audio === true
        ? audioPdfVanBlok(
            {
                speler: i.audioSpeler,
                versterker: i.audioVersterker,
                volumeregelaar: i.audioVolumeregelaar,
                speakers: i.audioSpeakers,
                speakersWand: i.audioSpeakersWand,
                speakersPlafond: i.audioSpeakersPlafond,
                speakersSubwoofers: i.audioSpeakersSubwoofers,
                speakerKabelZelf: i.audioSpeakerKabelZelf,
                speakerKabelMeter: i.audioSpeakerKabelMeter,
                spelerItems: i.audioSpelerItems,
                versterkerItems: i.audioVersterkerItems,
                volumeregelaarItems: i.audioVolumeregelaarItems,
            },
            "Audio",
            i.audioStatus
          )
        : qaBlock(
            "Audio",
            i.audioAndersTekst
                ? row(
                    i.audioAndersTekst + (i.audioAndersAantal ? " (aantal)" : ""),
                    textAnswer(i.audioAndersAantal || "Ja")
                  )
                : ""
          );


    const modules = `
  ${qaBlock("Tarief &amp; Uren", `
      ${t.voorrijtarief === true ? row("Voorrijtarief?", chipSvg("Vast","yes")) : ""}
      ${t.voorrijtarief === false && (t.kilometers || t.reisuren) ? row("Voorrijtarief?", chipSvg("KM's + Uren","no")) : ""}
      ${t.voorrijtarief === false && t.kilometers ? row("Aantal gereden kilometers",textAnswer(t.kilometers)) : ""}
      ${t.voorrijtarief === false && t.reisuren ? row("Reisuren",textAnswer(t.reisuren)) : ""}
      ${urenRows}
      ${kostenRows}
  `)}

  ${schermenPdfByType}
  ${videowallPdfBlocks}
  ${kioskPdfBlocks}
  ${mediaplayersPdfBlocks}
  ${audioPdfBlocks}

  ${qaBlock("Overig", `
      ${summarizeVoorziening("Stroom", i.stroomBlok) ? row("Stroom", textAnswer(summarizeVoorziening("Stroom", i.stroomBlok).replace(/^Stroom:\s*/,""))) : ""}
      ${summarizeVoorziening("Internet", i.internetBlok) ? row("Internet", textAnswer(summarizeVoorziening("Internet", i.internetBlok).replace(/^Internet:\s*/,""))) : ""}
      ${i.extra && (i.extra.afvoerTm50 || i.extra.afvoerVanaf50 || i.extra.afval || i.extra.audio)
        ? row("Extra diensten", textAnswer([
            extraDienstRegel(i.extra.afval, "Afval/verpakking", i.extra.afvalAantal),
            extraDienstRegel(i.extra.afvoerTm50, 'Afvoer t/m 50"', i.extra.afvoerTm50Aantal),
            extraDienstRegel(i.extra.afvoerVanaf50, 'Afvoer vanaf 50"', i.extra.afvoerVanaf50Aantal),
            i.extra.audio ? "Audio" : ""
          ].filter(Boolean).join(", ")))
        : ""}
      ${i.isProject !== null ? row("Project (offertebasis)?",pill(i.isProject)) : ""}
      ${i.isProject === true && i.projectNummer ? row("Projectnummer",textAnswer(i.projectNummer)) : ""}
  `)}
  ${i.opmerkingen ? `<div class="section"><div class="description-box">${esc(i.opmerkingen)}</div></div>` : ""}

  ${(()=>{
      const ev = data.evalue8 && typeof data.evalue8 === "object" ? data.evalue8 : {};
      const gekozenRegels = EVALUE8_SECTIES
          .map(sectie=>{
              const rijen = sectie.regels
                  .map(r=>{
                      const item = ev[r.key];
                      if(item && item.aan){
                          const label =
                              r.invoer === "uren"
                                  ? `Uren: ${item.aantal || "—"}`
                                  : `Aantal: ${item.aantal || "1"}`;
                          return row(r.naam, textAnswer(label));
                      }
                      return "";
                  })
                  .filter(Boolean)
                  .join("");
              if(!rijen){ return ""; }
              return `<tr><td colspan="2" style="padding-top:6px;font-weight:700;color:#0f172a">${esc(sectie.titel)}</td></tr>${rijen}`;
          })
          .filter(Boolean)
          .join("");

      const spare = data.evalue8SparePlayer;
      const spareMap = {
          btr5: data.evalue8SpareBtr5,
          gd: data.evalue8SpareGd,
          kiosk156: data.evalue8SpareKiosk156,
          kiosk21: data.evalue8SpareKiosk21,
      } as const;
      const spareRegels = EVALUE8_SPARE_TYPES
          .filter((t)=>spareMap[t.key])
          .map((t)=>row(t.naam, textAnswer(`Aantal: ${spareMap[t.key]}`)))
          .join("");

      const geplandLabel =
          data.evalue8GeplandUitgevoerd === "ja"
              ? "Ja"
              : data.evalue8GeplandUitgevoerd === "nee"
                ? "Nee"
                : data.evalue8GeplandUitgevoerd === "gedeeltelijk"
                  ? "Gedeeltelijk"
                  : "";
      const getestLabel =
          data.evalue8GetestOpgeleverd === "ja"
              ? "Ja"
              : data.evalue8GetestOpgeleverd === "nee"
                ? "Nee"
                : data.evalue8GetestOpgeleverd === "nvt"
                  ? "n.v.t."
                  : "";

      const spareBlok = spare === null && !data.evalue8SpareOpmerkingen ? "" : `
          <tr><td colspan="2" style="padding-top:6px;font-weight:700;color:#0f172a">Reserveapparatuur</td></tr>
          ${spare !== null ? row("Reserveapparatuur geïnstalleerd?", pill(spare)) : ""}
          ${spare === true ? spareRegels : ""}
          ${spare === true && data.evalue8SpareMelding !== null ? row("Gemeld bij eValue8?", pill(data.evalue8SpareMelding)) : ""}
          ${data.evalue8SpareOpmerkingen ? row("Opmerkingen", textAnswer(data.evalue8SpareOpmerkingen)) : ""}
      `;

      const afrondingBlok = [
          geplandLabel
              ? row("Alle geplande werkzaamheden uitgevoerd?", textAnswer(geplandLabel))
              : "",
          getestLabel
              ? row("Getest en werkend opgeleverd?", textAnswer(getestLabel))
              : "",
          data.evalue8VervolgNodig !== null
              ? row("Vervolgwerkzaamheden noodzakelijk?", pill(data.evalue8VervolgNodig))
              : "",
          data.evalue8Bijzonderheden !== null
              ? row("Bijzonderheden of afwijkingen?", pill(data.evalue8Bijzonderheden))
              : "",
      ].filter(Boolean).join("");

      const afrondingHtml = afrondingBlok
          ? `<tr><td colspan="2" style="padding-top:6px;font-weight:700;color:#0f172a">Oplevering en afronding</td></tr>${afrondingBlok}`
          : "";

      if(!gekozenRegels && !spareBlok && !afrondingHtml){ return ""; }

      return `
        <div class="section">
          <div class="section-title">eValue8 — installatie</div>
          <table class="qa">
            ${gekozenRegels}
            ${spareBlok}
            ${afrondingHtml}
          </table>
        </div>`;
  })()}

  ${data.hardware.some((item)=>[
      item.actie,item.merk,item.type,item.serienummer,item.macAddress
    ].some((value)=>valueOrEmpty(value))) ? `
  <div class="section">
    <div class="section-title">Hardware geïnstalleerd / gedemonteerd</div>
    <table class="hardware-table">
      <thead>
        <tr>
          <th>Geïnstalleerd / gedemonteerd</th>
          <th>Merk</th>
          <th>Type</th>
          <th>Serienummer</th>
          <th>MAC Address</th>
        </tr>
      </thead>
      <tbody>
        ${data.hardware.filter((item)=>[
          item.actie,item.merk,item.type,item.serienummer,item.macAddress
        ].some((value)=>valueOrEmpty(value))).map(h=>`<tr>
          <td>${esc(h.actie)}</td>
          <td>${esc(h.merk)}</td>
          <td>${esc(h.type)}</td>
          <td>${esc(h.serienummer)}</td>
          <td>${esc(h.macAddress)}</td>
        </tr>`).join("")}
      </tbody>
    </table>
  </div>` : ""}

  ${
    (
        materiaalRegels.length > 0
        || (m.opmerkingen && String(m.opmerkingen).trim())
    )
    ? `
  <div class="section">
    <div class="section-title">Gebruikte materialen</div>
    ${dataTable(
        ["Artikel","Aantal"],
        materiaalRegels,
        "data-table materials-table",
        ["82%","18%"]
    )}
    ${m.multicast === true ? (()=>{
        const zender = (m.multicastZenderItems && m.multicastZenderItems[0]) || {
            merk:"",
            type:"",
            sn: m.multicastZenderSn || ""
        };
        const ontvangers = resizeMateriaalItems(
            m.multicastOntvangerItems,
            parseAantal(m.multicastOntvangers)
        );
        return `<p class="table-sub">Multicast set — merk/type van de zender geldt voor alle ontvangers</p>${dataTable(
            ["Onderdeel","Aantal","Merk","Type","S/N"],
            [
                ["Zender 1", m.multicastZenders || "1", zender.merk, zender.type, zender.sn],
                ...ontvangers.map((row, i)=>[
                    `Ontvanger ${i + 1}`,
                    i === 0 ? (m.multicastOntvangers || "") : "",
                    "",
                    "",
                    row.sn,
                ]),
            ],
            "data-table",
            ["24%","12%","20%","22%","22%"]
        )}`;
    })() : ""}
    ${m.opmerkingen ? `<div class="description-box" style="margin-top:6px">${esc(m.opmerkingen)}</div>` : ""}
  </div>` : ""}

`;

    const checklist = qaBlock("Checklist", `
      ${c.werkendOpgeleverd !== null ? row("Is de installatie werkend opgeleverd?",pill(c.werkendOpgeleverd)) : ""}
      ${c.werkendOpgeleverd === false && c.redenWerkend ? row("Reden",textAnswer(c.redenWerkend)) : ""}
      ${c.lichtnetSchakelbaar !== null ? row("Hardware op handmatig schakelbaar stroompunt?",pill(c.lichtnetSchakelbaar)) : ""}
      ${c.lichtnetSchakelbaar === true && c.redenLichtnet ? row("Reden",textAnswer(c.redenLichtnet)) : ""}
      ${c.wifiVanToepassing !== null ? row("Wifi-verbinding van toepassing?",pill(c.wifiVanToepassing,{ ja:"warn", nee:"yes" })) : ""}
      ${c.wifiVanToepassing === true && c.wifiSterkte ? row("WiFi verbinding sterk genoeg?",choicePill(c.wifiSterkte)) : ""}
      ${c.remoteServices ? row("Schermen gekoppeld aan remote services?",choicePill(c.remoteServices)) : ""}
      ${c.remoteServices === "Ja" && c.remoteServicesVerbinding ? row("Bekabeld of WiFi",choicePill(c.remoteServicesVerbinding)) : ""}
      ${c.remoteServices === "Ja" && c.remoteServicesVerbinding === "WiFi" && c.remoteServicesWifiAdapter !== null && c.remoteServicesWifiAdapter !== undefined ? row("Wifi-adapter geplaatst?",pill(c.remoteServicesWifiAdapter)) : ""}
      ${c.remoteServices === "Nee" && c.redenRemote ? row("Reden",textAnswer(c.redenRemote)) : ""}
      ${(()=>{
        const loc = c.mediaplayerLocaties && typeof c.mediaplayerLocaties === "object" ? c.mediaplayerLocaties : {};
        const regels = Object.keys(loc)
            .map(k=>`${aansturingWeergave(k)}${loc[k] ? `: ${loc[k]}` : ""}`)
            .join(" · ");
        if(regels){
            return row("Locatie mediaplayer(s)",textAnswer(regels));
        }
        if(c.locatieMediaplayer){
            return row("Locatie mediaplayer(s)",textAnswer(c.locatieMediaplayer + (c.aantalMediaplayers ? `: ${c.aantalMediaplayers}` : "")));
        }
        return "";
      })()}
      ${c.afvalverwijdering !== null ? row("Afval verwijderd?",pill(c.afvalverwijdering,{ ja:"no", nee:"yes" })) : ""}
      ${c.schermAanUitTijd ? row("Aan-tijd en uit-tijd op de juiste dagen en tijden",choicePill(c.schermAanUitTijd)) : ""}
      ${c.schermUitschakelenGeenSignaal ? row("Uitschakelen bij geen signaal staat op UIT",choicePill(c.schermUitschakelenGeenSignaal)) : ""}
      ${c.schermHelderheidAutomatisch ? row("Helderheidregeling staat op Automatisch",choicePill(c.schermHelderheidAutomatisch)) : ""}
      ${c.schermStiltemodus ? row("Stiltemodus staat aan",choicePill(c.schermStiltemodus)) : ""}
  `);

    return { modules, checklist };

}




// Per-opdrachtgever extra velden voor in de PDF
function customFieldsSection(
    schemaRaw:unknown,
    custom:Record<string,unknown>
):string {

    if(
        !schemaRaw ||
        typeof schemaRaw !== "object" ||
        !Array.isArray((schemaRaw as { sections?:unknown }).sections)
    ){
        return "";
    }

        const sections =
        (schemaRaw as { sections:Array<{
            id:string;
            title:string;
            fields:Array<{ id:string; label:string; type:string; required?:boolean }>;
        }> }).sections;


    const blocks =
        sections.map(section=>{

            const rows =
                section.fields.map(field=>{

                    const raw = custom[field.id];

                    if(field.type === "checkbox"){
                        const checked = Boolean(raw);
                        if(!checked){
                            return "";
                        }
                        return row(field.label, chipSvg("Ja","yes"));
                    }

                    const empty =
                        raw === undefined || raw === null || String(raw).trim() === "";

                    if(empty){
                        return "";
                    }

                    return row(
                        field.label,
                        textAnswer(String(raw))
                    );

                }).join("");

            if(!rows.includes("<tr>")){
                return "";
            }

            return `
              <div class="section-title">${esc(section.title)}</div>
              <table class="qa">
                ${rows}
              </table>`;

        }).filter(Boolean).join("");

    if(!blocks){
        return "";
    }


    return `
  <div class="section">
    <div class="section-title">Opdrachtgever-specifieke gegevens</div>
    ${blocks}
  </div>`;

}




function generateHtml(
    data:WorkorderHtmlPdfInput,
    logoDataUrl:string = "",
    appUrl:string = ""
):string {


    const oplever =
        mergeOpleverData(
            data.formData
        );


    // Veilig uitlezen; oudere opleverdata heeft dit veld mogelijk niet.
    const opdrachtgever =
        (oplever as { opdrachtgever?:string }).opdrachtgever ?? "";


    const totalHours =
        data.hours.reduce(
            (sum,item)=>sum + Number(item.hours),
            0
        );

    const totalTravel =
        data.hours.reduce(
            (sum,item)=>sum + Number(item.travelTime),
            0
        );

    const totalKm =
        data.hours.reduce(
            (sum,item)=>sum + Number(item.kilometers),
            0
        );

    const veiligeFotos = data.photos
        .map((foto)=>({
            ...foto,
            url:resolveAssetUrl(foto.url, appUrl),
        }))
        .filter((foto)=>Boolean(foto.url));

    const handtekeningUrl = safeAssetUrl(
        resolveAssetUrl(
            data.signatureUrl || oplever.afronding.handtekening,
            appUrl
        )
    );


    return `<!DOCTYPE html>
<html lang="nl">
<head>
<meta charset="UTF-8" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  body {
    font-family: 'Helvetica Neue', Arial, sans-serif;
    font-size: 10px;
    color: #1f2937;
    line-height: 1.45;
    background: #fff;
  }
  @page { size: A4; margin: 0; }
  .page { width: 210mm; padding: 15mm 14mm; }
  /* Header */
  .header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding-bottom: 12px;
    margin-bottom: 18px;
    border-bottom: 4px solid #0066ff;
  }
  .logo-block { display: flex; align-items: center; gap: 12px; }
  .mdb-logo { height: 46px; width: auto; object-fit: contain; }
  .logo-box { width: 40px; height: 40px; background: #0066ff; border-radius: 8px; display: flex; align-items: center; justify-content: center; }
  .logo-text { color: #fff; font-weight: 800; font-size: 18px; }
  .company-name { font-weight: 700; font-size: 15px; color: #0a2540; }
  .company-sub { font-size: 8.5px; color: #64748b; }
  .order-doc-title { font-size: 9px; font-weight: 700; color: #64748b; text-transform: uppercase; letter-spacing: 1.5px; }
  .order-number { text-align: right; }
  .order-number-value { font-size: 22px; font-weight: 800; color: #d6007e; letter-spacing: -0.5px; }
  .order-meta { font-size: 8.5px; color: #64748b; margin-top: 2px; }
  .status-badge { display: inline-block; padding: 2px 8px; border-radius: 999px; font-size: 9px; font-weight: 600; background: rgba(255,255,255,0.2); color: #fff; }
  /* Sections */
  .section { margin-top: 16px; margin-bottom: 15px; }
  .page-break { break-before: page; page-break-before: always; }
  .photos-page { break-before: page; page-break-before: always; }
  .materials-table td:last-child, .materials-table th:last-child { text-align: right; white-space: nowrap; }
  .last-page {
    break-before: page;
    page-break-before: always;
    break-inside: avoid;
    page-break-inside: avoid;
  }
  .last-page .section { margin-top: 8px; margin-bottom: 8px; }
  .last-page .qa td { padding: 3px 8px; }
  .last-page .sig-img { max-height: 64px; }
  .last-page .sig-box, .last-page .sig-inner { min-height: 58px; }
  .last-page .footer { margin-top: 12px; }
  .module-card { border: 1px solid #e6ebf2; border-radius: 9px; padding: 9px; }
  .module-card .section-title { margin: -9px -9px 9px; border-radius: 8px 8px 0 0; }
  .section-title {
    font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.9px;
    color: #0a2540; margin-bottom: 9px; padding: 6px 0 6px 11px;
    border-left: 4px solid #d6007e; background: #f4f7fb; border-radius: 0 4px 4px 0;
  }
  .grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
  .grid-3 { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 8px; }
  .info-box { background: #f8fafc; border: 1px solid #e6ebf2; border-radius: 8px; padding: 11px; break-inside: avoid; page-break-inside: avoid; }
  .info-label { font-size: 8px; font-weight: 700; color: #8a97a8; text-transform: uppercase; letter-spacing: 0.6px; }
  .info-value { font-size: 10px; color: #1f2937; margin-top: 3px; font-weight: 500; }
  .meta-grid { width: 100%; border-collapse: collapse; }
  .meta-grid td { width: 50%; vertical-align: top; padding: 2px 0 10px; border: none; }
  .meta-grid .meta-right { text-align: right; }
  .meta-grid .info-label { margin-bottom: 2px; }
  .engineer-row {
    display: grid;
    grid-template-columns: repeat(5, 1fr);
    gap: 8px;
    margin-top: 10px;
    padding-top: 4px;
  }
  .engineer-cell .info-label { margin-bottom: 2px; }
  /* Tables */
  table { width: 100%; border-collapse: separate; border-spacing: 0; font-size: 9px; border-radius: 8px; }
  thead { display: table-header-group; }
  thead tr { background: #0a2540; color: #fff; }
  thead th { padding: 7px 9px; text-align: left; font-weight: 600; letter-spacing: 0.3px; }
  tbody tr:nth-child(even) { background: #f4f7fb; }
  tbody td { padding: 6px 9px; border-bottom: 1px solid #e6ebf2; color: #334155; }
  tr, td, th { break-inside: avoid; page-break-inside: avoid; }
  tfoot tr { background: #0066ff; color: #fff; }
  tfoot td { padding: 7px 9px; font-weight: 700; }
  /* Vraag/antwoord */
  .qa td { padding: 5px 9px; border-bottom: 1px solid #eef2f7; }
  .qa .q { color: #475569; width: 62%; }
  .qa .a { text-align: right; font-weight: 600; color:#0a2540; }
  /* Hardware-tabel */
  .hardware-table { width: 100%; border-collapse: collapse; font-size: 9px; }
  .hardware-table th { background: #eef3f9; text-align: left; padding: 6px 9px; font-weight: 700; color: #334155; border: 1px solid #e6ebf2; }
  .hardware-table td { padding: 6px 9px; border: 1px solid #e6ebf2; color: #1f2937; }
  .data-table { table-layout: fixed; border-collapse: collapse; width: 100%; }
  .data-table th { background: #0a2540; color: #fff; padding: 5px 4px; font-size: 7px; white-space: nowrap; }
  .data-table td { padding: 5px 4px; border: 1px solid #e6ebf2; font-size: 7.5px; vertical-align: top; overflow-wrap: break-word; word-break: normal; }
  .screen-table td:nth-child(3), .screen-table th:nth-child(3) { white-space: nowrap; }
  .screen-table td:nth-child(6) { overflow-wrap: break-word; }
  .screen-table td:nth-child(7),
  .screen-table td:nth-child(8),
  .player-table td:nth-child(5),
  .player-table td:nth-child(6) {
    white-space: nowrap;
    overflow-wrap: normal;
    word-break: keep-all;
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 6.5px;
  }
  .txt { font-weight: 600; color: #1f2937; }
  .pill { display: inline-block; padding: 2px 10px; border-radius: 8px; font-size: 8.5px; font-weight: 600; }
  .chip {
    display: inline-block;
    padding: 3px 10px;
    border-radius: 999px;
    font-size: 8.5px;
    font-weight: 700;
    line-height: 1.2;
    border: 1px solid transparent;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
  .table-sub { font-size: 8.5px; font-weight: 700; color: #64748b; text-transform: uppercase; letter-spacing: 0.5px; margin: 10px 0 6px; }
  /* Beschrijving / meerwerk */
  .description-box { background: #f8fafc; border-left: 4px solid #0066ff; padding: 9px 11px; border-radius: 0 6px 6px 0; font-size: 9.5px; color: #334155; line-height: 1.55; }
  /* Foto's */
  .photo-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 9px; }
  .photo-item { break-inside: avoid; page-break-inside: avoid; border: 1px solid #e6ebf2; border-radius: 8px; overflow: hidden; }
  .photo-link { display: block; text-decoration: none; }
  .photo-item img { width: 100%; max-height: 220px; object-fit: contain; border: 1px solid #e6ebf2; border-radius: 8px; background: #f8fafc; }
  .photo-caption { font-size: 9px; color: #334155; padding: 6px 8px; background: #f4f7fb; text-align: center; }
  .photo-original { font-size: 7.5px; color: #64748b; padding: 0 8px 6px; background: #f4f7fb; text-align: center; }
  /* Handtekeningen */
  .sig-box { position: relative; min-height: 90px; width: 100%; background: transparent; border: none; padding: 0; }
  .sig-frame { position: absolute; inset: 0; width: 100%; height: 100%; }
  .sig-inner { position: relative; padding: 10px 12px; min-height: 90px; }
  .sig-img { width: 100%; max-height: 120px; object-fit: contain; }
  .sig-line { border-top: 1px dashed #cbd5e1; margin-top: 40px; padding-top: 4px; font-size: 8px; color: #94a3b8; }
  /* Footer */
  .footer { margin-top: 20px; padding-top: 12px; border-top: 3px solid #ffcc00; display: flex; justify-content: space-between; align-items: flex-end; }
  .footer-meta { font-size: 8px; color: #94a3b8; line-height: 1.8; }
  .qr-img { width: 56px; height: 56px; }
</style>
</head>
<body>
<div class="page">

  <!-- HEADER -->
  <div class="header">
    <div class="logo-block">
      ${logoDataUrl
        ? `<img src="${logoDataUrl}" alt="MDB Networks" class="mdb-logo" />`
        : `<div class="logo-box"><span class="logo-text">M</span></div>
           <div>
             <div class="company-name">MDB Networks</div>
             <div class="company-sub">Data- Telecom- en Narrowcasting Installaties</div>
           </div>`
      }
    </div>
    <div class="order-number">
      <div class="order-doc-title">Opleverdocument</div>
      <div class="order-number-value">${esc(data.number)}</div>
      <div class="order-meta">${esc(data.customer.name)} · ${formatDate(data.createdAt)}</div>
    </div>
  </div>

  <!-- PROJECT + KLANT -->
  ${(()=>{
        const alleMonteurs = uniqueNames(
            data.engineerName,
            ...(data.extraEngineerNames ?? []),
            oplever.tarief.monteur2,
            oplever.tarief.monteur3,
            oplever.tarief.monteur4
        );
        const uitgevoerd = data.workDate || data.plannedDate;
        const opdrachtnummerKlant = (data.customerOrderNumber || "").trim();
        const metaCell = (label:string, value:string, right = false)=>
            `<td class="${right ? "meta-right" : ""}">
              <div class="info-label">${esc(label)}</div>
              <div class="info-value">${value.trim() ? esc(value) : "—"}</div>
            </td>`;
        const monteurs = alleMonteurs.slice(0, 5);
        const monteurRow = monteurs.length
            ? `<div class="engineer-row" style="grid-template-columns:repeat(${Math.max(monteurs.length, 1)}, 1fr)">${
                monteurs.map((naam, index) =>
                    `<div class="engineer-cell">
                      <div class="info-label">Monteur ${index + 1}</div>
                      <div class="info-value">${esc(naam)}</div>
                    </div>`
                ).join("")
              }</div>`
            : "";
        return `<div class="section">
    <div class="section-title">Project- en werkbongegevens</div>
    <table class="meta-grid">
      <tr>
        ${metaCell("Project- / werkbonnaam", data.title)}
        ${metaCell("Datum", uitgevoerd ? formatDate(data.workDate ?? data.plannedDate) : "", true)}
      </tr>
      <tr>
        ${metaCell("Opdrachtgever", opdrachtgever || data.customer.name)}
        ${opdrachtnummerKlant
            ? metaCell("Opdrachtnummer opdrachtgever", opdrachtnummerKlant, true)
            : `<td class="meta-right"></td>`}
      </tr>
    </table>
    ${monteurRow}
  </div>`;
    })()}

  <!-- OMSCHRIJVING -->
  ${data.description ? `
  <div class="section">
    <div class="section-title">Omschrijving werkzaamheden</div>
    <div class="description-box">${esc(data.description)}</div>
  </div>` : ""}

  <!-- UREN -->
  ${data.hours.length > 0 ? `
  <div class="section">
    <div class="section-title">Uren &amp; reiskosten</div>
    <table>
      <thead><tr>
        <th>Datum</th><th>Uren</th><th>Reistijd (u)</th><th>KM</th><th>Hotel</th>
      </tr></thead>
      <tbody>
        ${data.hours.map(item=>`<tr>
          <td>${formatDate(item.date)}</td>
          <td>${formatNumber(Number(item.hours),1)}</td>
          <td>${formatNumber(Number(item.travelTime),1)}</td>
          <td>${formatNumber(Number(item.kilometers),0)}</td>
          <td>${item.hotel ? "✓" : ""}</td>
        </tr>`).join("")}
      </tbody>
      <tfoot><tr>
        <td>Totaal</td>
        <td>${formatNumber(totalHours,1)}</td>
        <td>${formatNumber(totalTravel,1)}</td>
        <td>${formatNumber(totalKm,0)}</td>
        <td></td>
      </tr></tfoot>
    </table>
  </div>` : ""}

  <!-- HARDWARE -->
  ${data.hardware.some((item)=>[
      item.name,item.brand,item.model,item.serialNumber,item.location,item.quantity
    ].some((value)=>valueOrEmpty(value))) ? `
  <div class="section">
    <div class="section-title">Hardware</div>
    <table>
      <thead><tr>
        <th>Naam</th><th>Merk</th><th>Model</th><th>Serienummer</th><th>Aantal</th><th>Locatie</th>
      </tr></thead>
      <tbody>
        ${data.hardware.filter((item)=>[
          item.name,item.brand,item.model,item.serialNumber,item.location,item.quantity
        ].some((value)=>valueOrEmpty(value))).map(item=>`<tr>
          <td>${esc(item.name)}</td>
          <td>${esc(item.brand)}</td>
          <td>${esc(item.model)}</td>
          <td style="font-family:monospace">${esc(item.serialNumber)}</td>
          <td>${item.quantity}</td>
          <td>${esc(item.location)}</td>
        </tr>`).join("")}
      </tbody>
    </table>
  </div>` : ""}

  <!-- OPLEVERFORMULIER -->
  ${(() => {
        const fotos = veiligeFotos.length > 0 ? `
  <div class="section photos-page">
    <div class="section-title">Foto's van de installatie</div>
    <div class="photo-grid">
      ${veiligeFotos.map(foto=>{
        const afbeelding = `<img src="${esc(foto.url)}" alt="Werkbonfoto" onerror="const item=this.closest('.photo-item');const section=item.closest('.section');item.remove();if(!section.querySelector('.photo-item'))section.remove()" />`;
        return `
        <div class="photo-item">
          <a href="${esc(foto.url)}" target="_blank" rel="noopener noreferrer" class="photo-link">${afbeelding}</a>
          ${foto.caption ? `<div class="photo-caption">${esc(foto.caption)}</div>` : ""}
          <div class="photo-original">Klik voor origineel ↗</div>
        </div>
      `}).join("")}
    </div>
  </div>` : "";
        const { modules, checklist } = opleverSections(
            oplever,
            data.engineerName,
            data.extraEngineerNames ?? []
        );
        return `${modules}${customFieldsSection(data.customerSchema, oplever.custom)}${fotos}
  <div class="last-page">
    ${checklist}
    <div class="section">
    <div class="section-title">Afronding</div>
    <table class="qa">
      ${row(
        "Werkzaamheden gereed?",
        oplever.afronding.werkzaamhedenGereed === "gereed"
          ? chipSvg("Gereed","yes")
          : oplever.afronding.werkzaamhedenGereed === "niet_gereed"
            ? chipSvg("Niet gereed","no")
            : oplever.afronding.werkzaamhedenGereed === "nog_af_te_ronden"
              ? chipSvg("Nog af te ronden","warn")
              : chipSvg("Niet ingevuld","empty")
      )}
      ${oplever.afronding.nietGereedOmschrijving ? row("Omschrijving niet gereed", textAnswer(oplever.afronding.nietGereedOmschrijving)) : ""}
      ${oplever.afronding.vervolgafspraken ? row("Nog af te ronden / vervolgafspraken / advies aan klant", textAnswer(oplever.afronding.vervolgafspraken)) : ""}
      ${oplever.afronding.meerwerkGehad === true ? row("Meerwerk gehad?", chipSvg("Ja","yes")) : oplever.afronding.meerwerkGehad === false ? row("Meerwerk gehad?", chipSvg("Nee","no")) : ""}
      ${oplever.afronding.meerwerkUren ? row("Meerwerk uren", textAnswer(oplever.afronding.meerwerkUren)) : ""}
      ${oplever.afronding.meerwerkOpmerkingen ? row("Opmerkingen meerwerk", textAnswer(oplever.afronding.meerwerkOpmerkingen)) : ""}
      ${oplever.afronding.meerwerkMateriaal ? row("Meerwerk- en materiaal geleverd", textAnswer(oplever.afronding.meerwerkMateriaal)) : ""}
      ${oplever.afronding.meerwerkInOpdrachtVan ? row("Meerarbeid en -materialen geleverd in opdracht van", textAnswer(oplever.afronding.meerwerkInOpdrachtVan)) : ""}
      ${oplever.afronding.netwerkGecontroleerdDoor ? row("Netwerkverbinding mediaspelers gecontroleerd door", textAnswer(oplever.afronding.netwerkGecontroleerdDoor)) : ""}
    </table>
    </div>
    ${(handtekeningUrl || data.signedBy || oplever.afronding.contactpersoon) ? `<div class="section">
    <div class="section-title">Handtekening</div>
    <div>
      <div class="info-value" style="margin-bottom:6px"><strong>Ondertekend door:</strong> ${esc(data.signedBy) || esc(oplever.afronding.contactpersoon) || "Onbekend"}${data.signedAt ? ` · ${formatDateTime(data.signedAt)}` : ""}</div>
      <div class="sig-box">
        <svg class="sig-frame" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 100" preserveAspectRatio="none">
          <rect x="1" y="1" width="398" height="98" rx="12" ry="12" fill="#ffffff" stroke="#e6ebf2" stroke-width="1.5"/>
        </svg>
        <div class="sig-inner">
        ${handtekeningUrl ? `<img src="${esc(handtekeningUrl)}" class="sig-img" alt="Handtekening klant" />` : `<div class="sig-line">Handtekening niet als afbeelding beschikbaar</div>`}
        </div>
      </div>
    </div>
  </div>` : ""}
    <div class="footer">
    <div class="footer-meta">
      <div style="font-weight:700;color:#1e293b;margin-bottom:2px">MDB Networks</div>
      <div>Opdrachtnummer: ${esc(data.number)}</div>
      <div>Gegenereerd: ${formatDateTime(new Date())}</div>
    </div>
  </div>
  </div>`;
    })()}

</div>
</body>
</html>`;

}




export async function generateWorkorderHtmlPdf(
    data:WorkorderHtmlPdfInput,
    appUrl:string
):Promise<Buffer> {


    try {
        return await renderWorkorderPdfWithBrowser(data, appUrl);
    } catch (error) {
        console.error("HTML PDF (puppeteer) mislukt, fallback pdf-lib:", error);
        return await renderWorkorderPdfWithPdfLib(data, appUrl);
    }

}


async function renderWorkorderPdfWithPdfLib(
    data:WorkorderHtmlPdfInput,
    appUrl:string
):Promise<Buffer> {

    const oplever = mergeOpleverData(data.formData);

    const bytes = await generateOpleverPdf({
        number: data.number,
        title: data.title,
        customerName: data.customer.name,
        customerAddress: data.customer.address,
        projectName: data.projectName,
        customerOrderNumber: data.customerOrderNumber,
        date: data.plannedDate || data.workDate,
        engineers: uniqueNames(
            data.engineerName,
            ...(data.extraEngineerNames ?? []),
            oplever.tarief.monteur2,
            oplever.tarief.monteur3,
            oplever.tarief.monteur4
        ),
        hoursTotal: data.hours.reduce(
            (sum, item) => sum + Number(item.hours),
            0
        ),
        materials: (data.hardware ?? []).map((item) => ({
            name: item.name,
            quantity: item.quantity,
            unit: null,
        })),
        photos: data.photos
            .map((foto)=>({
                ...foto,
                url:resolveAssetUrl(foto.url, appUrl),
            }))
            .filter((foto)=>Boolean(foto.url)),
        signatureUrl:resolveAssetUrl(
            data.signatureUrl || oplever.afronding.handtekening,
            appUrl
        ),
        signedBy:data.signedBy || oplever.afronding.contactpersoon || null,
        signedAt: data.signedAt,
        formData: data.formData,
    });

    return Buffer.from(bytes);
}


async function renderWorkorderPdfWithBrowser(
    data:WorkorderHtmlPdfInput,
    appUrl:string
):Promise<Buffer> {


    const logoDataUrl = mdbLogoDataUrl();


    const html =
        generateHtml(
            data,
            logoDataUrl,
            appUrl
        );


    const browser =
        await launchBrowserForPdf();


    try {

        const page =
            await browser.newPage();

        await page.setContent(html,{
            waitUntil:"domcontentloaded",
            timeout:45_000
        });

        // Korte pauze zodat externe foto-URL's kunnen laden (zonder networkidle0).
        await new Promise((resolve)=>setTimeout(resolve,2_000));

        const pdf =
            await page.pdf({
                format:"A4",
                margin:{
                    top:"0",
                    right:"0",
                    bottom:"0",
                    left:"0"
                },
                printBackground:true
            });

        return Buffer.from(pdf);

    } finally {

        await browser.close();

    }

}
