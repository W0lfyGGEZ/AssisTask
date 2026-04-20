import React from "react";
import { Outlet, Navigate } from "react-router-dom";
import Sidebar from "./Sidebar";
import { useAuth } from "@/contexts/AuthContext";

export default function Layout() {
    const { user, loading } = useAuth();
    if (loading) {
        return (
            <div className="min-h-screen flex items-center justify-center" data-testid="loading-shell">
                <div className="animate-pulse text-zinc-500 font-mono text-sm">cargando…</div>
            </div>
        );
    }
    if (!user) return <Navigate to="/" replace />;

    return (
        <div className="app-shell grain">
            <Sidebar />
            <main className="relative z-10 px-8 py-8 max-w-[1400px] w-full">
                <Outlet />
            </main>
        </div>
    );
}
