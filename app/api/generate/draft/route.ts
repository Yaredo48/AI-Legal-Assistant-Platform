import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { buildRagPrompt, generateText } from "@/lib/gemini";
import { translateText, checkBilingualConsistency } from "@/lib/translation";
import { writeAuditLog } from "@/lib/audit";

export const maxDuration = 90;

export async function POST(req: NextRequest) {
    const session = await auth();
    if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = await req.json();
    const {
        matterId,
        draftType,
        instructions,
        templateId,
        language = "ENGLISH",
        bilingual = false,
        runConsistencyCheck = true,
    } = body as {
        matterId: string;
        draftType: "memo" | "order" | "letter" | "submission" | "clause";
        instructions: string;
        templateId?: string;
        language?: string;
        bilingual?: boolean;
        runConsistencyCheck?: boolean;
    };

    if (!matterId || !draftType || !instructions) {
        return NextResponse.json({ error: "matterId, draftType, and instructions are required" }, { status: 400 });
    }

    // Load template if provided
    let templateContent = "";
    if (templateId) {
        const template = await prisma.template.findUnique({ where: { id: templateId } });
        if (template) templateContent = template.content;
    }

    // Load relevant matter documents for grounding
    const segments = await prisma.documentSegment.findMany({
        where: { document: { matterId } },
        take: 15,
        orderBy: { segmentIndex: "asc" },
    });

    const segData = segments.map((s: any) => ({ citationId: s.citationId, text: s.text, pageNumber: s.pageNumber }));

    const draftTypeLabel = {
        memo: "Legal Memorandum",
        order: "Court Order / Decision",
        letter: "Legal Letter / Correspondence",
        submission: "Legal Submission / Brief",
        clause: "Contract / Agreement Clause",
    }[draftType] ?? draftType;

    const instruction = `Draft a ${draftTypeLabel} based on the following instructions:
${instructions}
${templateContent ? `\nUse the following template structure as a guide:\n${templateContent}` : ""}

Requirements:
- Use formal legal language appropriate for ${draftTypeLabel}
- Structure the document with proper headings and sections
- Include relevant citations [DOC-...] where source materials are referenced
- If information is not in the source materials, note it as "[TO BE COMPLETED BY COUNSEL]"
- Do not fabricate legal authorities or citations`;

    const prompt = buildRagPrompt({
        instruction,
        segments: segData,
        language: bilingual ? "BILINGUAL" : (language as "ENGLISH" | "AMHARIC"),
    });

    const enContent = await generateText(prompt);

    let amContent: string | undefined;
    let consistencyScore: number | undefined;
    let consistencyWarnings: string[] = [];

    // Bilingual drafting
    if (bilingual) {
        // Translate English draft to Amharic
        amContent = await translateText(enContent, "am");

        if (runConsistencyCheck) {
            const check = await checkBilingualConsistency(enContent, amContent, "en", "am");
            consistencyScore = check.score;
            consistencyWarnings = check.warnings;
        }
    } else if (language === "AMHARIC") {
        amContent = enContent;
    }

    const cited = Array.from(new Set(Array.from(enContent.matchAll(/\[DOC-[A-Za-z0-9\-]+\]/g)).map((m) => m[0].slice(1, -1))));
    const citations = segData
        .filter((s: any) => cited.includes(s.citationId))
        .map((s: any) => ({ citationId: s.citationId, text: s.text.slice(0, 200), pageNumber: s.pageNumber }));

    const output = await prisma.generatedOutput.create({
        data: {
            matterId,
            createdById: session.user.id,
            type: "DRAFT",
            title: `${draftTypeLabel} — Draft`,
            content: enContent,
            citations,
            language: bilingual ? "BILINGUAL" : (language as "ENGLISH" | "AMHARIC" | "BILINGUAL"),
            isBilingual: bilingual,
            amharicContent: amContent,
            consistencyScore,
            consistencyWarnings,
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
        metadata: { type: "DRAFT", draftType, bilingual, language },
    });

    return NextResponse.json({
        outputId: output.id,
        content: enContent,
        amharicContent: amContent,
        citations,
        bilingual,
        consistencyScore,
        consistencyWarnings,
    });
}
