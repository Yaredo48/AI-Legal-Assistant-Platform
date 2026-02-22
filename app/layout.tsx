import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { Providers } from "@/components/Providers";

const inter = Inter({
    subsets: ["latin", "latin-ext"],
    variable: "--font-inter",
    display: "swap",
});

export const metadata: Metadata = {
    title: {
        default: "AI Legal Assistant Platform",
        template: "%s | AI Legal Assistant",
    },
    description:
        "AI-powered legal assistant for document review, summarization, drafting, and case preparation. Bilingual English and Amharic.",
    keywords: ["legal", "AI", "assistant", "document review", "Amharic", "Ethiopia"],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
    return (
        <html lang="en" className="dark" suppressHydrationWarning>
            <body className={`${inter.variable} font-sans`}>
                <Providers>{children}</Providers>
            </body>
        </html>
    );
}
