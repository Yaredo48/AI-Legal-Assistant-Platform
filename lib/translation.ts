import { generateText } from "@/lib/gemini";

/**
 * Translate text between English and Amharic using Gemini.
 */
export async function translateText(
    text: string,
    targetLang: "en" | "am"
): Promise<string> {
    const langLabel = targetLang === "en" ? "English" : "Amharic";
    const prompt = `Translate the following legal text accurately into ${langLabel}. 
Ensure legal terminology is preserved and translated correctly in context. 
If there are English citation IDs like [DOC-...] keep them exactly as they are.

Text to translate:
---
${text}
---

Provide only the translated text.`;

    return generateText(prompt);
}

/**
 * Check for consistency between English and Amharic versions of a legal document.
 */
export async function checkBilingualConsistency(
    enText: string,
    amText: string,
    sourceLang: "en" | "am" = "en",
    targetLang: "am" | "en" = "am"
): Promise<{ score: number; warnings: string[] }> {
    const prompt = `You are a legal language expert proficient in both English and Amharic.
Compare the following two versions of a legal document and assess their substantive consistency.

English Version:
---
${sourceLang === "en" ? enText : amText}
---

Amharic Version:
---
${targetLang === "am" ? amText : enText}
---

Check if:
1. All substantive legal points, obligations, and rights are identical.
2. Legal terminology is used consistently across both.
3. No information is present in one that is missing from the other.

Respond in JSON format:
{
  "score": (float between 0 and 1, where 1 is perfect consistency),
  "warnings": [string array of specific discrepancies or concerns]
}`;

    const rawResponse = await generateText(prompt);
    try {
        // Clean markdown code blocks if any
        const cleaned = rawResponse.replace(/```json|```/g, "").trim();
        return JSON.parse(cleaned);
    } catch (err) {
        console.error("Failed to parse consistency check response:", err);
        return { score: 0.5, warnings: ["Consistency check result could not be parsed."] };
    }
}
