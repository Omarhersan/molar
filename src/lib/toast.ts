"use client";

type ToastType = 'success' | 'error' | 'info' | 'warning';

interface ToastEvent {
  message: string;
  type: ToastType;
  duration: number;
}

type ToastListener = (event: ToastEvent) => void;

const listeners = new Set<ToastListener>();

export function subscribeToasts(listener: ToastListener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function emit(message: string, type: ToastType, duration = 3000) {
  listeners.forEach(fn => fn({ message, type, duration }));
}

export const toast = {
  success: (message: string, duration?: number) => emit(message, 'success', duration),
  error: (message: string, duration?: number) => emit(message, 'error', duration),
  warning: (message: string, duration?: number) => emit(message, 'warning', duration),
  info: (message: string, duration?: number) => emit(message, 'info', duration),
};
