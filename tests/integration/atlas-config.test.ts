import { createServer, type IncomingMessage, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runAtlasCommand } from "@/application/atlas-config";
import { createRole, setRolePermissions } from "@/application/roles";
import { setApplications, setRoles } from "@/application/users";
import { q } from "@/infrastructure/db";
import { actorFor, appId, newUser, rowVersion, seedSuperadmin, uniq } from "./helpers";

/** Fake ATLAS implementing the OLY-019 contract, recording what it received. */
let server: Server;
let received: { url: string; auth: string | undefined; actor: string | undefined; body: Record<string, unknown> }[] = [];
let respond: (body: Record<string, unknown>) => { status: number; json: unknown } | "hang" = () => ({ status: 200, json: { ok: true, data: { reasonId: "r-1" } } });

const read = (req: IncomingMessage) => new Promise<string>((res) => { let s = ""; req.on("data", (c) => (s += c)); req.on("end", () => res(s)); });

beforeAll(async () => {
  process.env.ATLAS_ADMIN_TOKEN = "test-token";
  server = createServer(async (req, res) => {
    const body = JSON.parse(await read(req)) as Record<string, unknown>;
    received.push({ url: req.url ?? "", auth: req.headers.authorization, actor: req.headers["x-olympus-actor"] as string | undefined, body });
    const r = respond(body);
    if (r === "hang") return; // never answers → client timeout
    res.writeHead(r.status, { "content-type": "application/json" }).end(JSON.stringify(r.json));
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  const port = (server.address() as AddressInfo).port;
  await q("UPDATE application SET base_url = $1 WHERE code = 'atlas'", [`http://127.0.0.1:${port}`]);
});
afterAll(() => new Promise<void>((r) => server.close(() => r())));

async function linkedAdmin() {
  const sa = await actorFor(await seedSuperadmin());
  const user = await newUser(sa, "cfg.");
  const role = await createRole(sa, { code: uniq("ATLAS_CFG_").toUpperCase(), name: "Config ATLAS" });
  await setRolePermissions(sa, role.id, ["atlas.config.manage"], "rol de configuración", await rowVersion("role", role.id));
  await setRoles(sa, user, [role.id], "asignación de prueba");
  await setApplications(sa, user, [await appId("atlas")], "acceso de prueba");
  const atlasId = crypto.randomUUID();
  await q("INSERT INTO external_identity (user_id, application_id, external_id, external_username) VALUES ($1, $2, $3, 'cfg')", [user, await appId("atlas"), atlasId]);
  return { actor: await actorFor(user), atlasId, sa, user };
}
const codeOf = (p: Promise<unknown>) => p.then(() => "OK", (e: { code?: string }) => e.code);

describe("ATLAS configuration relay", () => {
  it("relays through ATLAS with token, linked actor and a clientActionId, and audits it", async () => {
    received = [];
    respond = () => ({ status: 200, json: { ok: true, data: { reasonId: "r-1" } } });
    const { actor, atlasId } = await linkedAdmin();
    const cid = crypto.randomUUID();
    const data = await runAtlasCommand(actor, "createReason", { clientActionId: cid, category: "HOLD", code: "DIM", label: "Dimensional" });
    expect(data).toEqual({ reasonId: "r-1" });
    expect(received[0]).toMatchObject({ url: "/api/v1/admin/config/createReason", auth: "Bearer test-token", actor: atlasId });
    expect(received[0].body).toMatchObject({ input: { clientActionId: cid, code: "DIM" }, olympus: { userId: actor.userId, username: actor.username } });
    const [ev] = await q<{ action: string; result: string; application: string }>(
      "SELECT action, result, application FROM audit_event WHERE actor_user_id = $1 ORDER BY chain_seq DESC LIMIT 1",
      [actor.userId],
    );
    expect(ev).toEqual({ action: "ATLAS_createReason", result: "SUCCESS", application: "atlas" });
  });

  it("needs atlas.config.manage in OLYMPUS and a linked ATLAS account", async () => {
    const { sa, user } = await linkedAdmin();
    const plain = await actorFor(await newUser(sa, "nocfg."));
    expect(await codeOf(runAtlasCommand(plain, "createReason", { category: "HOLD", code: "X", label: "x" }))).toBe("FORBIDDEN");
    await q("DELETE FROM external_identity WHERE user_id = $1", [user]);
    expect(await codeOf(runAtlasCommand(await actorFor(user), "createReason", { category: "HOLD", code: "X", label: "xx" }))).toBe("FORBIDDEN");
  });

  it("refuses commands outside the whitelist", async () => {
    const { actor } = await linkedAdmin();
    expect(await codeOf(runAtlasCommand(actor, "borrarTodo", {}))).toBe("NOT_FOUND");
    expect(await codeOf(runAtlasCommand(actor, "toString", {}))).toBe("NOT_FOUND");
  });

  it("relays an ATLAS password reset but never stores the password in OLYMPUS's audit", async () => {
    respond = () => ({ status: 200, json: { ok: true, data: { sessionsRevoked: 0 } } });
    const { actor } = await linkedAdmin();
    await runAtlasCommand(actor, "resetUserPassword", { userId: crypto.randomUUID(), password: "secreta-de-prueba-123" });
    expect((received.at(-1)!.body.input as { password: string }).password).toBe("secreta-de-prueba-123");
    const [ev] = await q<{ txt: string }>("SELECT (after::text || coalesce(metadata::text,'')) AS txt FROM audit_event WHERE actor_user_id = $1 ORDER BY chain_seq DESC LIMIT 1", [actor.userId]);
    expect(ev.txt).not.toContain("secreta-de-prueba-123");
    expect(ev.txt).toContain("[REDACTED]");
  });

  it("passes ATLAS business errors through and audits them as failed", async () => {
    respond = () => ({ status: 400, json: { ok: false, error: { code: "INVALID_INPUT", message: "Ya existe el código DIM en esa categoría." } } });
    const { actor } = await linkedAdmin();
    await expect(runAtlasCommand(actor, "createReason", { category: "HOLD", code: "DIM", label: "Dimensional" })).rejects.toMatchObject({
      code: "INVALID_INPUT",
      message: "ATLAS: Ya existe el código DIM en esa categoría.",
    });
    const [ev] = await q<{ result: string }>("SELECT result FROM audit_event WHERE actor_user_id = $1 ORDER BY chain_seq DESC LIMIT 1", [actor.userId]);
    expect(ev.result).toBe("FAILED");
  });

  it("a rejected service token is reported, not shown as success", async () => {
    respond = () => ({ status: 401, json: { ok: false, error: { code: "UNAUTHENTICATED", message: "x" } } });
    const { actor } = await linkedAdmin();
    await expect(runAtlasCommand(actor, "createReason", { category: "HOLD", code: "A", label: "aa" })).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("no answer from ATLAS = unconfirmed (retry-safe), never success", async () => {
    respond = () => "hang";
    const { actor } = await linkedAdmin();
    const { postAtlasCommand } = await import("@/infrastructure/atlas-admin");
    const port = (server.address() as AddressInfo).port;
    const r = await postAtlasCommand(`http://127.0.0.1:${port}`, "createReason", "x", { input: {}, olympus: { userId: actor.userId, username: actor.username, requestId: "t" } }, 300);
    expect(r).toEqual({ delivered: false, reason: "ATLAS no respondió en 0.3 s." });
    respond = () => ({ status: 200, json: { ok: true, data: null } });
  });
});
