"use client";

import { useState, useRef, useCallback, useEffect } from "react";

export interface PatientResult {
  id: string;
  nombre: string;
  apellidos: string;
  expediente?: string;
  telefono_principal?: string;
}

export function usePatientSearch(debounceMs = 300, minChars = 2, limit = 5) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<PatientResult[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout>>(undefined);

  const search = useCallback(
    async (term: string) => {
      if (term.length < minChars) {
        setResults([]);
        setIsOpen(false);
        return;
      }
      setLoading(true);
      try {
        const res = await fetch(
          `/api/pacientes?search=${encodeURIComponent(term)}&limit=${limit}`
        );
        if (res.ok) {
          const json = await res.json();
          setResults(json.data || []);
          setIsOpen(true);
        }
      } catch {
        setResults([]);
      } finally {
        setLoading(false);
      }
    },
    [minChars, limit]
  );

  const onChange = useCallback(
    (value: string) => {
      setQuery(value);
      clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => search(value), debounceMs);
    },
    [search, debounceMs]
  );

  const clear = useCallback(() => {
    setQuery("");
    setResults([]);
    setIsOpen(false);
  }, []);

  const close = useCallback(() => setIsOpen(false), []);

  useEffect(() => {
    return () => clearTimeout(timerRef.current);
  }, []);

  return { query, results, isOpen, loading, onChange, clear, close, setQuery };
}
