import React, { useEffect, useMemo, useState } from "react";
import { api } from "@/lib/api";
import { Link, useSearchParams } from "react-router-dom";
import { CheckCircle, Circle, Clock, Sparkle } from "@phosphor-icons/react";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";

function fmt(iso) {
    if (!iso) return "Sin fecha";
    const d = new Date(iso);
    return d.toLocaleString("es", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
}

export default function Tasks() {
    const [params, setParams] = useSearchParams();
    const [items, setItems] = useState([]);
    const [loading, setLoading] = useState(true);
    const courseFilter = params.get("course") || "";
    const [tab, setTab] = useState("pending");

    useEffect(() => {
        setLoading(true);
        const q = {};
        if (tab !== "all") q.state = tab;
        if (courseFilter) q.course_id = courseFilter;
        api.get("/assignments", { params: q })
            .then(({ data }) => setItems(data))
            .finally(() => setLoading(false));
    }, [tab, courseFilter]);

    return (
        <div className="space-y-8" data-testid="tasks-page">
            <div>
                <div className="overline mb-2">Checklist</div>
                <h1 className="font-display text-4xl font-extrabold tracking-tighter">Tareas</h1>
                <p className="text-zinc-400 mt-2">AssisTask marca automáticamente las tareas ya entregadas en Classroom.</p>
            </div>

            <Tabs value={tab} onValueChange={setTab}>
                <TabsList data-testid="tasks-tabs">
                    <TabsTrigger value="pending" data-testid="tab-pending">Pendientes</TabsTrigger>
                    <TabsTrigger value="completed" data-testid="tab-completed">Completadas</TabsTrigger>
                    <TabsTrigger value="all" data-testid="tab-all">Todas</TabsTrigger>
                </TabsList>

                <TabsContent value={tab} className="mt-6">
                    {loading ? (
                        <div className="text-zinc-500 font-mono">Cargando…</div>
                    ) : items.length === 0 ? (
                        <div className="card-elev p-12 text-center">
                            <CheckCircle size={36} className="mx-auto mb-3 text-zinc-500" />
                            <h3 className="font-display text-xl font-bold mb-1">Nada por aquí</h3>
                            <p className="text-zinc-400 text-sm">
                                {tab === "pending" ? "No tienes tareas pendientes." : "Sin resultados."}
                            </p>
                        </div>
                    ) : (
                        <div className="card-elev overflow-hidden">
                            {items.map((t, i) => (
                                <Link
                                    to={`/tasks/${t.id}`}
                                    key={t.id}
                                    data-testid={`task-row-${t.id}`}
                                    className="flex items-center gap-4 px-6 py-4 border-b last:border-0 hover:bg-white/[0.03] transition-colors"
                                    style={{ borderColor: "var(--at-border)" }}
                                >
                                    {t.state === "completed" ? (
                                        <CheckCircle size={20} weight="fill" style={{ color: "var(--at-accent)" }} />
                                    ) : (
                                        <Circle size={20} className="text-zinc-500" />
                                    )}
                                    <div className="flex-1 min-w-0">
                                        <div className="text-[11px] font-mono text-zinc-500 truncate">{t.course_name}</div>
                                        <div className={`text-sm font-medium truncate ${t.state === "completed" ? "line-through text-zinc-500" : ""}`}>
                                            {t.title}
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        {t.due_at && (
                                            <span className={`pill ${t.state === "completed" ? "" : "pill-warn"}`}>
                                                <Clock size={12} />{fmt(t.due_at)}
                                            </span>
                                        )}
                                        <span className="pill pill-accent"><Sparkle size={12} weight="fill" />IA</span>
                                    </div>
                                </Link>
                            ))}
                        </div>
                    )}
                </TabsContent>
            </Tabs>
        </div>
    );
}
