import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { generateEmbedding } from "@/lib/gemini";
import { semanticSearch } from "@/lib/pinecone";

export async function POST(req: NextRequest) {
    const session = await auth();
    if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = await req.json();
    const { query, matterId, language, topK = 10 } = body;

    if (!query || !matterId) return NextResponse.json({ error: "query and matterId required" }, { status: 400 });

    try {
        const queryEmbedding = await generateEmbedding(query);
        const matches = await semanticSearch({
            queryEmbedding,
            matterId,
            language,
            topK,
        });

        // Hydrate matches with segment text if metadata isn't sufficient
        // (Metadata in Pinecone contains preview text, but we may want full text)
        const citationIds = matches.map((m: any) => m.id);
        const segments = await prisma.documentSegment.findMany({
            where: { citationId: { in: citationIds } },
            include: { document: { select: { originalName: true } } },
        });

        const results = matches.map((match: any) => {
            const segment = segments.find((s) => s.citationId === match.id);
            return {
                id: match.id,
                score: match.score,
                text: segment?.text ?? match.metadata?.textPreview,
                citationId: match.id,
                documentName: segment?.document?.originalName,
                pageNumber: segment?.pageNumber ?? match.metadata?.pageNumber,
            };
        });

        return NextResponse.json({ results });
    } catch (err) {
        console.error("Search error:", err);
        return NextResponse.json({ error: "Search failed" }, { status: 500 });
    }
}
