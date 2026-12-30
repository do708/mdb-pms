import { downloadStoredFileFromUrl } from "@/lib/attachments/storage";
import { nasPathFromStored } from "@/lib/nas/synologyConfig";
import { launchBrowserForPdf } from "@/lib/pdf/launchBrowserForPdf";
import { generateOpleverPdf } from "@/lib/pdf/opleverPdf";
import { mdbLogoDataUrl } from "@/lib/pdf/mdbBrand";


import {
    ExtraKosten,
    OpleverData,
    SchermBlok,
    mergeOpleverData,
    parseAantal,
    resizeMediaplayerItems,
} from "@/types/oplever";
import {
    audioBlokkenVoorPdf,
    audioTabelrijen,
    materiaalSnTabelrijen,
} from "@/lib/pdf/opleverMateriaalRijen";
import {
    summarizeVoorziening,
    werkzaamheidLabel,
    beugelLabel,
    schermHeeftGegevens,
    splitMerkType,
} from "@/types/installatieRuimtes";
import {
    OPLEVER_WERKZAAMHEDEN,
    VIDEOWALL_SOORTEN,
    isOpleverWerkzaamheid,
    vakTitel,
    videowallStorageKey,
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
import {
    uitgevoerdeWerkzaamhedenSamenvatting,
    werkzaamhedenOverzichtRijen,
} from "@/lib/pdf/werkzaamhedenOverzicht";
import { alleOpleverSerienummers } from "@/lib/pdf/opleverSerienummers";
import {
    plusIntakeAantallen,
    plusIntakeSamenvatting,
    plusIndoorLocatieLabel,
    type PlusIntakeData,
    type PlusSchermPositie,
} from "@/lib/workorders/plusIntakePlaatsbepaling";



// ---------- formatters (nl-NL) ----------

function formatDate(
    date:Date | null | undefined
):string {

    if(!date) return "";

    return date.toLocaleDateString("nl-NL",{
        day:"2-digit",
        month:"2-digit",
        year:"numeric"
    });

}


function formatDateTime(
    date:Date | null | undefined
):string {

    if(!date) return "";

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
    value:unknown
):string {
    if(value === null || value === undefined){
        return "";
    }
    if(typeof value === "number"){
        return Number.isFinite(value) ? String(value) : "";
    }
    if(typeof value === "boolean"){
        return value ? "Ja" : "Nee";
    }
    if(typeof value !== "string"){
        return "";
    }

    return value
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


function audioMontageTabel(blok:ReturnType<typeof audioBlokkenVoorPdf>[number]["blok"]):string {
    return dataTable(
        ["Onderdeel","Aantal","Merk","Type","S/N"],
        audioTabelrijen(blok),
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

    projectNumber?:string | null;

    customerOrderNumber?:string | null;

    executionAddress?:string | null;

    contactName?:string | null;

    contactPhone?:string | null;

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

    return "";

}


function choicePill(
    value:string
):string {

    if(!value){
        return "";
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


function isEmptyPdfAnswer(answer:string):boolean {
    const t = answer.trim();
    if(!t){
        return true;
    }
    if(t.includes("Niet ingevuld")){
        return true;
    }
    return />—</.test(t) || t === "—";
}

function row(
    label:string,
    answer:string
):string {

    if(isEmptyPdfAnswer(answer)){
        return "";
    }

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

    const colHas = headers.map((header, index)=>
        /^(s\/n|serienummer|benaming|naam)$/i.test(header.trim())
        || filledRows.some((cells)=>valueOrEmpty(cells[index]))
    );
    const visHeaders = headers.filter((_, index)=>colHas[index]);
    const visWidths = colWidths.filter((_, index)=>colHas[index]);
    const visRows = filledRows.map((cells)=>
        cells.filter((_, index)=>colHas[index])
    );

    const colgroup = visWidths.length === visHeaders.length
        ? `<colgroup>${visWidths.map((width)=>`<col style="width:${width}" />`).join("")}</colgroup>`
        : "";

    return `<table class="${className}">
      ${colgroup}
      <thead><tr>${visHeaders.map((header)=>`<th>${esc(header)}</th>`).join("")}</tr></thead>
      <tbody>
        ${visRows.map((cells)=>`<tr>${cells.map((cell)=>`<td>${esc(valueOrEmpty(cell))}</td>`).join("")}</tr>`).join("")}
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
                bevestigingSoortWeergave(scherm.beugel) || beugelLabel(scherm.beugel) || scherm.beugel,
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
    "";

}




function plusVraag(label:string, value:string):string {
    const antwoord = (value || "").trim();
    if(!antwoord){
        return "";
    }
    return `<tr>
        <td class="q">${esc(label)}</td>
        <td class="a">${textAnswer(antwoord)}</td>
    </tr>`;
}

function plusFotoBlok(label:string, url:string):string {
    if(!(url || "").trim()){
        return "";
    }
    return `<tr><td colspan="2">
      <div class="info-label">${esc(label)}</div>
      <img src="${esc(url)}" alt="${esc(label)}" style="max-height:280px;max-width:100%;width:100%;object-fit:contain;border-radius:8px;background:#f8fafc" />
    </td></tr>`;
}

function plusSectie(titel:string, rijen:string[]):string {
    const inhoud = rijen.filter(Boolean);
    if(inhoud.length === 0){
        return "";
    }
    return `${plusKopRij(titel)}${inhoud.join("")}`;
}

function plusKeuze(
    value:string,
    anders:string
):string {
    if((value || "").trim().toLowerCase() === "anders"){
        return anders || "Anders";
    }
    return value;
}

function plusCm(value:string):string {
    const v = (value || "").trim();
    if(!v){
        return "";
    }
    return /cm$/i.test(v) ? v : `${v} cm`;
}

function plusKopRij(titel:string):string {
    return `<tr><td colspan="2" style="padding-top:10px;font-weight:700;font-size:10px;color:#1e293b;border-bottom:1px solid #e6ebf2">${esc(titel)}</td></tr>`;
}

function plusPositieRows(
    p:PlusSchermPositie,
    variant:"etalage" | "tourniquet" | "indoor"
):string {
    const outdoor = variant !== "indoor";
    const beugel = plusKeuze(p.beugel, p.beugelAnders);
    const bestaande = plusKeuze(p.bestaande, p.bestaandeAnders);
    const vloer = plusKeuze(p.materiaalVloer, p.materiaalVloerAnders);
    const plafond = plusKeuze(p.materiaalPlafond, p.materiaalPlafondAnders);
    const meerwerkPlafond = plusKeuze(
        p.meerwerkPlafond,
        p.meerwerkPlafondAnders
    );
    const meerwerk =
        p.meerwerk === "Ja"
            ? (p.meerwerkToelichting
                ? `Ja — ${p.meerwerkToelichting}`
                : "Ja")
            : p.meerwerk;

    const vragen:string[] = [];

    if(variant === "indoor"){
        vragen.push(plusVraag(
            "Schermlocatie:",
            plusIndoorLocatieLabel(p.locatieKey, p.locatieAnders)
        ));
    }

    vragen.push(plusSectie("Situatie:", [
        plusVraag(
            "Bestaande situatie (is er al een scherm aanwezig?):",
            bestaande
        ),
        variant === "tourniquet"
            ? plusVraag("Lexaan-element aanwezig?", p.lexaan)
            : "",
        plusVraag("Nieuwe situatie:", p.nieuwe),
        variant === "etalage"
            ? plusVraag(
                'Is het eventueel mogelijk om een 75" scherm in behuizing te monteren?',
                p.mogelijk75
            )
            : "",
        plusVraag("Nieuwe beugel nodig?", beugel),
    ]));

    if(outdoor){
        vragen.push(plusSectie("Plafond / vloer:", [
            plusVraag("Materiaal vloer:", vloer),
            plusVraag("Boren in vloer toegestaan?", p.borenVloer),
            plusVraag("Vloerverwarming aanwezig?", p.vloerverwarming),
            plusVraag("Hoogte tot systeemplafond:", plusCm(p.hoogteSysteemPlafond)),
            plusVraag("Hoogte tot bouwkundig plafond:", plusCm(p.hoogteBouwkundigPlafond)),
            plusVraag("Materiaal bouwkundig plafond:", plafond),
            plusVraag("Meerwerk:", meerwerkPlafond),
        ]));
        vragen.push(plusSectie("Voorziening:", [
            plusVraag("Vrije WCD aanwezig (binnen 3 meter)?", p.wcd),
            p.wcd === "Nee"
                ? plusFotoBlok(`Foto markering WCD —`, p.wcdFotoUrl)
                : "",
            plusVraag(
                "Vrije netwerkaansluiting aanwezig (binnen 3 meter)?",
                p.netwerk
            ),
            p.netwerk === "Nee"
                ? plusFotoBlok("Foto markering netwerk", p.netwerkFotoUrl)
                : "",
            plusVraag("Obstakels aanwezig op plaats van scherm?", p.obstakels),
            p.obstakels === "Ja"
                ? plusFotoBlok("Foto obstakel", p.obstakelFotoUrl)
                : "",
        ]));
    } else {
        vragen.push(plusVraag("Demontage gewenst?", p.demontage));
        vragen.push(plusVraag("Afvoeren bestaande schermen gewenst?", p.afvoeren));
        vragen.push(plusVraag("Meerwerk?", meerwerk));
        vragen.push(plusVraag("Is er op deze positie 1× stroom aanwezig?", p.stroom));
        if(p.stroom === "Nee"){
            vragen.push(plusFotoBlok("Foto geen stroom", p.stroomFotoUrl));
        }
        vragen.push(plusVraag("Is er op deze positie 1× netwerk aanwezig?", p.netwerk));
        if(p.netwerk === "Nee"){
            vragen.push(plusFotoBlok("Foto geen netwerk", p.netwerkFotoUrl));
        }
    }

    vragen.push(plusVraag("Opmerkingen:", p.bijzonderheden));
    vragen.push(plusFotoBlok("Foto locatie", p.fotoUrl));
    return vragen.join("");
}

function plusSchermPagina(
    naam:string,
    p:PlusSchermPositie,
    variant:"etalage" | "tourniquet" | "indoor"
):string {
    return `
  <div class="page-break"></div>
  <div class="section">
    <div class="section-title">${esc(naam)}</div>
    <table class="qa">
      ${plusPositieRows(p, variant)}
    </table>
  </div>`;
}

function plusSchermPaginas(
    titel:string,
    schermen:PlusSchermPositie[],
    variant:"etalage" | "tourniquet" | "indoor"
):string {
    return schermen
        .map((p, i)=>{
            const naam = variant === "indoor"
                ? plusIndoorLocatieLabel(p.locatieKey, p.locatieAnders)
                    || `Indoorscherm ${i + 1}`
                : `${titel} ${i + 1}`;
            return plusSchermPagina(naam, p, variant);
        })
        .join("");
}

function plusIntakePdf(data:PlusIntakeData):string {
    const a = plusIntakeAantallen(data);
    const samenvatting = plusIntakeSamenvatting(data);
    const heeftInhoud =
        Boolean(data.locatieObject || data.winkelnaam || data.adres)
        || (data.etalageSchermen || []).length > 0
        || (data.tourniquetSchermen || []).length > 0
        || (data.indoorSchermen || []).length > 0;

    if(!heeftInhoud){
        return "";
    }

    const object = (data.locatieObject || "").trim().toLowerCase();
    const toonOutdoor = object === "outdoor" || object === "beide";
    const toonIndoor = object === "indoor" || object === "beide";

    const schermen = [
        toonOutdoor
            ? plusSchermPaginas("Etalagescherm", data.etalageSchermen || [], "etalage")
            : "",
        toonOutdoor
            ? plusSchermPaginas("Tourniquetscherm", data.tourniquetSchermen || [], "tourniquet")
            : "",
        toonIndoor
            ? plusSchermPaginas("Indoorscherm", data.indoorSchermen || [], "indoor")
            : "",
    ].join("");

    const opmerkingen = [
        ...(toonOutdoor ? data.etalageSchermen || [] : []),
        ...(toonOutdoor ? data.tourniquetSchermen || [] : []),
        ...(toonIndoor ? data.indoorSchermen || [] : []),
    ]
        .map((p)=> (p.bijzonderheden || "").trim())
        .filter(Boolean);

    const tabel = samenvatting.length
        ? dataTable(
            ["Type","Locatie","Bestaand","Nieuw","Beugel","Stroom","Netwerk"],
            samenvatting.map((rij)=>[
                rij.type,
                rij.locatie,
                rij.bestaande || "—",
                rij.nieuwe || "—",
                rij.beugel || "—",
                rij.stroom || "—",
                rij.netwerk || "—",
            ])
        )
        : "";

    return `
  <div class="section">
    <div class="section-title">Locatiegegevens</div>
    <table class="qa">
      ${plusVraag("Winkelnummer:", data.winkelnummer)}
      ${plusVraag("Winkelnaam:", data.winkelnaam)}
      ${plusVraag("Adres:", data.adres)}
      ${plusVraag("Locatie object:", data.locatieObject)}
      ${plusVraag("Intake uitgevoerd door:", data.uitgevoerdDoor)}
      ${plusVraag("Contactpersoon tijdens intake:", data.contactpersoon)}
      ${plusVraag("Datum intake:", data.datumIntake)}
      ${plusFotoBlok("Foto winkel - Entree", data.fotoEntreeUrl)}
    </table>
  </div>
  ${schermen}
  <div class="page-break"></div>
  <div class="section">
    <div class="section-title">Overzicht</div>
    <table class="qa">
      ${plusVraag("Ingevulde schermen:", String(a.totaal))}
      ${a.etalage ? plusVraag("Etalagescherm:", String(a.etalage)) : ""}
      ${a.tourniquet ? plusVraag("Tourniquetscherm:", String(a.tourniquet)) : ""}
      ${a.indoor ? plusVraag("Indoorscherm:", String(a.indoor)) : ""}
    </table>
    ${plusFotoBlok("Plattegrond", data.plattegrondUrl)}
    ${tabel}
    ${opmerkingen.length
        ? `<div class="section-title" style="margin-top:14px">Opmerkingen</div>
    <table class="qa">${opmerkingen.map((tekst)=>plusVraag("Opmerking:", tekst)).join("")}</table>`
        : ""}
    <div class="section-title" style="margin-top:14px">Ondertekend door</div>
    <table class="qa">
      ${plusVraag("Naam CP:", data.naamCp)}
      ${data.handtekening
          ? `<tr><td colspan="2"><div class="info-label">Handtekening</div><img src="${esc(data.handtekening)}" alt="Handtekening" style="max-height:110px" /></td></tr>`
          : ""}
    </table>
  </div>
    `;
}

function opleverSections(
    data:OpleverData,
    monteur1:string | null,
    extraEngineerNames:string[] = []
):{ modules:string; checklist:string } {

    if((data.plusIntake?.locatieObject || "").trim()){
        return {
            modules: plusIntakePdf(data.plusIntake),
            checklist: "",
        };
    }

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
        const apparaatRijen:(string | number)[][] = [];
        if(
            v.playerMerk
            || v.playerType
            || v.playerSerienummer
            || v.playerMac
        ){
            apparaatRijen.push([
                "Aansturing",
                v.playerMerk,
                v.playerType,
                v.playerSerienummer,
                v.playerMac ? `MAC ${v.playerMac}` : "",
            ]);
        }
        if(
            v.controllerMerk
            || v.controllerType
            || v.controllerSerienummer
            || v.controllerIp
        ){
            apparaatRijen.push([
                "Controller",
                v.controllerMerk,
                v.controllerType,
                v.controllerSerienummer,
                v.controllerIp ? `IP ${v.controllerIp}` : "",
            ]);
        }
        const apparaatTabel = apparaatRijen.length > 0
            ? `<p class="table-sub">Aansturing / controller</p>${dataTable(
                ["Onderdeel","Merk","Type","Serienummer","MAC / IP"],
                apparaatRijen,
                "data-table",
                ["20%","18%","18%","24%","20%"]
              )}`
            : "";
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
            v.orientatie ? row("Oriëntatie", textAnswer(v.orientatie)) : "",
            v.stroom ? row("Stroom binnen 3 meter?", textAnswer(v.stroom)) : "",
            v.internet ? row("Internet binnen 3 meter?", textAnswer(v.internet)) : "",
            paneelRows,
            apparaatTabel ? `<tr><td colspan="2">${apparaatTabel}</td></tr>` : ""
        ].join("");
    };

    const videowallPdfSlots = VIDEOWALL_SOORTEN.flatMap((soort)=>
        OPLEVER_WERKZAAMHEDEN.map((item)=>{
            const type = item.key;
            const storageKey = videowallStorageKey(soort.key, type);
            const items = videowallItemsVoorType(i, storageKey);
            const legacy = videowallItemsVoorType(i, type).filter((row)=>{
                const veldType = (row.type || "").trim();
                return soort.key === "led" ? veldType === "LED" : veldType !== "LED";
            });
            const lijst = items.length > 0
                ? items
                : legacy.length > 0
                  ? legacy
                  : [i.videowallPerType?.[storageKey] || {}];
            const gevuld = lijst.some((row)=>
                Object.values(row).some((v)=>String(v || "").trim())
            );
            if(!gevuld){
                return "";
            }
            const meerdere = lijst.length > 1;
            return lijst.map((velden, index)=>
                qaBlock(
                    meerdere
                        ? `${vakTitel(soort.label, type)} ${index + 1}`
                        : vakTitel(soort.label, type),
                    videowallRowsVanVelden(velden)
                )
            ).join("");
        })
    ).join("");

    const videowallPdfBlocks =
        videowallPdfSlots
        ? videowallPdfSlots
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
            const stored = i.mediaplayersItemsPerType?.[item.key];
            const n = Math.max(parseAantal(aantal), stored?.length ?? 0);
            if(n <= 0){
                return "";
            }
            const items = resizeMediaplayerItems(stored, n);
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

    const audioPdfBlocks = (()=>{
        const blokken = audioBlokkenVoorPdf(data);
        if(blokken.length > 0){
            return blokken.map(({ titel, status, blok })=>
                cardSection(
                    titel,
                    [
                        status ? `<p class="table-sub">${esc(status)}</p>` : "",
                        audioMontageTabel(blok)
                    ].join("")
                )
            ).join("");
        }
        return qaBlock(
            "Audio",
            i.audioAndersTekst
                ? row(
                    i.audioAndersTekst + (i.audioAndersAantal ? " (aantal)" : ""),
                    textAnswer(i.audioAndersAantal || "Ja")
                  )
                : ""
          );
    })();


    const modules = `
  ${qaBlock("Tarief &amp; Uren", `
      ${t.voorrijtarief === true ? row("Voorrijtarief?", chipSvg("Vast","yes")) : ""}
      ${t.voorrijtarief === false && (t.kilometers || t.reisuren) ? row("Voorrijtarief?", chipSvg("KM's + Uren","no")) : ""}
      ${t.voorrijtarief === false && t.kilometers ? row("Aantal gereden kilometers",textAnswer(t.kilometers)) : ""}
      ${t.voorrijtarief === false && t.reisuren ? row("Reisuren",textAnswer(t.reisuren)) : ""}
      ${urenRows}
      ${kostenRows}
  `)}

  ${plusIntakePdf(data.plusIntake)}

  ${schermenPdfByType || videowallPdfBlocks || kioskPdfBlocks || mediaplayersPdfBlocks || audioPdfBlocks
      ? `<div class="section-title section-title-sm">Installatie werkzaamheden</div>`
      : ""}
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
  ${i.opmerkingen ? `<div class="section" style="margin-top:22px">
    <div class="section-title">Opmerkingen</div>
    <div class="description-box">${esc(i.opmerkingen)}</div>
  </div>` : ""}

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
                                  ? (item.aantal ? `Uren: ${item.aantal}` : "Ja")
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

      const spareBlok = spare === null ? "" : `
          <tr><td colspan="2" style="padding-top:6px;font-weight:700;color:#0f172a">Reserveapparatuur</td></tr>
          ${row("Reserveapparatuur geïnstalleerd?", pill(spare))}
          ${spare === true ? spareRegels : ""}
          ${spare === true && data.evalue8SpareMelding !== null ? row("Gemeld bij eValue8?", pill(data.evalue8SpareMelding)) : ""}
      `;

      if(!gekozenRegels && !spareBlok){ return ""; }

      return `
        <div class="section">
          <div class="section-title">eValue8 — installatie</div>
          <table class="qa">
            ${gekozenRegels}
            ${spareBlok}
          </table>
        </div>`;
  })()}

  ${cardSection(
      "Hardware geïnstalleerd / gedemonteerd",
      dataTable(
          ["Geïnstalleerd / gedemonteerd","Benaming","Merk","Type","Serienummer","MAC Address"],
          data.hardware.map((h)=>[
              h.actie,h.benaming,h.merk,h.type,h.serienummer,h.macAddress
          ]),
          "hardware-table"
      )
  )}

  ${
    (
        materiaalRegels.length > 0
        || materiaalSnTabelrijen(m).length > 0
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
    ${(()=>{
        const snRijen = materiaalSnTabelrijen(m);
        if(snRijen.length === 0){
            return "";
        }
        return `<p class="table-sub">Merk, type en serienummers</p>${dataTable(
            ["Onderdeel","Aantal","Merk","Type","S/N"],
            snRijen,
            "data-table",
            ["24%","12%","20%","22%","22%"]
        )}`;
    })()}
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

    const plusData = oplever.plusIntake;
    const isPlusPdf = Boolean(
        (plusData?.locatieObject || "").trim()
        || (plusData?.etalageSchermen || []).length
        || (plusData?.tourniquetSchermen || []).length
        || (plusData?.indoorSchermen || []).length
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
  @page { size: A4; margin: 12mm 0 14mm 0; }
  .page { width: 210mm; padding: 8mm 14mm 10mm; }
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
  .company-block { display: flex; flex-direction: column; justify-content: center; }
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
    break-inside: avoid;
    page-break-inside: avoid;
  }
  .last-page .section { margin-top: 8px; margin-bottom: 8px; }
  .last-page .qa td { padding: 3px 8px; }
  .last-page .sig-img { max-height: 64px; }
  .last-page .sig-box, .last-page .sig-inner { min-height: 58px; }
  .last-page .footer { margin-top: 12px; }
  .module-card { border: 1px solid #e6ebf2; border-radius: 9px; padding: 9px; }
  .module-card .section-title {
    margin: -9px -9px 9px; border-radius: 8px 8px 0 0; font-size: 9px;
  }
  .section-title {
    font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.9px;
    color: #0a2540; margin-bottom: 9px; padding: 6px 0 6px 11px;
    border-left: 4px solid #d6007e; background: #f4f7fb; border-radius: 0 4px 4px 0;
  }
  .section-title-sm { font-size: 9px; }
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
  .photo-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 4px; }
  .photo-item { break-inside: avoid; page-break-inside: avoid; border: 1px solid #e6ebf2; border-radius: 6px; overflow: hidden; }
  .photo-link { display: block; text-decoration: none; line-height: 0; }
  .photo-item img { width: 100%; height: 268px; object-fit: cover; object-position: center; display: block; background: #f8fafc; }
  .photo-caption { font-size: 8.5px; color: #334155; padding: 4px 6px 2px; background: #f4f7fb; text-align: center; }
  .photo-original { font-size: 7px; color: #64748b; padding: 0 6px 4px; background: #f4f7fb; text-align: center; }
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
           <div class="company-block">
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
  ${isPlusPdf ? "" : (()=>{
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
            value.trim()
            ? `<td class="${right ? "meta-right" : ""}">
              <div class="info-label">${esc(label)}</div>
              <div class="info-value">${esc(value)}</div>
            </td>`
            : "";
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
        const cells = [
            metaCell("Werkbonnummer", data.number),
            metaCell("Datum", uitgevoerd ? formatDate(data.workDate ?? data.plannedDate) : "", true),
            metaCell("Opdrachtgever", opdrachtgever || data.customer.name),
            metaCell("Klant / vestiging", data.title, true),
            metaCell("Projectnummer", (data.projectNumber || "").trim()),
            opdrachtnummerKlant
                ? metaCell("Opdrachtnummer opdrachtgever", opdrachtnummerKlant, true)
                : "",
            metaCell("Contactpersoon", (data.contactName || "").trim()),
            metaCell("Telefoon contact", (data.contactPhone || data.customer.phone || "").trim(), true),
        ].filter(Boolean);
        const metaRows = [];
        for(let i = 0; i < cells.length; i += 2){
            metaRows.push(`<tr>${cells[i]}${cells[i + 1] || ""}</tr>`);
        }
        const adres = (data.executionAddress || data.customer.address || "").trim();
        const adresBlok = adres
            ? `<div style="margin-top:2px">
              <div class="info-label">Adres</div>
              <div class="info-value">${esc(adres)}</div>
            </div>`
            : "";
        const klantTekst = (data.description || "").trim();
        const samenvatting = uitgevoerdeWerkzaamhedenSamenvatting(oplever);
        const werkzaamhedenBlok =
            klantTekst || samenvatting
            ? `<div class="description-box" style="margin-top:10px">
                <div class="info-label" style="margin-bottom:4px">Werkzaamheden</div>
                ${klantTekst ? `<div class="info-value" style="margin-bottom:${samenvatting ? "6px" : "0"}">${esc(klantTekst)}</div>` : ""}
                ${samenvatting ? `<div class="info-value">${esc(samenvatting)}</div>` : ""}
              </div>`
            : "";
        return `<div class="section">
    <div class="section-title">Project- en werkbongegevens</div>
    <table class="meta-grid">
      ${metaRows.join("")}
    </table>
    ${adresBlok}
    ${werkzaamhedenBlok}
    ${monteurRow}
  </div>`;
    })()}

  ${isPlusPdf ? "" : (()=>{
        const overzicht = werkzaamhedenOverzichtRijen(oplever);
        const snRijen = alleOpleverSerienummers(oplever);
        if(overzicht.length === 0 && snRijen.length === 0){
            return "";
        }
        const overzichtTabel = overzicht.length === 0 ? "" : dataTable(
                ["Categorie","Werkzaamheid","Specificatie","Aantal"],
                overzicht.map((rij)=>[
                    rij.categorie,
                    rij.werkzaamheid,
                    rij.specificatie,
                    rij.aantal,
                ]),
                "data-table",
                ["18%","18%","52%","12%"]
            );
        const snTabel = snRijen.length > 0
            ? `<p class="table-sub">Hardware</p>${dataTable(
                ["Benaming","Merk","Type","Serienummer","Locatie / extra"],
                snRijen.map((rij)=>[
                    rij.onderdeel,
                    rij.merk,
                    rij.type,
                    rij.serienummer,
                    rij.extra,
                ]),
                "data-table",
                ["24%","16%","16%","22%","22%"]
              )}`
            : "";
        return cardSection(
            "Uitgevoerde werkzaamheden",
            `${overzichtTabel}${snTabel}`
        );
    })()}

  <!-- UREN -->
  ${!isPlusPdf && data.hours.length > 0 ? (()=>{
        const hasTravel = data.hours.some((item)=>Number(item.travelTime));
        const hasKm = data.hours.some((item)=>Number(item.kilometers));
        const hasHotel = data.hours.some((item)=>item.hotel);
        const th = (label:string)=>`<th>${label}</th>`;
        const td = (value:string)=>`<td>${value}</td>`;
        return `
  <div class="section">
    <div class="section-title">Uren &amp; reiskosten</div>
    <table>
      <thead><tr>
        ${th("Datum")}${th("Uren")}${hasTravel ? th("Reistijd (u)") : ""}${hasKm ? th("KM") : ""}${hasHotel ? th("Hotel") : ""}
      </tr></thead>
      <tbody>
        ${data.hours.map(item=>`<tr>
          ${td(formatDate(item.date))}
          ${td(formatNumber(Number(item.hours),1))}
          ${hasTravel ? td(formatNumber(Number(item.travelTime),1)) : ""}
          ${hasKm ? td(formatNumber(Number(item.kilometers),0)) : ""}
          ${hasHotel ? td(item.hotel ? "✓" : "") : ""}
        </tr>`).join("")}
      </tbody>
      <tfoot><tr>
        ${td("Totaal")}
        ${td(formatNumber(totalHours,1))}
        ${hasTravel ? td(formatNumber(totalTravel,1)) : ""}
        ${hasKm ? td(formatNumber(totalKm,0)) : ""}
        ${hasHotel ? td("") : ""}
      </tr></tfoot>
    </table>
  </div>`;
    })() : ""}

  <!-- HARDWARE -->
  ${isPlusPdf ? "" : cardSection(
      "Hardware",
      dataTable(
          ["Naam","Merk","Model","Serienummer","Aantal","Locatie"],
          data.hardware.map((item)=>[
              item.name,
              item.brand,
              item.model,
              item.serialNumber,
              item.quantity,
              item.location,
          ])
      )
  )}

  <!-- OPLEVERFORMULIER -->
  ${(() => {
        if(isPlusPdf){
            return plusIntakePdf(plusData);
        }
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
    ${(()=>{
        const afrondingRows = [
      row(
        "Werkzaamheden gereed?",
        oplever.afronding.werkzaamhedenGereed === "gereed"
          ? chipSvg("Gereed","yes")
          : oplever.afronding.werkzaamhedenGereed === "niet_gereed"
            ? chipSvg("Niet gereed","no")
            : oplever.afronding.werkzaamhedenGereed === "nog_af_te_ronden"
              ? chipSvg("Nog af te ronden","warn")
              : ""
      ),
      oplever.afronding.nietGereedOmschrijving ? row("Omschrijving niet gereed", textAnswer(oplever.afronding.nietGereedOmschrijving)) : "",
      oplever.afronding.vervolgafspraken ? row("Nog af te ronden / vervolgafspraken / advies aan klant", textAnswer(oplever.afronding.vervolgafspraken)) : "",
      oplever.afronding.meerwerkGehad === true ? row("Meerwerk gehad?", chipSvg("Ja","yes")) : oplever.afronding.meerwerkGehad === false ? row("Meerwerk gehad?", chipSvg("Nee","no")) : "",
      oplever.afronding.meerwerkUren ? row("Meerwerk uren", textAnswer(oplever.afronding.meerwerkUren)) : "",
      oplever.afronding.meerwerkOpmerkingen ? row("Opmerkingen meerwerk", textAnswer(oplever.afronding.meerwerkOpmerkingen)) : "",
      oplever.afronding.meerwerkMateriaal ? row("Meerwerk- en materiaal geleverd", textAnswer(oplever.afronding.meerwerkMateriaal)) : "",
      oplever.afronding.meerwerkInOpdrachtVan ? row("Meerarbeid en -materialen geleverd in opdracht van", textAnswer(oplever.afronding.meerwerkInOpdrachtVan)) : "",
      oplever.afronding.netwerkGecontroleerdDoor ? row("Netwerkverbinding mediaspelers gecontroleerd door", textAnswer(oplever.afronding.netwerkGecontroleerdDoor)) : "",
        ].join("");
        return qaBlock("Afronding", afrondingRows);
    })()}
    ${(handtekeningUrl || data.signedBy || oplever.afronding.contactpersoon) ? `<div class="section">
    <div class="section-title">Handtekening</div>
    <div>
      <div class="info-value" style="margin-bottom:6px">${
        (data.signedBy || oplever.afronding.contactpersoon)
        ? `<strong>Ondertekend door:</strong> ${esc(data.signedBy || oplever.afronding.contactpersoon || "")}${data.signedAt ? ` · ${formatDateTime(data.signedAt)}` : ""}`
        : (data.signedAt ? `<strong>Ondertekend:</strong> ${formatDateTime(data.signedAt)}` : "")
      }</div>
      ${handtekeningUrl ? `<div class="sig-box">
        <svg class="sig-frame" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 100" preserveAspectRatio="none">
          <rect x="1" y="1" width="398" height="98" rx="12" ry="12" fill="#ffffff" stroke="#e6ebf2" stroke-width="1.5"/>
        </svg>
        <div class="sig-inner">
        <img src="${esc(handtekeningUrl)}" class="sig-img" alt="Handtekening klant" />
        </div>
      </div>` : ""}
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




async function embedNasUrl(url: string): Promise<string> {
    if (!url || !nasPathFromStored(url)) {
        return url;
    }

    try {
        const buffer = await downloadStoredFileFromUrl(url);

        if (!buffer?.length) {
            return url;
        }

        const lower = url.toLowerCase();
        const mime = lower.includes(".png")
            ? "image/png"
            : lower.includes(".webp")
                ? "image/webp"
                : "image/jpeg";

        return `data:${mime};base64,${buffer.toString("base64")}`;
    } catch (error) {
        console.error("PDF NAS FOTO", error);
        return url;
    }
}

async function embedNasPhotos(
    photos: WorkorderHtmlPdfInput["photos"]
): Promise<WorkorderHtmlPdfInput["photos"]> {
    return Promise.all(
        photos.map(async (foto) => ({
            ...foto,
            url: await embedNasUrl(foto.url),
        }))
    );
}

async function embedPlusIntakeNas(
    data: PlusIntakeData
): Promise<PlusIntakeData> {
    async function pos(p: PlusSchermPositie): Promise<PlusSchermPositie> {
        return {
            ...p,
            fotoUrl: await embedNasUrl(p.fotoUrl),
            wcdFotoUrl: await embedNasUrl(p.wcdFotoUrl),
            stroomFotoUrl: await embedNasUrl(p.stroomFotoUrl),
            netwerkFotoUrl: await embedNasUrl(p.netwerkFotoUrl),
            obstakelFotoUrl: await embedNasUrl(p.obstakelFotoUrl),
        };
    }

    return {
        ...data,
        fotoEntreeUrl: await embedNasUrl(data.fotoEntreeUrl),
        plattegrondUrl: await embedNasUrl(data.plattegrondUrl),
        etalageSchermen: await Promise.all(
            (data.etalageSchermen || []).map(pos)
        ),
        tourniquetSchermen: await Promise.all(
            (data.tourniquetSchermen || []).map(pos)
        ),
        indoorSchermen: await Promise.all(
            (data.indoorSchermen || []).map(pos)
        ),
    };
}

export async function generateWorkorderHtmlPdf(
    data:WorkorderHtmlPdfInput,
    appUrl:string
):Promise<Buffer> {
    const mergedOplever = mergeOpleverData(data.formData);
    const withPhotos: WorkorderHtmlPdfInput = {
        ...data,
        photos: await embedNasPhotos(data.photos),
        formData: {
            ...mergedOplever,
            plusIntake: await embedPlusIntakeNas(mergedOplever.plusIntake),
        },
    };

    try {
        return await renderWorkorderPdfWithBrowser(withPhotos, appUrl);
    } catch (error) {
        console.error("HTML PDF (puppeteer) mislukt, fallback pdf-lib:", error);
        return await renderWorkorderPdfWithPdfLib(withPhotos, appUrl);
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
        executionAddress: data.executionAddress,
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

        const headerSafe = esc(data.number);
        const pdf =
            await page.pdf({
                format:"A4",
                displayHeaderFooter:true,
                headerTemplate:`<div style="font-size:8px;width:100%;padding:4px 14mm 0;color:#64748b;font-family:Arial,Helvetica,sans-serif;">MDB Networks · Werkbon ${headerSafe}</div>`,
                footerTemplate:`<div style="font-size:8px;width:100%;padding:0 14mm 4px;color:#64748b;font-family:Arial,Helvetica,sans-serif;display:flex;justify-content:space-between;"><span>Werkbon ${headerSafe}</span><span>Pagina <span class="pageNumber"></span> van <span class="totalPages"></span></span></div>`,
                margin:{
                    top:"12mm",
                    right:"0",
                    bottom:"14mm",
                    left:"0"
                },
                printBackground:true
            });

        return Buffer.from(pdf);

    } finally {

        await browser.close();

    }

}
