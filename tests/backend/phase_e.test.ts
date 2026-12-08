import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync } from "node:fs";
import { createServer, type Server } from "node:http";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const testDirectory = resolve(root, "tests/backend/.tmp-phase-e");
const databasePath = resolve(testDirectory, "phase-e.db");
mkdirSync(testDirectory, { recursive: true });
rmSync(databasePath, { force: true });
rmSync(`${databasePath}-journal`, { force: true });
process.env.NODE_ENV = "test";
process.env.DATABASE_URL = `file:${databasePath.replaceAll("\\", "/")}`;
process.env.APP_ORIGIN = "http://localhost:5173";
process.env.UPLOAD_DIR = resolve(testDirectory, "uploads");

execFileSync(process.execPath, [resolve(root, "node_modules/prisma/build/index.js"), "migrate", "deploy", "--schema", resolve(root, "prisma/schema.prisma")], {
  cwd: root,
  env: process.env,
  stdio: "inherit",
});

const { createApp } = await import("../../server/src/app.js");
const { prisma } = await import("../../server/src/db.js");
const { getConfig } = await import("../../server/src/config.js");
const { setCsrfCookie, setSessionCookie } = await import("../../server/src/services/cookies.js");

let server: Server;
let baseUrl: string;

class TestClient {
  private cookies = new Map<string, string>();

  private cookieHeader() {
    return [...this.cookies.entries()].map(([name, value]) => `${name}=${value}`).join("; ");
  }

  async request(path: string, init: RequestInit = {}) {
    const method = (init.method ?? "GET").toUpperCase();
    if (!["GET", "HEAD"].includes(method) && !this.cookies.has("eventflow_csrf")) await this.request("/api/csrf");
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
    return response;
  }

  async json(path: string, init: RequestInit = {}) {
    const response = await this.request(path, init);
    const text = await response.text();
    return { response, body: text ? JSON.parse(text) as Record<string, any> : {} };
  }
}

async function listen(): Promise<void> {
  server = createServer(createApp());
  await new Promise<void>((resolveReady) => server.listen(0, "127.0.0.1", resolveReady));
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  baseUrl = `http://127.0.0.1:${address.port}`;
}

async function close(): Promise<void> {
  await new Promise<void>((resolveClosed, reject) => server.close((error) => error ? reject(error) : resolveClosed()));
}

async function register(client: TestClient, email: string) {
  const result = await client.json("/api/auth/register", { method: "POST", body: JSON.stringify({ email, password: "correct horse battery" }) });
  assert.equal(result.response.status, 201, JSON.stringify(result.body));
  return result.body.user as { id: string };
}

function eventInput(title: string, capacity = 2) {
  const start = new Date(Date.now() + 2 * 60 * 60 * 1000);
  return {
    title,
    description: "A complete security test event.",
    category: "security",
    event_type: "online",
    start_at: start.toISOString(),
    end_at: new Date(start.getTime() + 60 * 60 * 1000).toISOString(),
    timezone: "UTC",
    meeting_url: "https://example.test/security",
    capacity,
    registration_fee_minor: 0,
    currency: "INR",
    visibility: "public",
  };
}

before(listen);
after(async () => {
  await close();
  await prisma.$disconnect();
  rmSync(testDirectory, { recursive: true, force: true });
});

describe("EVENTFLOW Phase E security and readiness", () => {
  it("uses the documented schema-relative SQLite path by default", () => {
    const original = { NODE_ENV: process.env.NODE_ENV, DATABASE_URL: process.env.DATABASE_URL };
    process.env.NODE_ENV = "development";
    delete process.env.DATABASE_URL;
    assert.equal(getConfig().databaseUrl, "file:./dev.db");
    process.env.NODE_ENV = original.NODE_ENV;
    process.env.DATABASE_URL = original.DATABASE_URL;
  });

  it("requires explicit secure production configuration and sets secure cookie flags", async () => {
    const original = { NODE_ENV: process.env.NODE_ENV, DATABASE_URL: process.env.DATABASE_URL, APP_ORIGIN: process.env.APP_ORIGIN };
    process.env.NODE_ENV = "production";
    process.env.DATABASE_URL = "file:./production.db";
    process.env.APP_ORIGIN = "http://app.example.test";
    assert.throws(() => getConfig(), /HTTPS in production/);
    delete process.env.DATABASE_URL;
    process.env.APP_ORIGIN = "https://app.example.test";
    assert.throws(() => getConfig(), /DATABASE_URL must be set explicitly/);

    process.env.DATABASE_URL = "file:./production.db";
    const cookies: Array<{ name: string; options: Record<string, unknown> }> = [];
    const response = { cookie(name: string, _value: string, options: Record<string, unknown>) { cookies.push({ name, options }); } } as any;
    setSessionCookie(response, "session-token", new Date(Date.now() + 60_000));
    setCsrfCookie(response, "csrf-token");
    assert.equal(cookies.find((cookie) => cookie.name === "eventflow_session")?.options.httpOnly, true);
    assert.equal(cookies.find((cookie) => cookie.name === "eventflow_session")?.options.secure, true);
    assert.equal(cookies.find((cookie) => cookie.name === "eventflow_csrf")?.options.httpOnly, false);
    assert.equal(cookies.find((cookie) => cookie.name === "eventflow_csrf")?.options.secure, true);
    process.env.NODE_ENV = original.NODE_ENV;
    process.env.DATABASE_URL = original.DATABASE_URL;
    process.env.APP_ORIGIN = original.APP_ORIGIN;
  });

  it("returns a database-backed health result and safe malformed-input errors", async () => {
    const health = await new TestClient().json("/api/health");
    assert.equal(health.response.status, 200);
    assert.deepEqual(health.body, { status: "ok", service: "eventflow-api", database: "ok" });

    const malformed = await new TestClient().request("/api/events", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{not-json",
    });
    assert.equal(malformed.status, 400);
    const malformedBody = await malformed.json() as Record<string, any>;
    assert.equal(malformedBody.error.code, "INVALID_JSON");
    assert.equal("stack" in malformedBody, false);

    const invalidId = await new TestClient().json("/api/events/not-a-uuid");
    assert.equal(invalidId.response.status, 400);
    assert.equal(invalidId.body.error.code, "VALIDATION_ERROR");
  });

  it("authenticates image uploads, validates image bytes, and serves persisted covers", async () => {
    const owner = new TestClient();
    await register(owner, "phase-e-cover-owner@example.test");
    const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/iS8AAAAASUVORK5CYII=", "base64");
    const uploaded = await owner.json("/api/uploads/event-cover", {
      method: "POST",
      headers: { "content-type": "image/png" },
      body: png,
    });
    assert.equal(uploaded.response.status, 201, JSON.stringify(uploaded.body));
    assert.match(uploaded.body.cover_image_url, /^\/uploads\/event-covers\/[0-9a-f-]+\.png$/i);

    const servedImage = await owner.request(uploaded.body.cover_image_url);
    assert.equal(servedImage.status, 200);
    assert.match(servedImage.headers.get("content-type") ?? "", /image\/png/);
    assert.deepEqual(Buffer.from(await servedImage.arrayBuffer()), png);

    const event = await owner.json("/api/events", {
      method: "POST",
      body: JSON.stringify({ ...eventInput("Uploaded cover event"), cover_image_url: uploaded.body.cover_image_url }),
    });
    assert.equal(event.response.status, 201, JSON.stringify(event.body));
    assert.equal(event.body.event.cover_image_url, uploaded.body.cover_image_url);

    const invalidImage = await owner.json("/api/uploads/event-cover", {
      method: "POST",
      headers: { "content-type": "image/png" },
      body: Buffer.from("not an image"),
    });
    assert.equal(invalidImage.response.status, 400);
    const oversizedImage = await owner.request("/api/uploads/event-cover", {
      method: "POST",
      headers: { "content-type": "image/png" },
      body: Buffer.alloc(5 * 1024 * 1024 + 1),
    });
    assert.equal(oversizedImage.status, 413);
    assert.equal((await new TestClient().request("/api/uploads/event-cover", {
      method: "POST",
      headers: { "content-type": "image/png" },
      body: png,
    })).status, 401);
  });

  it("accepts valid IANA timezone aliases when publishing events", async () => {
    const owner = new TestClient();
    await register(owner, "phase-e-timezone-owner@example.test");
    const event = await owner.json("/api/events", {
      method: "POST",
      body: JSON.stringify({ ...eventInput("Kolkata timezone event"), timezone: "Asia/Kolkata" }),
    });
    assert.equal(event.response.status, 201, JSON.stringify(event.body));

    const published = await owner.json(`/api/events/${event.body.event.id}/publish`, { method: "POST" });
    assert.equal(published.response.status, 200, JSON.stringify(published.body));
    assert.equal(published.body.event.timezone, "Asia/Kolkata");
  });

  it("enforces the login rate limit without exposing validation internals", async () => {
    const client = new TestClient();
    for (let attempt = 0; attempt < 10; attempt += 1) {
      const response = await client.request("/api/auth/login", { method: "POST", body: JSON.stringify({}) });
      assert.notEqual(response.status, 429);
    }
    const limited = await client.json("/api/auth/login", { method: "POST", body: JSON.stringify({}) });
    assert.equal(limited.response.status, 429);
    assert.equal(limited.body.error.code, "RATE_LIMITED");
  });

  it("rejects expired sessions and persists a session across an API restart", async () => {
    const client = new TestClient();
    const user = await register(client, "phase-e-session@example.test");
    const event = await client.json("/api/events", { method: "POST", body: JSON.stringify(eventInput("Restart persistence")) });
    const eventId = event.body.event.id as string;

    await close();
    await listen();
    const persisted = await client.json(`/api/events/${eventId}/manage`);
    assert.equal(persisted.response.status, 200);

    await prisma.session.updateMany({ where: { userId: user.id }, data: { expiresAt: new Date(Date.now() - 1_000) } });
    const expired = await client.json("/api/profile");
    assert.equal(expired.response.status, 401);
  });

  it("isolates organizer events, registrations, attendance, analytics, and exports", async () => {
    const organizerA = new TestClient();
    const organizerB = new TestClient();
    const attendeeA = new TestClient();
    const attendeeB = new TestClient();
    await register(organizerA, "phase-e-owner-a@example.test");
    await register(organizerB, "phase-e-owner-b@example.test");
    await register(attendeeA, "phase-e-attendee-a@example.test");
    await register(attendeeB, "phase-e-attendee-b@example.test");

    const created = await organizerA.json("/api/events", { method: "POST", body: JSON.stringify(eventInput("Owner A event", 2)) });
    const eventId = created.body.event.id as string;
    assert.equal((await organizerA.json(`/api/events/${eventId}/publish`, { method: "POST" })).response.status, 200);
    const registration = await attendeeA.json(`/api/events/${eventId}/registrations`, { method: "POST", body: "{}" });
    const registrationId = registration.body.registration.id as string;
    assert.equal((await organizerA.json(`/api/events/${eventId}/attendance/${registrationId}`, { method: "POST", body: "{}" })).response.status, 201);

    const forbiddenStatuses = [
      (await organizerB.json(`/api/events/${eventId}/manage`)).response.status,
      (await organizerB.json(`/api/events/${eventId}`, { method: "PATCH", body: JSON.stringify({ title: "Hijack" }) })).response.status,
      (await organizerB.json(`/api/events/${eventId}/registrations`)).response.status,
      (await organizerB.json(`/api/events/${eventId}/attendance/${registrationId}`, { method: "DELETE" })).response.status,
      (await organizerB.request(`/api/exports/registrations.csv?event_id=${eventId}`)).status,
    ];
    assert.deepEqual(forbiddenStatuses, [403, 403, 403, 403, 403]);

    const otherAttendeeCancel = await attendeeB.json(`/api/events/${eventId}/registrations/me`, { method: "DELETE" });
    assert.equal(otherAttendeeCancel.response.status, 404);
    const organizerMetrics = await organizerB.json("/api/dashboard/metrics");
    assert.equal(organizerMetrics.response.status, 200);
    assert.equal(organizerMetrics.body.metrics.total_events, 0);
    const organizerAnalytics = await organizerB.json("/api/dashboard/analytics");
    assert.equal(organizerAnalytics.response.status, 200);
    assert.equal(organizerAnalytics.body.summary.current.total_events, 0);
  });
});
