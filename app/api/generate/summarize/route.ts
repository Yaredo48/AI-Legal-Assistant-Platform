import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { generateEmbedding, buildRagPrompt, generateText } from "@/lib/gemini";
import { semanticSearch } from "@/lib/pinecone";
import { writeAuditLog } from "@/lib/audit";

export const maxDuration = 60;

export async function POST(req: NextRequest) {
    const session = await auth();
    if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = await req.json();
    const {
        matterId,
        documentIds,
        length = "medium",
        language = "ENGLISH",
        query,
    } = body as {
        matterId: string;
        documentIds?: string[];
        length?: "short" | "medium" | "long";
        language?: string;
        query?: string;
    };

    if (!matterId) return NextResponse.json({ error: "matterId required" }, { status: 400 });

    // Retrieve relevant segments via semantic search or direct document selection
    let segments: Array<{ citationId: string; text: string; pageNumber: number | null }> = [];

    if (documentIds && documentIds.length > 0) {
        // Get all segments from selected documents
        const dbSegs = await prisma.documentSegment.findMany({
            where: {
                documentId: { in: documentIds },
                ...(language !== "BILINGUAL" ? { language: language as "ENGLISH" | "AMHARIC" } : {}),
            },
            take: 30,
            orderBy: { segmentIndex: "asc" },
        });
        segments = dbSegs.map((s: any) => ({
            citationId: s.citationId,
            text: s.text,
            pageNumber: s.pageNumber,
        }));
    } else if (query) {
        const embedding = await generateEmbedding(query);
        const matches = await semanticSearch({ queryEmbedding: embedding, matterId, topK: 20 });
        const ids = matches.map((m: any) => m.id);
        const dbSegs = await prisma.documentSegment.findMany({
            where: { citationId: { in: ids } },
        });
        segments = dbSegs.map((s: any) => ({
            citationId: s.citationId,
            text: s.text,
            pageNumber: s.pageNumber,
        }));
    } else {
        // Fallback: sample first N segments across all matter docs
        const dbSegs = await prisma.documentSegment.findMany({
            where: {
                document: { matterId },
                ...(language !== "BILINGUAL" ? { language: language as "ENGLISH" | "AMHARIC" } : {}),
            },
            take: 20,
            orderBy: { segmentIndex: "asc" },
        });
        segments = dbSegs.map((s: any) => ({
            citationId: s.citationId,
            text: s.text,
            pageNumber: s.pageNumber,
        }));
    }

    if (segments.length === 0) {
        return NextResponse.json({ error: "No document text found for this matter." }, { status: 404 });
    }

    const matter = await prisma.matter.findUnique({
        where: { id: matterId },
        select: { title: true, caseNumber: true },
    });

    const lengthInstruction = {
        short: "Produce a concise 1-paragraph summary (max 150 words) capturing the key facts and legal issues.",
        medium: "Produce a 3–5 paragraph summary covering key facts, issues, legal rules applied, and the outcome or status.",
        long: "Produce a detailed, structured summary including: (1) Background & parties, (2) Key facts, (3) Legal issues, (4) Rules / Authorities, (5) Analysis, (6) Outcome/Status. Use headings.",
    }[length as "short" | "medium" | "long"];

    const prompt = buildRagPrompt({
        instruction: `${lengthInstruction}${matter ? `\nMatter: ${matter.title}${matter.caseNumber ? ` (${matter.caseNumber})` : ""}` : ""}`,
        segments,
        language: language as "ENGLISH" | "AMHARIC" | "BILINGUAL",
    });

    const content = await generateText(prompt);

    // Extract citation IDs from response
    const cited = Array.from(
        new Set(Array.from(content.matchAll(/\[DOC-[A-Za-z0-9\-]+\]/g)).map((m) => m[0].slice(1, -1)))
    );
    const citations = segments
        .filter((s: any) => cited.includes(s.citationId))
        .map((s: any) => ({ citationId: s.citationId, text: s.text.slice(0, 200), pageNumber: s.pageNumber }));

    // Save generated output
    const output = await prisma.generatedOutput.create({
        data: {
            matterId,
            createdById: session.user.id,
            type: "SUMMARY",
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
        metadata: { type: "SUMMARY", length, language },
    });

    return NextResponse.json({ outputId: output.id, content, citations, language });
}
