import React, { createContext, useContext, useEffect, useState } from "react";
import { api } from "@/lib/api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
    const [user, setUser] = useState(() => {
        try { return JSON.parse(localStorage.getItem("assistask_user") || "null"); } catch { return null; }
    });
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const token = localStorage.getItem("assistask_token");
        if (!token) { setLoading(false); return; }
        api.get("/auth/me")
            .then((r) => {
                setUser(r.data);
                localStorage.setItem("assistask_user", JSON.stringify(r.data));
            })
            .catch(() => {
                localStorage.removeItem("assistask_token");
                localStorage.removeItem("assistask_user");
                setUser(null);
            })
            .finally(() => setLoading(false));
    }, []);

    const login = (token, userData) => {
        localStorage.setItem("assistask_token", token);
        localStorage.setItem("assistask_user", JSON.stringify(userData));
        setUser(userData);
    };

    const logout = () => {
        localStorage.removeItem("assistask_token");
        localStorage.removeItem("assistask_user");
        setUser(null);
        window.location.href = "/";
    };

    return (
        <AuthContext.Provider value={{ user, login, logout, loading }}>
            {children}
        </AuthContext.Provider>
    );
}

export const useAuth = () => useContext(AuthContext);
