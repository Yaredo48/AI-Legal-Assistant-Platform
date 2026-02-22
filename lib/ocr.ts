import * as vision from "@google-cloud/vision";

let visionClient: any = null;

function getVisionClient(): any {
    if (!visionClient) {
        if (process.env.GOOGLE_SERVICE_ACCOUNT_JSON) {
            // Vercel: inline JSON credentials
            const credentials = JSON.parse(process.env.GOOGLE_SERVICE_ACCOUNT_JSON);
            visionClient = new vision.ImageAnnotatorClient({ credentials });
        } else {
            // Local dev: use GOOGLE_APPLICATION_CREDENTIALS env var
            visionClient = new vision.ImageAnnotatorClient();
        }
    }
    return visionClient;
}

export interface OcrPageResult {
    pageNumber: number;
    text: string;
    confidence: number; // 0.0–1.0 average confidence
}

/**
 * OCR a PDF buffer using Google Cloud Vision Document AI.
 * Returns per-page text with confidence scores.
 */
export async function ocrPdfBuffer(
    pdfBuffer: Buffer
): Promise<OcrPageResult[]> {
    const client = getVisionClient();

    const [result] = await client.documentTextDetection({
        image: { content: pdfBuffer.toString("base64") },
    });

    const annotation = result.fullTextAnnotation;
    if (!annotation || !annotation.pages) {
        return [];
    }

    const pages: OcrPageResult[] = annotation.pages.map((page: any, idx: number) => {
        let totalConfidence = 0;
        let wordCount = 0;
        let pageText = "";

        for (const block of page.blocks ?? []) {
            for (const para of block.paragraphs ?? []) {
                let paraText = "";
                for (const word of para.words ?? []) {
                    const wordText = word.symbols?.map((s: any) => s.text ?? "").join("") ?? "";
                    paraText += (paraText ? " " : "") + wordText;
                    totalConfidence += (word.confidence ?? 0);
                    wordCount++;
                }
                pageText += paraText + "\n\n";
            }
        }

        return {
            pageNumber: idx + 1,
            text: pageText.trim(),
            confidence: wordCount > 0 ? totalConfidence / wordCount : 0,
        };
    });

    return pages;
}

/**
 * Extract text from a native (text-based) PDF using pdf-parse.
 * Used when OCR is not needed.
 */
export async function extractPdfText(
    pdfBuffer: Buffer
): Promise<OcrPageResult[]> {
    // Dynamic import to avoid edge runtime issues
    const pdfParse = (await import("pdf-parse")) as any;
    const data = await pdfParse(pdfBuffer);

    // pdf-parse gives us full text; we approximate per-page by splitting on form feeds
    const pageTexts = data.text.split(/\f/).filter((t: string) => t.trim());

    return pageTexts.map((text: string, idx: number) => ({
        pageNumber: idx + 1,
        text: text.trim(),
        confidence: 1.0, // Native text — full confidence
    }));
}

/**
 * Extract text from a DOCX file using mammoth.
 */
export async function extractDocxText(
    docxBuffer: Buffer
): Promise<OcrPageResult[]> {
    const mammoth = await import("mammoth");
    const result = await mammoth.extractRawText({ buffer: docxBuffer });
    // DOCX doesn't have pages — treat as single "page"
    return [{ pageNumber: 1, text: result.value, confidence: 1.0 }];
}

/**
 * Check if a PDF appears to be scanned (image-based) vs native text.
 * Simple heuristic: try pdf-parse; if very little text extracted, assume scanned.
 */
export async function isScannedPdf(pdfBuffer: Buffer): Promise<boolean> {
    const pdfParse = (await import("pdf-parse")) as any;
    const data = await pdfParse(pdfBuffer);
    const textLength = data.text.trim().length;
    const pageCount = data.numpages || 1;
    // If less than 50 chars per page on average — likely scanned
    return textLength / pageCount < 50;
}
