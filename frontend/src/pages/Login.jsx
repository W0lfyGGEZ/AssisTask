import React, { useState } from "react";
import { api } from "@/lib/api";
import { GoogleLogo, Lightning, ArrowRight } from "@phosphor-icons/react";
import { motion } from "framer-motion";

// REMINDER: DO NOT HARDCODE THE URL, OR ADD ANY FALLBACKS OR REDIRECT URLS, THIS BREAKS THE AUTH
export default function Login() {
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    const onGoogleLogin = async () => {
        setLoading(true);
        setError("");
        try {
            const { data } = await api.get("/auth/google/login-url");
            window.location.href = data.auth_url;
        } catch (e) {
            setError("No se pudo iniciar el login con Google. Intenta de nuevo.");
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen grain relative overflow-hidden" data-testid="login-page">
            {/* Background architectural image with dark overlay */}
            <div
                className="absolute inset-0 opacity-25"
                style={{
                    backgroundImage:
                        "url('https://images.unsplash.com/photo-1650104243359-479094498a71?crop=entropy&cs=srgb&fm=jpg&ixid=M3w4NjA1NzV8MHwxfHNlYXJjaHwyfHxkYXJrJTIwbW9kZXJuJTIwZ2VvbWV0cmljJTIwYXJjaGl0ZWN0dXJlJTIwYmFja2dyb3VuZHxlbnwwfHx8fDE3NzY3MTIxNzV8MA&ixlib=rb-4.1.0&q=85')",
                    backgroundSize: "cover",
                    backgroundPosition: "center",
                }}
            />
            <div className="absolute inset-0 bg-gradient-to-br from-black via-black/80 to-black/60" />

            <div className="relative z-10 min-h-screen grid lg:grid-cols-5 px-6 py-10 lg:py-0">
                {/* Left hero */}
                <div className="lg:col-span-3 flex flex-col justify-center px-4 lg:px-16">
                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.6 }}
                    >
                        <div className="flex items-center gap-2 mb-8">
                            <div className="w-9 h-9 rounded-md flex items-center justify-center bg-accent-brand">
                                <Lightning size={20} weight="fill" color="#000" />
                            </div>
                            <span className="font-display text-2xl font-extrabold">AssisTask</span>
                        </div>

                        <div className="overline mb-4">Para estudiantes · powered by IA</div>
                        <h1 className="font-display text-5xl lg:text-7xl font-extrabold leading-[0.95] tracking-tighter mb-6">
                            Tus tareas,<br />
                            <span style={{ color: "var(--at-accent)" }}>sin estrés.</span>
                        </h1>
                        <p className="text-zinc-400 max-w-xl text-lg leading-relaxed mb-10">
                            Conecta tu cuenta de Google Classroom. AssisTask lee tus clases, marca
                            deadlines en tu calendario, te recuerda lo pendiente y usa IA para darte
                            sugerencias sobre cómo resolver cada tarea.
                        </p>

                        {error && (
                            <div className="mb-4 text-sm text-red-400 pill pill-danger" data-testid="login-error">
                                {error}
                            </div>
                        )}

                        <button
                            onClick={onGoogleLogin}
                            disabled={loading}
                            data-testid="google-login-btn"
                            className="group inline-flex items-center gap-3 bg-white text-black font-semibold px-6 py-4 rounded-xl hover:bg-zinc-200 transition-all disabled:opacity-50"
                        >
                            <GoogleLogo size={22} weight="bold" />
                            <span>{loading ? "Conectando…" : "Continuar con Google"}</span>
                            <ArrowRight size={18} className="transition-transform group-hover:translate-x-1" />
                        </button>

                        <div className="mt-6 text-xs text-zinc-500 font-mono">
                            Requiere permisos de Classroom · Calendar · Tasks · Drive
                        </div>
                    </motion.div>
                </div>

                {/* Right showcase */}
                <div className="lg:col-span-2 hidden lg:flex items-center justify-center relative">
                    <motion.div
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ duration: 0.7, delay: 0.15 }}
                        className="glass rounded-2xl p-6 w-full max-w-sm"
                    >
                        <div className="overline mb-4">Próximas deadlines</div>
                        {[
                            { c: "MATH-301", t: "Ecuaciones diferenciales", d: "Mañana · 23:59", warn: true },
                            { c: "CS-221", t: "Lab 4 · Árboles binarios", d: "Viernes · 18:00" },
                            { c: "HIST-110", t: "Ensayo siglo XX", d: "Lun · 09:00" },
                        ].map((it, i) => (
                            <div key={i} className="py-3 border-b last:border-0" style={{ borderColor: "var(--at-border)" }}>
                                <div className="text-xs font-mono text-zinc-500">{it.c}</div>
                                <div className="text-sm font-medium mt-0.5">{it.t}</div>
                                <div className={`text-xs mt-1 font-mono ${it.warn ? "text-amber-400" : "text-zinc-500"}`}>
                                    {it.d}
                                </div>
                            </div>
                        ))}
                        <div className="mt-4 pill pill-accent w-fit">
                            <span className="w-1.5 h-1.5 rounded-full bg-accent-brand inline-block" />
                            3 pendientes esta semana
                        </div>
                    </motion.div>
                </div>
            </div>
        </div>
    );
}
