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
    ["Philips 32BDL4511D/00", "Scherm", 6],
    ["Philips 43BDL4511D/00", "Scherm", 3],
    ["Philips 43BDL4050Q/00", "Scherm", 3],
    ["Samsung QB55C", "Scherm", 1],
    ["PUC 2718", "Buis tbv vloerplaat", 0],
    ["PUC 2715B", "Buis tbv vloerplaat", 0],
    ["PFF 7020", "Vloerplaat", 1],
    ["PFF 7060", "Vloerplaat", 0],
    ["PFA 9103", "Vloerplaat", 1],
    ["PFB 3405S", "Horizontale bar", 2],
    ["PFB 3402B", "Horizontale bar", 1],
    ["PUC 2508B", "Plafondbuis", 3],
    ["PUC 2515B", "Plafondbuis", 1],
    ["PUC 2515S", "Plafondbuis", 1],
    ["PUC 2530B", "Plafondbuis", 1],
    ["PUC 2530S", "Plafondbuis", 1],
    ["PFS 3304", "Display interface strips", 4],
    ["PFS 3302", "Display interface strips", 1],
    ["PFS 3204", "Display interface strips", 2],
    ["PUC 1060", "Plafond beugel tbv plafond set", 3],
    ["PFB 3411", "Interface balk", 1],
    ["PFB 3427", "Interface balk", 0],
    ["PFS 3306", "Display interface strips", 0],
    ["PFS 3504", "Display interface strips", 2],
    ["PFW 3030", "Zwenk muurbeugel", 1],
    ["PFA 9120", "Afdekplaat/back cover", 1],
    ["PFA 9121", "Afdekplaat/back cover", 1],
    ["PFW 4700", "Muurbeugel", 0],
    ["PFW 4500", "Muurbeugel", 1],
    ["PFW 4200", "Muurbeugel", 1],
    ["PFW 4215", "Muurbeugel", 10],
    ["PFA 9140", "Kolombeugel", 1],
    ["NS-WMB300-Black", "Muurbeugel 3-1 Neomounts", 1],
    ["Wifi Wave module", "Wifi module", 4],
];

function brandFrom(code: string, description: string): string {
    if (/philips/i.test(code)) return "Philips";
    if (/samsung/i.test(code)) return "Samsung";
    if (/neomounts|^NS-/i.test(code) || /neomounts/i.test(description)) {
        return "Neomounts";
    }
    if (/wifi/i.test(code) || /wifi/i.test(description)) return "";
    if (/^P[UFAWS][CFBW]\s/i.test(code) || /^(PUC|PFF|PFA|PFB|PFS|PFW)\s/.test(code)) {
        return "Vogel's";
    }
    return "";
}

async function main() {
    const pool = new Pool({ connectionString, max: 2 });
    const prisma = new PrismaClient({
        adapter: new PrismaPg({ connectionString }),
    });

    const customers = await prisma.customer.findMany({
        where: {
            name: { contains: "Marketing in Beeld", mode: "insensitive" },
        },
        select: { id: true, name: true },
    });
    if (customers.length === 0) {
        const all = await prisma.customer.findMany({
            where: { name: { contains: "Marketing", mode: "insensitive" } },
            select: { id: true, name: true },
        });
        console.log("Geen exacte match. Marketing-namen:");
        for (const c of all) console.log(`- ${c.name}`);
        await prisma.$disconnect();
        await pool.end();
        process.exit(1);
    }
    const customer = customers[0];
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
        const brand = brandFrom(articleCode, description);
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
