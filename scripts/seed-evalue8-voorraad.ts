import "dotenv/config";
import { Pool } from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const connectionString =
    process.env.DIRECT_URL?.trim() || process.env.DATABASE_URL?.trim() || "";
if (!connectionString) {
    throw new Error("Geen DIRECT_URL / DATABASE_URL");
}

const RAW: Array<[string, string, number]> = [
    ["DSK-PENTA1", "ID Scanner met RFID/UV/Barcode t.b.v. WS-IT005C", 0],
    ["ELO-1093L", 'ELO 10" Touchscreen', 2],
    ["ELO-PWR", "ELO Voeding t.b.v. ELO-1093L", 2],
    ["EV8-KSK-10CASE1", '10" Touchscreen case t.b.v. eValue8 modulaire kiosk', 8],
    ["EV8-KSK-10LCD1", '10" LCD Touchscreen t.b.v. eValue8 modulaire kiosk', 5],
    ["EV8-KSK-22CASE1", '22" Touchscreen case t.b.v. eValue8 modulaire kiosk', 2],
    ["EV8-KSK-22LCD1", '22" LCD Touchscreen t.b.v. eValue8 modulaire kiosk', 1],
    ["EV8-KSK-BASE1", "eValue8 modulaire kiosk", 8],
    ["EV8-KSK-EID1", "eID scanner t.b.v. eValue8 modulaire kiosk", 2],
    ["EV8-KSK-IDCASE1", "ID/Paspoort scanner case t.b.v. EV8-KSK-THLS1", 3],
    ["EV8-KSK-PRNT1", "Thermische printer t.b.v. eValue8 modulaire kiosk", 23],
    ["EV8-KSK-QR1", "QR/Barcode scanner t.b.v. eValue8 modulaire kiosk", 2],
    ["EV8-KSK-STD1", "eValue8 Standaard kiosk VESA", 10],
    ["EV8-KSK-THLS1", "ID/Paspoort scanner t.b.v. eValue8 modulaire kiosk", 0],
    ["EV8-NET-PUCK", "MiMo dualband WiFi puck t.b.v. kiosk", 11],
    ["EV8-VESA-L-AIO1", "VESA Landscape beugel t.b.v. AIO Panel PC's", 4],
    ["EV8-VESA-P-AIO1", "VESA Portrait beugel t.b.v. AIO Panel PC's", 6],
    ["EV8-WP-ADV", "Narrowcasting Speler Advanced (Windows)", 0],
    ["EV8-WP-AIO15-1", '15,6" FullHD Panel PC (All-in-One)', 7],
    ["EV8-WP-AIO21-1", '21,5" FullHD Panel PC (All-in-One)', 75],
    ["EV8-WP-BST", "Narrowcasting Speler Best (Windows)", 0],
    ["EV8-WP-BTR6", "Narrowcasting Speler Beter (Windows)", 101],
    ["EV8-WP-GD1", "Narrowcasting Speler Goed (Windows)", 1],
    ["EV-HD120IR-R", "HDMI IP Multicast ontvanger t.b.v. EV-HD120IR", 1],
    ["EV-HD120IR-S", "HDMI IP Multicast zender", 1],
    ["EV-HDM-ENW", "HDMI IP Multicast set + RS232", 4],
    ["EV-HDMI-SXW", "HDMI CAT5e extender set + RS232", 2],
    ["EV-HDM-RNW", "HDMI IP Multicast ontvanger + RS232 t.b.v. EV-HDM-ENW", 0],
    ["EV-IPHDMIRS01+R", "HDMI IP Multicast ontvanger + RS232 t.b.v. EV-IPHDMIRS01+S", 29],
    ["EV-IPHDMIRS01+S", "HDMI IP Multicast zender + RS232", 15],
    ["EV-WKB", "Draadloos toetsenbord", 15],
    ["HNW-PDF417", "QR/Barcode Scanner t.b.v. WS-IT005C", 1],
    ["LG-32LN340C", "32 inch (81 cm) Commercial Lite LED TV", 4],
    ["LG-43PK640S", "43 inch (109 cm) Commercial Lite 4K LED TV", 19],
    ["LG-43UN640S", "43 inch (109 cm) Commercial Lite 4K LED TV", 0],
    ["LG-50UN640S", "50 inch (129 cm) Commercial Lite 4K LED TV", 2],
    ["LG-55PK640S", "55 inch (140 cm) Commercial Lite 4K LED TV", 0],
    ["LG-55UN640S", "55 inch (140 cm) Commercial Lite 4K LED TV", 0],
    ["NWS-16P-MC", "Switch 16p Gb t.b.v. Multicasting", 0],
    ["NWS-5P-MC", "Switch 5p Gb t.b.v. Multicasting", 8],
    ["NWS-5P-PoE", "Switch 5p PoE", 0],
    ["NWS-8P-MC", "Switch 8p Gb t.b.v. Multicasting", 2],
    ["PH-43BDL3550Q", "43 inch (109 cm) Signage Q-line LED TV SOC", 0],
    ["PT-EC32L", '32" Full HD Touch kiosk', 0],
    ["QPC-DISP-ROL", "Volgnummerdispenser", 0],
    ["QPC-DISP-STD", "Vloerstandaard voor volgnummerdispenser", 0],
    ["QPC-THRM-WKS", "Thermische Wachtkamerscherm rollen (5 stuks)", 0],
    ["SPLT-HDMI-2P", "HDMI splitter 2 poorten", 9],
    ["SPLT-HDMI-4P", "HDMI splitter 4 poorten", 3],
    ["SPLT-HDMI-8P", "HDMI splitter 8 poorten", 0],
    ["SPLT-HDMIP-2P", "Pro HDMI splitter 2 poorten", 0],
    ["SPLT-HDMIP-4P", "Pro HDMI splitter 4 poorten", 0],
    ["SPLT-HDMIP-8P", "Pro HDMI splitter 8 poorten", 0],
    ["SS-10BD-T-E", "10 inch Philips Smart Signage Display Touch & PoE", 0],
    ["USB-RS232-1P", "USB RS232 Convertor 1p", 22],
    ["VSC-EID905", "eID Scanner t.b.v. WS-IT005C", 0],
    ["WS-IT005C4", "eID ticket dispenser Kiosk 10 inch", 0],
    ["WS-IT005C5", "QR Kiosk 10 inch", 1],
    ["WS-IT005C7", "Paspoort dispenser Kiosk 15 inch", 0],
    ["WS-IT005W1", "Ticket Wall Dispenser kiosk 10 inch", 3],
    ["WS-PRNT1", "Vervangende ticket printer t.b.v. WS-IT005C", 0],
];

function brandFromCode(code: string): string {
    if (code.startsWith("EV8-") || code.startsWith("EV-")) return "eValue8";
    if (code.startsWith("ELO-")) return "ELO";
    if (code.startsWith("LG-")) return "LG";
    if (code.startsWith("NWS-")) return "NWS";
    if (code.startsWith("SPLT-")) return "Splitter";
    if (code.startsWith("WS-")) return "Waiting";
    if (code.startsWith("QPC-")) return "QPC";
    if (code.startsWith("PH-")) return "Philips";
    if (code.startsWith("PT-")) return "ProTouch";
    if (code.startsWith("SS-")) return "Philips";
    if (code.startsWith("USB-")) return "";
    if (code.startsWith("HNW-")) return "";
    if (code.startsWith("DSK-")) return "";
    if (code.startsWith("VSC-")) return "";
    return "";
}

async function main() {
    const pool = new Pool({ connectionString, max: 2 });
    const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

    const customers = await prisma.customer.findMany({
        where: {
            name: { contains: "evalue", mode: "insensitive" },
        },
        select: { id: true, name: true },
    });
    if (customers.length === 0) {
        const all = await prisma.customer.findMany({
            select: { id: true, name: true },
            orderBy: { name: "asc" },
            take: 80,
        });
        console.log("Geen evalue-klant. Bekende namen:");
        for (const c of all) console.log(`- ${c.name}`);
        await prisma.$disconnect();
        await pool.end();
        process.exit(1);
    }
    if (customers.length > 1) {
        console.log("Meerdere matches:");
        for (const c of customers) console.log(`- ${c.id} ${c.name}`);
    }
    const customer =
        customers.find((c) => /evalue\s*8/i.test(c.name)) || customers[0];
    console.log(`Klant: ${customer.name} (${customer.id})`);

    const existing = await prisma.customerStockItem.findMany({
        where: { customerId: customer.id },
        select: { articleCode: true },
    });
    const have = new Set(
        existing.map((r) => (r.articleCode || "").trim().toUpperCase())
    );

    const last = await prisma.customerStockItem.findFirst({
        where: { customerId: customer.id },
        orderBy: { sortOrder: "desc" },
        select: { sortOrder: true },
    });
    let sort = last?.sortOrder ?? 0;

    let added = 0;
    let skipped = 0;
    for (const [articleCode, description, qtyRaw] of RAW) {
        const key = articleCode.toUpperCase();
        if (have.has(key)) {
            skipped += 1;
            continue;
        }
        sort += 1;
        const quantity = Math.max(0, Math.round(qtyRaw));
        const brand = brandFromCode(articleCode);
        await prisma.customerStockItem.create({
            data: {
                customerId: customer.id,
                name: `${articleCode} ${description}`.trim(),
                articleCode,
                brand: brand || null,
                type: null,
                serialNumber: null,
                description,
                quantity,
                sortOrder: sort,
            },
        });
        have.add(key);
        added += 1;
    }

    console.log(`Toegevoegd: ${added}, overgeslagen (bestond al): ${skipped}`);
    await prisma.$disconnect();
    await pool.end();
}

main().catch((err) => {
    console.error(err);
    process.exit(1);
});
