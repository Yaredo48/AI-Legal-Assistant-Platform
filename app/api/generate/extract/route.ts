import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { buildRagPrompt, generateText } from "@/lib/gemini";
import { writeAuditLog } from "@/lib/audit";

export const maxDuration = 60;

export async function POST(req: NextRequest) {
    const session = await auth();
    if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = await req.json();
    const { matterId, documentIds, language = "ENGLISH", extractType = "IRAC" } = body as {
        matterId: string;
        documentIds?: string[];
        language?: string;
        extractType?: "IRAC" | "definitions" | "key_rules";
    };

    if (!matterId) return NextResponse.json({ error: "matterId required" }, { status: 400 });

    const segWhere = documentIds?.length
        ? { documentId: { in: documentIds } }
        : { document: { matterId } };

    const dbSegs = await prisma.documentSegment.findMany({
        where: { ...segWhere, ...(language !== "BILINGUAL" ? { language: language as "ENGLISH" | "AMHARIC" } : {}) },
        take: 25,
        orderBy: { segmentIndex: "asc" },
    });

    if (dbSegs.length === 0) return NextResponse.json({ error: "No document text found." }, { status: 404 });

    const segments = dbSegs.map((s: any) => ({ citationId: s.citationId, text: s.text, pageNumber: s.pageNumber }));

    const instructionMap = {
        IRAC: `Extract and structure the following from the source materials in IRAC format:
1. **Issues** - What are the key legal issues or questions for determination?
2. **Rules** - What legal rules, statutes, precedents, or principles apply?
3. **Facts** - What are the critical and material facts?
4. **Analysis** - How do the rules apply to the facts?
5. **Conclusion** - What is the outcome, finding, or recommendation?

For each section, include citation IDs [DOC-...] referencing the source text.
If a section cannot be determined from the source, state "No support found."`,
        definitions: `Extract all legal definitions, terms of art, and their definitions from the source materials. Format as a numbered list. Include citation IDs [DOC-...] for each definition.`,
        key_rules: `Extract all key legal rules, statutory provisions, regulatory requirements, and legal principles mentioned in the source materials. Format as a structured list with headers. Include citation IDs [DOC-...] for each rule.`,
    };

    const prompt = buildRagPrompt({
        instruction: instructionMap[extractType as keyof typeof instructionMap] ?? instructionMap.IRAC,
        segments,
        language: language as "ENGLISH" | "AMHARIC" | "BILINGUAL",
    });

    const content = await generateText(prompt);

    const cited = Array.from(new Set(Array.from(content.matchAll(/\[DOC-[A-Za-z0-9\-]+\]/g)).map((m) => m[0].slice(1, -1))));
    const citations = segments
        .filter((s: any) => cited.includes(s.citationId))
        .map((s: any) => ({ citationId: s.citationId, text: s.text.slice(0, 200), pageNumber: s.pageNumber }));

    const typeMap: Record<string, "IRAC" | "ISSUES" | "FACTS_RULES"> = {
        IRAC: "IRAC",
        definitions: "FACTS_RULES",
        key_rules: "FACTS_RULES",
    };

    const output = await prisma.generatedOutput.create({
        data: {
            matterId,
            createdById: session.user.id,
            type: typeMap[extractType as keyof typeof typeMap] ?? "IRAC",
            content,
            citations,
            language: language as "ENGLISH" | "AMHARIC" | "BILINGUAL",
            modelVersion: "gemini-1.5-pro",
        },
    });

    await writeAuditLog({
        userId: session.user.id,
        userEmail: session.user.email,
        matterId,
        action: "OUTPUT_GENERATE",
        resourceType: "generated_output",
        resourceId: output.id,
        metadata: { type: "EXTRACT", extractType, language },
    });

    return NextResponse.json({ outputId: output.id, content, citations, extractType });
}
