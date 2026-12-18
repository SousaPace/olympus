import type { UserStatus } from "@/domain/authorization";
import type { Tone } from "./kit";

export const STATUS_LABELS: Record<UserStatus, string> = { ACTIVE: "Activa", SUSPENDED: "Suspendida", DISABLED: "Desactivada" };
export const statusTone: Record<UserStatus, Tone> = { ACTIVE: "success", SUSPENDED: "warning", DISABLED: "neutral" };
