"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { FolderOpen, Plus, Search } from "lucide-react";

export default function MattersPage() {
    const [matters, setMatters] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetch("/api/matters")
            .then(res => res.json())
            .then(data => {
                setMatters(data.matters || []);
                setLoading(false);
            });
    }, []);

    return (
        <div className="container mx-auto py-8">
            <div className="flex justify-between items-center mb-8">
                <h1 className="text-3xl font-bold">Legal Matters</h1>
                <button className="flex items-center space-x-2 bg-primary text-primary-foreground px-4 py-2 rounded-md hover:bg-primary/90">
                    <Plus className="h-4 w-4" />
                    <span>New Matter</span>
                </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {loading ? (
                    <p>Loading matters...</p>
                ) : matters.length > 0 ? (
                    matters.map(matter => (
                        <Link
                            key={matter.id}
                            href={`/matters/${matter.id}`}
                            className="bg-card border rounded-lg p-6 hover:shadow-md transition-shadow"
                        >
                            <div className="flex items-start justify-between">
                                <FolderOpen className="h-6 w-6 text-primary mb-4" />
                                <span className="bg-secondary text-secondary-foreground text-xs px-2 py-1 rounded">
                                    {matter.status}
                                </span>
                            </div>
                            <h2 className="text-xl font-semibold mb-2">{matter.title}</h2>
                            <p className="text-sm text-muted-foreground mb-4 line-clamp-2">
                                {matter.caseNumber || "No case number"} • {matter.court || "No court specified"}
                            </p>
                            <div className="flex items-center text-xs text-muted-foreground">
                                <span>{matter._count.documents} Documents</span>
                                <span className="mx-2">•</span>
                                <span>Updated {new Date(matter.updatedAt).toLocaleDateString()}</span>
                            </div>
                        </Link>
                    ))
                ) : (
                    <div className="col-span-full py-12 text-center border rounded-lg border-dashed">
                        <FolderOpen className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                        <h3 className="text-lg font-medium">No matters found</h3>
                        <p className="text-muted-foreground mb-6">Get started by creating your first legal matter.</p>
                        <button className="bg-primary text-primary-foreground px-4 py-2 rounded-md hover:bg-primary/90">
                            Create First Matter
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
}
