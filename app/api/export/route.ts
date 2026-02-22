import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { exportToDocx } from "@/lib/export/docx-export";

export async function POST(req: NextRequest) {
    const session = await auth();
    if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = await req.json();
    const { outputId, citationStyle = "footnote" } = body;

    if (!outputId) return NextResponse.json({ error: "outputId required" }, { status: 400 });

    const output = await prisma.generatedOutput.findUnique({
        where: { id: outputId },
        include: { matter: { select: { title: true } } },
    });

    if (!output) return NextResponse.json({ error: "Output not found" }, { status: 404 });

    try {
        const buffer = await exportToDocx({
            title: output.title ?? `${output.type} Output`,
            body: output.content,
            citations: output.citations as any,
            matterName: output.matter.title,
            generatedAt: output.createdAt,
            citationStyle,
        });

        return new NextResponse(new Uint8Array(buffer), {
            status: 200,
            headers: {
                "Content-Type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
                "Content-Disposition": `attachment; filename=\"${output.type.toLowerCase()}-${outputId.slice(0, 8)}.docx\"`,
            },
        });
    } catch (err) {
        console.error("Export error:", err);
        return NextResponse.json({ error: "Export failed" }, { status: 500 });
    }
}
