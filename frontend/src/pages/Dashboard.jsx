import React, { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { ArrowClockwise, GraduationCap, ListChecks, CheckCircle, Clock, Sparkle } from "@phosphor-icons/react";
import { Link } from "react-router-dom";
import useReminders from "@/hooks/useReminders";

function formatDue(iso) {
    if (!iso) return "—";
    const d = new Date(iso);
    return d.toLocaleString("es", { weekday: "short", day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
}

function Stat({ label, value, icon: Icon, accent }) {
    return (
        <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="card-elev p-6"
            data-testid={`stat-${label}`}
        >
            <div className="flex items-start justify-between">
                <div>
                    <div className="overline mb-2">{label}</div>
                    <div className="stat-num" style={accent ? { color: "var(--at-accent)" } : {}}>{value}</div>
                </div>
                <Icon size={22} weight="duotone" className="text-zinc-500" />
            </div>
        </motion.div>
    );
}

export default function Dashboard() {
    const [data, setData] = useState(null);
    const [syncing, setSyncing] = useState(false);
    const [settings, setSettings] = useState({ browser_notifications: true, reminder_interval_hours: 4 });

    const load = async () => {
        const { data } = await api.get("/dashboard");
        setData(data);
    };
    const loadSettings = async () => {
        try { const { data } = await api.get("/settings"); setSettings(data); } catch {}
    };

    useEffect(() => { load(); loadSettings(); }, []);

    useReminders(
        data?.pending_count || 0,
        settings.reminder_interval_hours || 4,
        !!settings.browser_notifications
    );

    const doSync = async () => {
        setSyncing(true);
        try {
            const { data: stats } = await api.post("/sync");
            toast.success("Sincronización completa", {
                description: `${stats.courses} clases · ${stats.assignments} tareas · ${stats.new_events} eventos nuevos · ${stats.completed} marcadas como hechas`,
            });
            await load();
        } catch (e) {
            toast.error("Error al sincronizar", { description: e?.response?.data?.detail || "Intenta de nuevo." });
        } finally {
            setSyncing(false);
        }
    };

    if (!data) return <div className="text-zinc-500 font-mono">Cargando dashboard…</div>;

    return (
        <div className="space-y-8" data-testid="dashboard-page">
            <div className="flex items-end justify-between flex-wrap gap-4">
                <div>
                    <div className="overline mb-2">Panel · Hoy</div>
                    <h1 className="font-display text-4xl sm:text-5xl font-extrabold tracking-tighter">
                        Hola 👋
                    </h1>
                    <p className="text-zinc-400 mt-2">
                        {data.pending_count === 0
                            ? "No tienes tareas pendientes. ¡Buen trabajo!"
                            : `Tienes ${data.pending_count} ${data.pending_count === 1 ? "tarea pendiente" : "tareas pendientes"}.`}
                    </p>
                </div>
                <button onClick={doSync} disabled={syncing} className="btn-primary flex items-center gap-2" data-testid="sync-btn">
                    <ArrowClockwise size={18} className={syncing ? "animate-spin" : ""} weight="bold" />
                    {syncing ? "Sincronizando…" : "Sincronizar Classroom"}
                </button>
            </div>

            <div className="bento">
                <div className="bento-stat">
                    <Stat label="Pendientes" value={data.pending_count} icon={ListChecks} accent />
                </div>
                <div className="bento-stat">
                    <Stat label="Completadas" value={data.completed_count} icon={CheckCircle} />
                </div>
                <div className="bento-stat">
                    <Stat label="Clases" value={data.total_courses} icon={GraduationCap} />
                </div>
                <div className="bento-stat">
                    <Stat label="Vence hoy" value={(data.today_due || []).length} icon={Clock} />
                </div>

                <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.1 }}
                    className="bento-wide card-elev p-6"
                    data-testid="due-soon-card"
                >
                    <div className="flex items-center justify-between mb-4">
                        <div>
                            <div className="overline mb-1">Próximos 7 días</div>
                            <h3 className="font-display text-2xl font-bold">Deadlines cercanas</h3>
                        </div>
                    </div>
                    {(data.due_soon || []).length === 0 ? (
                        <div className="text-zinc-500 text-sm py-10 text-center">Todo en orden — nada vence esta semana.</div>
                    ) : (
                        <div className="divide-y" style={{ borderColor: "var(--at-border)" }}>
                            {data.due_soon.map((a) => (
                                <Link
                                    to={`/tasks/${a.id}`}
                                    key={a.id}
                                    className="flex items-center justify-between py-3 hover:bg-white/[0.03] -mx-3 px-3 rounded-lg transition-colors"
                                    data-testid={`due-item-${a.id}`}
                                >
                                    <div className="min-w-0 flex-1">
                                        <div className="text-[11px] font-mono text-zinc-500 truncate">{a.course_name}</div>
                                        <div className="text-sm font-medium truncate mt-0.5">{a.title}</div>
                                    </div>
                                    <div className="pill pill-warn ml-4 whitespace-nowrap">
                                        <Clock size={12} />{formatDue(a.due_at)}
                                    </div>
                                </Link>
                            ))}
                        </div>
                    )}
                </motion.div>

                <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.15 }}
                    className="bento-side glass rounded-2xl p-6"
                    data-testid="ai-widget"
                >
                    <div className="flex items-center gap-2 mb-3">
                        <div className="pill pill-accent"><Sparkle size={12} weight="fill" />AI</div>
                        <div className="overline">Coach de estudio</div>
                    </div>
                    <h3 className="font-display text-xl font-bold mb-3">Tu próxima mejor acción</h3>
                    <p className="text-sm text-zinc-300 leading-relaxed">
                        {data.pending_count > 0 ? (
                            <>
                                Empieza por la tarea más urgente. Abre el detalle y pide una
                                <span style={{ color: "var(--at-accent)" }}> sugerencia IA </span>
                                para obtener un plan paso a paso.
                            </>
                        ) : (
                            <>Sin pendientes. Aprovecha para revisar material de clases o descansar 🌿.</>
                        )}
                    </p>
                    <Link to="/tasks" className="btn-primary inline-flex items-center gap-2 mt-5" data-testid="go-to-tasks">
                        Ver tareas
                    </Link>
                </motion.div>
            </div>
        </div>
    );
}
