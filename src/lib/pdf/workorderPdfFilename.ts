/** Bestandsnaam voor werkbon-PDF's (download, mail, opslag). */

function slugDeel(value: string | null | undefined, max = 32): string {
    const slug = (value ?? "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^A-Za-z0-9-]+/g, "_")
        .replace(/^_+|_+$/g, "")
        .slice(0, max);
    return slug;
}

function datumDeel(date: Date | string | null | undefined): string {
    if (!date) {
        return "";
    }
    const d = date instanceof Date ? date : new Date(date);
    if (Number.isNaN(d.getTime())) {
        return "";
    }
    const dag = String(d.getDate()).padStart(2, "0");
    const maand = String(d.getMonth() + 1).padStart(2, "0");
    return `${dag}-${maand}-${d.getFullYear()}`;
}

export function werkbonPdfBestandsnaam(input: {
    number: string;
    customerName?: string | null;
    locationTitle?: string | null;
    date?: Date | string | null;
}): string {
    const delen = [
        "MDB_Werkbon",
        slugDeel(input.number, 40) || "onbekend",
        slugDeel(input.customerName),
        slugDeel(input.locationTitle),
        datumDeel(input.date),
    ].filter(Boolean);

    return `${delen.join("_")}.pdf`;
}
