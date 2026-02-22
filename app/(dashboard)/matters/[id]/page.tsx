"use client";

import { useState, useEffect } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { FileText, Clock, Users, ArrowLeft, ExternalLink, Play } from "lucide-react";

export default function MatterDetailPage() {
    const { id } = useParams();
    const [matter, setMatter] = useState<any>(null);
    const [documents, setDocuments] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        Promise.all([
            fetch(`/api/matters/${id}`).then(res => res.json()),
            fetch(`/api/documents?matterId=${id}`).then(res => res.json())
        ]).then(([mData, dData]) => {
            setMatter(mData.matter);
            setDocuments(dData.documents || []);
            setLoading(false);
        });
    }, [id]);

    if (loading) return <div className="p-8">Loading matter details...</div>;
    if (!matter) return <div className="p-8">Matter not found.</div>;

    return (
        <div className="container mx-auto py-8">
            <Link href="/matters" className="flex items-center text-sm text-muted-foreground hover:text-primary mb-6">
                <ArrowLeft className="h-4 w-4 mr-1" />
                Back to Matters
            </Link>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                <div className="lg:col-span-2 space-y-8">
                    <section className="bg-card border rounded-lg p-6">
                        <div className="flex justify-between items-start mb-4">
                            <div>
                                <h1 className="text-3xl font-bold">{matter.title}</h1>
                                <p className="text-muted-foreground">{matter.caseNumber || "No Case Number"}</p>
                            </div>
                            <Link
                                href={`/matters/${id}/workspace`}
                                className="bg-primary text-primary-foreground px-6 py-2 rounded-md font-medium hover:bg-primary/90 flex items-center"
                            >
                                <Play className="h-4 w-4 mr-2" />
                                Open Workspace
                            </Link>
                        </div>
                        <p className="text-sm mt-4">{matter.description || "No description provided."}</p>
                    </section>

                    <section>
                        <div className="flex justify-between items-center mb-4">
                            <h2 className="text-xl font-semibold flex items-center">
                                <FileText className="h-5 w-5 mr-2" />
                                Documents ({documents.length})
                            </h2>
                            <button className="text-sm text-primary hover:underline">Upload Document</button>
                        </div>
                        <div className="bg-card border rounded-lg overflow-hidden">
                            <table className="w-full text-left text-sm">
                                <thead className="bg-muted text-muted-foreground font-medium border-b">
                                    <tr>
                                        <th className="px-4 py-2">Name</th>
                                        <th className="px-4 py-2">Status</th>
                                        <th className="px-4 py-2">Uploaded</th>
                                        <th className="px-4 py-2"></th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {documents.map(doc => (
                                        <tr key={doc.id} className="border-b last:border-0">
                                            <td className="px-4 py-3 font-medium">{doc.originalName}</td>
                                            <td className="px-4 py-3">
                                                <span className={`text-[10px] px-2 py-0.5 rounded-full ${doc.ocrStatus === "COMPLETE" ? "bg-green-100 text-green-700" : "bg-blue-100 text-blue-700"
                                                    }`}>
                                                    {doc.ocrStatus}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3 text-muted-foreground">
                                                {new Date(doc.createdAt).toLocaleDateString()}
                                            </td>
                                            <td className="px-4 py-3 text-right">
                                                <button className="text-muted-foreground hover:text-primary">
                                                    <ExternalLink className="h-4 w-4" />
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </section>
                </div>

                <div className="space-y-6">
                    <section className="bg-card border rounded-lg p-6">
                        <h2 className="text-lg font-semibold mb-4 flex items-center">
                            <Users className="h-5 w-5 mr-2" />
                            Parties
                        </h2>
                        <div className="space-y-3">
                            {matter.parties?.map((party: any) => (
                                <div key={party.id} className="flex justify-between items-center text-sm p-2 bg-muted/50 rounded">
                                    <span className="font-medium">{party.name}</span>
                                    <span className="text-xs text-muted-foreground uppercase">{party.role}</span>
                                </div>
                            )) || <p className="text-sm text-muted-foreground">No parties listed.</p>}
                        </div>
                    </section>

                    <section className="bg-card border rounded-lg p-6">
                        <h2 className="text-lg font-semibold mb-4 flex items-center">
                            <Clock className="h-5 w-5 mr-2" />
                            Events
                        </h2>
                        <div className="space-y-4">
                            {matter.events?.map((event: any) => (
                                <div key={event.id} className="border-l-2 border-primary pl-4 py-1">
                                    <p className="text-xs text-muted-foreground">{new Date(event.eventDate).toLocaleDateString()}</p>
                                    <p className="text-sm font-medium">{event.title}</p>
                                </div>
                            )) || <p className="text-sm text-muted-foreground">No events scheduled.</p>}
                        </div>
                    </section>
                </div>
            </div>
        </div>
    );
}
