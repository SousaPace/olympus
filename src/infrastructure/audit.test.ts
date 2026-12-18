import { describe, expect, it } from "vitest";
import { redact } from "./audit";

describe("redact", () => {
  it("never lets secrets into the audit trail", () => {
    expect(redact({ username: "a", password: "x", nested: { token_hash: "y", ok: 1 }, list: [{ newPassword: "z" }] })).toEqual({
      username: "a",
      password: "[REDACTED]",
      nested: { token_hash: "[REDACTED]", ok: 1 },
      list: [{ newPassword: "[REDACTED]" }],
    });
  });
});
