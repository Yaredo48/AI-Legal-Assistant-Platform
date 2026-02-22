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
    const { matterId, prepType, language = "ENGLISH" } = body as {
        matterId: string;
        prepType: "timeline" | "issues" | "proof_map" | "witness_questions";
        language?: string;
    };

    if (!matterId || !prepType) return NextResponse.json({ error: "matterId and prepType required" }, { status: 400 });

    // Load matter events + segments
    const [matter, events, segments] = await Promise.all([
        prisma.matter.findUnique({ where: { id: matterId }, include: { parties: true } }),
        prisma.matterEvent.findMany({ where: { matterId }, orderBy: { eventDate: "asc" } }),
        prisma.documentSegment.findMany({
            where: { document: { matterId } },
            take: 20,
            orderBy: { segmentIndex: "asc" },
        }),
    ]);

    if (!matter) return NextResponse.json({ error: "Matter not found" }, { status: 404 });

    const eventsContext = events.length
        ? `\nCase Timeline Events from CMS:\n` +
        events.map((e) => `- ${e.eventDate.toISOString().slice(0, 10)} | ${e.eventType}: ${e.title}`).join("\n")
        : "";

    const partiesContext = matter.parties.length
        ? `\nParties: ${matter.parties.map((p) => `${p.name} (${p.role})`).join(", ")}`
        : "";

    const instructionMap = {
        timeline: `Construct a comprehensive chronological timeline of all events, facts, and proceedings relevant to this matter.
Format: [DATE/PERIOD] — [EVENT/FACT] — [CITATION]
Include dates from documents and from the case events listed below.
${eventsContext}${partiesContext}`,

        issues: `Identify and list all key legal issues and questions for determination in this matter.
For each issue: (a) state the issue as a question, (b) identify the relevant legal standard, (c) cite the key facts supporting each side.
${partiesContext}`,

        proof_map: `Create a structured proof map linking evidence to the legal elements that must be proved.
Format:
ELEMENT: [Legal element to prove]
  Evidence for: [cites evidence with citation IDs]
  Evidence against: [cites counter-evidence with citation IDs]
  Assessment: [strength of proof]
${partiesContext}`,

        witness_questions: `Generate a comprehensive set of witness examination questions for each key party/witness based on the facts in the documents.
Include: (a) direct examination questions, (b) cross-examination questions for opposing witnesses.
For each question set, identify which facts or issues the questions are designed to establish.
${partiesContext}`,
    };

    const segData = segments.map((s: any) => ({ citationId: s.citationId, text: s.text, pageNumber: s.pageNumber }));

    const prompt = buildRagPrompt({
        instruction: instructionMap[prepType as keyof typeof instructionMap],
        segments: segData,
        language: language as "ENGLISH" | "AMHARIC" | "BILINGUAL",
        additionalContext: `Matter: ${matter.title}${matter.caseNumber ? ` | Case: ${matter.caseNumber}` : ""}`,
    });

    const content = await generateText(prompt);

    const typeMap: Record<string, "TIMELINE" | "ISSUES" | "PROOF_MAP" | "WITNESS_QUESTIONS"> = {
        timeline: "TIMELINE",
        issues: "ISSUES",
        proof_map: "PROOF_MAP",
        witness_questions: "WITNESS_QUESTIONS",
    };

    const cited = Array.from(new Set(Array.from(content.matchAll(/\[DOC-[A-Za-z0-9\-]+\]/g)).map((m) => m[0].slice(1, -1))));
    const citations = segData
        .filter((s: any) => cited.includes(s.citationId))
        .map((s: any) => ({ citationId: s.citationId, text: s.text.slice(0, 200), pageNumber: s.pageNumber }));

    const output = await prisma.generatedOutput.create({
        data: {
            matterId,
            createdById: session.user.id,
            type: typeMap[prepType as keyof typeof typeMap],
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
        metadata: { type: prepType.toUpperCase(), language },
    });

    return NextResponse.json({ outputId: output.id, content, citations, prepType });
}
