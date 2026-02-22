"use client";

import { useState, useEffect } from "react";
import { useParams } from "next/navigation";
import {
    MessageSquare,
    FileText,
    Search,
    Zap,
    Download,
    ChevronRight,
    List,
    Highlighter,
    Languages
} from "lucide-react";

export default function WorkspacePage() {
    const { id } = useParams();
    const [activeTab, setActiveTab] = useState("chat");
    const [messages, setMessages] = useState<any[]>([
        { role: "assistant", content: "I have indexed all documents for this matter. How can I assist you today?" }
    ]);
    const [input, setInput] = useState("");

    const tools = [
        { id: "summarize", name: "Summarize", icon: <List className="h-4 w-4" /> },
        { id: "extract", name: "Extract IRAC", icon: <Zap className="h-4 w-4" /> },
        { id: "case-prep", name: "Case Prep", icon: <FileText className="h-4 w-4" /> },
        { id: "draft", name: "Drafting", icon: <ChevronRight className="h-4 w-4" /> },
        { id: "translate", name: "Translate", icon: <Languages className="h-4 w-4" /> },
    ];

    return (
        <div className="flex h-[calc(100vh-64px)] overflow-hidden">
            {/* Sidebar - Tools */}
            <div className="w-16 border-r bg-muted/30 flex flex-col items-center py-4 space-y-4">
                {tools.map(tool => (
                    <button
                        key={tool.id}
                        className={`p-2 rounded-lg transition-colors ${activeTab === tool.id ? "bg-primary text-primary-foreground" : "hover:bg-muted"}`}
                        onClick={() => setActiveTab(tool.id)}
                        title={tool.name}
                    >
                        {tool.icon}
                    </button>
                ))}
            </div>

            {/* Main Content Areas */}
            <div className="flex-1 flex overflow-hidden">
                {/* Left Side - Document Viewer (Stub) */}
                <div className="flex-1 border-r flex flex-col bg-card">
                    <div className="h-12 border-b flex items-center justify-between px-4">
                        <span className="text-sm font-medium">Document Viewer</span>
                        <div className="flex items-center space-x-2">
                            <Search className="h-4 w-4 text-muted-foreground" />
                            <Highlighter className="h-4 w-4 text-muted-foreground" />
                        </div>
                    </div>
                    <div className="flex-1 overflow-auto p-8 flex flex-col items-center justify-center text-muted-foreground">
                        <FileText className="h-16 w-16 mb-4 opacity-20" />
                        <p>Select a document to view</p>
                    </div>
                </div>

                {/* Right Side - AI Assistant */}
                <div className="w-[450px] flex flex-col bg-background">
                    <div className="h-12 border-b flex items-center px-4 bg-muted/10">
                        <span className="text-sm font-semibold flex items-center">
                            <MessageSquare className="h-4 w-4 mr-2 text-primary" />
                            AI Legal Assistant
                        </span>
                    </div>

                    <div className="flex-1 overflow-auto p-4 space-y-4">
                        {messages.map((m, i) => (
                            <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
                                <div className={`max-w-[85%] rounded-lg p-3 text-sm ${m.role === "user" ? "bg-primary text-primary-foreground" : "bg-muted shadow-sm"
                                    }`}>
                                    {m.content}
                                </div>
                            </div>
                        ))}
                    </div>

                    <div className="p-4 border-t">
                        <div className="relative">
                            <textarea
                                value={input}
                                onChange={(e) => setInput(e.target.value)}
                                placeholder="Ask a question about the matter..."
                                className="w-full bg-muted/50 border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-primary resize-none h-20"
                            />
                            <button className="absolute bottom-2 right-2 bg-primary text-primary-foreground p-1 rounded hover:bg-primary/90">
                                <ChevronRight className="h-4 w-4" />
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
