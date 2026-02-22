import {
    Document,
    Packer,
    Paragraph,
    TextRun,
    HeadingLevel,
    Footer,
    AlignmentType,
    BorderStyle,
    Table,
    TableRow,
    TableCell,
    WidthType,
} from "docx";

export interface ExportCitation {
    citationId: string;
    text: string;
    pageNumber?: number;
}

export interface ExportContent {
    title: string;
    subtitle?: string;
    body: string;
    citations: ExportCitation[];
    matterName?: string;
    generatedAt?: Date;
    citationStyle: "inline" | "footnote";
}

/**
 * Export generated content to DOCX format.
 * Returns a Buffer ready to be streamed.
 */
export async function exportToDocx(content: ExportContent): Promise<Buffer> {
    const { title, subtitle, body, citations, matterName, generatedAt, citationStyle } =
        content;

    const paragraphs: (Paragraph | Table)[] = [];

    // Header section
    paragraphs.push(
        new Paragraph({
            text: title,
            heading: HeadingLevel.HEADING_1,
            alignment: AlignmentType.CENTER,
        })
    );

    if (subtitle) {
        paragraphs.push(
            new Paragraph({
                text: subtitle,
                heading: HeadingLevel.HEADING_2,
                alignment: AlignmentType.CENTER,
            })
        );
    }

    if (matterName) {
        paragraphs.push(
            new Paragraph({
                children: [
                    new TextRun({ text: "Matter: ", bold: true }),
                    new TextRun(matterName),
                ],
            })
        );
    }

    paragraphs.push(
        new Paragraph({
            children: [
                new TextRun({ text: "Generated: ", bold: true }),
                new TextRun(
                    (generatedAt ?? new Date()).toLocaleString("en-US", {
                        dateStyle: "full",
                        timeStyle: "short",
                    })
                ),
            ],
            spacing: { after: 400 },
        })
    );

    // Body paragraphs
    const lines = body.split("\n");
    for (const line of lines) {
        if (!line.trim()) {
            paragraphs.push(new Paragraph({ text: "" }));
            continue;
        }
        paragraphs.push(
            new Paragraph({
                children: [
                    new TextRun({
                        text: line,
                        font: "Georgia",
                        size: 24, // 12pt
                    }),
                ],
            })
        );
    }

    // Footnote-style citations section
    if (citationStyle === "footnote" && citations.length > 0) {
        paragraphs.push(
            new Paragraph({
                text: "Source Citations",
                heading: HeadingLevel.HEADING_2,
                thematicBreak: true,
                spacing: { before: 400 },
            })
        );

        for (const [i, citation] of citations.entries()) {
            paragraphs.push(
                new Paragraph({
                    children: [
                        new TextRun({ text: `[${i + 1}] `, bold: true }),
                        new TextRun({ text: `${citation.citationId}`, italics: true }),
                        ...(citation.pageNumber
                            ? [new TextRun(` (p.${citation.pageNumber}): `)]
                            : [new TextRun(": ")]),
                        new TextRun({ text: citation.text.slice(0, 200) + "…" }),
                    ],
                    spacing: { before: 100, after: 100 },
                })
            );
        }
    }

    // Verification reminder
    paragraphs.push(
        new Paragraph({
            children: [
                new TextRun({
                    text: "⚠ VERIFICATION REMINDER: This document was AI-generated and must be reviewed by a qualified legal professional before use in any legal proceeding.",
                    italics: true,
                    color: "CC0000",
                    size: 20,
                }),
            ],
            spacing: { before: 600 },
            border: {
                top: { style: BorderStyle.SINGLE, size: 1, color: "CC0000" },
            },
        })
    );

    const doc = new Document({
        creator: "AI Legal Assistant",
        title,
        description: `Generated legal document: ${title}`,
        sections: [
            {
                properties: {},
                footers: {
                    default: new Footer({
                        children: [
                            new Paragraph({
                                alignment: AlignmentType.CENTER,
                                children: [
                                    new TextRun({
                                        text: `${title} | AI Legal Assistant Platform | Confidential`,
                                        size: 18,
                                        color: "666666",
                                    }),
                                ],
                            }),
                        ],
                    }),
                },
                children: paragraphs,
            },
        ],
    });

    return Packer.toBuffer(doc);
}
