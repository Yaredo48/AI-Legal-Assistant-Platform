import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { ocrPdfBuffer, extractPdfText, extractDocxText, isScannedPdf } from "@/lib/ocr";
import { segmentText } from "@/lib/segmentation";
import { generateEmbedding } from "@/lib/gemini";
import { upsertSegmentEmbeddings } from "@/lib/pinecone";
import { writeAuditLog } from "@/lib/audit";

export const maxDuration = 300; // 5 minutes for heavy OCR/processing

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
    const session = await auth();
    if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const docId = params.id;
    const document = await prisma.document.findUnique({
        where: { id: docId },
        include: { matter: true }
    });

    if (!document) return NextResponse.json({ error: "Document not found" }, { status: 404 });

    try {
        await prisma.document.update({ where: { id: docId }, data: { ocrStatus: "PROCESSING" } });

        // Fetch document from Vercel Blob
        const response = await fetch(document.storageUrl);
        const buffer = Buffer.from(await response.arrayBuffer());

        let pages: Array<{ pageNumber: number; text: string; confidence: number }> = [];

        if (document.mimeType === "application/pdf") {
            const scanned = await isScannedPdf(buffer);
            if (scanned) {
                pages = await ocrPdfBuffer(buffer);
            } else {
                pages = await extractPdfText(buffer);
            }
        } else if (document.mimeType.includes("officedocument.wordprocessingml.document")) {
            pages = await extractDocxText(buffer);
        } else {
            // Treat as text
            pages = [{ pageNumber: 1, text: buffer.toString("utf-8"), confidence: 1.0 }];
        }

        // Segment text
        const segments = segmentText(pages, document.id);

        // Batch generate embeddings and upsert to Pinecone
        const segmentsWithEmbeddings = await Promise.all(
            segments.map(async (seg) => ({
                ...seg,
                id: `${document.id}-S${seg.segmentIndex}`,
                documentId: document.id,
                matterId: document.matterId,
                language: document.language,
                embedding: await generateEmbedding(seg.text),
            }))
        );

        // DB Transaction for segments
        await prisma.$transaction([
            prisma.documentSegment.deleteMany({ where: { documentId: docId } }),
            prisma.documentSegment.createMany({
                data: segmentsWithEmbeddings.map((s) => ({
                    id: s.id,
                    documentId: s.documentId,
                    citationId: s.citationId,
                    text: s.text,
                    language: s.language as any,
                    pageNumber: s.pageNumber,
                    segmentIndex: s.segmentIndex,
                    pineconeId: s.citationId,
                })),
            }),
            prisma.document.update({
                where: { id: docId },
                data: {
                    ocrStatus: "COMPLETE",
                    pageCount: pages.length,
                    ocrConfidence: pages.reduce((acc, p) => acc + p.confidence, 0) / pages.length,
                    wordCount: segments.reduce((acc, s) => acc + s.text.split(/\s+/).length, 0),
                },
            }),
        ]);

        // Upsert to Pinecone
        await upsertSegmentEmbeddings(segmentsWithEmbeddings);

        await writeAuditLog({
            userId: session.user.id,
            action: "OCR_COMPLETE",
            resourceType: "document",
            resourceId: docId,
            matterId: document.matterId,
            metadata: { pageCount: pages.length, segmentCount: segments.length },
        });

        return NextResponse.json({ status: "COMPLETE", segments: segments.length });
    } catch (err) {
        console.error("Processing error:", err);
        await prisma.document.update({ where: { id: docId }, data: { ocrStatus: "FAILED" } });
        return NextResponse.json({ error: "Processing failed" }, { status: 500 });
    }
}
