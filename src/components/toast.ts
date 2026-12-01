import { createContext, useContext } from "react";

export type ToastKind = "error" | "success";

export type Toast = {
    id: number;
    kind: ToastKind;
    /** Short headline, e.g. "CAN'T PLAY THIS MOVIE" */
    title: string;
    /** One plain sentence saying what to do next */
    message: string;
};

export type ToastApi = {
    /** Show an error toast. It disappears by itself after a few seconds. */
    error: (title: string, message: string) => void;
    /** Show a success toast (something worked). It disappears by itself after a few seconds. */
    success: (title: string, message: string) => void;
};

export const ToastContext = createContext<ToastApi | null>(null);

export function useToast(): ToastApi {
    const api = useContext(ToastContext);
    if (!api) throw new Error("useToast must be used inside <ToastProvider>");
    return api;
}
