import { prisma } from "@/lib/prisma";
import { supabase } from "@/lib/supabase/admin";
import {
    deleteDocumentenboxFromNas,
    supabaseStoragePathFromUrl,
} from "@/lib/documents/documentenboxStorage";
import { nasPathFromStored } from "@/lib/nas/synologyConfig";

export function isGeneratedWorkorderPdf(
    name: string,
    url: string,
    workorderNumber: string,
    type?: string | null
): boolean {
    const number = workorderNumber.trim().toLowerCase();
    if (!number) {
        return false;
    }

    if ((type || "").toUpperCase() === "WORKORDER_PDF") {
        return true;
    }

    const file = name.trim().toLowerCase();
    if (
        file === `${number}.pdf`
        || file === `opdracht-${number}.pdf`
        || file.startsWith(`mdb_werkbon_${number}`)
    ) {
        return true;
    }

    const path = (
        supabaseStoragePathFromUrl(url)
        || nasPathFromStored(url)
        || url
    ).toLowerCase();

    return (
        (
            path.includes(`workorders/${number}`)
            && path.endsWith(".pdf")
        )
        || (
            path.includes("/werkbonnen/")
            && path.includes(number)
            && path.endsWith(".pdf")
        )
        || path.endsWith(`/${number}.pdf`)
    );
}

export async function listGeneratedWorkorderPdfs(
    workorderId: string,
    workorderNumber: string
) {
    const documents = await prisma.document.findMany({
        where: { workorderId },
        select: { id: true, name: true, url: true, type: true, createdAt: true },
        orderBy: { createdAt: "desc" },
    });

    return documents.filter((doc) =>
        isGeneratedWorkorderPdf(doc.name, doc.url, workorderNumber, doc.type)
    );
}

export async function removeGeneratedWorkorderPdfs(
    workorderId: string,
    workorderNumber: string,
    options?: { keepId?: string; keepUrl?: string }
): Promise<number> {
    const generated = await listGeneratedWorkorderPdfs(
        workorderId,
        workorderNumber
    );

    for (const doc of generated) {
        if (options?.keepId && doc.id === options.keepId) {
            continue;
        }
        try {
            if (
                options?.keepUrl
                && options.keepUrl === doc.url
            ) {
                // zelfde bestand zojuist overschreven — niet wissen
            } else if (nasPathFromStored(doc.url)) {
                await deleteDocumentenboxFromNas(doc.url);
            } else {
                const path = supabaseStoragePathFromUrl(doc.url);
                if (path) {
                    await supabase.storage
                        .from("workorder-files")
                        .remove([path])
                        .catch(() => {});
                }
            }
        } catch (error) {
            console.error("GENERATED PDF STORAGE DELETE ERROR", doc.id, error);
        }

        await prisma.document.delete({ where: { id: doc.id } });
    }

    return generated.length;
}
