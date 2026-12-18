import type { z } from "zod";
import { DomainError } from "@/domain/errors";

/** zod → DomainError("INVALID_INPUT") with one message per field, shown next to each input. */
export function parse<T extends z.ZodType>(schema: T, input: unknown): z.output<T> {
  const r = schema.safeParse(input);
  if (r.success) return r.data;
  const fields: Record<string, string> = {};
  for (const issue of r.error.issues) {
    const k = issue.path.join(".") || "_";
    fields[k] ??= issue.message;
  }
  throw new DomainError("INVALID_INPUT", Object.values(fields)[0] ?? "Datos no válidos.", { fields });
}
