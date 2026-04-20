import React, { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { BookOpen, ArrowRight } from "@phosphor-icons/react";

export default function Classes() {
    const [courses, setCourses] = useState([]);
    const [counts, setCounts] = useState({});
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        (async () => {
            try {
                const [c, a] = await Promise.all([api.get("/courses"), api.get("/assignments")]);
                setCourses(c.data);
                const map = {};
                (a.data || []).forEach((x) => {
                    map[x.course_id] = map[x.course_id] || { pending: 0, total: 0 };
                    map[x.course_id].total++;
                    if (x.state === "pending") map[x.course_id].pending++;
                });
                setCounts(map);
            } finally { setLoading(false); }
        })();
    }, []);

    return (
        <div className="space-y-8" data-testid="classes-page">
            <div>
                <div className="overline mb-2">Tus clases</div>
                <h1 className="font-display text-4xl font-extrabold tracking-tighter">Clases</h1>
                <p className="text-zinc-400 mt-2">Importadas desde Google Classroom.</p>
            </div>

            {loading ? (
                <div className="text-zinc-500 font-mono">Cargando…</div>
            ) : courses.length === 0 ? (
                <div className="card-elev p-12 text-center">
                    <BookOpen size={36} className="mx-auto mb-3 text-zinc-500" />
                    <h3 className="font-display text-xl font-bold mb-2">Sin clases aún</h3>
                    <p className="text-zinc-400 text-sm">Pulsa "Sincronizar Classroom" en el dashboard para cargar tus cursos.</p>
                </div>
            ) : (
                <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
                    {courses.map((c, i) => {
                        const ct = counts[c.id] || { pending: 0, total: 0 };
                        return (
                            <motion.div
                                key={c.id}
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: i * 0.04 }}
                                className="card-elev p-6 flex flex-col"
                                data-testid={`class-card-${c.id}`}
                            >
                                <div className="overline mb-2 truncate">{c.section || "Curso"}</div>
                                <h3 className="font-display text-xl font-bold mb-3 leading-tight">{c.name}</h3>
                                <div className="flex items-center gap-2 mb-5">
                                    <span className="pill pill-accent">{ct.pending} pendientes</span>
                                    <span className="pill">{ct.total} totales</span>
                                </div>
                                <Link
                                    to={`/tasks?course=${c.id}`}
                                    className="btn-ghost mt-auto inline-flex items-center gap-1 w-fit text-sm"
                                    data-testid={`class-link-${c.id}`}
                                >
                                    Ver tareas <ArrowRight size={14} />
                                </Link>
                            </motion.div>
                        );
                    })}
                </div>
            )}
        </div>
    );
}
