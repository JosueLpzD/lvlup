'use client';

import { useState, useEffect, useCallback } from 'react';

// Clave en localStorage para persistir la fecha simulada entre recargas
const STORAGE_KEY = 'lvlup_simulated_date';

/**
 * Hook centralizado para "viaje en el tiempo".
 * 
 * Analogía: Imagina que este hook es un reloj mágico que toda la app consulta
 * para saber "¿qué día es hoy?". Cuando activas time-travel, el reloj mágico
 * miente y dice que es otra fecha. Así TODOS los componentes ven el mismo día falso.
 * 
 * - Sin time-travel activo → devuelve la fecha real (new Date())
 * - Con time-travel activo → devuelve la fecha simulada guardada en localStorage
 */
export function useSimulatedDate() {
    // Estado que indica si time-travel está activo
    const [isSimulating, setIsSimulating] = useState(false);
    // La fecha que la app "cree" que es hoy
    const [currentDate, setCurrentDate] = useState(new Date());

    // Al montar: revisar si hay una fecha simulada guardada en localStorage
    useEffect(() => {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved) {
            setCurrentDate(new Date(saved));
            setIsSimulating(true);
        }
    }, []);

    // Escuchar cambios de otros componentes (ej: el panel DevTools)
    useEffect(() => {
        const handleChange = () => {
            const saved = localStorage.getItem(STORAGE_KEY);
            if (saved) {
                setCurrentDate(new Date(saved));
                setIsSimulating(true);
            } else {
                setCurrentDate(new Date());
                setIsSimulating(false);
            }
        };

        window.addEventListener('simulatedDateChanged', handleChange);
        return () => window.removeEventListener('simulatedDateChanged', handleChange);
    }, []);

    // Establecer una nueva fecha simulada
    const setSimulatedDate = useCallback((date: Date) => {
        localStorage.setItem(STORAGE_KEY, date.toISOString());
        setCurrentDate(date);
        setIsSimulating(true);
        // Notificar a todos los componentes que escuchan
        window.dispatchEvent(new Event('simulatedDateChanged'));
    }, []);

    // Avanzar un día desde la fecha actual (simulada o real)
    const advanceDay = useCallback(() => {
        const next = new Date(currentDate);
        next.setDate(next.getDate() + 1);
        setSimulatedDate(next);
    }, [currentDate, setSimulatedDate]);

    // Retroceder un día
    const goBackDay = useCallback(() => {
        const prev = new Date(currentDate);
        prev.setDate(prev.getDate() - 1);
        setSimulatedDate(prev);
    }, [currentDate, setSimulatedDate]);

    // Desactivar time-travel y volver a la fecha real
    const clearSimulation = useCallback(() => {
        localStorage.removeItem(STORAGE_KEY);
        setCurrentDate(new Date());
        setIsSimulating(false);
        window.dispatchEvent(new Event('simulatedDateChanged'));
    }, []);

    // Calcular la semana ISO de la fecha actual
    // Útil para saber si ya "pasó" la semana del contrato
    const getISOWeek = useCallback((): number => {
        const date = new Date(currentDate);
        date.setHours(0, 0, 0, 0);
        // Jueves de la semana actual (ISO 8601)
        date.setDate(date.getDate() + 3 - ((date.getDay() + 6) % 7));
        const week1 = new Date(date.getFullYear(), 0, 4);
        return 1 + Math.round(((date.getTime() - week1.getTime()) / 86400000 - 3 + ((week1.getDay() + 6) % 7)) / 7);
    }, [currentDate]);

    return {
        // La fecha que toda la app debe usar como "hoy"
        currentDate,
        // ¿Está activo el viaje en el tiempo?
        isSimulating,
        // Número de semana ISO de la fecha actual
        isoWeek: getISOWeek(),
        // Nombre del día en español (ej: "Lunes", "Martes")
        dayName: currentDate.toLocaleDateString('es-ES', { weekday: 'long' }),
        // Fecha formateada corta (ej: "24 feb")
        shortDate: currentDate.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' }),
        // Acciones
        setSimulatedDate,
        advanceDay,
        goBackDay,
        clearSimulation,
    };
}
