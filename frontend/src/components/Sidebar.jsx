import React from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import {
    SquaresFour, GraduationCap, ListChecks, CalendarBlank, GearSix, SignOut, Lightning,
} from "@phosphor-icons/react";

const NAV = [
    { to: "/dashboard", label: "Dashboard", icon: SquaresFour, testid: "nav-dashboard" },
    { to: "/classes", label: "Clases", icon: GraduationCap, testid: "nav-classes" },
    { to: "/tasks", label: "Tareas", icon: ListChecks, testid: "nav-tasks" },
    { to: "/calendar", label: "Calendario", icon: CalendarBlank, testid: "nav-calendar" },
    { to: "/settings", label: "Ajustes", icon: GearSix, testid: "nav-settings" },
];

export default function Sidebar() {
    const { user, logout } = useAuth();
    const navigate = useNavigate();

    return (
        <aside
            className="h-screen sticky top-0 border-r flex flex-col"
            style={{ background: "var(--at-bg)", borderColor: "var(--at-border)" }}
            data-testid="sidebar"
        >
            <div className="px-5 py-6 flex items-center gap-2">
                <div className="w-8 h-8 rounded-md flex items-center justify-center bg-accent-brand">
                    <Lightning size={18} weight="fill" color="#000" />
                </div>
                <span className="font-display text-xl font-extrabold tracking-tight">AssisTask</span>
            </div>

            <nav className="flex-1 px-3 py-2 space-y-1">
                {NAV.map(({ to, label, icon: Icon, testid }) => (
                    <NavLink
                        key={to}
                        to={to}
                        data-testid={testid}
                        className={({ isActive }) =>
                            `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-all group ${
                                isActive
                                    ? "text-white bg-white/5 border border-white/10"
                                    : "text-zinc-400 hover:text-white hover:bg-white/[0.03]"
                            }`
                        }
                    >
                        {({ isActive }) => (
                            <>
                                <Icon size={18} weight={isActive ? "fill" : "regular"} />
                                <span>{label}</span>
                                {isActive && (
                                    <span className="ml-auto w-1.5 h-1.5 rounded-full bg-accent-brand" />
                                )}
                            </>
                        )}
                    </NavLink>
                ))}
            </nav>

            <div className="p-3 border-t" style={{ borderColor: "var(--at-border)" }}>
                <div className="flex items-center gap-3 px-2 py-2" data-testid="sidebar-user">
                    {user?.picture ? (
                        <img src={user.picture} alt="" className="w-8 h-8 rounded-full" />
                    ) : (
                        <div className="w-8 h-8 rounded-full bg-white/10" />
                    )}
                    <div className="flex-1 min-w-0">
                        <div className="text-sm truncate">{user?.name}</div>
                        <div className="text-[11px] text-zinc-500 truncate font-mono">{user?.email}</div>
                    </div>
                    <button
                        onClick={logout}
                        className="p-2 rounded-md hover:bg-white/5 text-zinc-400 hover:text-white"
                        data-testid="logout-btn"
                        title="Salir"
                    >
                        <SignOut size={18} />
                    </button>
                </div>
            </div>
        </aside>
    );
}
