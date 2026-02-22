import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { generateText } from "@/lib/gemini";
import { writeAuditLog } from "@/lib/audit";

export const maxDuration = 60;

export async function POST(req: NextRequest) {
    const session = await auth();
    if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = await req.json();
    const { matterId, text, mode = "minimal", instructions } = body as {
        matterId: string;
        text: string;
        mode?: "minimal" | "rewrite";
        instructions?: string;
    };

    if (!matterId || !text) return NextResponse.json({ error: "matterId and text required" }, { status: 400 });

    const modeInstructions = {
        minimal: `Perform a minimal edit of the following legal text. Correct grammar, improve clarity, fix inconsistencies, and tighten language without changing the substance or structure. Track your changes explicitly.`,
        rewrite: `Rewrite the following legal text to improve structure, clarity, and precision. You may reorganize paragraphs and rephrase significantly but must preserve all substantive legal content and positions. Clearly state what major changes were made.`,
    };

    const prompt = `You are an expert legal editor.
${modeInstructions[mode as keyof typeof modeInstructions]}

${instructions ? `Additional instructions: ${instructions}` : ""}

Original text:
---
${text}
---

Provide:
1. The revised text
2. A brief summary of changes made

Verification reminder: This is AI-assisted revision. A qualified legal professional must review before use.`;

    const content = await generateText(prompt);

    const output = await prisma.generatedOutput.create({
        data: {
            matterId,
            createdById: session.user.id,
            type: "REVISION",
            content,
            citations: [],
            language: "ENGLISH",
            modelVersion: "gemini-1.5-pro",
        },
    });

    await writeAuditLog({
        userId: session.user.id,
        userEmail: session.user.email,
        matterId,
        action: "OUTPUT_GENERATE",
        resourceType: "generated_output",
        resourceId: output.id,
        metadata: { type: "REVISION", mode },
    });

    return NextResponse.json({ outputId: output.id, content, mode });
}
