import { NextResponse } from "next/server";

import { requireApiRole } from "@/lib/auth/guard";
import { planningPublicUrl } from "@/lib/planning/publicToken";

export async function GET() {
    const guard = await requireApiRole(["admin", "office"]);
    if (!guard.ok) return guard.response;
    return NextResponse.json({ url: planningPublicUrl() });
}
