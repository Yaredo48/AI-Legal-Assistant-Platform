import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";

// GET /api/documents?matterId=xxx
export async function GET(req: NextRequest) {
    const session = await auth();
    if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { searchParams } = new URL(req.url);
    const matterId = searchParams.get("matterId");

    if (!matterId) return NextResponse.json({ error: "matterId required" }, { status: 400 });

    const documents = await prisma.document.findMany({
        where: { matterId },
        select: {
            id: true,
            originalName: true,
            mimeType: true,
            sizeBytes: true,
            ocrStatus: true,
            language: true,
            pageCount: true,
            wordCount: true,
            isLowConfidence: true,
            createdAt: true,
        },
        orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ documents });
}
