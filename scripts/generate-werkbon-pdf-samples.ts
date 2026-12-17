import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { generateWorkorderHtmlPdf } from "../src/lib/pdf/workorderHtmlPdf";
import { mergeOpleverData } from "../src/types/oplever";
import { emptyRuimte, emptyScherm } from "../src/types/installatieRuimtes";
import type { WorkorderHtmlPdfInput } from "../src/lib/pdf/workorderHtmlPdf";

function base(overrides: Partial<WorkorderHtmlPdfInput>): WorkorderHtmlPdfInput {
    return {
        number: "WB-2026-00125",
        title: "PLUS Zwolle",
        status: "uitgevoerd",
        description: "Servicebezoek digitale signage.",
        plannedDate: new Date(2026, 11, 17),
        workDate: new Date(2026, 11, 17),
        createdAt: new Date(2026, 11, 17),
        projectName: "PLUS Zwolle",
        projectNumber: "PR-2026-00088",
        customerOrderNumber: "OG-4411",
        executionAddress: "Kerkstraat 12, 8011 AA Zwolle",
        contactName: "Anita de Vries",
        contactPhone: "038-1234567",
        customer: {
            name: "PLUS Retail",
            address: "Kerkstraat 12, Zwolle",
            phone: "038-1234567",
            email: "winkel@example.test",
        },
        engineerName: "Johan Regterink",
        extraEngineerNames: [],
        hours: [],
        hardware: [],
        photos: [],
        signatureUrl: null,
        signedBy: null,
        signedAt: null,
        formData: {},
        ...overrides,
    };
}

async function main() {
    const outDir = join(process.cwd(), "tmp", "werkbon-pdf-samples");
    mkdirSync(outDir, { recursive: true });

    const eenvoudigForm = mergeOpleverData({
        tarief: {
            urenMonteur1: "6.5",
            kilometers: "42",
            reisuren: "1.5",
        },
        afronding: {
            werkzaamhedenGereed: "gereed",
            contactpersoon: "Anita de Vries",
        },
    });

    const eenvoudig = await generateWorkorderHtmlPdf(
        base({
            number: "WB-2026-00101",
            description: "Alleen uren en kilometers.",
            hours: [
                {
                    date: new Date(2026, 11, 17),
                    hours: 6.5,
                    travelTime: 1.5,
                    kilometers: 42,
                    hotel: false,
                },
            ],
            formData: eenvoudigForm,
        }),
        "http://localhost:3000"
    );
    writeFileSync(join(outDir, "01-eenvoudige-servicewerkbon.pdf"), eenvoudig);

    const ruimte = emptyRuimte();
    ruimte.naam = "Kassa";
    ruimte.actie = "nieuw";
    const scherm = emptyScherm(0);
    scherm.formaat = '55"';
    scherm.locatie = "Wand kassa";
    scherm.beugel = "wand_vast";
    scherm.merk = "Samsung";
    scherm.type = "QM55C";
    ruimte.schermen = [scherm];

    const installatieForm = mergeOpleverData({
        tarief: { urenMonteur1: "8" },
        installatie: {
            ruimtes: [ruimte],
            kioskBlokken: [
                {
                    status: "Geïnstalleerd",
                    soort: "montage",
                    omschrijving: "Ingang",
                    aantal: "1",
                    formaat: '32"',
                    formaatAnders: "",
                    orientatie: "Verticaal",
                    merk: "Elo",
                    type: "Kiosk",
                    serienummer: "K-1",
                    mac: "",
                },
            ],
            mediaplayersItemsPerType: {
                montage: [
                    {
                        merk: "BrightSign",
                        type: "LS425",
                        serienummer: "BS-1",
                        mac: "AA:BB",
                        locatie: "Kassa",
                    },
                ],
            },
        },
        afronding: {
            werkzaamhedenGereed: "gereed",
            contactpersoon: "Anita de Vries",
            vervolgafspraken: "Volgende week tuning CMS.",
        },
    });

    const installatie = await generateWorkorderHtmlPdf(
        base({
            number: "WB-2026-00110",
            description: "Installatie scherm, kiosk en mediaplayer.",
            extraEngineerNames: ["Piet Bakker"],
            hours: [
                {
                    date: new Date(2026, 11, 17),
                    hours: 8,
                    travelTime: 2,
                    kilometers: 88,
                    hotel: false,
                },
            ],
            formData: installatieForm,
            signedBy: "Anita de Vries",
            signedAt: new Date(2026, 11, 17, 16, 30),
        }),
        "http://localhost:3000"
    );
    writeFileSync(join(outDir, "02-uitgebreide-installatiewerkbon.pdf"), installatie);

    const volForm = mergeOpleverData({
        ...installatieForm,
        tarief: {
            urenMonteur1: "8",
            urenMonteur2: "8",
            parkeerkosten: { actief: true, kosten: "12.50", voorgeschoten: true },
        },
        evalue8: {
            wks_easy: { aan: true, aantal: "2" },
        },
        afronding: {
            werkzaamhedenGereed: "gereed",
            contactpersoon: "Anita de Vries",
            meerwerkGehad: true,
            meerwerkUren: "1.5",
            meerwerkOpmerkingen: "Extra trekken UTP naar kassa 2.",
        },
    });

    const volledig = await generateWorkorderHtmlPdf(
        base({
            number: "WB-2026-00125",
            description:
                "Volledige werkbon met alle categorieën, extra kosten, eValue8, meerwerk en handtekening. Lange toelichting: " +
                "Lorem ipsum dolor sit amet, consectetur adipiscing elit. ".repeat(8),
            extraEngineerNames: ["Piet Bakker"],
            hours: [
                {
                    date: new Date(2026, 11, 17),
                    hours: 8,
                    travelTime: 2,
                    kilometers: 88,
                    hotel: false,
                },
            ],
            formData: volForm,
            signedBy: "Anita de Vries",
            signedAt: new Date(2026, 11, 17, 16, 30),
        }),
        "http://localhost:3000"
    );
    writeFileSync(join(outDir, "03-volledige-werkbon.pdf"), volledig);

    console.log(`PDF-samples geschreven naar ${outDir}`);
}

main().catch((error) => {
    console.error(error);
    process.exit(1);
});
