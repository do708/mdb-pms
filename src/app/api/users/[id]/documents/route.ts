import { NextRequest, NextResponse } from "next/server";

import { requireApiRole } from "@/lib/auth/guard";
import { prisma } from "@/lib/prisma";
import { supabase } from "@/lib/supabase/admin";
import {
    contentTypeForFile,
    extensionForContentType,
} from "@/lib/attachments/contentType";
import {
    compressPhoto,
    photoStorageName,
} from "@/lib/images/compressPhoto";
import { parseUserDocumentType } from "@/constants/userDocumentTypes";
import { ensureUserDocumentsTable } from "@/lib/users/ensureUserDocuments";
import { serializeUserDocument } from "@/lib/users/serializeUserDocument";

export const runtime = "nodejs";
export const maxDuration = 60;

type Ctx = { params: Promise<{ id: string }> };

async function assertUserExists(userId: string) {
    return prisma.user.findUnique({
        where: { id: userId },
        select: { id: true, name: true, email: true },
    });
}

export async function GET(_request: NextRequest, context: Ctx) {
    const guard = await requireApiRole(["admin", "office"]);
    if (!guard.ok) return guard.response;

    try {
        await ensureUserDocumentsTable();
        const { id } = await context.params;

        const user = await assertUserExists(id);
        if (!user) {
            return NextResponse.json(
                { error: "Gebruiker niet gevonden" },
                { status: 404 }
            );
        }

        const docs = await prisma.userDocument.findMany({
            where: { userId: id },
            orderBy: [{ neverExpires: "asc" }, { expiresAt: "asc" }, { createdAt: "desc" }],
        });

        return NextResponse.json(docs.map(serializeUserDocument));
    } catch (error) {
        console.error("USER DOCUMENTS GET", error);
        return NextResponse.json(
            { error: "Documenten ophalen mislukt" },
            { status: 500 }
        );
    }
}

export async function POST(request: NextRequest, context: Ctx) {
    const guard = await requireApiRole(["admin", "office"]);
    if (!guard.ok) return guard.response;

    try {
        await ensureUserDocumentsTable();
        const { id } = await context.params;

        const user = await assertUserExists(id);
        if (!user) {
            return NextResponse.json(
                { error: "Gebruiker niet gevonden" },
                { status: 404 }
            );
        }

        const formData = await request.formData();
        const file = formData.get("file");

        if (
            !file
            || typeof file === "string"
            || typeof (file as File).arrayBuffer !== "function"
            || (file as File).size <= 0
        ) {
            return NextResponse.json(
                { error: "Geen bestand ontvangen" },
                { status: 400 }
            );
        }

        const upload = file as File;
        const type = parseUserDocumentType(formData.get("type"));
        const numberRaw = String(formData.get("number") ?? "").trim();
        const neverExpires =
            String(formData.get("neverExpires") ?? "").toLowerCase() === "true"
            || String(formData.get("neverExpires") ?? "") === "1";
        const expiresRaw = String(formData.get("expiresAt") ?? "")
            .trim()
            .slice(0, 10);

        let expiresAt: Date | null = null;
        if (!neverExpires) {
            if (expiresRaw && /^\d{4}-\d{2}-\d{2}$/.test(expiresRaw)) {
                expiresAt = new Date(`${expiresRaw}T12:00:00`);
            }
        }

        const contentType = contentTypeForFile(upload);
        const raw = Buffer.from(await upload.arrayBuffer());
        const payload = contentType.startsWith("image/")
            ? await compressPhoto(raw, contentType)
            : {
                  buffer: raw,
                  contentType,
                  extension: extensionForContentType(
                      upload.name,
                      contentType
                  ),
              };

        const veiligeNaam = payload.extension
            ? photoStorageName(upload.name, payload.extension)
            : upload.name.replace(/[^a-zA-Z0-9._-]/g, "_");
        const stamp = Date.now();
        const path = `user-docs/${id}/${stamp}-${veiligeNaam}`;

        const { data, error } = await supabase.storage
            .from("workorder-files")
            .upload(path, payload.buffer, {
                contentType: payload.contentType || contentType,
                upsert: false,
            });

        if (error) {
            console.error("USER DOC UPLOAD STORAGE", error);
            return NextResponse.json(
                { error: error.message || "Upload mislukt" },
                { status: 500 }
            );
        }

        const publicUrl = supabase.storage
            .from("workorder-files")
            .getPublicUrl(data.path).data.publicUrl;

        const doc = await prisma.userDocument.create({
            data: {
                userId: id,
                type,
                number: numberRaw || null,
                expiresAt,
                neverExpires,
                fileUrl: publicUrl,
                fileName: data.path,
                originalName: upload.name,
                contentType: payload.contentType || contentType,
            },
        });

        return NextResponse.json(serializeUserDocument(doc), { status: 201 });
    } catch (error) {
        console.error("USER DOCUMENTS POST", error);
        const message = error instanceof Error ? error.message : "";
        return NextResponse.json(
            {
                error:
                    /supabase|niet geconfigureerd/i.test(message)
                        ? "Bestandsopslag is niet geconfigureerd"
                        : message || "Document opslaan mislukt",
            },
            { status: 500 }
        );
    }
}
