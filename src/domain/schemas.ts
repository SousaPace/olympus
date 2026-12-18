/** Input contracts for administrative commands (validated on the server, never trusted from the UI). */
import { z } from "zod";

const trimmed = (max: number) => z.string().trim().max(max);
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => (v === "" ? null : v))
    .nullable()
    .optional()
    .transform((v) => v ?? null);

/** OLYMPUS administers the whole ecosystem: longer minimum than ATLAS (8). See docs/SECURITY.md. */
export const PASSWORD_MIN = 12;
export const password = z
  .string()
  .min(PASSWORD_MIN, `La contraseña debe tener al menos ${PASSWORD_MIN} caracteres.`)
  .max(200, "La contraseña es demasiado larga.");

export const username = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9._-]{3,40}$/, "Usuario: 3 a 40 caracteres, solo minúsculas, números, punto, guion y guion bajo.");

export const userProfile = z.object({
  firstName: trimmed(80).min(1, "Nombre obligatorio."),
  lastName: trimmed(120).min(1, "Apellidos obligatorios."),
  employeeNumber: optionalText(30),
  email: optionalText(200).refine((v) => v === null || /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v), "Correo no válido."),
  department: optionalText(80),
  jobTitle: optionalText(80),
});

export const createUser = userProfile.extend({
  username,
  password,
});

export const roleCode = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z][A-Z0-9_]{1,40}$/, "Código: 2 a 41 caracteres, mayúsculas, números y guion bajo; empieza con letra.");

export const roleInput = z.object({
  code: roleCode,
  name: trimmed(80).min(1, "Nombre obligatorio."),
  description: optionalText(500),
});

export const reason = z.string().trim().min(3, "Escribe el motivo (mínimo 3 caracteres).").max(500);

const httpUrl = optionalText(300).refine((v) => v === null || /^https?:\/\/\S+$/.test(v), "URL no válida (http:// o https://).");

export const applicationUpdate = z.object({
  name: trimmed(80).min(1, "Nombre obligatorio."),
  description: optionalText(500),
  baseUrl: httpUrl,
  healthUrl: httpUrl,
  healthKind: z.enum(["NONE", "JSON_STATUS", "HTTP_REACHABILITY"]),
  environment: z.enum(["development", "test", "production"]),
  notes: optionalText(1000),
});

export const rowVersion = z.coerce.number().int().positive();
