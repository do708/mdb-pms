import { NextResponse } from "next/server";

import { requireApiRole } from "@/lib/auth/guard";
import { loadZiekteRapportage } from "@/lib/ziekte/rapportage";

export async function GET(request: Request) {
    const guard = await requireApiRole(["admin", "office"]);
    if (!guard.ok) return guard.response;

    try {
        const data = await loadZiekteRapportage(new URL(request.url).searchParams);
        return NextResponse.json(data);
    } catch (error) {
        console.error("ZIEKTE RAPPORTAGE", error);
        return NextResponse.json(
            { error: "Rapportage ophalen mislukt" },
            { status: 500 }
        );
    }
}
