import { Pinecone } from "@pinecone-database/pinecone";

let pineconeClient: Pinecone | null = null;

export function getPinecone(): Pinecone {
    if (!pineconeClient) {
        pineconeClient = new Pinecone({
            apiKey: process.env.PINECONE_API_KEY!,
        });
    }
    return pineconeClient;
}

export function getPineconeIndex() {
    return getPinecone().Index(process.env.PINECONE_INDEX_NAME!);
}

// Upsert document segment embeddings
export async function upsertSegmentEmbeddings(
    segments: Array<{
        id: string;           // DocumentSegment.id
        citationId: string;
        documentId: string;
        matterId: string;
        language: string;
        embedding: number[];
        text: string;
        pageNumber?: number | null;
    }>
) {
    const index = getPineconeIndex();
    const vectors = segments.map((s) => ({
        id: s.citationId,
        values: s.embedding,
        metadata: {
            segmentId: s.id,
            documentId: s.documentId,
            matterId: s.matterId,
            language: s.language,
            pageNumber: s.pageNumber ?? 0,
            textPreview: s.text.slice(0, 500),
        },
    }));
    // Upsert in batches of 100
    for (let i = 0; i < vectors.length; i += 100) {
        await index.upsert(vectors.slice(i, i + 100) as any);
    }
}

// Semantic search within a matter
export async function semanticSearch({
    queryEmbedding,
    matterId,
    language,
    topK = 10,
}: {
    queryEmbedding: number[];
    matterId: string;
    language?: string;
    topK?: number;
}) {
    const index = getPineconeIndex();

    const filter: Record<string, unknown> = { matterId };
    if (language && language !== "BILINGUAL") {
        filter.language = language;
    }

    const result = await index.query({
        vector: queryEmbedding,
        topK,
        filter,
        includeMetadata: true,
    });

    return result.matches ?? [];
}

// Delete all vectors for a document (when document is deleted)
export async function deleteDocumentVectors(citationIds: string[]) {
    const index = getPineconeIndex();
    if (citationIds.length > 0) {
        await index.deleteMany(citationIds);
    }
}
