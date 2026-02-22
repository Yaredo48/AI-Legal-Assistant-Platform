import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";

// GET /api/matters - List matters
export async function GET(req: NextRequest) {
    const session = await auth();
    if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { searchParams } = new URL(req.url);
    const status = searchParams.get("status");

    const matters = await prisma.matter.findMany({
        where: status ? { status: status as any } : {},
        include: {
            _count: { select: { documents: true } },
        },
        orderBy: { updatedAt: "desc" },
    });

    return NextResponse.json({ matters });
}

// POST /api/matters - Create matter
export async function POST(req: NextRequest) {
    const session = await auth();
    if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    try {
        const body = await req.json();
        const { title, caseNumber, court, judge, description, language = "BILINGUAL", tags = [] } = body;

        if (!title) return NextResponse.json({ error: "Title is required" }, { status: 400 });

        const matter = await prisma.matter.create({
            data: {
                title,
                caseNumber,
                court,
                judge,
                description,
                language: language as any,
                tags,
            },
        });

        await writeAuditLog({
            userId: session.user.id,
            userEmail: session.user.email,
            matterId: matter.id,
            action: "MATTER_CREATE",
            resourceType: "matter",
            resourceId: matter.id,
            metadata: { title, caseNumber },
        });

        return NextResponse.json({ matter });
    } catch (err) {
        console.error("Matter create error:", err);
        return NextResponse.json({ error: "Failed to create matter" }, { status: 500 });
    }
}
