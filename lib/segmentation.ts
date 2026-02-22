import { createHash } from "crypto";

export interface Segment {
    text: string;
    pageNumber: number;
    segmentIndex: number;
    citationId: string;
}

/**
 * Segment text into chunks of roughly targetLength.
 * Generates stable citation IDs based on document content hash.
 */
export function segmentText(
    pages: Array<{ text: string; pageNumber: number }>,
    documentId: string,
    targetLength: number = 2000
): Segment[] {
    const segments: Segment[] = [];
    let absoluteIndex = 0;

    // We create a short stable prefix for citation IDs from the document ID
    const docHash = createHash("md5").update(documentId).digest("hex").slice(0, 6).toUpperCase();

    for (const page of pages) {
        const text = page.text.trim();
        if (!text) continue;

        // Simple sentence-aware / block splitting
        const blocks = text.split(/\n\n+/);
        let currentChunk = "";
        let pageSegmentIdx = 1;

        for (const block of blocks) {
            if ((currentChunk.length + block.length) > targetLength && currentChunk.length > 0) {
                segments.push({
                    text: currentChunk.trim(),
                    pageNumber: page.pageNumber,
                    segmentIndex: absoluteIndex++,
                    citationId: `DOC-${docHash}-P${page.pageNumber.toString().padStart(3, "0")}-S${pageSegmentIdx.toString().padStart(2, "0")}`,
                });
                currentChunk = "";
                pageSegmentIdx++;
            }
            currentChunk += (currentChunk ? "\n\n" : "") + block;
        }

        if (currentChunk.trim()) {
            segments.push({
                text: currentChunk.trim(),
                pageNumber: page.pageNumber,
                segmentIndex: absoluteIndex++,
                citationId: `DOC-${docHash}-P${page.pageNumber.toString().padStart(3, "0")}-S${pageSegmentIdx.toString().padStart(2, "0")}`,
            });
        }
    }

    return segments;
}

/**
 * Validates if the text contains citations like [DOC-ABC123-P001-S01]
 */
export function extractCitations(text: string): string[] {
    const matches = text.matchAll(/\[DOC-[A-F0-9]{6}-P\d{3}-S\d{2}\]/g);
    return Array.from(new Set(Array.from(matches).map((m) => m[0].slice(1, -1))));
}
