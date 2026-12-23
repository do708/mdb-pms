import { createHash } from "node:crypto";

export function planningPublicToken(): string {
    const env = process.env.PLANNING_PUBLIC_TOKEN?.trim();
    if (env && env.length >= 16) return env;
    return createHash("sha256")
        .update(`mdb-planning-public:${process.env.NEXTAUTH_SECRET || "mdb"}`)
        .digest("hex")
        .slice(0, 32);
}

export function planningPublicUrl(): string {
    const appUrl = (
        process.env.NEXT_PUBLIC_APP_URL || "https://pms.mdb-networks.nl"
    ).replace(/\/$/, "");
    return `${appUrl}/rooster/${planningPublicToken()}`;
}

export function isValidPlanningPublicToken(token: string): boolean {
    const expected = planningPublicToken();
    return Boolean(token) && token.length >= 16 && token === expected;
}
