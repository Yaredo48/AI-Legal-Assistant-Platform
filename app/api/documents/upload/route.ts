import { NextRequest, NextResponse } from "next/server";
import { put } from "@vercel/blob";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { writeAuditLog, getClientInfo } from "@/lib/audit";

export async function POST(req: NextRequest) {
    const session = await auth();
    if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    try {
        const formData = await req.formData();
        const file = formData.get("file") as File;
        const matterId = formData.get("matterId") as string;
        const language = (formData.get("language") as string) || "ENGLISH";

        if (!file || !matterId) {
            return NextResponse.json({ error: "file and matterId required" }, { status: 400 });
        }

        const matter = await prisma.matter.findUnique({ where: { id: matterId } });
        if (!matter) return NextResponse.json({ error: "Matter not found" }, { status: 404 });

        // Upload to Vercel Blob
        const blob = await put(file.name, file, {
            access: "public",
            addRandomSuffix: true,
        });

        // Create document record
        const document = await prisma.document.create({
            data: {
                matterId,
                filename: file.name,
                originalName: file.name,
                mimeType: file.type || "application/pdf",
                sizeBytes: file.size,
                storageUrl: blob.url,
                language: language as "ENGLISH" | "AMHARIC" | "BILINGUAL",
                ocrStatus: "PENDING",
            },
        });

        const { ipAddress, userAgent } = getClientInfo(req);
        await writeAuditLog({
            userId: session.user.id,
            userEmail: session.user.email,
            matterId,
            action: "UPLOAD",
            resourceType: "document",
            resourceId: document.id,
            ipAddress,
            userAgent,
            metadata: { filename: file.name, size: file.size, storageUrl: blob.url },
        });

        // Trigger processing
        // In a real app, this would be a webhook or background job
        // For this platform, we provide a manual "trigger process" endpoint or do it here

        return NextResponse.json({
            documentId: document.id,
            status: "PENDING",
            message: "Document uploaded successfully. Processing queued."
        });
    } catch (err) {
        console.error("Upload error:", err);
        return NextResponse.json({ error: "Internal server error during upload" }, { status: 500 });
    }
}
