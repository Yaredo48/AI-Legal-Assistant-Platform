import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { validateFilingBundle, submitFilingPackage } from "@/lib/filing";

export async function POST(req: NextRequest) {
    const session = await auth();
    if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = await req.json();
    const { matterId, title, filingType, documentIds, outputIds, metadata } = body;

    if (!matterId || !title) return NextResponse.json({ error: "matterId and title required" }, { status: 400 });

    try {
        const filingPackage = await prisma.filingPackage.create({
            data: {
                matterId,
                createdById: session.user.id,
                title,
                filingType,
                documentIds,
                outputIds,
                metadata,
                status: "DRAFT",
            },
        });

        // Optional: Trigger validation immediately
        const docRecords = await prisma.document.findMany({ where: { id: { in: documentIds } } });
        const validationErrors = validateFilingBundle({
            caseNumber: (metadata as any).caseNumber,
            filingType,
            partyNames: (metadata as any).parties,
            documents: docRecords.map(d => ({ name: d.originalName, url: d.storageUrl, mimeType: d.mimeType })),
            metadata
        });

        await prisma.filingPackage.update({
            where: { id: filingPackage.id },
            data: { validationErrors }
        });

        return NextResponse.json({ filingPackageId: filingPackage.id, status: "DRAFT", validationErrors });
    } catch (err) {
        console.error("Filing create error:", err);
        return NextResponse.json({ error: "Failed to create filing package" }, { status: 500 });
    }
}
