import React, { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { Bell, User } from "@phosphor-icons/react";
import { useAuth } from "@/contexts/AuthContext";

export default function Settings() {
    const { user } = useAuth();
    const [s, setS] = useState({ browser_notifications: true, reminder_interval_hours: 4 });
    const [saving, setSaving] = useState(false);

    useEffect(() => { api.get("/settings").then(({ data }) => setS(data)); }, []);

    const save = async () => {
        setSaving(true);
        try {
            await api.put("/settings", s);
            toast.success("Ajustes guardados");
            if (s.browser_notifications && typeof Notification !== "undefined" && Notification.permission === "default") {
                Notification.requestPermission();
            }
        } catch {
            toast.error("No se pudo guardar");
        } finally { setSaving(false); }
    };

    return (
        <div className="space-y-8 max-w-2xl" data-testid="settings-page">
            <div>
                <div className="overline mb-2">Configuración</div>
                <h1 className="font-display text-4xl font-extrabold tracking-tighter">Ajustes</h1>
            </div>

            <div className="card-elev p-6 space-y-5">
                <div className="flex items-center gap-3 mb-2">
                    <User size={20} /><h3 className="font-display font-bold text-lg">Cuenta</h3>
                </div>
                <div className="flex items-center gap-4">
                    {user?.picture && <img src={user.picture} className="w-14 h-14 rounded-full" alt="" />}
                    <div>
                        <div className="font-medium">{user?.name}</div>
                        <div className="text-sm text-zinc-500 font-mono">{user?.email}</div>
                    </div>
                </div>
            </div>

            <div className="card-elev p-6 space-y-5">
                <div className="flex items-center gap-3 mb-2">
                    <Bell size={20} /><h3 className="font-display font-bold text-lg">Recordatorios</h3>
                </div>

                <div className="flex items-center justify-between">
                    <div>
                        <Label>Notificaciones del navegador</Label>
                        <p className="text-xs text-zinc-500 mt-1">Recibe avisos periódicos con tus tareas pendientes.</p>
                    </div>
                    <Switch
                        checked={!!s.browser_notifications}
                        onCheckedChange={(v) => setS({ ...s, browser_notifications: v })}
                        data-testid="toggle-notifications"
                    />
                </div>

                <div className="flex items-center justify-between gap-4">
                    <div>
                        <Label>Intervalo (horas)</Label>
                        <p className="text-xs text-zinc-500 mt-1">Frecuencia del recordatorio mientras la app esté abierta.</p>
                    </div>
                    <Input
                        type="number" min={1} max={24}
                        value={s.reminder_interval_hours}
                        onChange={(e) => setS({ ...s, reminder_interval_hours: Number(e.target.value) || 1 })}
                        className="w-24"
                        data-testid="input-interval"
                    />
                </div>

                <button onClick={save} disabled={saving} className="btn-primary" data-testid="save-settings">
                    {saving ? "Guardando…" : "Guardar cambios"}
                </button>
            </div>
        </div>
    );
}
