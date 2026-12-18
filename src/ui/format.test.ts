import { describe, expect, it } from "vitest";
import { fmtMoney } from "./format";

describe("fmtMoney", () => {
  it("an unknown price stays unknown, never $0", () => {
    expect(fmtMoney(null)).toBe("Desconocido");
  });
  it("formats decimal strings without float math", () => {
    expect(fmtMoney("1234.5000")).toBe("$1,234.50");
    expect(fmtMoney("0.1234")).toBe("$0.1234");
    expect(fmtMoney("10")).toBe("$10.00");
  });
});
