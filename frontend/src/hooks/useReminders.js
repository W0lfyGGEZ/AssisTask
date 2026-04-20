import { useEffect, useRef } from "react";
import { toast } from "sonner";

/**
 * Shows a periodic toast + (optionally) a browser notification with pending task count.
 */
export default function useReminders(pendingCount, intervalHours = 4, enabled = true) {
    const lastShownRef = useRef(0);

    useEffect(() => {
        if (!enabled || !pendingCount) return;
        if (typeof Notification !== "undefined" && Notification.permission === "default") {
            Notification.requestPermission().catch(() => {});
        }
    }, [enabled, pendingCount]);

    useEffect(() => {
        if (!enabled) return;
        const intervalMs = Math.max(5, intervalHours * 60) * 60 * 1000; // min 5min safety for UX
        const fire = () => {
            if (!pendingCount) return;
            const now = Date.now();
            if (now - lastShownRef.current < intervalMs) return;
            lastShownRef.current = now;
            const title = "AssisTask";
            const body = `Tienes ${pendingCount} ${pendingCount === 1 ? "tarea pendiente" : "tareas pendientes"}.`;
            toast(title, { description: body });
            try {
                if (typeof Notification !== "undefined" && Notification.permission === "granted") {
                    new Notification(title, { body });
                }
            } catch {}
        };

        // initial fire after 8s
        const initial = setTimeout(fire, 8000);
        const id = setInterval(fire, intervalMs);
        return () => { clearTimeout(initial); clearInterval(id); };
    }, [enabled, pendingCount, intervalHours]);
}
