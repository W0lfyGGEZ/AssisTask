import React, { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { api } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import { CheckCircle, XCircle, CircleNotch } from "@phosphor-icons/react";

// REMINDER: DO NOT HARDCODE THE URL, OR ADD ANY FALLBACKS OR REDIRECT URLS, THIS BREAKS THE AUTH
export default function AuthCallback() {
    const [params] = useSearchParams();
    const navigate = useNavigate();
    const { login } = useAuth();
    const [status, setStatus] = useState("processing"); // processing | success | error
    const [message, setMessage] = useState("");
    const ran = useRef(false);

    useEffect(() => {
        if (ran.current) return;
        ran.current = true;

        const code = params.get("code");
        const err = params.get("error");

        if (err) {
            setStatus("error");
            setMessage(`Google denegó el acceso: ${err}`);
            return;
        }
        if (!code) {
            setStatus("error");
            setMessage("Código de autorización no recibido.");
            return;
        }

        api.post("/auth/google/callback", { code, state: params.get("state") })
            .then(({ data }) => {
                login(data.session_token, data.user);
                setStatus("success");
                setTimeout(() => navigate("/dashboard", { replace: true }), 600);
            })
            .catch((e) => {
                setStatus("error");
                setMessage(e?.response?.data?.detail || "Fallo al iniciar sesión.");
            });
    }, [params, login, navigate]);

    return (
        <div className="min-h-screen flex items-center justify-center grain" data-testid="auth-callback">
            <div className="card-elev p-10 max-w-md w-full text-center">
                {status === "processing" && (
                    <>
                        <CircleNotch size={44} className="animate-spin mx-auto mb-4 text-accent" style={{ color: "var(--at-accent)" }} />
                        <h2 className="font-display text-2xl font-bold mb-2">Conectando…</h2>
                        <p className="text-zinc-400 text-sm">Intercambiando credenciales con Google.</p>
                    </>
                )}
                {status === "success" && (
                    <>
                        <CheckCircle size={44} weight="fill" className="mx-auto mb-4" style={{ color: "var(--at-accent)" }} />
                        <h2 className="font-display text-2xl font-bold mb-2">¡Listo!</h2>
                        <p className="text-zinc-400 text-sm">Redirigiendo al dashboard…</p>
                    </>
                )}
                {status === "error" && (
                    <>
                        <XCircle size={44} weight="fill" className="mx-auto mb-4 text-red-400" />
                        <h2 className="font-display text-2xl font-bold mb-2">Error al iniciar sesión</h2>
                        <p className="text-zinc-400 text-sm mb-5">{message}</p>
                        <button className="btn-primary" onClick={() => navigate("/")} data-testid="back-to-login">
                            Volver al inicio
                        </button>
                    </>
                )}
            </div>
        </div>
    );
}
