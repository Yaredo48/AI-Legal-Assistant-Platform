import { GoogleGenerativeAI } from "@google-cloud/generative-ai";

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);

export async function generateText(prompt: string, model: string = "gemini-1.5-pro") {
    const generativeModel = genAI.getGenerativeModel({ model });
    const result = await generativeModel.generateContent(prompt);
    const response = await result.response;
    return response.text();
}

export async function generateEmbedding(text: string, model: string = "text-embedding-004") {
    const generativeModel = genAI.getGenerativeModel({ model });
    const result = await generativeModel.embedContent(text);
    return result.embedding.values;
}

export function buildRagPrompt({
    instruction,
    segments,
    language = "ENGLISH",
    additionalContext = ""
}: {
    instruction: string;
    segments: Array<{ text: string; citationId: string }>;
    language?: "ENGLISH" | "AMHARIC" | "BILINGUAL";
    additionalContext?: string;
}) {
    const context = segments.map(s => `[${s.citationId}] ${s.text}`).join("\n\n");
    const langInstructions = {
        ENGLISH: "Respond strictly in English.",
        AMHARIC: "Respond strictly in Amharic.",
        BILINGUAL: "Respond in both English and Amharic. Provide the English version followed by the Amharic translation for each section."
    }[language];

    return `You are an expert AI Legal Assistant.
Instruction: ${instruction}

Source Documents Context:
---
${context}
---

${additionalContext ? `Additional Context: ${additionalContext}\n` : ""}

${langInstructions}

Rules:
1. Ground your response ONLY in the provided source materials.
2. For every substantive claim or fact, cite the source using the [DOC-...] citation ID provided in the context.
3. If the answer cannot be found in the source materials, state "No support found in the provided documents."
4. Maintain a formal, neutral, and precise legal tone.
5. Do not include any information that contradicts the source documents.`;
}
