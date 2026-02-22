"use client";

import { useState, useEffect } from "react";
import { Settings, Shield, Activity, Users } from "lucide-react";

export default function AdminPage() {
    return (
        <div className="container mx-auto py-8">
            <h1 className="text-3xl font-bold mb-8">Admin Dashboard</h1>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
                <div className="bg-card border rounded-lg p-6">
                    <Users className="h-8 w-8 text-primary mb-4" />
                    <h2 className="text-sm font-medium text-muted-foreground uppercase opacity-70">Active Users</h2>
                    <p className="text-2xl font-bold">12</p>
                </div>
                <div className="bg-card border rounded-lg p-6">
                    <Shield className="h-8 w-8 text-green-500 mb-4" />
                    <h2 className="text-sm font-medium text-muted-foreground uppercase opacity-70">Security Audits</h2>
                    <p className="text-2xl font-bold">428</p>
                </div>
                <div className="bg-card border rounded-lg p-6">
                    <Activity className="h-8 w-8 text-blue-500 mb-4" />
                    <h2 className="text-sm font-medium text-muted-foreground uppercase opacity-70">API Health</h2>
                    <p className="text-2xl font-bold">100%</p>
                </div>
                <div className="bg-card border rounded-lg p-6 hover:bg-muted transition-colors cursor-pointer">
                    <Settings className="h-8 w-8 text-muted-foreground mb-4" />
                    <h2 className="text-sm font-medium text-muted-foreground uppercase opacity-70">System Settings</h2>
                    <p className="text-sm mt-1">Configure IdP & E-filing</p>
                </div>
            </div>

            <section className="bg-card border rounded-lg">
                <div className="p-6 border-b">
                    <h2 className="text-xl font-semibold">Recent Audit Logs</h2>
                </div>
                <div className="p-6">
                    <p className="text-sm text-muted-foreground">Audit log streaming is currently offline. Please refresh.</p>
                </div>
            </section>
        </div>
    );
}
