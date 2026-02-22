import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";

export async function GET(req: NextRequest) {
    const session = await auth();
    if (session?.user.role !== "ADMIN") return NextResponse.json({ error: "Forbidden" }, { status: 403 });

    const [users, matters, auditLogs] = await Promise.all([
        prisma.user.count(),
        prisma.matter.count(),
        prisma.auditLog.findMany({ take: 10, orderBy: { timestamp: "desc" } }),
    ]);

    return NextResponse.json({
        stats: { users, matters },
        recentActivity: auditLogs,
    });
}
