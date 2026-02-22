"use client";

import { signIn } from "next-auth/react";
import { Scale } from "lucide-react";

export default function LoginPage() {
    return (
        <div className="flex min-h-screen items-center justify-center bg-background">
            <div className="mx-auto w-full max-w-sm space-y-6 rounded-lg border bg-card p-8 shadow-lg">
                <div className="flex flex-col items-center space-y-2 text-center">
                    <Scale className="h-10 w-10 text-primary" />
                    <h1 className="text-2xl font-semibold tracking-tight">
                        AI Legal Assistant
                    </h1>
                    <p className="text-sm text-muted-foreground">
                        Sign in to access your legal matters
                    </p>
                </div>
                <button
                    onClick={() => signIn("oidc", { callbackUrl: "/matters" })}
                    className="w-full rounded-md bg-primary py-2 text-primary-foreground hover:bg-primary/90 transition-colors"
                >
                    Sign in with Single Sign-On
                </button>
                <p className="px-8 text-center text-xs text-muted-foreground">
                    By clicking continue, you agree to our Terms of Service and Privacy Policy.
                </p>
            </div>
        </div>
    );
}
