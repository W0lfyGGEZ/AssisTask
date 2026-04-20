import React, { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { api } from "@/lib/api";
import { ArrowLeft, Sparkle, ArrowSquareOut, FilePdf, Clock, CheckCircle, CircleNotch } from "@phosphor-icons/react";
import { toast } from "sonner";

function fmt(iso) {
    if (!iso) return "Sin fecha";
    return new Date(iso).toLocaleString("es", { weekday: "long", day: "2-digit", month: "long", hour: "2-digit", minute: "2-digit" });
}

export default function TaskDetail() {
    const { id } = useParams();
    const [task, setTask] = useState(null);
    const [suggestion, setSuggestion] = useState("");
    const [loadingSuggest, setLoadingSuggest] = useState(false);

    useEffect(() => {
        api.get(`/assignments/${id}`).then(({ data }) => setTask(data));
    }, [id]);

    const getSuggestion = async () => {
        setLoadingSuggest(true);
        try {
            const { data } = await api.post("/ai/suggest", { assignment_id: id });
            setSuggestion(data.suggestion);
            toast.success("Sugerencia lista");
        } catch (e) {
            toast.error("No se pudo generar la sugerencia", { description: e?.response?.data?.detail || "" });
        } finally {
            setLoadingSuggest(false);
        }
    };

    if (!task) return <div className="text-zinc-500 font-mono">Cargando tarea…</div>;

    const materials = task.materials || [];

    return (
        <div className="space-y-8" data-testid="task-detail-page">
            <Link to="/tasks" className="btn-ghost inline-flex items-center gap-1 text-sm -ml-2" data-testid="back-tasks">
                <ArrowLeft size={16} /> Volver
            </Link>

            <div className="flex items-start justify-between gap-6 flex-wrap">
                <div className="min-w-0 flex-1">
                    <div className="overline mb-2 truncate">{task.course_name}</div>
                    <h1 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight leading-tight">
                        {task.title}
                    </h1>
                    <div className="flex gap-2 mt-4 flex-wrap">
                        {task.state === "completed" ? (
                            <span className="pill pill-accent"><CheckCircle size={12} weight="fill" />Entregada</span>
                        ) : (
                            <span className="pill pill-warn"><Clock size={12} />Pendiente</span>
                        )}
                        <span className="pill"><Clock size={12} />{fmt(task.due_at)}</span>
                        {task.link && (
                            <a href={task.link} target="_blank" rel="noreferrer" className="pill hover:text-white">
                                Classroom <ArrowSquareOut size={12} />
                            </a>
                        )}
                    </div>
                </div>
            </div>

            <div className="grid lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 space-y-6">
                    <div className="card-elev p-6" data-testid="description-card">
                        <div className="overline mb-3">Descripción</div>
                        <div className="text-zinc-300 whitespace-pre-wrap leading-relaxed">
                            {task.description || <span className="text-zinc-500">Sin descripción.</span>}
                        </div>
                    </div>

                    {materials.length > 0 && (
                        <div className="card-elev p-6" data-testid="materials-card">
                            <div className="overline mb-3">Material</div>
                            <div className="space-y-2">
                                {materials.map((m, i) => {
                                    const df = m.driveFile?.driveFile || m.driveFile;
                                    const link = m.link?.url || df?.alternateLink;
                                    const title = df?.title || m.link?.title || m.youtubeVideo?.title || "Recurso";
                                    return (
                                        <a
                                            key={i}
                                            href={link || "#"}
                                            target="_blank"
                                            rel="noreferrer"
                                            className="flex items-center gap-3 p-3 rounded-lg border hover:border-white/20 transition-colors"
                                            style={{ borderColor: "var(--at-border)" }}
                                            data-testid={`material-${i}`}
                                        >
                                            <FilePdf size={20} className="text-zinc-400" />
                                            <span className="text-sm truncate flex-1">{title}</span>
                                            <ArrowSquareOut size={14} className="text-zinc-500" />
                                        </a>
                                    );
                                })}
                            </div>
                        </div>
                    )}
                </div>

                <div className="glass rounded-2xl p-6 h-fit sticky top-6" data-testid="ai-panel">
                    <div className="flex items-center gap-2 mb-3">
                        <div className="pill pill-accent"><Sparkle size={12} weight="fill" />AI</div>
                        <div className="overline">Sugerencia de IA</div>
                    </div>
                    <h3 className="font-display text-xl font-bold mb-3">¿Cómo resolver esta tarea?</h3>
                    <p className="text-sm text-zinc-400 mb-4">
                        La IA lee el material (PDFs incluidos) y genera un plan paso a paso.
                    </p>

                    {suggestion ? (
                        <div className="prose prose-invert max-w-none text-sm whitespace-pre-wrap leading-relaxed" data-testid="suggestion-output">
                            {suggestion}
                        </div>
                    ) : (
                        <button
                            onClick={getSuggestion}
                            disabled={loadingSuggest}
                            className="btn-primary w-full flex items-center justify-center gap-2"
                            data-testid="generate-suggestion-btn"
                        >
                            {loadingSuggest ? (
                                <><CircleNotch size={16} className="animate-spin" />Generando…</>
                            ) : (
                                <><Sparkle size={16} weight="fill" />Generar sugerencia</>
                            )}
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
}
