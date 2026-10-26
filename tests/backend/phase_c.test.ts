import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync } from "node:fs";
import { createServer, type Server } from "node:http";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const testDirectory = resolve(root, "tests/backend/.tmp-phase-c");
const databasePath = resolve(testDirectory, "phase-c.db");
mkdirSync(testDirectory, { recursive: true });
rmSync(databasePath, { force: true });
rmSync(`${databasePath}-journal`, { force: true });
process.env.NODE_ENV = "test";
process.env.DATABASE_URL = `file:${databasePath.replaceAll("\\", "/")}`;

execFileSync(process.execPath, [resolve(root, "node_modules/prisma/build/index.js"), "migrate", "deploy", "--schema", resolve(root, "prisma/schema.prisma")], {
  cwd: root,
  env: process.env,
  stdio: "inherit",
});

const { createApp } = await import("../../server/src/app.js");
const { prisma } = await import("../../server/src/db.js");

let server: Server;
let baseUrl: string;

class TestClient {
  private cookies = new Map<string, string>();

  private cookieHeader() {
    return [...this.cookies.entries()].map(([name, value]) => `${name}=${value}`).join("; ");
  }

  async json(path: string, init: RequestInit = {}) {
    const method = (init.method ?? "GET").toUpperCase();
    if (!["GET", "HEAD"].includes(method) && !this.cookies.has("eventflow_csrf")) await this.json("/api/csrf");
    const headers = new Headers(init.headers);
    if (this.cookies.size > 0) headers.set("cookie", this.cookieHeader());
    if (init.body && !headers.has("content-type")) headers.set("content-type", "application/json");
    if (!["GET", "HEAD"].includes(method) && this.cookies.has("eventflow_csrf")) headers.set("x-csrf-token", this.cookies.get("eventflow_csrf")!);
    const response = await fetch(`${baseUrl}${path}`, { ...init, headers });
    for (const rawCookie of response.headers.getSetCookie()) {
      const [pair] = rawCookie.split(";");
      const separator = pair.indexOf("=");
      if (separator < 0) continue;
      const name = pair.slice(0, separator);
      const value = pair.slice(separator + 1);
      if (value) this.cookies.set(name, value);
      else this.cookies.delete(name);
    }
    const bodyText = await response.text();
    return { response, body: bodyText ? JSON.parse(bodyText) as Record<string, any> : {} };
  }
}

async function register(client: TestClient, email: string) {
  const result = await client.json("/api/auth/register", { method: "POST", body: JSON.stringify({ email, password: "correct horse battery" }) });
  assert.equal(result.response.status, 201);
  return result.body.user as { id: string };
}

function fullEvent(title: string, capacity = 1) {
  const start = new Date(Date.now() + 2 * 60 * 60 * 1000);
  const end = new Date(start.getTime() + 60 * 60 * 1000);
  return {
    title,
    description: "A complete event description for publishing.",
    category: "technology",
    event_type: "online",
    start_at: start.toISOString(),
    end_at: end.toISOString(),
    timezone: "UTC",
    meeting_url: "https://example.test/meeting",
    capacity,
    registration_fee_minor: 0,
    currency: "INR",
    visibility: "public",
  };
}

before(async () => {
  server = createServer(createApp());
  await new Promise<void>((resolveReady) => server.listen(0, "127.0.0.1", resolveReady));
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  baseUrl = `http://127.0.0.1:${address.port}`;
});

after(async () => {
  await new Promise<void>((resolveClosed, reject) => server.close((error) => error ? reject(error) : resolveClosed()));
  await prisma.$disconnect();
  rmSync(testDirectory, { recursive: true, force: true });
});

describe("EVENTFLOW Phase C backend", () => {
  it("keeps drafts/private events out of public discovery, validates publishing, and enforces ownership", async () => {
    const owner = new TestClient();
    const other = new TestClient();
    await register(owner, "phase-c-owner@example.test");
    await register(other, "phase-c-other@example.test");

    const draft = await owner.json("/api/events", { method: "POST", body: JSON.stringify({ title: "Draft only" }) });
    assert.equal(draft.response.status, 201);
    const draftId = draft.body.event.id as string;
    assert.equal((await owner.json(`/api/events/${draftId}`)).response.status, 404);
    assert.equal((await owner.json(`/api/events/${draftId}/manage`)).response.status, 200);
    assert.equal((await other.json(`/api/events/${draftId}/manage`)).response.status, 403);
    assert.equal((await owner.json(`/api/events/${draftId}/publish`, { method: "POST" })).response.status, 400);

    const privateDraft = await owner.json("/api/events", { method: "POST", body: JSON.stringify({ ...fullEvent("Private event"), visibility: "private" }) });
    assert.equal(privateDraft.response.status, 201);
    assert.equal((await owner.json(`/api/events/${privateDraft.body.event.id}/publish`, { method: "POST" })).response.status, 200);
    const discovery = await owner.json("/api/events");
    assert.equal(discovery.response.status, 200, JSON.stringify(discovery.body));
    assert.equal(discovery.body.events.some((event: { id: string }) => event.id === privateDraft.body.event.id), false);
    assert.equal((await owner.json(`/api/events/${privateDraft.body.event.id}`)).response.status, 404);
  });

  it("publishes, discovers, registers, releases capacity on cancel, and reactivates", async () => {
    const owner = new TestClient();
    const first = new TestClient();
    const second = new TestClient();
    await register(owner, "phase-c-flow-owner@example.test");
    await register(first, "phase-c-flow-first@example.test");
    await register(second, "phase-c-flow-second@example.test");

    const created = await owner.json("/api/events", { method: "POST", body: JSON.stringify(fullEvent("Capacity event")) });
    assert.equal(created.response.status, 201);
    const id = created.body.event.id as string;
    assert.equal((await owner.json(`/api/events/${id}/publish`, { method: "POST" })).response.status, 200);
    assert.equal((await owner.json(`/api/events/${id}`, { method: "PATCH", body: JSON.stringify({ short_description: "Updated summary" }) })).response.status, 200);
    assert.equal((await owner.json(`/api/events/${id}/unpublish`, { method: "POST" })).response.status, 200);
    assert.equal((await first.json(`/api/events/${id}`)).response.status, 404);
    assert.equal((await owner.json(`/api/events/${id}/publish`, { method: "POST" })).response.status, 200);
    const publicDetail = await first.json(`/api/events/${id}`);
    assert.equal(publicDetail.response.status, 200);
    assert.equal(publicDetail.body.event.is_registration_open, true);
    assert.equal(publicDetail.body.event.remaining_capacity, 1);

    const registration = await first.json(`/api/events/${id}/registrations`, { method: "POST", body: "{}" });
    assert.equal(registration.response.status, 201);
    assert.equal((await first.json(`/api/events/${id}/registrations`, { method: "POST", body: "{}" })).response.status, 409);
    const full = await second.json(`/api/events/${id}/registrations`, { method: "POST", body: "{}" });
    assert.equal(full.response.status, 409, JSON.stringify(full.body));
    assert.equal((await first.json(`/api/events/${id}/registrations/me`)).response.status, 200);

    assert.equal((await first.json(`/api/events/${id}/registrations/me`, { method: "DELETE" })).response.status, 200);
    const secondRegistration = await second.json(`/api/events/${id}/registrations`, { method: "POST", body: "{}" });
    assert.equal(secondRegistration.response.status, 201);
    assert.equal((await second.json(`/api/events/${id}/registrations/me`, { method: "DELETE" })).response.status, 200);
    assert.equal((await first.json(`/api/events/${id}/registrations`, { method: "POST", body: "{}" })).response.status, 200);

    const organizerList = await owner.json(`/api/events/${id}/registrations`);
    assert.equal(organizerList.response.status, 200);
    assert.equal(organizerList.body.registrations.length, 2);
    assert.equal((await first.json(`/api/events/${id}/registrations`)).response.status, 403);

    const attendance = await owner.json(`/api/events/${id}/attendance/${registration.body.registration.id}`, { method: "POST", body: "{}" });
    assert.equal(attendance.response.status, 201);
    assert.equal((await first.json(`/api/events/${id}/attendance/${registration.body.registration.id}`, { method: "POST", body: "{}" })).response.status, 403);
    assert.equal((await owner.json(`/api/events/${id}/attendance/${registration.body.registration.id}`, { method: "DELETE" })).response.status, 204);

    const metrics = await owner.json("/api/dashboard/metrics");
    assert.equal(metrics.response.status, 200);
    assert.equal(metrics.body.metrics.active_registrations, 1);
    assert.equal(metrics.body.metrics.trends.registrations, null);
    const activity = await owner.json("/api/activity?page_size=100");
    assert.equal(activity.response.status, 200);
    assert.ok(activity.body.activity.some((entry: { action_type: string }) => entry.action_type === "event.published"));
  });

  it("deletes only empty drafts and never treats cancellation as deletion", async () => {
    const owner = new TestClient();
    await register(owner, "phase-c-delete-owner@example.test");
    const draft = await owner.json("/api/events", { method: "POST", body: JSON.stringify({ title: "Safe draft" }) });
    assert.equal((await owner.json(`/api/events/${draft.body.event.id}`, { method: "DELETE" })).response.status, 204);

    const event = await owner.json("/api/events", { method: "POST", body: JSON.stringify(fullEvent("Not deletable after publish")) });
    const id = event.body.event.id as string;
    await owner.json(`/api/events/${id}/publish`, { method: "POST" });
    assert.equal((await owner.json(`/api/events/${id}`, { method: "DELETE" })).response.status, 409);
    assert.equal((await owner.json(`/api/events/${id}/cancel`, { method: "POST" })).response.status, 200);
    assert.equal((await owner.json(`/api/events/${id}`, { method: "DELETE" })).response.status, 409);
    assert.equal((await owner.json(`/api/events/${id}`)).response.status, 404);
  });

  it("serializes concurrent registrations through the database capacity guard", async () => {
    const owner = new TestClient();
    const first = new TestClient();
    const second = new TestClient();
    await register(owner, "phase-c-concurrent-owner@example.test");
    await register(first, "phase-c-concurrent-first@example.test");
    await register(second, "phase-c-concurrent-second@example.test");

    const created = await owner.json("/api/events", { method: "POST", body: JSON.stringify(fullEvent("Concurrent capacity event", 1)) });
    assert.equal(created.response.status, 201);
    const eventId = created.body.event.id as string;
    assert.equal((await owner.json(`/api/events/${eventId}/publish`, { method: "POST" })).response.status, 200);

    const results = await Promise.all([
      first.json(`/api/events/${eventId}/registrations`, { method: "POST", body: "{}" }),
      second.json(`/api/events/${eventId}/registrations`, { method: "POST", body: "{}" }),
    ]);
    assert.deepEqual(results.map((result) => result.response.status).sort((a, b) => a - b), [201, 409]);
    assert.equal(await prisma.registration.count({ where: { eventId, status: "registered" } }), 1);
  });
});
