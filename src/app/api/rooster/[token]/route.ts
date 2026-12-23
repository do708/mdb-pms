import { NextResponse } from "next/server";

import { isValidPlanningPublicToken } from "@/lib/planning/publicToken";
import { loadPlanningOverview } from "@/lib/planning/loadOverview";

export async function GET(
    _request: Request,
    { params }: { params: Promise<{ token: string }> }
) {
    try {
        const { token } = await params;
        if (!isValidPlanningPublicToken(token)) {
            return NextResponse.json(
                { error: "Deze planninglink is niet geldig" },
                { status: 404 }
            );
        }

        const data = await loadPlanningOverview();
        return NextResponse.json(data);
    } catch (error) {
        console.error("ROOSTER PUBLIC GET", error);
        return NextResponse.json(
            { error: "Planning ophalen mislukt" },
            { status: 500 }
        );
    }
}
