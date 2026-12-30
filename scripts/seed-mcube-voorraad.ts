import "dotenv/config";
import { Pool } from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const connectionString =
    process.env.DIRECT_URL?.trim() || process.env.DATABASE_URL?.trim() || "";
if (!connectionString) {
    throw new Error("Geen DIRECT_URL / DATABASE_URL");
}

/** Magazijn 3. Aantal = In Stock, anders Qty SAP. Serienummer = 1 stuk. Lost/defect weggelaten. */
const RAW: Array<{
    articleCode: string;
    brand: string;
    type: string;
    serialNumber: string | null;
    description: string;
    quantity: number;
}> = [
    { articleCode: "A00260", brand: "Connect-IT", type: "Bar 2765mm Black PFB 3427B", serialNumber: null, description: "Bar Connect-IT 2765mm Black - PFB 3427B — PLUS", quantity: 2 },
    { articleCode: "A01692", brand: "Connect-IT", type: "Bar 290mm Black PFB 3402B", serialNumber: null, description: "Bar Connect-IT 290mm Black - PFB 3402B — PLUS", quantity: 32 },
    { articleCode: "A01475", brand: "Connect-IT", type: "Ceiling mounting plate PUC1060", serialNumber: null, description: "Ceiling mounting plate Connect-It fixed - PUC1060 — PLUS", quantity: 24 },
    { articleCode: "A01316", brand: "Connect-IT", type: "Interface strips tilt VESA 200 PFS 3302", serialNumber: null, description: "Display Interface Strips Tilt - Connect-IT VESA 200 - PFS 3302 — PLUS", quantity: 36 },
    { articleCode: "A09487", brand: "Niehoff", type: "Speakercable 2x1,5mm² black", serialNumber: null, description: "Niehoff - Installation speaker cable, 2x1,5mm² black, CPR B2ca - SCP SP1.5/2LSZH-BK", quantity: 305 },
    { articleCode: "A04196", brand: "LG", type: "43\" 43UL3J-E", serialNumber: "507MAYY23D42", description: "43\" Led Screen 300Cd/m² LG 4K 43UL3J-E", quantity: 1 },
    { articleCode: "A02765", brand: "Apart", type: "MASK4CT-BL", serialNumber: null, description: "Apart MASK4CT-BL 4.25\" design two-way loudspeaker", quantity: 3 },
    { articleCode: "A02766", brand: "Apart", type: "MASK4CT-W", serialNumber: null, description: "Apart MASK4CT-W 4.25\" design two-way loudspeaker", quantity: 5 },
    { articleCode: "A00268", brand: "Connect-IT", type: "Bar 450mm Black PFB 3405B", serialNumber: null, description: "Bar Connect-IT 450mm Black - PFB 3405B", quantity: 11 },
    { articleCode: "A08064", brand: "Biamp", type: "CM20T-W", serialNumber: null, description: "Biamp - Build-in speaker white - two-way 6.5\" - CM20T-W", quantity: 1 },
    { articleCode: "A07818", brand: "Biamp", type: "MA60", serialNumber: "834-2503-0001", description: "Biamp - Mixer Amplifier 60W/100V/4ohm - MA60", quantity: 1 },
    { articleCode: "A08751", brand: "Biamp", type: "OVO5T-B", serialNumber: null, description: "Biamp - speakers 5\" 100 volt 2x30W Black - OVO5T-B", quantity: 5 },
    { articleCode: "A01019", brand: "Connect-IT", type: "Interface strips 3D VESA 400 PFS 3504", serialNumber: null, description: "Display Interface Strips Connect-IT Adjustable 3D VESA 400 - PFS 3504 — PLUS", quantity: 6 },
    { articleCode: "A04420", brand: "Connect-IT", type: "Fixed wall bracket PFW 4200", serialNumber: null, description: "Fixed Wall Bracket Piatta VESA 200x200 - PFW 4200", quantity: 13 },
    { articleCode: "A01562", brand: "Connect-IT", type: "Fixed wall bracket PFW 6815", serialNumber: null, description: "Fixed Wall Bracket VESA 400x600 - PFW 6815", quantity: 2 },
    { articleCode: "A06171", brand: "IAdea", type: "XMP-8552", serialNumber: "XMP855212570305", description: "IAdea - Media Player 4K 16GB - XMP-8552", quantity: 1 },
    { articleCode: "A06171", brand: "IAdea", type: "XMP-8552", serialNumber: "XMP855212570494", description: "IAdea - Media Player 4K 16GB - XMP-8552", quantity: 1 },
    { articleCode: "A06171", brand: "IAdea", type: "XMP-8552", serialNumber: "XMP855212570022", description: "IAdea - Media Player 4K 16GB - XMP-8552", quantity: 1 },
    { articleCode: "A06171", brand: "IAdea", type: "XMP-8552", serialNumber: "XMP855212550067", description: "IAdea - Media Player 4K 16GB - XMP-8552", quantity: 1 },
    { articleCode: "A06171", brand: "IAdea", type: "XMP-8552", serialNumber: "XMP8552125A0676", description: "IAdea - Media Player 4K 16GB - XMP-8552", quantity: 1 },
    { articleCode: "A06171", brand: "IAdea", type: "XMP-8552", serialNumber: "XMP8552125A0634", description: "IAdea - Media Player 4K 16GB - XMP-8552", quantity: 1 },
    { articleCode: "A06171", brand: "IAdea", type: "XMP-8552", serialNumber: "XMP8552125A0026", description: "IAdea - Media Player 4K 16GB - XMP-8552", quantity: 1 },
    { articleCode: "A06171", brand: "IAdea", type: "XMP-8552", serialNumber: "XMP855212570173", description: "IAdea - Media Player 4K 16GB - XMP-8552", quantity: 1 },
    { articleCode: "A06171", brand: "IAdea", type: "XMP-8552", serialNumber: "XMP855212480230", description: "IAdea - Media Player 4K 16GB - XMP-8552", quantity: 1 },
    { articleCode: "A08275", brand: "LG", type: "49\" 49UH5N-M", serialNumber: "603MAZV2WZ89", description: "LG 49\" - 500 cd 24/7 - 49UH5N-M", quantity: 1 },
    { articleCode: "A08833", brand: "Manhattan", type: "HDMI extender kit 4K", serialNumber: null, description: "Manhattan - Kit Extender HDMI Over Ethernet 4K@30Hz - IDATA EXT-E404KM - 168397", quantity: 2 },
    { articleCode: "A08616", brand: "LG", type: "43\" 43UH5Q-E", serialNumber: "604MAFC0YD99", description: "Monitor LG 43\" - 43UH5Q-E", quantity: 1 },
    { articleCode: "A08656", brand: "LG", type: "49\" 49UH5Q-E", serialNumber: "606MANJ0H119", description: "Monitor LG 49\" - 49UH5Q-E", quantity: 1 },
    { articleCode: "A08378", brand: "LG", type: "55\" 55UH5Q-E", serialNumber: "606MAGP09455", description: "Monitor LG 55\" - 55UH5Q-E", quantity: 1 },
    { articleCode: "A04799", brand: "Samsung", type: "55\" OM55N-S", serialNumber: "0JBBHNQY700197", description: "Monitor Samsung 55\" OM55N-S - LH55OMNESGBXEN", quantity: 1 },
    { articleCode: "A04799", brand: "Samsung", type: "55\" OM55N-S", serialNumber: "0JBBHNQY700198", description: "Monitor Samsung 55\" OM55N-S - LH55OMNESGBXEN", quantity: 1 },
    { articleCode: "A04799", brand: "Samsung", type: "55\" OM55N-S", serialNumber: "0JBBHNQY700169", description: "Monitor Samsung 55\" OM55N-S - LH55OMNESGBXEN", quantity: 1 },
    { articleCode: "A04799", brand: "Samsung", type: "55\" OM55N-S", serialNumber: "0JBBHNQY700211", description: "Monitor Samsung 55\" OM55N-S - LH55OMNESGBXEN", quantity: 1 },
    { articleCode: "A04799", brand: "Samsung", type: "55\" OM55N-S", serialNumber: "0JBBHNQXA00029", description: "Monitor Samsung 55\" OM55N-S - LH55OMNESGBXEN", quantity: 1 },
    { articleCode: "A04799", brand: "Samsung", type: "55\" OM55N-S", serialNumber: "0JBBHNQXA00034", description: "Monitor Samsung 55\" OM55N-S - LH55OMNESGBXEN", quantity: 1 },
    { articleCode: "A06571", brand: "Samsung", type: "32\" QM32C", serialNumber: "0S6CHNDYC04216", description: "Monitor Samsung QM32C - LH32QMCEPGCXEN", quantity: 1 },
    { articleCode: "A06474", brand: "Samsung", type: "43\" QM43C", serialNumber: "0S6DHNDL403956", description: "Monitor Samsung QM43C - LH43QMCEPGCXEN", quantity: 1 },
    { articleCode: "A06474", brand: "Samsung", type: "43\" QM43C", serialNumber: "0S6DHNDL405735", description: "Monitor Samsung QM43C - LH43QMCEPGCXEN", quantity: 1 },
    { articleCode: "A06474", brand: "Samsung", type: "43\" QM43C", serialNumber: "0S6DHNDL405719", description: "Monitor Samsung QM43C - LH43QMCEPGCXEN", quantity: 1 },
    { articleCode: "A06474", brand: "Samsung", type: "43\" QM43C", serialNumber: "0S6DHNDL405722", description: "Monitor Samsung QM43C - LH43QMCEPGCXEN", quantity: 1 },
    { articleCode: "A06474", brand: "Samsung", type: "43\" QM43C", serialNumber: "0S6DHNDL405720", description: "Monitor Samsung QM43C - LH43QMCEPGCXEN", quantity: 1 },
    { articleCode: "A06474", brand: "Samsung", type: "43\" QM43C", serialNumber: "0S6DHNDL405723", description: "Monitor Samsung QM43C - LH43QMCEPGCXEN", quantity: 1 },
    { articleCode: "A06491", brand: "Samsung", type: "50\" QM50C", serialNumber: "0S6EHNFL500326", description: "Monitor Samsung QM50C - LH50QMCEPGCXEN", quantity: 1 },
    { articleCode: "A06491", brand: "Samsung", type: "50\" QM50C", serialNumber: "0S6EHNFL500324", description: "Monitor Samsung QM50C - LH50QMCEPGCXEN", quantity: 1 },
    { articleCode: "A06491", brand: "Samsung", type: "50\" QM50C", serialNumber: "0S6EHNFL500321", description: "Monitor Samsung QM50C - LH50QMCEPGCXEN", quantity: 1 },
    { articleCode: "A06491", brand: "Samsung", type: "50\" QM50C", serialNumber: "0S6EHNFL500323", description: "Monitor Samsung QM50C - LH50QMCEPGCXEN", quantity: 1 },
    { articleCode: "A06490", brand: "Samsung", type: "55\" QM55C", serialNumber: "0R08HNFL405830", description: "Monitor Samsung QM55C - LH55QMCEBGCXEN", quantity: 1 },
    { articleCode: "A06490", brand: "Samsung", type: "55\" QM55C", serialNumber: "0R08HNFL405829", description: "Monitor Samsung QM55C - LH55QMCEBGCXEN — Juridische loket CSO26-0000088123", quantity: 1 },
    { articleCode: "A06490", brand: "Samsung", type: "55\" QM55C", serialNumber: "0R08HNFL501430", description: "Monitor Samsung QM55C - LH55QMCEBGCXEN — Juridische loket CSO26-0000088123", quantity: 1 },
    { articleCode: "A06490", brand: "Samsung", type: "55\" QM55C", serialNumber: "0R08HNFL501429", description: "Monitor Samsung QM55C - LH55QMCEBGCXEN — Juridische loket CSO26-0000088123", quantity: 1 },
    { articleCode: "A06490", brand: "Samsung", type: "55\" QM55C", serialNumber: "0R08HNFL501428", description: "Monitor Samsung QM55C - LH55QMCEBGCXEN — Juridische loket CSO26-0000088123", quantity: 1 },
    { articleCode: "A06490", brand: "Samsung", type: "55\" QM55C", serialNumber: "0R08HNFL501387", description: "Monitor Samsung QM55C - LH55QMCEBGCXEN — Juridische loket CSO26-0000088123", quantity: 1 },
    { articleCode: "A06490", brand: "Samsung", type: "55\" QM55C", serialNumber: "0R08HNFL501427", description: "Monitor Samsung QM55C - LH55QMCEBGCXEN — Juridische loket CSO26-0000088123", quantity: 1 },
    { articleCode: "A06490", brand: "Samsung", type: "55\" QM55C", serialNumber: "0R08HNFL501426", description: "Monitor Samsung QM55C - LH55QMCEBGCXEN — Juridische loket CSO26-0000088123", quantity: 1 },
    { articleCode: "A06490", brand: "Samsung", type: "55\" QM55C", serialNumber: "0R08HNFL501425", description: "Monitor Samsung QM55C - LH55QMCEBGCXEN — Juridische loket CSO26-0000088123", quantity: 1 },
    { articleCode: "A06490", brand: "Samsung", type: "55\" QM55C", serialNumber: "0R08HNFL501440", description: "Monitor Samsung QM55C - LH55QMCEBGCXEN — Juridische loket CSO26-0000088123", quantity: 1 },
    { articleCode: "A06490", brand: "Samsung", type: "55\" QM55C", serialNumber: "0R08HNFL501439", description: "Monitor Samsung QM55C - LH55QMCEBGCXEN — Juridische loket CSO26-0000088123", quantity: 1 },
    { articleCode: "A06490", brand: "Samsung", type: "55\" QM55C", serialNumber: "0R08HNFL501438", description: "Monitor Samsung QM55C - LH55QMCEBGCXEN", quantity: 1 },
    { articleCode: "A06490", brand: "Samsung", type: "55\" QM55C", serialNumber: "0R08HNFL501435", description: "Monitor Samsung QM55C - LH55QMCEBGCXEN — Juridische loket CSO26-0000088123", quantity: 1 },
    { articleCode: "A06490", brand: "Samsung", type: "55\" QM55C", serialNumber: "0R08HNFL501434", description: "Monitor Samsung QM55C - LH55QMCEBGCXEN", quantity: 1 },
    { articleCode: "A06490", brand: "Samsung", type: "55\" QM55C", serialNumber: "0R08HNFL501433", description: "Monitor Samsung QM55C - LH55QMCEBGCXEN — Juridische loket CSO26-0000088123", quantity: 1 },
    { articleCode: "A06490", brand: "Samsung", type: "55\" QM55C", serialNumber: "0R08HNFL501431", description: "Monitor Samsung QM55C - LH55QMCEBGCXEN", quantity: 1 },
    { articleCode: "A06490", brand: "Samsung", type: "55\" QM55C", serialNumber: "0R08HNFL703277", description: "Monitor Samsung QM55C - LH55QMCEBGCXEN — Juridische loket CSO26-0000088123", quantity: 1 },
    { articleCode: "A06490", brand: "Samsung", type: "55\" QM55C", serialNumber: "0R08HNFL703280", description: "Monitor Samsung QM55C - LH55QMCEBGCXEN — Juridische loket CSO26-0000088123", quantity: 1 },
    { articleCode: "A06490", brand: "Samsung", type: "55\" QM55C", serialNumber: "0R08HNFL703279", description: "Monitor Samsung QM55C - LH55QMCEBGCXEN — Juridische loket CSO26-0000088123", quantity: 1 },
    { articleCode: "A06490", brand: "Samsung", type: "55\" QM55C", serialNumber: "0R08HNFL703278", description: "Monitor Samsung QM55C - LH55QMCEBGCXEN — Juridische loket CSO26-0000088123", quantity: 1 },
    { articleCode: "A06490", brand: "Samsung", type: "55\" QM55C", serialNumber: "0R08HNFL706635", description: "Monitor Samsung QM55C - LH55QMCEBGCXEN — Juridische loket CSO26-0000088123", quantity: 1 },
    { articleCode: "A06490", brand: "Samsung", type: "55\" QM55C", serialNumber: "0R08HNFL703275", description: "Monitor Samsung QM55C - LH55QMCEBGCXEN — Juridische loket CSO26-0000088123", quantity: 1 },
    { articleCode: "A06490", brand: "Samsung", type: "55\" QM55C", serialNumber: "0R08HNFL502157", description: "Monitor Samsung QM55C - LH55QMCEBGCXEN — Juridische loket CSO26-0000088123", quantity: 1 },
    { articleCode: "A06490", brand: "Samsung", type: "55\" QM55C", serialNumber: "0R08HNFL405828", description: "Monitor Samsung QM55C - LH55QMCEBGCXEN — Juridische loket CSO26-0000088123", quantity: 1 },
    { articleCode: "A06490", brand: "Samsung", type: "55\" QM55C", serialNumber: "0R08HNFL405827", description: "Monitor Samsung QM55C - LH55QMCEBGCXEN", quantity: 1 },
    { articleCode: "A06490", brand: "Samsung", type: "55\" QM55C", serialNumber: "0R08HNFL405826", description: "Monitor Samsung QM55C - LH55QMCEBGCXEN", quantity: 1 },
    { articleCode: "A06490", brand: "Samsung", type: "55\" QM55C", serialNumber: "0R08HNFL405825", description: "Monitor Samsung QM55C - LH55QMCEBGCXEN", quantity: 1 },
    { articleCode: "A06490", brand: "Samsung", type: "55\" QM55C", serialNumber: "0R08HNFL405822", description: "Monitor Samsung QM55C - LH55QMCEBGCXEN", quantity: 1 },
    { articleCode: "A09488", brand: "Neomounts", type: "FPMA-VESA200", serialNumber: null, description: "NEOMOUNTS - FPMA-VESA200, VESA-adapter, 22-42\", Max 35 kg, VESA 50x50 - 200x200. Silver", quantity: 1 },
    { articleCode: "A05498", brand: "Philips", type: "50\" Q-Line", serialNumber: "AU0A2632001480", description: "Philips - 50\" Q-Line - FHD - 400nits - 18/7 - 50BDL3511Q/00", quantity: 1 },
    { articleCode: "A05498", brand: "Philips", type: "50\" Q-Line", serialNumber: "AU0A2628005160", description: "Philips - 50\" Q-Line - FHD - 400nits - 18/7 - 50BDL3511Q/00", quantity: 1 },
    { articleCode: "A05498", brand: "Philips", type: "50\" Q-Line", serialNumber: "AU0A2628005195", description: "Philips - 50\" Q-Line - FHD - 400nits - 18/7 - 50BDL3511Q/00", quantity: 1 },
    { articleCode: "A00853", brand: "Connect-IT", type: "Pole 300cm PUC2530B", serialNumber: null, description: "Pole Connect-IT 300cm Black - PUC2530B", quantity: 50 },
    { articleCode: "A00852", brand: "Connect-IT", type: "Rotating ceiling plate PUC 1065", serialNumber: null, description: "Rotating Ceiling Mounting Plate Connect-It - PUC 1065", quantity: 2 },
    { articleCode: "A08038", brand: "SCP", type: "Speakercable 2x1,5mm²", serialNumber: null, description: "SCP - Speaker cable black 2x 1,5mm2 -2LSZH-M", quantity: 100 },
    { articleCode: "A07466", brand: "Virupa", type: "50\" tourniquet casing", serialNumber: null, description: "Virupa - 50\" Tourniquet Monitor Casing", quantity: 4 },
    { articleCode: "A07903", brand: "Virupa", type: "43\" monitor casing", serialNumber: null, description: "Virupa - 43\" Monitor Casing - WZN_43_Case", quantity: 1 },
    { articleCode: "A07465", brand: "Virupa", type: "50\" monitor casing", serialNumber: null, description: "Virupa - 50\" Monitor Casing", quantity: 4 },
    { articleCode: "A08081", brand: "Virupa", type: "43\" Slimline A-stand", serialNumber: null, description: "Virupa - Slimline A-stand - 43\" - Slimline_A-Stand_43", quantity: 1 },
    { articleCode: "A07502", brand: "Vivolink", type: "HDMI splitter 1x2", serialNumber: "230425141", description: "Vivolink - HDMI splitter 1x2 4K 60hz - VLHDMISP1X2", quantity: 1 },
    { articleCode: "A07502", brand: "Vivolink", type: "HDMI splitter 1x2", serialNumber: "10824066", description: "Vivolink - HDMI splitter 1x2 4K 60hz - VLHDMISP1X2", quantity: 1 },
    { articleCode: "A07503", brand: "Vivolink", type: "HDMI splitter 1x4", serialNumber: "140125075", description: "Vivolink - HDMI splitter 1x4 4K 60hz - VLHDMIAP1x4", quantity: 1 },
    { articleCode: "A07503", brand: "Vivolink", type: "HDMI splitter 1x4", serialNumber: "240424042", description: "Vivolink - HDMI splitter 1x4 4K 60hz - VLHDMIAP1x4", quantity: 1 },
    { articleCode: "A07055", brand: "Vogel's", type: "Column clamp PFA 9145", serialNumber: null, description: "Vogels - Column Clamp Connect-it - PFA 9145", quantity: 13 },
    { articleCode: "A09406", brand: "Vogel's", type: "Display floor stand S062.0550", serialNumber: null, description: "Vogel's - Display Floor Stand - S062.0550", quantity: 1 },
    { articleCode: "A08879", brand: "Vogel's", type: "Monitorarm Motion MOMO 2116B", serialNumber: null, description: "Vogel's - Monitorarm Motion - MOMO 2116B", quantity: 1 },
    { articleCode: "A07714", brand: "Vogel's", type: "Wall mount PFW 4500", serialNumber: null, description: "Vogel's - Wall mount for screen - PFW 4500", quantity: 11 },
    { articleCode: "A03784", brand: "Vogel's", type: "Floor plate PFA 9103", serialNumber: null, description: "Vogel's Connect-It Large Floor Plate - PFA 9103", quantity: 38 },
    { articleCode: "A07603", brand: "Vogel's", type: "Wall mount PFW2020", serialNumber: null, description: "Vogel's Display Wall Mount - PFW2020", quantity: 14 },
    { articleCode: "A07471", brand: "Vogel's", type: "Wall mount turn & tilt 19-40\" PFW2040", serialNumber: null, description: "Vogel's Wall Mount turn & tilt 19\" 40\" - PFW2040", quantity: 2 },
    { articleCode: "A02724", brand: "Vogel's", type: "Wall bracket tilt PFW 6410", serialNumber: null, description: "Wall Bracket VESA 400x400 Tilt - PFW 6410", quantity: 27 },
    { articleCode: "A02735", brand: "Vogel's", type: "Wall bracket turn & tilt PFW 3040", serialNumber: null, description: "Wall Bracket VESA 400x400 Turn & Tilt - PFW 3040", quantity: 17 },
];

async function main() {
    const pool = new Pool({ connectionString, max: 2 });
    const prisma = new PrismaClient({
        adapter: new PrismaPg({ connectionString }),
    });

    const customers = await prisma.customer.findMany({
        where: {
            OR: [
                { name: { contains: "m-cube", mode: "insensitive" } },
                { name: { contains: "m cube", mode: "insensitive" } },
                { name: { contains: "mcube", mode: "insensitive" } },
            ],
        },
        select: { id: true, name: true },
    });
    if (customers.length === 0) {
        const all = await prisma.customer.findMany({
            select: { id: true, name: true },
            orderBy: { name: "asc" },
            take: 80,
        });
        console.log("Geen M Cube-klant. Bekende namen:");
        for (const c of all) console.log(`- ${c.name}`);
        await prisma.$disconnect();
        await pool.end();
        process.exit(1);
    }
    const customer =
        customers.find((c) => /m[\s-]*cube/i.test(c.name)) || customers[0];
    console.log(`Klant: ${customer.name} (${customer.id})`);

    const deleted = await prisma.customerStockItem.deleteMany({
        where: { customerId: customer.id },
    });
    console.log(`Oude regels verwijderd: ${deleted.count}`);

    let sort = 0;
    for (const row of RAW) {
        sort += 1;
        const name = [row.brand, row.type].filter(Boolean).join(" ");
        await prisma.customerStockItem.create({
            data: {
                customerId: customer.id,
                name,
                articleCode: row.articleCode,
                brand: row.brand,
                type: row.type,
                serialNumber: row.serialNumber,
                description: row.description,
                quantity: row.quantity,
                sortOrder: sort,
            },
        });
        const sn = row.serialNumber ? ` s/n ${row.serialNumber}` : "";
        console.log(`${row.quantity}× ${name}${sn}`);
    }

    const totalQty = RAW.reduce((sum, row) => sum + row.quantity, 0);
    console.log(`Regels: ${RAW.length}, stuks: ${totalQty}`);
    await prisma.$disconnect();
    await pool.end();
}

main().catch((err) => {
    console.error(err);
    process.exit(1);
});
