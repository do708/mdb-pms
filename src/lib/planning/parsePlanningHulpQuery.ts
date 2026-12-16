export const PLANNING_HULP_HOURS_PER_DAY = 8;

export type PlanningHulpEenheid = "uren" | "dagen" | "weken";

export type PlanningHulpQuery = {
    aantalPersonen: number;
    duurUren: number;
    source: "fields" | "text" | "ai";
};

function clampPersonen(n: number): number {
    if (!Number.isFinite(n)) return 1;
    return Math.min(20, Math.max(1, Math.round(n)));
}

function clampUren(n: number): number {
    if (!Number.isFinite(n)) return PLANNING_HULP_HOURS_PER_DAY;
    return Math.min(8 * 20, Math.max(0.25, Math.round(n * 4) / 4));
}

export function duurNaarUren(duur: number, eenheid: PlanningHulpEenheid): number {
    const n = Number(duur);
    if (!Number.isFinite(n) || n <= 0) {
        return PLANNING_HULP_HOURS_PER_DAY;
    }
    if (eenheid === "weken") {
        return clampUren(n * 5 * PLANNING_HULP_HOURS_PER_DAY);
    }
    if (eenheid === "dagen") {
        return clampUren(n * PLANNING_HULP_HOURS_PER_DAY);
    }
    return clampUren(n);
}

function parseNumberWord(text: string): number | null {
    const map: Record<string, number> = {
        een: 1,
        één: 1,
        twee: 2,
        drie: 3,
        vier: 4,
        vijf: 5,
        zes: 6,
        zeven: 7,
        acht: 8,
        negen: 9,
        tien: 10,
    };
    return map[text] ?? null;
}

function firstNumber(raw: string | undefined): number | null {
    if (!raw) return null;
    const word = parseNumberWord(raw.toLowerCase());
    if (word != null) return word;
    const n = Number(String(raw).replace(",", "."));
    return Number.isFinite(n) ? n : null;
}

/** Vertaal vrije NL-zoekvraag naar aantal personen en uren. */
export function parsePlanningHulpText(query: string): PlanningHulpQuery | null {
    const text = query.trim().toLowerCase().replace(/\s+/g, " ");
    if (!text) return null;

    const personMatch = text.match(
        /(\d+|een|één|twee|drie|vier|vijf|zes|zeven|acht|negen|tien)\s*(?:man|mannen|personen|persoon|monteurs|monteur|collega'?s)/i
    );
    const weekMatch = text.match(
        /(\d+|een|één|twee|drie|vier|vijf|zes|zeven|acht|negen|tien)\s*(?:weken|week)\b/i
    );
    const dayMatch = text.match(
        /(\d+|een|één|twee|drie|vier|vijf|zes|zeven|acht|negen|tien)\s*(?:dagen|dag)\b/i
    );
    const hourMatch = text.match(
        /(\d+(?:[.,]\d+)?|een|één|twee|drie|vier|vijf|zes|zeven|acht|negen|tien)\s*(?:uurtjes|uur|uren)\b/i
    );

    let aantal = firstNumber(personMatch?.[1]) ?? 1;
    let duurUren: number | null = null;
    if (weekMatch) {
        duurUren = duurNaarUren(firstNumber(weekMatch[1]) ?? 1, "weken");
    } else if (dayMatch) {
        duurUren = duurNaarUren(firstNumber(dayMatch[1]) ?? 1, "dagen");
    } else if (hourMatch) {
        duurUren = duurNaarUren(firstNumber(hourMatch[1]) ?? 1, "uren");
    }

    if (!personMatch && duurUren == null) {
        return null;
    }

    return {
        aantalPersonen: clampPersonen(aantal),
        duurUren: clampUren(duurUren ?? PLANNING_HULP_HOURS_PER_DAY),
        source: "text",
    };
}

export function queryFromFields(args: {
    aantalPersonen?: unknown;
    duur?: unknown;
    eenheid?: unknown;
}): PlanningHulpQuery | null {
    const personen = Number(args.aantalPersonen);
    const duur = Number(args.duur);
    if (!Number.isFinite(personen) && !Number.isFinite(duur)) {
        return null;
    }
    const eenheid: PlanningHulpEenheid =
        args.eenheid === "dagen" || args.eenheid === "weken" || args.eenheid === "uren"
            ? args.eenheid
            : "dagen";
    return {
        aantalPersonen: clampPersonen(Number.isFinite(personen) ? personen : 1),
        duurUren: duurNaarUren(Number.isFinite(duur) ? duur : 1, eenheid),
        source: "fields",
    };
}

type AiJson = {
    aantalPersonen?: unknown;
    duurUren?: unknown;
    dagen?: unknown;
    weken?: unknown;
};

async function parseWithOpenAi(query: string): Promise<PlanningHulpQuery | null> {
    const key = process.env.OPENAI_API_KEY?.trim();
    if (!key) return null;

    try {
        const response = await fetch("https://api.openai.com/v1/chat/completions", {
            method: "POST",
            headers: {
                Authorization: `Bearer ${key}`,
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                model: "gpt-4o-mini",
                temperature: 0,
                response_format: { type: "json_object" },
                messages: [
                    {
                        role: "system",
                        content:
                            'Zet een Nederlandse planningsvraag om naar JSON: {"aantalPersonen":number,"duurUren":number}. 1 werkdag=8 uur, 1 week=40 uur. Alleen JSON.',
                    },
                    { role: "user", content: query },
                ],
            }),
        });
        if (!response.ok) return null;
        const data = (await response.json()) as {
            choices?: { message?: { content?: string } }[];
        };
        const raw = data.choices?.[0]?.message?.content;
        if (!raw) return null;
        const parsed = JSON.parse(raw) as AiJson;
        const personen = Number(parsed.aantalPersonen);
        let uren = Number(parsed.duurUren);
        if (!Number.isFinite(uren)) {
            if (Number.isFinite(Number(parsed.weken))) {
                uren = duurNaarUren(Number(parsed.weken), "weken");
            } else if (Number.isFinite(Number(parsed.dagen))) {
                uren = duurNaarUren(Number(parsed.dagen), "dagen");
            }
        }
        if (!Number.isFinite(personen) && !Number.isFinite(uren)) {
            return null;
        }
        return {
            aantalPersonen: clampPersonen(Number.isFinite(personen) ? personen : 1),
            duurUren: clampUren(Number.isFinite(uren) ? uren : PLANNING_HULP_HOURS_PER_DAY),
            source: "ai",
        };
    } catch {
        return null;
    }
}

export async function resolvePlanningHulpQuery(input: {
    query?: unknown;
    aantalPersonen?: unknown;
    duur?: unknown;
    eenheid?: unknown;
}): Promise<{ query: PlanningHulpQuery } | { error: string }> {
    const fromFields = queryFromFields({
        aantalPersonen: input.aantalPersonen,
        duur: input.duur,
        eenheid: input.eenheid,
    });
    const text =
        typeof input.query === "string" ? input.query.trim() : "";

    if (text) {
        const ai = await parseWithOpenAi(text);
        if (ai) return { query: ai };
        const parsed = parsePlanningHulpText(text);
        if (parsed) return { query: parsed };
    }

    if (fromFields) return { query: fromFields };

    return {
        error: "Geef een zoekvraag of vul aantal personen en duur in",
    };
}
