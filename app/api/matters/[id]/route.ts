import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
    const session = await auth();
    if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const matter = await prisma.matter.findUnique({
        where: { id: params.id },
        include: {
            parties: true,
            events: { orderBy: { eventDate: "asc" } },
            _count: { select: { documents: true, generatedOutputs: true } },
        },
    });

    if (!matter) return NextResponse.json({ error: "Matter not found" }, { status: 404 });

    return NextResponse.json({ matter });
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
    const session = await auth();
    if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    try {
        const body = await req.json();
        const matter = await prisma.matter.update({
            where: { id: params.id },
            data: body,
        });
        return NextResponse.json({ matter });
    } catch (err) {
        return NextResponse.json({ error: "Failed to update matter" }, { status: 500 });
    }
}
