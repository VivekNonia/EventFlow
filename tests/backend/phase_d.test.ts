import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync } from "node:fs";
import { createServer, type Server } from "node:http";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const testDirectory = resolve(root, "tests/backend/.tmp-phase-d");
const databasePath = resolve(testDirectory, "phase-d.db");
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
    const bodyText = await response.text();
    return { response, body: bodyText ? JSON.parse(bodyText) as Record<string, any> : {} };
  }
}

async function register(client: TestClient, email: string) {
  const result = await client.json("/api/auth/register", { method: "POST", body: JSON.stringify({ email, password: "correct horse battery" }) });
  assert.equal(result.response.status, 201, JSON.stringify(result.body));
  return result.body.user as { id: string };
}

function eventInput(title: string, start = new Date(Date.now() + 2 * 60 * 60 * 1000), fee = 0) {
  return {
    title,
    description: "A complete event description for Phase D.",
    category: "technology",
    event_type: "online",
    start_at: start.toISOString(),
    end_at: new Date(start.getTime() + 60 * 60 * 1000).toISOString(),
    timezone: "UTC",
    meeting_url: "https://example.test/phase-d",
    capacity: 3,
    registration_fee_minor: fee,
    currency: "INR",
    visibility: "public",
  };
}

before(async () => {
  server = createServer(createApp());
  await new Promise<void>((ready) => server.listen(0, "127.0.0.1", ready));
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  baseUrl = `http://127.0.0.1:${address.port}`;
});

after(async () => {
  await new Promise<void>((resolveClosed, reject) => server.close((error) => error ? reject(error) : resolveClosed()));
  await prisma.$disconnect();
  rmSync(testDirectory, { recursive: true, force: true });
});

describe("EVENTFLOW Phase D backend", () => {
  it("persists free and paid fees and validates money fields", async () => {
    const owner = new TestClient();
    await register(owner, "phase-d-fees@example.test");
    const free = await owner.json("/api/events", { method: "POST", body: JSON.stringify(eventInput("Free event")) });
    assert.equal(free.response.status, 201);
    assert.equal(free.body.event.registration_fee_minor, 0);
    const paid = await owner.json("/api/events", { method: "POST", body: JSON.stringify(eventInput("Paid event", undefined, 1250)) });
    assert.equal(paid.response.status, 201);
    assert.equal(paid.body.event.registration_fee_minor, 1250);
    assert.equal(paid.body.event.currency, "INR");
    const invalid = await owner.json("/api/events", { method: "POST", body: JSON.stringify(eventInput("Bad fee", undefined, -1)) });
    assert.equal(invalid.response.status, 400);
    const badCurrency = await owner.json("/api/events", { method: "POST", body: JSON.stringify({ ...eventInput("Bad currency"), currency: "US" }) });
    assert.equal(badCurrency.response.status, 400);
    const unsupportedCurrency = await owner.json("/api/events", { method: "POST", body: JSON.stringify({ ...eventInput("Unsupported currency"), currency: "ZZZ" }) });
    assert.equal(unsupportedCurrency.response.status, 400);
  });

  it("streams escaped, formula-safe CSV and enforces export ownership", async () => {
    const owner = new TestClient();
    const other = new TestClient();
    const attendee = new TestClient();
    await register(owner, "phase-d-export-owner@example.test");
    await register(other, "phase-d-export-other@example.test");
    await register(attendee, "phase-d-export-attendee@example.test");
    await owner.json("/api/profile", { method: "PATCH", body: JSON.stringify({ full_name: "Name, with \"quotes\"" }) });
    const created = await owner.json("/api/events", { method: "POST", body: JSON.stringify(eventInput("=2+2, \"unsafe\"\nnext")) });
    const eventId = created.body.event.id as string;
    await owner.json(`/api/events/${eventId}/publish`, { method: "POST" });
    const registration = await attendee.json(`/api/events/${eventId}/registrations`, { method: "POST", body: "{}" });
    assert.equal(registration.response.status, 201);
    const csv = await owner.request(`/api/exports/registrations.csv?event_id=${eventId}`);
    const text = await csv.text();
    assert.equal(csv.status, 200);
    assert.match(csv.headers.get("content-type") ?? "", /text\/csv/);
    assert.match(text, /registration_id,event_id,event_title/);
    assert.match(text, /'=2\+2/);
    assert.match(text, /"'=2\+2, ""unsafe""\nnext"/);
    const attendanceCsv = await owner.request(`/api/exports/attendance.csv?event_id=${eventId}`);
    assert.equal(attendanceCsv.status, 200);
    assert.match(await attendanceCsv.text(), /attendance_id,event_id,event_title/);
    const eventsCsv = await owner.request("/api/exports/events.csv");
    assert.equal(eventsCsv.status, 200);
    assert.match(await eventsCsv.text(), /event_id,title,category/);
    assert.equal((await other.request(`/api/exports/registrations.csv?event_id=${eventId}`)).status, 403);
    assert.equal((await new TestClient().request("/api/exports/events.csv")).status, 401);
  });

  it("cancels registrations only for the organizer and releases capacity", async () => {
    const owner = new TestClient();
    const attendee = new TestClient();
    const other = new TestClient();
    await register(owner, "phase-d-cancel-owner@example.test");
    await register(attendee, "phase-d-cancel-attendee@example.test");
    await register(other, "phase-d-cancel-other@example.test");
    const created = await owner.json("/api/events", { method: "POST", body: JSON.stringify({ ...eventInput("Cancellation event"), capacity: 1 }) });
    const eventId = created.body.event.id as string;
    await owner.json(`/api/events/${eventId}/publish`, { method: "POST" });
    const registration = await attendee.json(`/api/events/${eventId}/registrations`, { method: "POST", body: "{}" });
    const registrationId = registration.body.registration.id as string;
    assert.equal((await other.json(`/api/events/${eventId}/registrations/${registrationId}`, { method: "DELETE" })).response.status, 403);
    const cancelled = await owner.json(`/api/events/${eventId}/registrations/${registrationId}`, { method: "DELETE" });
    assert.equal(cancelled.response.status, 200);
    assert.equal(cancelled.body.registration.status, "cancelled");
    assert.equal((await owner.json(`/api/events/${eventId}/registrations/${registrationId}`, { method: "DELETE" })).response.status, 409);
    assert.equal((await attendee.json(`/api/events/${eventId}/registrations`, { method: "POST", body: "{}" })).response.status, 200);
  });

  it("returns filtered historical analytics with trends, attendance, and empty periods", async () => {
    const owner = new TestClient();
    const attendee = new TestClient();
    await register(owner, "phase-d-analytics-owner@example.test");
    await register(attendee, "phase-d-analytics-attendee@example.test");
    const created = await owner.json("/api/events", { method: "POST", body: JSON.stringify(eventInput("Analytics event")) });
    const eventId = created.body.event.id as string;
    await owner.json(`/api/events/${eventId}/publish`, { method: "POST" });
    const registration = await attendee.json(`/api/events/${eventId}/registrations`, { method: "POST", body: "{}" });
    await owner.json(`/api/events/${eventId}/attendance/${registration.body.registration.id}`, { method: "POST", body: "{}" });
    await prisma.event.update({ where: { id: eventId }, data: {
      status: "completed",
      startAt: new Date(Date.now() - 2 * 60 * 60 * 1000),
      endAt: new Date(Date.now() - 60 * 60 * 1000),
    } });
    const today = new Date().toISOString().slice(0, 10);
    const analytics = await owner.json(`/api/dashboard/analytics?from=${today}&to=${today}`);
    assert.equal(analytics.response.status, 200, JSON.stringify(analytics.body));
    assert.deepEqual(analytics.body.selected_range, { from: today, to: today });
    assert.equal(analytics.body.summary.current.total_events, 1);
    assert.equal(analytics.body.summary.current.total_registrations, 1);
    assert.equal(analytics.body.summary.current.checked_in_attendees, 1);
    assert.equal(analytics.body.daily_series[0].registrations, 1);
    assert.equal(analytics.body.daily_series[0].events, 1);
    assert.equal(analytics.body.registrations_by_event[0].active_registrations, 1);
    const empty = await owner.json("/api/dashboard/analytics?from=2020-01-01&to=2020-01-02");
    assert.equal(empty.response.status, 200);
    assert.equal(empty.body.summary.current.total_events, 0);
    assert.equal(empty.body.summary.previous.total_events, 0);
    assert.equal(empty.body.summary.comparison.total_registrations, null);
    assert.equal(empty.body.daily_series.length, 2);
    assert.equal(empty.body.daily_series.every((day: { registrations: number; events: number }) => day.registrations === 0 && day.events === 0), true);
    assert.equal((await owner.json("/api/dashboard/analytics?from=2020-01-01&to=2022-01-02")).response.status, 400);
  });
});
