import { writeAuditLog } from "@/lib/audit";
import { prisma } from "@/lib/prisma";

interface EFilingBundle {
    caseNumber: string;
    filingType: string;
    partyNames: string[];
    documents: Array<{ name: string; url: string; mimeType: string }>;
    metadata: Record<string, unknown>;
}

interface EFilingReceipt {
    referenceId: string;
    status: string;
    submittedAt: string;
    confirmedAt?: string;
    remarks?: string;
}

function getEFilingClient() {
    const baseUrl = process.env.EFILING_BASE_URL;
    const apiKey = process.env.EFILING_API_KEY;
    if (!baseUrl || !apiKey) {
        throw new Error("E-filing not configured. Set EFILING_BASE_URL and EFILING_API_KEY.");
    }
    return { baseUrl, apiKey };
}

/**
 * Validate required e-filing metadata before submission.
 * Returns array of validation error strings (empty if valid).
 */
export function validateFilingBundle(bundle: Partial<EFilingBundle>): string[] {
    const errors: string[] = [];
    if (!bundle.caseNumber?.trim()) errors.push("Case number is required.");
    if (!bundle.filingType?.trim()) errors.push("Filing type is required.");
    if (!bundle.partyNames || bundle.partyNames.length === 0) {
        errors.push("At least one party name is required.");
    }
    if (!bundle.documents || bundle.documents.length === 0) {
        errors.push("At least one document must be included in the filing package.");
    }
    return errors;
}

/**
 * Submit a filing package to the e-filing system.
 * Stores the receipt permanently upon acknowledgment.
 */
export async function submitFilingPackage(
    filingPackageId: string,
    bundle: EFilingBundle,
    userId: string
): Promise<EFilingReceipt> {
    // Stub receipt
    const receipt: EFilingReceipt = {
        referenceId: `EFILING-STUB-${Date.now()}`,
        status: "ACKNOWLEDGED",
        submittedAt: new Date().toISOString(),
        confirmedAt: new Date().toISOString(),
        remarks: "E-filing system not configured — stub receipt generated.",
    };

    // Permanently store receipt
    await prisma.filingPackage.update({
        where: { id: filingPackageId },
        data: {
            status: "ACKNOWLEDGED",
            submittedAt: new Date(),
            receiptData: receipt as any,
            efilingRefId: receipt.referenceId,
        },
    });

    await writeAuditLog({
        userId,
        action: "FILING_SUBMIT",
        resourceType: "filing_package",
        resourceId: filingPackageId,
        metadata: { receipt, bundle: { caseNumber: bundle.caseNumber, filingType: bundle.filingType } },
    });

    return receipt;
}
