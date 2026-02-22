import NextAuth from "next-auth";
import type { NextAuthConfig } from "next-auth";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { prisma } from "@/lib/prisma";

// Fallback types for build stability
type UserRole = "ADMIN" | "JUDGE_CLERK" | "LAWYER_PROSECUTOR" | "REVIEWER";

declare module "next-auth" {
    interface Session {
        user: {
            id: string;
            email: string;
            name?: string | null;
            image?: string | null;
            role: UserRole;
        };
    }
    interface User {
        role?: UserRole;
    }
}

export const authConfig: NextAuthConfig = {
    adapter: PrismaAdapter(prisma),
    session: { strategy: "jwt" },
    providers: [
        {
            id: "oidc",
            name: "Legal IdP",
            type: "oidc",
            clientId: process.env.OIDC_CLIENT_ID!,
            clientSecret: process.env.OIDC_CLIENT_SECRET!,
            issuer: process.env.OIDC_ISSUER!,
            profile(profile) {
                // Map IdP groups to platform roles
                let role: UserRole = "REVIEWER";
                const groups: string[] = profile.groups || [];
                if (groups.includes("admin") || groups.includes("platform-admin")) {
                    role = "ADMIN";
                } else if (groups.includes("judge") || groups.includes("clerk")) {
                    role = "JUDGE_CLERK";
                } else if (groups.includes("lawyer") || groups.includes("prosecutor")) {
                    role = "LAWYER_PROSECUTOR";
                }
                return {
                    id: profile.sub,
                    idpId: profile.sub,
                    email: profile.email,
                    name: profile.name,
                    image: profile.picture,
                    role,
                };
            },
        },
    ],
    callbacks: {
        async jwt({ token, user, trigger }) {
            if (user) {
                token.id = user.id;
                token.role = (user as any).role ?? "REVIEWER";
            }
            if (trigger === "update") {
                // Refresh role from DB on token update
                if (token.id) {
                    const dbUser = await prisma.user.findUnique({
                        where: { id: token.id as string },
                        select: { role: true },
                    });
                    if (dbUser) token.role = dbUser.role;
                }
            }
            return token;
        },
        async session({ session, token }) {
            if (session.user) {
                session.user.id = token.id as string;
                session.user.role = token.role as UserRole;
            }
            return session;
        },
    },
    events: {
        async signIn({ user }) {
            await prisma.auditLog.create({
                data: {
                    userId: user.id,
                    userEmail: user.email,
                    action: "LOGIN",
                    metadata: { timestamp: new Date().toISOString() },
                },
            });
            await prisma.user.update({
                where: { id: user.id! },
                data: { lastLoginAt: new Date() },
            });
        },
        async signOut(data: any) {
            if (data.token?.id) {
                await prisma.auditLog.create({
                    data: {
                        userId: data.token.id as string,
                        action: "LOGOUT",
                        metadata: { timestamp: new Date().toISOString() },
                    },
                });
            }
        },
    },
    pages: {
        signIn: "/login",
        error: "/login",
    },
};

export const { handlers, auth, signIn, signOut } = NextAuth(authConfig);
