import React, { useEffect, useMemo, useState } from "react";
import { api } from "@/lib/api";
import { CaretLeft, CaretRight } from "@phosphor-icons/react";

function startOfMonth(d) { return new Date(d.getFullYear(), d.getMonth(), 1); }
function endOfMonth(d) { return new Date(d.getFullYear(), d.getMonth() + 1, 0, 23, 59, 59); }
function sameDay(a, b) {
    return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

const WEEKDAYS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
const MONTHS = ["Enero","Febrero","Marzo","Abril","Mayo","Junio","Julio","Agosto","Septiembre","Octubre","Noviembre","Diciembre"];

export default function CalendarPage() {
    const [cursor, setCursor] = useState(new Date());
    const [events, setEvents] = useState([]);
    const [loading, setLoading] = useState(true);
    const [selected, setSelected] = useState(null);

    const load = async (d) => {
        setLoading(true);
        const start = startOfMonth(d); const end = endOfMonth(d);
        try {
            const { data } = await api.get("/calendar/events", {
                params: { start: start.toISOString(), end: end.toISOString() },
            });
            setEvents(data || []);
        } finally { setLoading(false); }
    };

    useEffect(() => { load(cursor); }, [cursor]);

    const grid = useMemo(() => {
        const s = startOfMonth(cursor);
        const firstDay = (s.getDay() + 6) % 7; // Monday first
        const daysInMonth = endOfMonth(cursor).getDate();
        const cells = [];
        for (let i = 0; i < firstDay; i++) cells.push(null);
        for (let d = 1; d <= daysInMonth; d++) cells.push(new Date(cursor.getFullYear(), cursor.getMonth(), d));
        while (cells.length % 7 !== 0) cells.push(null);
        return cells;
    }, [cursor]);

    const eventsByDay = useMemo(() => {
        const map = {};
        events.forEach((e) => {
            const dt = e.start ? new Date(e.start) : null;
            if (!dt) return;
            const key = dt.toDateString();
            map[key] = map[key] || [];
            map[key].push(e);
        });
        return map;
    }, [events]);

    const selectedEvents = selected ? (eventsByDay[selected.toDateString()] || []) : [];

    return (
        <div className="space-y-6" data-testid="calendar-page">
            <div className="flex items-end justify-between flex-wrap gap-4">
                <div>
                    <div className="overline mb-2">Calendario</div>
                    <h1 className="font-display text-4xl font-extrabold tracking-tighter">
                        {MONTHS[cursor.getMonth()]} <span className="text-zinc-500">{cursor.getFullYear()}</span>
                    </h1>
                </div>
                <div className="flex items-center gap-2">
                    <button className="btn-ghost" onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1))} data-testid="prev-month">
                        <CaretLeft size={18} />
                    </button>
                    <button className="btn-ghost text-sm" onClick={() => setCursor(new Date())} data-testid="today-btn">Hoy</button>
                    <button className="btn-ghost" onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1))} data-testid="next-month">
                        <CaretRight size={18} />
                    </button>
                </div>
            </div>

            <div className="grid lg:grid-cols-4 gap-6">
                <div className="lg:col-span-3 card-elev p-4">
                    <div className="grid grid-cols-7 gap-px text-xs overline mb-2">
                        {WEEKDAYS.map((w) => (
                            <div key={w} className="px-2 py-1 text-zinc-500">{w}</div>
                        ))}
                    </div>
                    <div className="grid grid-cols-7 gap-1.5">
                        {grid.map((d, i) => {
                            if (!d) return <div key={i} className="h-24 rounded-md opacity-30" />;
                            const key = d.toDateString();
                            const evs = eventsByDay[key] || [];
                            const isToday = sameDay(d, new Date());
                            const isSelected = selected && sameDay(d, selected);
                            return (
                                <button
                                    key={key}
                                    onClick={() => setSelected(d)}
                                    data-testid={`day-${d.getDate()}`}
                                    className={`h-24 p-2 rounded-md text-left border transition-all ${
                                        isSelected ? "border-white/30 bg-white/5" : "border-white/5 hover:border-white/20"
                                    }`}
                                >
                                    <div className={`text-sm font-medium font-mono ${isToday ? "text-black inline-block px-1.5 rounded bg-accent-brand" : "text-zinc-300"}`}>
                                        {d.getDate()}
                                    </div>
                                    <div className="mt-1 space-y-1">
                                        {evs.slice(0, 2).map((e, k) => (
                                            <div key={k} className="text-[10px] truncate px-1.5 py-0.5 rounded font-mono bg-white/5 text-zinc-300">
                                                {e.summary}
                                            </div>
                                        ))}
                                        {evs.length > 2 && <div className="text-[10px] text-zinc-500 font-mono">+{evs.length - 2}</div>}
                                    </div>
                                </button>
                            );
                        })}
                    </div>
                </div>

                <div className="card-elev p-5" data-testid="day-details">
                    <div className="overline mb-3">
                        {selected ? selected.toLocaleDateString("es", { weekday: "long", day: "2-digit", month: "long" }) : "Selecciona un día"}
                    </div>
                    {loading ? (
                        <div className="text-zinc-500 text-sm font-mono">Cargando…</div>
                    ) : !selected ? (
                        <div className="text-zinc-500 text-sm">Haz clic en un día para ver sus eventos.</div>
                    ) : selectedEvents.length === 0 ? (
                        <div className="text-zinc-500 text-sm">Sin eventos este día.</div>
                    ) : (
                        <div className="space-y-3">
                            {selectedEvents.map((e, i) => (
                                <div key={i} className="border-l-2 pl-3" style={{ borderColor: "var(--at-accent)" }}>
                                    <div className="text-sm font-medium">{e.summary}</div>
                                    {e.start && (
                                        <div className="text-[11px] font-mono text-zinc-500 mt-0.5">
                                            {new Date(e.start).toLocaleTimeString("es", { hour: "2-digit", minute: "2-digit" })}
                                        </div>
                                    )}
                                    {e.description && <div className="text-xs text-zinc-400 mt-1 line-clamp-3">{e.description}</div>}
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
