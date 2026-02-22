"use client";

import { SessionProvider } from "next-auth/react";
import { NextIntlClientProvider } from "next-intl";

export function Providers({ children }: { children: React.ReactNode }) {
    return (
        <SessionProvider>
            <NextIntlClientProvider locale="en" messages={{}}>
                {children}
            </NextIntlClientProvider>
        </SessionProvider>
    );
}
