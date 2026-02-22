import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const maxDuration = 300;

export async function GET(req: NextRequest) {
    // Basic CRON security: check for authorization header if triggered by Vercel
    const authHeader = req.headers.get("authorization");
    if (process.env.NODE_ENV === "production" && authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
        return new NextResponse("Unauthorized", { status: 401 });
    }

    const tasks = await prisma.processingQueue.findMany({
        where: { status: "pending" },
        take: 5,
        orderBy: { createdAt: "asc" },
    });

    for (const task of tasks) {
        await prisma.processingQueue.update({ where: { id: task.id }, data: { status: "processing", attempts: { increment: 1 } } });

        try {
            if (task.type === "ocr" && task.documentId) {
                // Call processing logic (in-process for demo, usually via background task)
                // fetch(`${process.env.NEXT_PUBLIC_APP_URL}/api/documents/${task.documentId}/process`, { method: "POST" });
            }
            await prisma.processingQueue.update({ where: { id: task.id }, data: { status: "done" } });
        } catch (err) {
            await prisma.processingQueue.update({ where: { id: task.id }, data: { status: "failed", error: String(err) } });
        }
    }

    return NextResponse.json({ processed: tasks.length });
}
