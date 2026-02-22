import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { translateText } from "@/lib/translation";

export async function POST(req: NextRequest) {
    const session = await auth();
    if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = await req.json();
    const { text, targetLang } = body as { text: string; targetLang: "en" | "am" };

    if (!text || !targetLang) return NextResponse.json({ error: "text and targetLang required" }, { status: 400 });

    try {
        const translated = await translateText(text, targetLang);
        return NextResponse.json({ translated });
    } catch (err) {
        return NextResponse.json({ error: "Translation failed" }, { status: 500 });
    }
}
