import {
    parseAantal,
    resizeMateriaalItems,
    type AudioTypeBlok,
    type MateriaalStuk,
    type OpleverData,
} from "@/types/oplever";
import {
    OPLEVER_WERKZAAMHEDEN,
    installatieStatusVanWerkzaamheid,
    vakTitel,
} from "@/lib/workorders/opleverModules";

export type PdfTabelRij = string[];

export function materiaalStukTabelrijen(
    onderdeel: string,
    aantal: string | undefined,
    items: MateriaalStuk[] | undefined
): PdfTabelRij[] {
    if (
        !(aantal || "").trim() &&
        !(items && items.some((row) => row.merk || row.type || row.sn))
    ) {
        return [];
    }
    const n = Math.max(parseAantal(aantal), items?.length ?? 0, 1);
    const rows = resizeMateriaalItems(items, n);
    return rows.map((row, i) => [
        i === 0 ? onderdeel : "",
        i === 0 ? aantal || String(n) : "",
        row.merk || "",
        row.type || "",
        row.sn || "",
    ]);
}

export function audioBlokHeeftGegevens(
    blok: AudioTypeBlok | undefined
): boolean {
    if (!blok) {
        return false;
    }
    const heeftItems = (items: MateriaalStuk[] | undefined) =>
        Boolean(
            items?.some((row) => (row.merk || row.type || row.sn || "").trim())
        );
    return Boolean(
        (blok.speler || "").trim() ||
            (blok.versterker || "").trim() ||
            (blok.volumeregelaar || "").trim() ||
            (blok.speakers || "").trim() ||
            (blok.speakersWand || "").trim() ||
            (blok.speakersPlafond || "").trim() ||
            (blok.speakersSubwoofers || "").trim() ||
            blok.speakerKabelZelf !== null ||
            (blok.speakerKabelMeter || "").trim() ||
            heeftItems(blok.spelerItems) ||
            heeftItems(blok.versterkerItems) ||
            heeftItems(blok.volumeregelaarItems)
    );
}

export function audioBlokVanLegacy(
    i: OpleverData["installatie"]
): AudioTypeBlok {
    return {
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
    };
}

export function audioTabelrijen(blok: AudioTypeBlok): PdfTabelRij[] {
    const rows: PdfTabelRij[] = [
        ...materiaalStukTabelrijen("Audiospeler", blok.speler, blok.spelerItems),
        ...materiaalStukTabelrijen(
            "Versterker",
            blok.versterker,
            blok.versterkerItems
        ),
        ...materiaalStukTabelrijen(
            "Volumeregelaar",
            blok.volumeregelaar,
            blok.volumeregelaarItems
        ),
    ];
    if ((blok.speakers || "").trim()) {
        rows.push(["Speakers", blok.speakers, "", "", ""]);
    }
    if ((blok.speakersWand || "").trim()) {
        rows.push(["Aantal wand", blok.speakersWand, "", "", ""]);
    }
    if ((blok.speakersPlafond || "").trim()) {
        rows.push(["Aantal plafond", blok.speakersPlafond, "", "", ""]);
    }
    if ((blok.speakersSubwoofers || "").trim()) {
        rows.push(["Aantal subwoofers", blok.speakersSubwoofers, "", "", ""]);
    }
    if (blok.speakerKabelZelf === true) {
        rows.push([
            "Speakerkabel (zelf getrokken)",
            blok.speakerKabelMeter ? `${blok.speakerKabelMeter} m` : "Ja",
            "",
            "",
            "",
        ]);
    } else if (blok.speakerKabelZelf === false) {
        rows.push(["Speakerkabel (zelf getrokken)", "Nee", "", "", ""]);
    }
    return rows;
}

export function audioBlokkenVoorPdf(data: OpleverData): {
    titel: string;
    status?: string;
    blok: AudioTypeBlok;
}[] {
    const i = data.installatie;
    const fromTypes = OPLEVER_WERKZAAMHEDEN.filter((item) =>
        audioBlokHeeftGegevens(i.audioPerType?.[item.key])
    ).map((item) => ({
        titel: vakTitel("Audio", item.key),
        status: installatieStatusVanWerkzaamheid(item.key),
        blok: i.audioPerType?.[item.key] as AudioTypeBlok,
    }));
    if (fromTypes.length > 0) {
        return fromTypes;
    }
    const legacy = audioBlokVanLegacy(i);
    if (audioBlokHeeftGegevens(legacy) || i.audio === true) {
        return [
            {
                titel:
                    i.audioStatus === "Gedemonteerd"
                        ? "Audio demontage"
                        : "Audio montage",
                status: i.audioStatus || undefined,
                blok: legacy,
            },
        ];
    }
    return [];
}

export function materiaalSnTabelrijen(
    m: OpleverData["materialen"]
): PdfTabelRij[] {
    const rows: PdfTabelRij[] = [];
    if (m.extraHdmiKabels === true) {
        rows.push(
            ...materiaalStukTabelrijen(
                "HDMI splitter 1x2",
                m.hdmiSplitter1x2,
                m.hdmiSplitter1x2Items
            ),
            ...materiaalStukTabelrijen(
                "HDMI splitter 1x4",
                m.hdmiSplitter1x4,
                m.hdmiSplitter1x4Items
            )
        );
    }
    if (m.extraSwitches === true) {
        rows.push(
            ...materiaalStukTabelrijen(
                "Switch 5 poorten gigabit",
                m.switch5port,
                m.switch5portItems
            ),
            ...materiaalStukTabelrijen(
                "Switch 8 poorten gigabit",
                m.switch8port,
                m.switch8portItems
            ),
            ...materiaalStukTabelrijen(
                "Switch 5 poorten PoE gigabit",
                m.switch5portPoe,
                m.switch5portPoeItems
            )
        );
    }
    if (m.multicast === true) {
        const zender =
            (m.multicastZenderItems && m.multicastZenderItems[0]) || {
                merk: "",
                type: "",
                sn: m.multicastZenderSn || "",
            };
        rows.push([
            "Multicast zender",
            m.multicastZenders || "1",
            zender.merk || "",
            zender.type || "",
            zender.sn || "",
        ]);
        const ontvangers = resizeMateriaalItems(
            m.multicastOntvangerItems,
            parseAantal(m.multicastOntvangers)
        );
        ontvangers.forEach((row, i) => {
            rows.push([
                `Multicast ontvanger ${i + 1}`,
                i === 0 ? m.multicastOntvangers || "" : "",
                "",
                "",
                row.sn || "",
            ]);
        });
    }
    return rows;
}
