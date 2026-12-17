import { combineStreetAddress } from "@/lib/workorders/address";
import { customerName, resolveCustomer } from "@/lib/workorderCustomer";
import { zonderInstructieFotos } from "@/lib/werkInstructie/parseWerkInstructie";
import type { WorkorderHtmlPdfInput } from "@/lib/pdf/workorderHtmlPdf";

type PhotoLike = {
    url: string;
    caption?: string | null;
};

type WorkorderPdfSource = {
    number: string;
    title: string;
    status: string;
    description: string | null;
    plannedDate: Date | null;
    workDate: Date | null;
    createdAt: Date;
    opdrachtnummerOpdrachtgever?: string | null;
    location?: string | null;
    straat?: string | null;
    huisnummer?: string | null;
    postcode?: string | null;
    city?: string | null;
    contactPersoon?: string | null;
    contactPhone?: string | null;
    werkInstructie?: string | null;
    formData: unknown;
    assignedUser?: { name?: string | null } | null;
    extraEngineers?: { user?: { name?: string | null } | null }[] | null;
    hours?: {
        date: Date | null;
        hours: number | null;
        travelTime: number | null;
        kilometers: number | null;
        hotel: boolean;
    }[];
    hardware?: {
        name: string;
        brand: string | null;
        model: string | null;
        serialNumber: string | null;
        quantity: number;
        location: string | null;
        status: string;
    }[];
    photos?: PhotoLike[];
    signature?: {
        signatureUrl?: string | null;
        customerName?: string | null;
        createdAt?: Date | null;
    } | null;
    customer?: {
        name: string;
        address?: string | null;
        phone?: string | null;
        email?: string | null;
        formSchema?: unknown;
    } | null;
    project?: {
        name?: string;
        number?: string | null;
        customer?: {
            name: string;
            address?: string | null;
            phone?: string | null;
            email?: string | null;
        } | null;
    } | null;
};

export function uitvoeringsadresVanWerkbon(workorder: WorkorderPdfSource): string {
    const straat = combineStreetAddress(workorder.straat, workorder.huisnummer);
    return [
        straat,
        workorder.postcode,
        workorder.city,
        !straat ? workorder.location : "",
    ]
        .map((part) => (part || "").trim())
        .filter(Boolean)
        .join(", ");
}

export function mapWorkorderToHtmlPdfInput(
    workorder: WorkorderPdfSource
): WorkorderHtmlPdfInput {
    const customer = resolveCustomer(workorder);
    return {
        number: workorder.number,
        title: workorder.title,
        status: workorder.status,
        description: workorder.description,
        plannedDate: workorder.plannedDate,
        workDate: workorder.workDate,
        createdAt: workorder.createdAt,
        projectName: workorder.project?.name ?? customerName(workorder),
        projectNumber: workorder.project?.number ?? null,
        customerOrderNumber: workorder.opdrachtnummerOpdrachtgever,
        executionAddress: uitvoeringsadresVanWerkbon(workorder) || customer?.address || null,
        contactName: workorder.contactPersoon ?? null,
        contactPhone: workorder.contactPhone ?? null,
        customer: {
            name: customerName(workorder),
            address: customer?.address ?? null,
            phone: customer?.phone ?? null,
            email: customer?.email ?? null,
        },
        engineerName: workorder.assignedUser?.name ?? null,
        extraEngineerNames: (workorder.extraEngineers ?? [])
            .map((extra) => extra.user?.name)
            .filter((name): name is string => Boolean(name && name.trim())),
        hours: (workorder.hours ?? []).map((item) => ({
            date: item.date,
            hours: Number(item.hours ?? 0),
            travelTime: Number(item.travelTime ?? 0),
            kilometers: Number(item.kilometers ?? 0),
            hotel: item.hotel,
        })),
        hardware: (workorder.hardware ?? []).map((item) => ({
            name: item.name,
            brand: item.brand,
            model: item.model,
            serialNumber: item.serialNumber,
            quantity: item.quantity,
            location: item.location,
            status: item.status,
        })),
        photos: zonderInstructieFotos(
            workorder.photos ?? [],
            workorder.werkInstructie
        ).map((photo) => ({
            url: photo.url,
            caption: photo.caption ?? null,
        })),
        signatureUrl: workorder.signature?.signatureUrl ?? null,
        signedBy: workorder.signature?.customerName ?? null,
        signedAt: workorder.signature?.createdAt ?? null,
        formData: workorder.formData,
        customerSchema: workorder.customer?.formSchema ?? null,
    };
}
