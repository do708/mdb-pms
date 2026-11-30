// Structuur van het opleverformulier, 1-op-1 met het InControl
// opleverdocument van MDB Networks.
//
// Wordt opgeslagen in Workorder.formData (Json).

import {
    ExtraDiensten,
    InstallatieRuimte,
    InstallatieScherm,
    StroomInternetBlok,
    emptyExtra,
    emptyRuimte,
    emptyScherm,
    emptyStroomInternet,
    hydrateSchermHardware,
    normalizeMac,
    normalizeP25WandTraject,
} from "@/types/installatieRuimtes";
import {
    isOpleverWerkzaamheid,
    type OpleverWerkzaamheid,
} from "@/lib/workorders/opleverModules";

export interface MateriaalStuk {
    merk:string;
    type:string;
    sn:string;
}

export interface MediaplayerStuk {
    merk:string;
    type:string;
    serienummer:string;
    mac:string;
    locatie:string;
}

export function emptyMateriaalStuk():MateriaalStuk {
    return { merk:"", type:"", sn:"" };
}

export function emptyMediaplayerStuk():MediaplayerStuk {
    return {
        merk:"",
        type:"",
        serienummer:"",
        mac:"",
        locatie:""
    };
}

export const OPDRACHTGEVERS = [
    "Axians",
    "Comsysco",
    "Display4All",
    "eValue8",
    "First Impression",
    "Hofcon",
    "HQ Healthcare",
    "IP Care",
    "Marketing in Beeld",
    "MDB Networks",
    "Merit Media",
    "NDI ICT Solutions",
    "Screenlink",
    "TSS Cross Media",
    "Viewie Media",
    "Virupa",
    "ZetaDisplay"
] as const;



export const BEUGEL_TYPES = [
    "Muurbeugel",
    "Zwenkbeugel",
    "Plafondbeugel 150 cm",
    "Plafondbeugel 300 cm",
    "Vloerstandaard",
    "Etalagescherm",
    "Anders"
] as const;


export const SCHERM_FORMATEN = [
    "32\"",
    "42\"",
    "50\"",
    "55\"",
    "65\"",
    "75\"",
    "86\"",
    "98\"",
    "Anders"
] as const;



export interface SchermBlok {

    status:"" | "Nieuw gemonteerd" | "Hergebruikt gemonteerd" | "Gedemonteerd";

    formaat:string;

    formaatAnders:string;

    tilhulp:boolean | null;

    aantal:string;

    orientatie:"" | "Landscape" | "Portrait";

    typeBeugel:string;

    beugelAnders:string;

    bekabeling:string;

    aantalIngesteld:string;

}



export interface ExtraKosten {

    actief:boolean;

    kosten:string;

    voorgeschoten:boolean | null;

}



export interface OpleverData {

    opdrachtgever:string;

    tarief:{
        voorrijtarief:boolean | null;
        kilometers:string;
        reisuren:string;

        // Monteur 1 is de toegewezen monteur van de werkbon.
        // Monteur 2-4 zijn hier vrij te kiezen, zoals in InControl.
        monteur2:string;
        monteur3:string;
        monteur4:string;

        urenMonteur1:string;
        urenMonteur2:string;
        urenMonteur3:string;
        urenMonteur4:string;

        parkeerkosten:ExtraKosten;
        materiaalkosten:ExtraKosten;
        sejour:ExtraKosten;
    };

    installatie:{
        // Nieuwe ruimtes-hiërarchie (digital signage werkbon)
        ruimtes:InstallatieRuimte[];
        stroomBlok:StroomInternetBlok;
        internetBlok:StroomInternetBlok;
        extra:ExtraDiensten;

        // Oude velden (backward compatible / legacy PDF)
        nieuweSchermen:boolean | null;
        nieuweFormaten:SchermBlok[];

        hergebruikteSchermen:boolean | null;
        hergebruikteFormaten:SchermBlok[];

        videowall:boolean | null;
        videowallStatus:"" | "Geïnstalleerd" | "Gedemonteerd";
        videowallHorizontaal:string;
        videowallVerticaal:string;
        videowallConfiguratie:string;
        videowallFormaat:string;
        videowallFormaatAnders:string;
        videowallAantal:string;
        videowallOrientatie:"" | "Landscape" | "Portrait";
        videowallVelden:Record<string,string>;
        videowallPerType:Partial<Record<OpleverWerkzaamheid, Record<string,string>>>;
        videowallItemsPerType:Partial<Record<OpleverWerkzaamheid, Record<string,string>[]>>;

        kiosk:boolean | null;
        kioskStatus:"" | "Geïnstalleerd" | "Gedemonteerd";
        kioskOmschrijving:string;
        kioskAantal:string;
        kioskBlokken:KioskBlok[];

        mediaplayers:"" | "Geïnstalleerd" | "Gedemonteerd";
        aantalMediaplayers:string;
        mediaplayersPerType:Partial<Record<OpleverWerkzaamheid, string>>;
        mediaplayersItemsPerType:Partial<Record<OpleverWerkzaamheid, MediaplayerStuk[]>>;

        audio:boolean | null;
        audioStatus:"" | "Geïnstalleerd" | "Gedemonteerd";
        audioSpeler:string;
        audioVersterker:string;
        audioVolumeregelaar:string;
        audioSpeakers:string;
        audioSpeakersWand:string;
        audioSpeakersPlafond:string;
        audioSpeakersSubwoofers:string;
        audioSpeakerKabelZelf:boolean | null;
        audioSpeakerKabelMeter:string;
        audioAndersTekst:string;
        audioAndersAantal:string;
        audioOmschrijving:string;
        audioAantal:string;
        audioSpelerItems:MateriaalStuk[];
        audioVersterkerItems:MateriaalStuk[];
        audioVolumeregelaarItems:MateriaalStuk[];
        audioPerType:Partial<Record<OpleverWerkzaamheid, AudioTypeBlok>>;

        isProject:boolean | null;
        projectNummer:string;

        opmerkingen:string;
    };

    materialen:{
        nieuweBeugels:boolean | null;
        bestaandeBeugels:boolean | null;
        muurbeugel:string;
        zwenkbeugel:string;
        plafond150:string;
        plafond300:string;
        vloerstandaard:string;
        overigBeugel:string;
        extraHdmiKabels:boolean | null;
        extraHdmiSplitters:boolean | null;
        extraPatchkabels:boolean | null;
        patch1:string;
        patch2:string;
        patch3:string;
        patch5:string;
        patch75:string;
        patch10:string;
        hdmiKabelsAantal:string;
        hdmiSplittersAantal:string;
        hdmi1m:string;
        hdmi2m:string;
        hdmi3m:string;
        hdmi5m:string;
        hdmi75m:string;
        hdmi10m:string;
        hdmiSplitter1x2:string;
        hdmiSplitter1x4:string;
        hdmiSplitter1x2Sn:string[];
        hdmiSplitter1x4Sn:string[];
        hdmiSplitter1x2Items:MateriaalStuk[];
        hdmiSplitter1x4Items:MateriaalStuk[];
        extraSwitches:boolean | null;
        switchesAantal:string;
        switch5port:string;
        switch8port:string;
        switch5portPoe:string;
        switchSerienummer:string;
        switch5portSn:string[];
        switch8portSn:string[];
        switch5portPoeSn:string[];
        switch5portItems:MateriaalStuk[];
        switch8portItems:MateriaalStuk[];
        switch5portPoeItems:MateriaalStuk[];
        utpGetrokken:boolean | null;
        utpAantal:string;
        utpType2:string;
        utpType3:string;
        utpType4:string;
        utpType5:string;
        utpType6:string;
        utpType7:string;
        stroomkabelGetrokken:boolean | null;
        stroomAantal:string;
        stroomType1:string;
        stroomType2:string;
        stroomType3:string;
        verlengsnoeren:boolean | null;
        verleng15:string;
        verleng3:string;
        verleng5:string;
        extraSpeakers:boolean | null;
        speakersAantal:string;
        usbSpeakers:string;
        rs232_1m:string;
        rs232_5m:string;
        rs232_10m:string;
        multicast:boolean | null;
        multicastZenders:string;
        multicastOntvangers:string;
        multicastZenderSn:string;
        multicastOntvangerSn:string;
        multicastZenderSns:string[];
        multicastOntvangerSns:string[];
        multicastZenderItems:MateriaalStuk[];
        multicastOntvangerItems:MateriaalStuk[];
        opmerkingen:string;
    };

    checklist:{
        werkendOpgeleverd:boolean | null;
        redenWerkend:string;
        lichtnetSchakelbaar:boolean | null;
        redenLichtnet:string;
        wifiVanToepassing:boolean | null;
        wifiSterkte:"" | "Ja" | "Matig" | "Slecht";
        remoteServices:"" | "Ja" | "Nee" | "n.v.t.";
        redenRemote:string;
        remoteServicesVerbinding:"" | "Bekabeld" | "WiFi";
        remoteServicesWifiAdapter:boolean | null;
        schermAanUitTijd:"" | "Ja" | "Nee" | "n.v.t.";
        schermUitschakelenGeenSignaal:"" | "Ja" | "Nee" | "n.v.t.";
        schermHelderheidAutomatisch:"" | "Ja" | "Nee" | "n.v.t.";
        schermStiltemodus:"" | "Ja" | "Nee" | "n.v.t.";
        locatieMediaplayer:
            "" |
            "Achter het scherm" |
            "In de patchkast" |
            "Boven het plafond" |
            "Kiosk" |
            "Anders";
        aantalMediaplayers:string;
        mediaplayerLocaties:Record<string,string>;
        afvalverwijdering:boolean | null;
    };

    // Hardware geïnstalleerd / gedemonteerd (tabel)
    hardware:HardwareRegel[];

    // Afronding / oplevering
    afronding:{
        vervolgafspraken:string;
        meerwerkMateriaal:string;
        meerwerkInOpdrachtVan:string;
        netwerkGecontroleerdDoor:string;
        contactpersoon:string;
        werkzaamhedenGereed:"" | "gereed" | "niet_gereed" | "nog_af_te_ronden";
        nietGereedOmschrijving:string;
        meerwerkGehad:boolean | null;
        meerwerkUren:string;
        meerwerkOpmerkingen:string;
        handtekening:string;
    };

    // eValue8-installatieregels (aanvinken + aantal per item).
    evalue8:Record<string,EValue8Item>;

    // eValue8: spare player geïnstalleerd? Zo ja: aantallen per type +
    // of er een melding bij eValue8 is gemaakt.
    evalue8SparePlayer:boolean | null;
    evalue8SpareBtr5:string;
    evalue8SpareGd:string;
    evalue8SpareKiosk156:string;
    evalue8SpareKiosk21:string;
    evalue8SpareMelding:boolean | null;
    evalue8SpareOpmerkingen:string;
    evalue8GeplandUitgevoerd:"" | "ja" | "nee" | "gedeeltelijk";
    evalue8GetestOpgeleverd:"" | "ja" | "nee" | "nvt";
    evalue8VervolgNodig:boolean | null;
    evalue8Bijzonderheden:boolean | null;

    // Klaargezet materiaal (bij het klaarzetten van de werkbon ingevuld).
    // Pakbon-upload + per soort aantal/omschrijving; status via
    // geleverd+klaargezet óf op locatie.
    klaarzetMateriaal:{
        pakbonUrl:string;
        schermenAantal:string;
        schermenGeleverd:boolean;
        schermenGeprepareerd:boolean;
        schermenKlaargezet:boolean;
        schermenOpLocatie:boolean;
        playersAantal:string;
        playersGeleverd:boolean;
        playersKlaargezet:boolean;
        playersOpLocatie:boolean;
        beugelsAantal:string;
        beugelsGeleverd:boolean;
        beugelsKlaargezet:boolean;
        beugelsOpLocatie:boolean;
        kioskAantal:string;
        kioskGeleverd:boolean;
        kioskKlaargezet:boolean;
        kioskOpLocatie:boolean;
        versterkersAantal:string;
        versterkersGeleverd:boolean;
        versterkersKlaargezet:boolean;
        versterkersOpLocatie:boolean;
    };

    // Per-opdrachtgever extra velden (dynamisch, afhankelijk van klant)
    custom:Record<string,unknown>;

}


// Eén aanvinkbare eValue8-regel met een aantal.
export interface EValue8Item {
    aan:boolean;
    aantal:string;
}


export interface HardwareRegel {
    actie:"" | "Geïnstalleerd" | "Gedemonteerd";
    benaming:string;
    merk:string;
    type:string;
    serienummer:string;
    macAddress:string;
}




export interface KioskBlok {
    status:"" | "Geïnstalleerd" | "Gedemonteerd";
    soort?:OpleverWerkzaamheid;
    omschrijving:string;
    aantal:string;
    formaat:string;
    formaatAnders:string;
    orientatie:"" | "Horizontaal" | "Verticaal";
    merk:string;
    type:string;
    serienummer:string;
    mac:string;
}


export interface AudioTypeBlok {
    speler:string;
    versterker:string;
    volumeregelaar:string;
    speakers:string;
    speakersWand:string;
    speakersPlafond:string;
    speakersSubwoofers:string;
    speakerKabelZelf:boolean | null;
    speakerKabelMeter:string;
    spelerItems:MateriaalStuk[];
    versterkerItems:MateriaalStuk[];
    volumeregelaarItems:MateriaalStuk[];
}


export const KIOSK_FORMATEN = ['15,6"', '21,5"'] as const;

export function emptyKioskBlok():KioskBlok {
    return {
        status:"",
        omschrijving:"",
        aantal:"",
        formaat:"",
        formaatAnders:"",
        orientatie:"",
        merk:"",
        type:"",
        serienummer:"",
        mac:""
    };
}

export function kioskFormaatLabel(blok:KioskBlok):string {
    if(blok.formaat === "Anders"){
        return (blok.formaatAnders || "").trim() || "Anders";
    }
    return (blok.formaat || "").trim();
}

export function toonKioskGegevensTabel(blok:KioskBlok):boolean {
    return Boolean(blok.formaat);
}

export function kioskGegevensCompleet(blok:KioskBlok):boolean {
    if(!toonKioskGegevensTabel(blok)){
        return true;
    }

    return Boolean(
        (blok.merk || "").trim()
        && (blok.type || "").trim()
        && (blok.serienummer || "").trim()
    );
}

export function ontbrekendeKioskKenmerken(
    blokken:KioskBlok[]
):string | null {
    const namen:string[] = [];

    blokken.forEach((blok, i)=>{
        const formaatOk =
            blok.formaat === "Anders"
            ? Boolean((blok.formaatAnders || "").trim())
            : Boolean((blok.formaat || "").trim());
        const oriOk =
            blok.orientatie === "Horizontaal"
            || blok.orientatie === "Verticaal";
        const locatieOk = Boolean((blok.omschrijving || "").trim());

        if(formaatOk && oriOk && locatieOk && kioskGegevensCompleet(blok)){
            return;
        }

        namen.push(`Kiosk ${i + 1}`);
    });

    if(namen.length === 0){
        return null;
    }

    return `Vul formaat, oriëntatie, locatie, merk, type en serienummer in bij: ${namen.join(", ")}. MAC-adres is optioneel.`;
}


export function emptyAudioTypeBlok():AudioTypeBlok {
    return {
        speler:"",
        versterker:"",
        volumeregelaar:"",
        speakers:"",
        speakersWand:"",
        speakersPlafond:"",
        speakersSubwoofers:"",
        speakerKabelZelf:null,
        speakerKabelMeter:"",
        spelerItems:[],
        versterkerItems:[],
        volumeregelaarItems:[]
    };
}


export function emptySchermBlok():SchermBlok {

    return {
        status:"",
        formaat:"",
        formaatAnders:"",
        tilhulp:null,
        aantal:"",
        orientatie:"",
        typeBeugel:"",
        beugelAnders:"",
        bekabeling:"",
        aantalIngesteld:""
    };

}



export function emptyExtraKosten():ExtraKosten {

    return {
        actief:false,
        kosten:"",
        voorgeschoten:null
    };

}



export function emptyOpleverData():OpleverData {

    return {

        opdrachtgever:"",

        tarief:{
            voorrijtarief:null,
            kilometers:"",
            reisuren:"",
            monteur2:"",
            monteur3:"",
            monteur4:"",
            urenMonteur1:"",
            urenMonteur2:"",
            urenMonteur3:"",
            urenMonteur4:"",
            parkeerkosten:emptyExtraKosten(),
            materiaalkosten:emptyExtraKosten(),
            sejour:emptyExtraKosten()
        },

        installatie:{
            ruimtes:[emptyRuimte()],
            stroomBlok:emptyStroomInternet(),
            internetBlok:emptyStroomInternet(),
            extra:emptyExtra(),
            nieuweSchermen:null,
            nieuweFormaten:[],
            hergebruikteSchermen:null,
            hergebruikteFormaten:[],
            videowall:null,
            videowallStatus:"",
            videowallHorizontaal:"",
            videowallVerticaal:"",
            videowallConfiguratie:"",
            videowallFormaat:"",
            videowallFormaatAnders:"",
            videowallAantal:"",
            videowallOrientatie:"",
            videowallVelden:{},
            videowallPerType:{},
            videowallItemsPerType:{},
            kiosk:null,
            kioskStatus:"",
            kioskOmschrijving:"",
            kioskAantal:"",
            kioskBlokken:[],
            mediaplayers:"",
            aantalMediaplayers:"",
            mediaplayersPerType:{},
            mediaplayersItemsPerType:{},
            audio:null,
            audioStatus:"",
            audioSpeler:"",
            audioVersterker:"",
            audioVolumeregelaar:"",
            audioSpeakers:"",
            audioSpeakersWand:"",
            audioSpeakersPlafond:"",
            audioSpeakersSubwoofers:"",
            audioSpeakerKabelZelf:null,
            audioSpeakerKabelMeter:"",
            audioAndersTekst:"",
            audioAndersAantal:"",
            audioOmschrijving:"",
            audioAantal:"",
            audioSpelerItems:[],
            audioVersterkerItems:[],
            audioVolumeregelaarItems:[],
            audioPerType:{},
            isProject:null,
            projectNummer:"",
            opmerkingen:""
        },

        materialen:{
            nieuweBeugels:null,
            bestaandeBeugels:null,
            muurbeugel:"",
            zwenkbeugel:"",
            plafond150:"",
            plafond300:"",
            vloerstandaard:"",
            overigBeugel:"",
            extraHdmiKabels:null,
            extraHdmiSplitters:null,
            extraPatchkabels:null,
            patch1:"",
            patch2:"",
            patch3:"",
            patch5:"",
            patch75:"",
            patch10:"",
            hdmiKabelsAantal:"",
            hdmiSplittersAantal:"",
            hdmi1m:"",
            hdmi2m:"",
            hdmi3m:"",
            hdmi5m:"",
            hdmi75m:"",
            hdmi10m:"",
            hdmiSplitter1x2:"",
            hdmiSplitter1x4:"",
            hdmiSplitter1x2Sn:[],
            hdmiSplitter1x4Sn:[],
            hdmiSplitter1x2Items:[],
            hdmiSplitter1x4Items:[],
            extraSwitches:null,
            switchesAantal:"",
            switch5port:"",
            switch8port:"",
            switch5portPoe:"",
            switchSerienummer:"",
            switch5portSn:[],
            switch8portSn:[],
            switch5portPoeSn:[],
            switch5portItems:[],
            switch8portItems:[],
            switch5portPoeItems:[],
            utpGetrokken:null,
            utpAantal:"",
            utpType2:"",
            utpType3:"",
            utpType4:"",
            utpType5:"",
            utpType6:"",
            utpType7:"",
            stroomkabelGetrokken:null,
            stroomAantal:"",
            stroomType1:"",
            stroomType2:"",
            stroomType3:"",
            verlengsnoeren:null,
            verleng15:"",
            verleng3:"",
            verleng5:"",
            extraSpeakers:null,
            speakersAantal:"",
            usbSpeakers:"",
            rs232_1m:"",
            rs232_5m:"",
            rs232_10m:"",
            multicast:null,
            multicastZenders:"",
            multicastOntvangers:"",
            multicastZenderSn:"",
            multicastOntvangerSn:"",
            multicastZenderSns:[],
            multicastOntvangerSns:[],
            multicastZenderItems:[],
            multicastOntvangerItems:[],
            opmerkingen:""
        },

        checklist:{
            werkendOpgeleverd:null,
            redenWerkend:"",
            lichtnetSchakelbaar:null,
            redenLichtnet:"",
            wifiVanToepassing:null,
            wifiSterkte:"",
            remoteServices:"",
            redenRemote:"",
            remoteServicesVerbinding:"",
            remoteServicesWifiAdapter:null,
            schermAanUitTijd:"",
            schermUitschakelenGeenSignaal:"",
            schermHelderheidAutomatisch:"",
            schermStiltemodus:"",
            locatieMediaplayer:"",
            aantalMediaplayers:"",
            mediaplayerLocaties:{},
            afvalverwijdering:null
        },

        hardware:[],

        afronding:{
            vervolgafspraken:"",
            meerwerkMateriaal:"",
            meerwerkInOpdrachtVan:"",
            netwerkGecontroleerdDoor:"",
            contactpersoon:"",
            werkzaamhedenGereed:"",
            nietGereedOmschrijving:"",
            meerwerkGehad:null,
            meerwerkUren:"",
            meerwerkOpmerkingen:"",
            handtekening:""
        },

        evalue8:{},

        evalue8SparePlayer:null,
        evalue8SpareBtr5:"",
        evalue8SpareGd:"",
        evalue8SpareKiosk156:"",
        evalue8SpareKiosk21:"",
        evalue8SpareMelding:null,
        evalue8SpareOpmerkingen:"",
        evalue8GeplandUitgevoerd:"",
        evalue8GetestOpgeleverd:"",
        evalue8VervolgNodig:null,
        evalue8Bijzonderheden:null,

        klaarzetMateriaal:{
            pakbonUrl:"",
            schermenAantal:"",
            schermenGeleverd:false,
            schermenGeprepareerd:false,
            schermenKlaargezet:false,
            schermenOpLocatie:false,
            playersAantal:"",
            playersGeleverd:false,
            playersKlaargezet:false,
            playersOpLocatie:false,
            beugelsAantal:"",
            beugelsGeleverd:false,
            beugelsKlaargezet:false,
            beugelsOpLocatie:false,
            kioskAantal:"",
            kioskGeleverd:false,
            kioskKlaargezet:false,
            kioskOpLocatie:false,
            versterkersAantal:"",
            versterkersGeleverd:false,
            versterkersKlaargezet:false,
            versterkersOpLocatie:false
        },

        custom:{}

    };

}




function asStringRecord(value:unknown):Record<string,string> {
    if(!value || typeof value !== "object"){
        return {};
    }

    return Object.fromEntries(
        Object.entries(value as Record<string,unknown>)
            .filter(([, v])=>typeof v === "string")
    ) as Record<string,string>;
}


function mergeVideowallPerType(
    raw:unknown
):Partial<Record<OpleverWerkzaamheid, Record<string,string>>> {
    if(!raw || typeof raw !== "object"){
        return {};
    }

    const next:Partial<Record<OpleverWerkzaamheid, Record<string,string>>> = {};

    for(const [key, value] of Object.entries(raw as Record<string,unknown>)){
        if(isOpleverWerkzaamheid(key)){
            next[key] = asStringRecord(value);
        }
    }

    return next;
}

function mergeVideowallItemsPerType(
    raw:unknown
):Partial<Record<OpleverWerkzaamheid, Record<string,string>[]>> {
    if(!raw || typeof raw !== "object"){
        return {};
    }

    const next:Partial<Record<OpleverWerkzaamheid, Record<string,string>[]>> = {};

    for(const [key, value] of Object.entries(raw as Record<string,unknown>)){
        if(!isOpleverWerkzaamheid(key) || !Array.isArray(value) || value.length === 0){
            continue;
        }
        next[key] = value.map((item)=>asStringRecord(item));
    }

    return next;
}


function mergeMediaplayersPerType(
    raw:unknown
):Partial<Record<OpleverWerkzaamheid, string>> {
    if(!raw || typeof raw !== "object"){
        return {};
    }

    const next:Partial<Record<OpleverWerkzaamheid, string>> = {};

    for(const [key, value] of Object.entries(raw as Record<string,unknown>)){
        if(isOpleverWerkzaamheid(key) && typeof value === "string"){
            next[key] = value;
        }
    }

    return next;
}

function asMediaplayerStuk(value:unknown):MediaplayerStuk {
    if(!value || typeof value !== "object"){
        return emptyMediaplayerStuk();
    }

    const row = value as Record<string,unknown>;
    return {
        merk: typeof row.merk === "string" ? row.merk : "",
        type: typeof row.type === "string" ? row.type : "",
        serienummer:
            typeof row.serienummer === "string" ? row.serienummer : "",
        mac: typeof row.mac === "string" ? row.mac : "",
        locatie: typeof row.locatie === "string" ? row.locatie : ""
    };
}

function mergeMediaplayersItemsPerType(
    raw:unknown
):Partial<Record<OpleverWerkzaamheid, MediaplayerStuk[]>> {
    if(!raw || typeof raw !== "object"){
        return {};
    }

    const next:Partial<Record<OpleverWerkzaamheid, MediaplayerStuk[]>> = {};

    for(const [key, value] of Object.entries(raw as Record<string,unknown>)){
        if(isOpleverWerkzaamheid(key) && Array.isArray(value)){
            next[key] = value.map(asMediaplayerStuk);
        }
    }

    return next;
}


function mergeAudioTypeBlok(raw:unknown):AudioTypeBlok {
    const empty = emptyAudioTypeBlok();

    if(!raw || typeof raw !== "object"){
        return empty;
    }

    const data = raw as Partial<AudioTypeBlok>;

    return {
        speler: typeof data.speler === "string" ? data.speler : "",
        versterker: typeof data.versterker === "string" ? data.versterker : "",
        volumeregelaar:
            typeof data.volumeregelaar === "string" ? data.volumeregelaar : "",
        speakers: typeof data.speakers === "string" ? data.speakers : "",
        speakersWand:
            typeof data.speakersWand === "string" ? data.speakersWand : "",
        speakersPlafond:
            typeof data.speakersPlafond === "string"
                ? data.speakersPlafond
                : "",
        speakersSubwoofers:
            typeof data.speakersSubwoofers === "string"
                ? data.speakersSubwoofers
                : "",
        speakerKabelZelf:
            data.speakerKabelZelf === true
                ? true
                : data.speakerKabelZelf === false
                    ? false
                    : null,
        speakerKabelMeter:
            typeof data.speakerKabelMeter === "string"
                ? data.speakerKabelMeter
                : "",
        spelerItems: mergeItemsMetSn(data.spelerItems, parseAantal(data.speler), []),
        versterkerItems: mergeItemsMetSn(
            data.versterkerItems,
            parseAantal(data.versterker),
            []
        ),
        volumeregelaarItems: mergeItemsMetSn(
            data.volumeregelaarItems,
            parseAantal(data.volumeregelaar),
            []
        )
    };
}


function mergeAudioPerType(
    raw:unknown
):Partial<Record<OpleverWerkzaamheid, AudioTypeBlok>> {
    if(!raw || typeof raw !== "object"){
        return {};
    }

    const next:Partial<Record<OpleverWerkzaamheid, AudioTypeBlok>> = {};

    for(const [key, value] of Object.entries(raw as Record<string,unknown>)){
        if(isOpleverWerkzaamheid(key)){
            next[key] = mergeAudioTypeBlok(value);
        }
    }

    return next;
}


// Bestaand (deels ingevuld of ouder) formData veilig samenvoegen
// met de defaults, inclusief migratie van de eerste formData-versie
// (losse schermvelden en vrije tekst voor videowall/kiosk/audio).
export function mergeOpleverData(
    stored:unknown
):OpleverData {


    const empty =
        emptyOpleverData();


    if(
        !stored ||
        typeof stored !== "object"
    ){
        return empty;
    }


    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const data = stored as any;


    const merged:OpleverData = {

        opdrachtgever:
            typeof data.opdrachtgever === "string"
            ?
            data.opdrachtgever
            :
            "",

        tarief:{
            ...empty.tarief,
            ...data.tarief,

            parkeerkosten:{
                ...empty.tarief.parkeerkosten,
                ...data.tarief?.parkeerkosten
            },

            materiaalkosten:{
                ...empty.tarief.materiaalkosten,
                ...(
                    typeof data.tarief?.materiaalkosten === "object"
                    ?
                    data.tarief.materiaalkosten
                    :
                    {}
                )
            },

            sejour:{
                ...empty.tarief.sejour,
                ...data.tarief?.sejour
            }
        },

        installatie:{
            ...empty.installatie,
            ...data.installatie,

            ruimtes:
                Array.isArray(data.installatie?.ruimtes) &&
                data.installatie.ruimtes.length > 0
                ?
                data.installatie.ruimtes.map(
                    (r:Partial<InstallatieRuimte>)=>({
                        ...emptyRuimte(),
                        ...r,
                        schermen:
                            Array.isArray(r.schermen) && r.schermen.length > 0
                            ?
                            r.schermen.map(
                                (s:Partial<InstallatieScherm>, i:number)=>{
                                    const merged = {
                                        ...emptyScherm(i),
                                        ...s
                                    };
                                    const ori = String(merged.orientatie || "");
                                    if(ori === "landscape") merged.orientatie = "Landscape";
                                    if(ori === "portrait") merged.orientatie = "Portrait";
                                    merged.stroomTraject = normalizeP25WandTraject(
                                        merged.stroomTraject || ""
                                    );
                                    merged.internetTraject = normalizeP25WandTraject(
                                        merged.internetTraject || ""
                                    );
                                    const hydrated = hydrateSchermHardware(merged);
                                    if(!hydrated.locatie && r.naam){
                                        hydrated.locatie = r.naam;
                                    }
                                    if(!hydrated.beugel && r.beugelType){
                                        const map:{[k:string]:string} = {
                                            wand_vast:"Muurbeugel",
                                            wand_kantelbaar:"Muurbeugel",
                                            zwenk:"Muurbeugel",
                                            plafond:"Plafondbeugel",
                                            vloerstandaard:"Vloerstandaard",
                                            geen:"Special"
                                        };
                                        hydrated.beugel = map[r.beugelType] || "";
                                    }
                                    return hydrated;
                                }
                            )
                            :
                            [emptyScherm(0)]
                    })
                )
                :
                [emptyRuimte()],

            stroomBlok:{
                ...emptyStroomInternet(),
                ...(data.installatie?.stroomBlok || {})
            },

            internetBlok:{
                ...emptyStroomInternet(),
                ...(data.installatie?.internetBlok || {})
            },

            extra:{
                ...emptyExtra(),
                ...(data.installatie?.extra || {})
            },

            nieuweFormaten:
                Array.isArray(data.installatie?.nieuweFormaten)
                ?
                data.installatie.nieuweFormaten.map(
                    (blok:Partial<SchermBlok>)=>({
                        ...emptySchermBlok(),
                        ...blok
                    })
                )
                :
                [],

            hergebruikteFormaten:
                Array.isArray(data.installatie?.hergebruikteFormaten)
                ?
                data.installatie.hergebruikteFormaten.map(
                    (blok:Partial<SchermBlok>)=>({
                        ...emptySchermBlok(),
                        ...blok
                    })
                )
                :
                [],

            kioskBlokken:
                Array.isArray(data.installatie?.kioskBlokken)
                ?
                data.installatie.kioskBlokken.map(
                    (blok:Partial<KioskBlok>)=>({
                        ...emptyKioskBlok(),
                        ...blok,
                        soort: isOpleverWerkzaamheid(blok.soort)
                            ? blok.soort
                            : undefined
                    })
                )
                :
                [],

            videowallPerType:
                mergeVideowallPerType(data.installatie?.videowallPerType),

            videowallItemsPerType:
                mergeVideowallItemsPerType(data.installatie?.videowallItemsPerType),

            mediaplayersPerType:
                mergeMediaplayersPerType(
                    data.installatie?.mediaplayersPerType
                ),

            mediaplayersItemsPerType:
                mergeMediaplayersItemsPerType(
                    data.installatie?.mediaplayersItemsPerType
                ),

            audioPerType:
                mergeAudioPerType(data.installatie?.audioPerType),

            videowallVelden:
                data.installatie?.videowallVelden &&
                typeof data.installatie.videowallVelden === "object"
                ?
                Object.fromEntries(
                    Object.entries(data.installatie.videowallVelden)
                        .filter(([, v])=>typeof v === "string")
                ) as Record<string,string>
                :
                {},

            audioSpelerItems: mergeItemsMetSn(
                data.installatie?.audioSpelerItems,
                parseAantal(data.installatie?.audioSpeler),
                []
            ),
            audioVersterkerItems: mergeItemsMetSn(
                data.installatie?.audioVersterkerItems,
                parseAantal(data.installatie?.audioVersterker),
                []
            ),
            audioVolumeregelaarItems: mergeItemsMetSn(
                data.installatie?.audioVolumeregelaarItems,
                parseAantal(data.installatie?.audioVolumeregelaar),
                []
            )
        },

        materialen:{
            ...empty.materialen,
            ...data.materialen,
            ...mergeMateriaalSerienummers(data.materialen)
        },

        checklist:{
            ...empty.checklist,
            ...data.checklist
        },

        afronding:{
            ...empty.afronding,
            ...(
                data.afronding &&
                typeof data.afronding === "object"
                ?
                data.afronding
                :
                {}
            )
        },

        hardware:
            Array.isArray(data.hardware)
            ?
            data.hardware.map((h:Record<string,unknown>)=>({
                actie:
                    typeof h.actie === "string" ? h.actie as HardwareRegel["actie"] : "",
                benaming:
                    typeof h.benaming === "string" ? h.benaming : "",
                merk:
                    typeof h.merk === "string" ? h.merk : "",
                type:
                    typeof h.type === "string" ? h.type : "",
                serienummer:
                    typeof h.serienummer === "string" ? h.serienummer : "",
                macAddress:
                    typeof h.macAddress === "string"
                    ? normalizeMac(h.macAddress)
                    : ""
            }))
            :
            [],

        evalue8:(
            data.evalue8 &&
            typeof data.evalue8 === "object"
            ?
            data.evalue8 as Record<string,EValue8Item>
            :
            {}
        ),

        evalue8SparePlayer:(
            typeof data.evalue8SparePlayer === "boolean"
            ?
            data.evalue8SparePlayer
            :
            null
        ),

        evalue8SpareBtr5:(
            typeof data.evalue8SpareBtr5 === "string" ? data.evalue8SpareBtr5 : ""
        ),
        evalue8SpareGd:(
            typeof data.evalue8SpareGd === "string" ? data.evalue8SpareGd : ""
        ),
        evalue8SpareKiosk156:(
            typeof data.evalue8SpareKiosk156 === "string" ? data.evalue8SpareKiosk156 : ""
        ),
        evalue8SpareKiosk21:(
            typeof data.evalue8SpareKiosk21 === "string" ? data.evalue8SpareKiosk21 : ""
        ),
        evalue8SpareMelding:(
            typeof data.evalue8SpareMelding === "boolean" ? data.evalue8SpareMelding : null
        ),
        evalue8SpareOpmerkingen:(
            typeof data.evalue8SpareOpmerkingen === "string"
                ? data.evalue8SpareOpmerkingen
                : ""
        ),
        evalue8GeplandUitgevoerd:(
            data.evalue8GeplandUitgevoerd === "ja"
            || data.evalue8GeplandUitgevoerd === "nee"
            || data.evalue8GeplandUitgevoerd === "gedeeltelijk"
                ? data.evalue8GeplandUitgevoerd
                : ""
        ),
        evalue8GetestOpgeleverd:(
            data.evalue8GetestOpgeleverd === "ja"
            || data.evalue8GetestOpgeleverd === "nee"
            || data.evalue8GetestOpgeleverd === "nvt"
                ? data.evalue8GetestOpgeleverd
                : ""
        ),
        evalue8VervolgNodig:(
            typeof data.evalue8VervolgNodig === "boolean"
                ? data.evalue8VervolgNodig
                : null
        ),
        evalue8Bijzonderheden:(
            typeof data.evalue8Bijzonderheden === "boolean"
                ? data.evalue8Bijzonderheden
                : null
        ),

        klaarzetMateriaal:{
            ...empty.klaarzetMateriaal,
            ...(
                data.klaarzetMateriaal &&
                typeof data.klaarzetMateriaal === "object"
                ?
                data.klaarzetMateriaal
                :
                {}
            )
        },

        custom:{
            ...empty.custom,
            ...(
                data.custom &&
                typeof data.custom === "object"
                ?
                data.custom
                :
                {}
            )
        }

    };




    // ---- migratie vanaf de eerste formData-versie ----

    const installatieOud = data.installatie ?? {};


    // v1: hotelSejour (string) -> sejour-blok
    if(
        typeof data.tarief?.hotelSejour === "string" &&
        data.tarief.hotelSejour
    ){

        merged.tarief.sejour = {
            actief:true,
            kosten:data.tarief.hotelSejour,
            voorgeschoten:null
        };

    }


    // v1: materiaalkosten als string -> blok
    if(
        typeof data.tarief?.materiaalkosten === "string" &&
        data.tarief.materiaalkosten
    ){

        merged.tarief.materiaalkosten = {
            actief:true,
            kosten:data.tarief.materiaalkosten,
            voorgeschoten:null
        };

    }


    // v1: parkeerkosten als string -> blok
    if(
        typeof data.tarief?.parkeerkosten === "string"
    ){

        merged.tarief.parkeerkosten =
            data.tarief.parkeerkosten
            ?
            {
                actief:true,
                kosten:data.tarief.parkeerkosten,
                voorgeschoten:null
            }
            :
            emptyExtraKosten();

    }


    // v1: losse schermvelden -> eerste blok
    if(
        typeof installatieOud.schermFormaat === "string" &&
        (
            installatieOud.schermFormaat ||
            installatieOud.aantalSchermen
        ) &&
        merged.installatie.nieuweFormaten.length === 0
    ){

        const blok:SchermBlok = {

            status:"",

            formaat:
                installatieOud.schermFormaat ?? "",

            formaatAnders:"",

            tilhulp:
                installatieOud.tilhulp ?? null,

            aantal:
                installatieOud.aantalSchermen ?? "",

            orientatie:
                installatieOud.orientatie ?? "",

            typeBeugel:
                installatieOud.typeBeugel ?? "",

            beugelAnders:"",

            bekabeling:"",

            aantalIngesteld:
                installatieOud.aantalIngesteld ?? ""

        };


        if(merged.installatie.hergebruikteSchermen === true){

            merged.installatie.hergebruikteFormaten = [blok];

        } else {

            merged.installatie.nieuweFormaten = [blok];

        }

    }


    // v1: videowall/kiosk/audio als vrije tekst
    if(
        typeof installatieOud.videowall === "string"
    ){

        merged.installatie.videowall =
            installatieOud.videowall ? true : null;

        merged.installatie.videowallConfiguratie =
            installatieOud.videowall;

    }


    if(
        typeof installatieOud.kiosk === "string"
    ){

        merged.installatie.kiosk =
            installatieOud.kiosk ? true : null;

        merged.installatie.kioskOmschrijving =
            installatieOud.kiosk;

    }


    if(
        typeof installatieOud.audio === "string"
    ){

        merged.installatie.audio =
            installatieOud.audio ? true : null;

        merged.installatie.audioOmschrijving =
            installatieOud.audio;

    }




    normalizeOpleverMacs(merged);

    return merged;

}



const MAX_SN_VELDEN = 20;


/** Positief aantal uit een vrije tekst (max. 20 velden). */
export function parseAantal(value:unknown):number {

    const n = parseInt(String(value ?? ""), 10);

    if(!Number.isFinite(n) || n <= 0){
        return 0;
    }

    return Math.min(n, MAX_SN_VELDEN);

}


function asSnArray(value:unknown):string[] {

    if(!Array.isArray(value)){
        return [];
    }

    return value.map((x)=>typeof x === "string" ? x : "");

}


/** N serienummer-slots; oude enkele string komt in het eerste veld. */
export function normalizeSnArray(
    stored:unknown,
    count:number,
    legacy?:unknown
):string[] {

    const fromArr = asSnArray(stored);

    const base =
        fromArr.length > 0
        ? fromArr
        : (
            typeof legacy === "string" && legacy.trim()
            ? [legacy]
            : []
        );

    if(count <= 0){
        return [];
    }

    const next = base.slice(0, count);

    while(next.length < count){
        next.push("");
    }

    return next;

}


export function resizeSnArray(
    arr:string[] | undefined,
    n:number
):string[] {

    return normalizeSnArray(arr, n);

}


export function resizeMateriaalItems(
    items:MateriaalStuk[] | undefined,
    n:number,
    legacySns?:string[]
):MateriaalStuk[] {

    if(n <= 0){
        return [];
    }

    const base =
        Array.isArray(items)
        ? items.map((item)=>({
            merk: typeof item?.merk === "string" ? item.merk : "",
            type: typeof item?.type === "string" ? item.type : "",
            sn: typeof item?.sn === "string" ? item.sn : ""
        }))
        : [];

    const next = base.slice(0, n);

    while(next.length < n){
        const i = next.length;
        next.push({
            merk:"",
            type:"",
            sn: legacySns?.[i] || ""
        });
    }

    if(legacySns){
        for(let i = 0; i < next.length; i++){
            if(!next[i].sn.trim() && legacySns[i]?.trim()){
                next[i] = { ...next[i], sn: legacySns[i] };
            }
        }
    }

    return next;

}


export function resizeMediaplayerItems(
    items:MediaplayerStuk[] | undefined,
    n:number
):MediaplayerStuk[] {
    if(n <= 0){
        return [];
    }

    const base =
        Array.isArray(items)
        ? items.map(asMediaplayerStuk)
        : [];

    const next = base.slice(0, n);

    while(next.length < n){
        next.push(emptyMediaplayerStuk());
    }

    return next;
}


export function ontbrekendeMediaplayerKenmerken(
    perType:Partial<Record<OpleverWerkzaamheid, MediaplayerStuk[]>> | undefined,
    aantallen:Partial<Record<OpleverWerkzaamheid, string>> | undefined,
    fallbackAantal?:string,
    fallbackItems?:MediaplayerStuk[]
):string | null {
    const namen:string[] = [];

    const types:OpleverWerkzaamheid[] = ["montage", "hermontage", "demontage"];

    let hadType = false;

    for(const type of types){
        const aantal = aantallen?.[type];
        const n = parseAantal(aantal);
        if(n <= 0 && !Array.isArray(perType?.[type])){
            continue;
        }
        hadType = true;
        const items = resizeMediaplayerItems(perType?.[type], n);
        items.forEach((item, i)=>{
            if(
                item.merk.trim()
                && item.type.trim()
                && item.serienummer.trim()
                && item.locatie.trim()
            ){
                return;
            }
            namen.push(`Mediaplayer ${i + 1} (${type})`);
        });
    }

    if(!hadType && fallbackAantal){
        const n = parseAantal(fallbackAantal);
        const items = resizeMediaplayerItems(fallbackItems, n);
        items.forEach((item, i)=>{
            if(
                item.merk.trim()
                && item.type.trim()
                && item.serienummer.trim()
                && item.locatie.trim()
            ){
                return;
            }
            namen.push(`Mediaplayer ${i + 1}`);
        });
    }

    if(namen.length === 0){
        return null;
    }

    return `Vul merk, type, serienummer en locatie in bij: ${namen.join(", ")}. MAC-adres is optioneel.`;
}


export function snsVanItems(items:MateriaalStuk[]):string[] {
    return items.map((item)=>item.sn);
}


function alleSnVeldenIngevuld(
    aantal:unknown,
    sns:string[] | undefined
):boolean {

    const n = parseAantal(aantal);

    if(n <= 0){
        return true;
    }

    return normalizeSnArray(sns, n).every((s)=>s.trim() !== "");

}


/** Fouttekst als verplichte switch/multicast-serienummers ontbreken. */
export function ontbrekendeMateriaalSerienummers(
    data:OpleverData
):string | null {

    const m = data.materialen;
    const onderdelen:string[] = [];

    if(m.extraHdmiKabels === true){
        if(!alleSnVeldenIngevuld(m.hdmiSplitter1x2, m.hdmiSplitter1x2Sn)){
            onderdelen.push("HDMI splitter 1x2");
        }

        if(!alleSnVeldenIngevuld(m.hdmiSplitter1x4, m.hdmiSplitter1x4Sn)){
            onderdelen.push("HDMI splitter 1x4");
        }
    }

    if(m.extraSwitches === true){
        if(!alleSnVeldenIngevuld(m.switch5port, m.switch5portSn)){
            onderdelen.push("switch 5 poorten gigabit");
        }

        if(!alleSnVeldenIngevuld(m.switch8port, m.switch8portSn)){
            onderdelen.push("switch 8 poorten gigabit");
        }

        if(!alleSnVeldenIngevuld(m.switch5portPoe, m.switch5portPoeSn)){
            onderdelen.push("switch 5 poorten PoE gigabit");
        }
    }

    if(m.multicast === true){
        if(!alleSnVeldenIngevuld(m.multicastZenders || "1", m.multicastZenderSns)){
            onderdelen.push("multicast zender");
        }

        if(!alleSnVeldenIngevuld(m.multicastOntvangers, m.multicastOntvangerSns)){
            onderdelen.push("multicast ontvangers");
        }
    }

    if(onderdelen.length === 0){
        return null;
    }

    return `Vul alle serienummers in bij: ${onderdelen.join(", ")}. Elk S/N-veld is verplicht.`;

}


function firstFilledSn(arrs:string[][]):string {

    for(const arr of arrs){
        for(const s of arr){
            if(s.trim()){
                return s;
            }
        }
    }

    return "";

}


function asMateriaalItems(value:unknown):MateriaalStuk[] {

    if(!Array.isArray(value)){
        return [];
    }

    return value.map((item)=>{
        if(!item || typeof item !== "object"){
            return emptyMateriaalStuk();
        }

        const row = item as Record<string,unknown>;

        return {
            merk: typeof row.merk === "string" ? row.merk : "",
            type: typeof row.type === "string" ? row.type : "",
            sn: typeof row.sn === "string" ? row.sn : ""
        };
    });

}


function mergeItemsMetSn(
    rawItems:unknown,
    n:number,
    sns:string[]
):MateriaalStuk[] {

    return resizeMateriaalItems(asMateriaalItems(rawItems), n, sns);

}


function mergeMateriaalSerienummers(
    stored:unknown
):Pick<
    OpleverData["materialen"],
    | "hdmiSplitter1x2Sn"
    | "hdmiSplitter1x4Sn"
    | "hdmiSplitter1x2Items"
    | "hdmiSplitter1x4Items"
    | "switch5portSn"
    | "switch8portSn"
    | "switch5portPoeSn"
    | "switch5portItems"
    | "switch8portItems"
    | "switch5portPoeItems"
    | "switchSerienummer"
    | "multicastZenderSns"
    | "multicastOntvangerSns"
    | "multicastZenderItems"
    | "multicastOntvangerItems"
    | "multicastZenderSn"
    | "multicastOntvangerSn"
> {

    const raw =
        stored && typeof stored === "object"
        ? stored as Record<string,unknown>
        : {};

    const n1x2 = parseAantal(raw.hdmiSplitter1x2);
    const n1x4 = parseAantal(raw.hdmiSplitter1x4);
    const n5 = parseAantal(raw.switch5port);
    const n8 = parseAantal(raw.switch8port);
    const nPoe = parseAantal(raw.switch5portPoe);
    const nZender =
        raw.multicast === true || parseAantal(raw.multicastZenders) > 0
            ? 1
            : 0;
    const nOntvanger = parseAantal(raw.multicastOntvangers);

    const storedSwitchArrs = {
        switch5portSn: asSnArray(raw.switch5portSn),
        switch8portSn: asSnArray(raw.switch8portSn),
        switch5portPoeSn: asSnArray(raw.switch5portPoeSn)
    };

    const heeftSwitchArrs =
        storedSwitchArrs.switch5portSn.some((s)=>s.trim())
        || storedSwitchArrs.switch8portSn.some((s)=>s.trim())
        || storedSwitchArrs.switch5portPoeSn.some((s)=>s.trim());

    const legacySwitch =
        typeof raw.switchSerienummer === "string"
        ? raw.switchSerienummer
        : "";

    let switch5portSn = normalizeSnArray(raw.switch5portSn, n5);
    let switch8portSn = normalizeSnArray(raw.switch8portSn, n8);
    let switch5portPoeSn = normalizeSnArray(raw.switch5portPoeSn, nPoe);

    if(!heeftSwitchArrs && legacySwitch.trim()){
        if(n5 > 0){
            switch5portSn = normalizeSnArray([], n5, legacySwitch);
        } else if(n8 > 0){
            switch8portSn = normalizeSnArray([], n8, legacySwitch);
        } else if(nPoe > 0){
            switch5portPoeSn = normalizeSnArray([], nPoe, legacySwitch);
        }
    }

    const multicastZenderSns = normalizeSnArray(
        raw.multicastZenderSns,
        nZender,
        raw.multicastZenderSn
    );
    const multicastOntvangerSns = normalizeSnArray(
        raw.multicastOntvangerSns,
        nOntvanger,
        raw.multicastOntvangerSn
    );

    const hdmiSplitter1x2Sn = normalizeSnArray(raw.hdmiSplitter1x2Sn, n1x2);
    const hdmiSplitter1x4Sn = normalizeSnArray(raw.hdmiSplitter1x4Sn, n1x4);
    const hdmiSplitter1x2Items = mergeItemsMetSn(
        raw.hdmiSplitter1x2Items,
        n1x2,
        hdmiSplitter1x2Sn
    );
    const hdmiSplitter1x4Items = mergeItemsMetSn(
        raw.hdmiSplitter1x4Items,
        n1x4,
        hdmiSplitter1x4Sn
    );
    const switch5portItems = mergeItemsMetSn(
        raw.switch5portItems,
        n5,
        switch5portSn
    );
    const switch8portItems = mergeItemsMetSn(
        raw.switch8portItems,
        n8,
        switch8portSn
    );
    const switch5portPoeItems = mergeItemsMetSn(
        raw.switch5portPoeItems,
        nPoe,
        switch5portPoeSn
    );
    const multicastZenderItems = mergeItemsMetSn(
        raw.multicastZenderItems,
        nZender,
        multicastZenderSns
    );
    const zenderMerkType = multicastZenderItems[0];
    const multicastOntvangerItems = mergeItemsMetSn(
        raw.multicastOntvangerItems,
        nOntvanger,
        multicastOntvangerSns
    ).map((row)=>({
        ...row,
        merk: zenderMerkType?.merk || "",
        type: zenderMerkType?.type || ""
    }));

    return {
        hdmiSplitter1x2Sn: snsVanItems(hdmiSplitter1x2Items),
        hdmiSplitter1x4Sn: snsVanItems(hdmiSplitter1x4Items),
        hdmiSplitter1x2Items,
        hdmiSplitter1x4Items,
        switch5portSn: snsVanItems(switch5portItems),
        switch8portSn: snsVanItems(switch8portItems),
        switch5portPoeSn: snsVanItems(switch5portPoeItems),
        switch5portItems,
        switch8portItems,
        switch5portPoeItems,
        switchSerienummer:
            firstFilledSn([
                snsVanItems(switch5portItems),
                snsVanItems(switch8portItems),
                snsVanItems(switch5portPoeItems)
            ])
            || legacySwitch,
        multicastZenderSns: snsVanItems(multicastZenderItems),
        multicastOntvangerSns: snsVanItems(multicastOntvangerItems),
        multicastZenderItems,
        multicastOntvangerItems,
        multicastZenderSn:
            snsVanItems(multicastZenderItems).find((s)=>s.trim()) || (
                typeof raw.multicastZenderSn === "string"
                ? raw.multicastZenderSn
                : ""
            ),
        multicastOntvangerSn:
            snsVanItems(multicastOntvangerItems).find((s)=>s.trim()) || (
                typeof raw.multicastOntvangerSn === "string"
                ? raw.multicastOntvangerSn
                : ""
            )
    };

}


/** MAC-adressen in het hele opleverformulier naar hoofdletters. */
export function normalizeOpleverMacs(data:OpleverData):OpleverData {

    for(const ruimte of data.installatie.ruimtes){
        for(const scherm of ruimte.schermen){
            Object.assign(scherm, hydrateSchermHardware(scherm));
        }
    }

    for(const h of data.hardware){
        h.macAddress = normalizeMac(h.macAddress || "");
    }

    for(const blok of data.installatie.kioskBlokken){
        blok.mac = normalizeMac(blok.mac || "");
    }

    for(const items of Object.values(data.installatie.mediaplayersItemsPerType || {})){
        for(const item of items || []){
            item.mac = normalizeMac(item.mac || "");
        }
    }

    return data;

}


function tariefFieldEmpty(
    value:string | undefined
):boolean {

    if(!value){
        return true;
    }

    return value.trim().length === 0;

}



/** Kilometers zonder decimalen. */
export function formatKilometers(
    value:number
):string {

    return String(Math.round(value));

}



/**
 * Uren/reistijd als klok: 1.15, 1.30, 1.45, 2, 2.15, …
 * De cijfers na de punt zijn minuten (geen decimale uren).
 */
export function roundToQuarterHourMinutes(
    totalMinutes:number
):number {

    if(totalMinutes <= 0){
        return 0;
    }

    const rounded =
        Math.round(totalMinutes / 15) * 15;

    return rounded;

}



export function normalizeClockParts(
    hours:number,
    minutes:number
):{ hours:number; minutes:number } {

    let h = hours;
    let m = minutes;

    if(m >= 60){
        h += Math.floor(m / 60);
        m = m % 60;
    }

    // Alleen .00 / .15 / .30 / .45; 40–59 (behalve 45) → volgend uur
    if(m === 0 || m === 15 || m === 30 || m === 45){
        return { hours:h, minutes:m };
    }

    if(m >= 40){
        return { hours:h + 1, minutes:0 };
    }

    if(m >= 23){
        return { hours:h, minutes:30 };
    }

    if(m >= 8){
        return { hours:h, minutes:15 };
    }

    return { hours:h, minutes:0 };

}



/** Decimale uren → afronden op kwartier. */
export function roundToClockHours(
    value:number
):number {

    if(value <= 0){
        return 0;
    }

    const minutes =
        roundToQuarterHourMinutes(value * 60);

    return minutes / 60;

}



/** Weergave: 1, 1.15, 1.30, 1.45, 2, … */
export function formatClockHours(
    value:number
):string {

    if(value <= 0){
        return "";
    }

    const totalMinutes =
        roundToQuarterHourMinutes(value * 60);

    const hours =
        Math.floor(totalMinutes / 60);

    const minutes =
        totalMinutes % 60;

    if(minutes === 0){
        return String(hours);
    }

    return `${hours}.${String(minutes).padStart(2, "0")}`;

}



/** @deprecated gebruik formatClockHours */
export function formatReisurenHalfHours(
    value:number
):string {
    return formatClockHours(value);
}



/** @deprecated */
export function roundToHalfHours(
    value:number
):number {
    return roundToClockHours(value);
}



/**
 * Parseert kloknotatie "1.30" (= 1 uur 30 min) en legacy "1,5" / "1 1/2".
 * Geeft decimale uren terug voor berekeningen.
 */
export function parseClockHours(
    value:unknown
):number {

    if(typeof value === "number"){
        return isNaN(value) ? 0 : value;
    }

    if(typeof value !== "string"){
        return 0;
    }

    const cleaned =
        value
        .trim()
        .toLowerCase()
        .replace(/\s*uur(en)?\s*$/i, "")
        .replace("½", " 1/2")
        .trim();

    if(!cleaned){
        return 0;
    }

    const mixed =
        cleaned.match(
            /^(\d+)\s+1\s*\/\s*2$/
        );

    if(mixed){
        return Number(mixed[1]) + 0.5;
    }

    if(cleaned === "1/2"){
        return 0.5;
    }

    const clock =
        cleaned.match(
            /^(\d+)[.,](\d{1,2})$/
        );

    if(clock){

        const hours =
            Number(clock[1]);

        let minutes =
            Number(clock[2]);

        // "1.3" → 1.30; "1.5" → 1.50 als één cijfer
        if(clock[2].length === 1){
            minutes = minutes * 10;
        }

        const normalized =
            normalizeClockParts(hours, minutes);

        return (
            normalized.hours
            + normalized.minutes / 60
        );

    }

    const whole =
        cleaned.match(/^(\d+)$/);

    if(whole){
        return Number(whole[1]);
    }

    const n = parseFloat(
        cleaned.replace(",", ".")
    );

    return isNaN(n) ? 0 : n;

}



/** Alias voor reisuren. */
export function parseReisuren(
    value:unknown
):number {
    return parseClockHours(value);
}



/** Geen automatische km meer; alleen voorrijtarief-regels toepassen. */
export function applyPlannedTravelToFormData(
    stored:unknown,
    _plannedRoundTripKm:number | null | undefined,
    _plannedReisuren:number | null | undefined
):OpleverData {

    const merged =
        mergeOpleverData(stored);

    enforceVoorrijtariefTravelRules(
        merged,
        null,
        null,
        true
    );

    return merged;

}



/** Vast = geen km/reisuren; KM's + Uren = handmatig (geen auto-km uit planning). */
export function enforceVoorrijtariefTravelRules(
    data:OpleverData,
    _plannedRoundTripKm:number | null | undefined,
    _plannedReisuren:number | null | undefined,
    _onlyFillEmptyKm:boolean
):void {

    if(data.tarief.voorrijtarief === true){

        data.tarief.kilometers = "";
        data.tarief.reisuren = "";

    }

}
