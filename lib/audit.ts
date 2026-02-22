import { prisma } from "@/lib/prisma";

type AuditAction =
    | "LOGIN"
    | "LOGOUT"
    | "LOGIN_FAILED"
    | "UPLOAD"
    | "EXPORT"
    | "SHARE"
    | "FILING_SUBMIT"
    | "FILING_CREATE"
    | "ADMIN_CHANGE"
    | "DELETE_ATTEMPT"
    | "MATTER_CREATE"
    | "MATTER_UPDATE"
    | "OUTPUT_GENERATE"
    | "TEMPLATE_CHANGE"
    | "INTEGRATION_CONFIG"
    | "LEGAL_HOLD_SET"
    | "OCR_COMPLETE"
    | "OCR_FAILED";

interface AuditEntry {
    userId?: string;
    userEmail?: string;
    matterId?: string;
    action: AuditAction;
    resourceType?: string;
    resourceId?: string;
    ipAddress?: string;
    userAgent?: string;
    metadata?: Record<string, unknown>;
}

// Append-only audit logger — never updates or deletes records
export async function writeAuditLog(entry: AuditEntry): Promise<void> {
    try {
        await prisma.auditLog.create({
            data: {
                userId: entry.userId,
                userEmail: entry.userEmail,
                matterId: entry.matterId,
                action: entry.action,
                resourceType: entry.resourceType,
                resourceId: entry.resourceId,
                ipAddress: entry.ipAddress,
                userAgent: entry.userAgent,
                metadata: (entry.metadata as any) ?? {},
            },
        });
    } catch (err) {
        // Never let audit failures break the main flow — log to stderr
        console.error("[AUDIT] Failed to write audit log:", err);
    }
}

// Extract client info from Next.js request headers
export function getClientInfo(req: Request): {
    ipAddress?: string;
    userAgent?: string;
} {
    const headers = req.headers;
    return {
        ipAddress:
            headers.get("x-real-ip") ??
            headers.get("x-forwarded-for")?.split(",")[0] ??
            undefined,
        userAgent: headers.get("user-agent") ?? undefined,
    };
}
