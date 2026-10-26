import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync } from "node:fs";
import { createServer, type Server } from "node:http";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const testDirectory = resolve(root, "tests/backend/.tmp");
const databasePath = resolve(testDirectory, "backend-test.db");
mkdirSync(testDirectory, { recursive: true });
rmSync(databasePath, { force: true });
rmSync(`${databasePath}-journal`, { force: true });
process.env.NODE_ENV = "test";
process.env.DATABASE_URL = `file:${databasePath.replaceAll("\\", "/")}`;

execFileSync(process.execPath, [
  resolve(root, "node_modules/prisma/build/index.js"),
  "migrate",
  "deploy",
  "--schema",
  resolve(root, "prisma/schema.prisma"),
], { cwd: root, env: process.env, stdio: "inherit" });

const { createApp } = await import("../../server/src/app.js");
const { prisma } = await import("../../server/src/db.js");

let server: Server;
let baseUrl: string;

class TestClient {
  private cookies = new Map<string, string>();

  private cookieHeader() {
    return [...this.cookies.entries()].map(([name, value]) => `${name}=${value}`).join("; ");
  }

  private rememberCookies(response: Response) {
    for (const rawCookie of response.headers.getSetCookie()) {
      const [pair] = rawCookie.split(";");
      const separator = pair.indexOf("=");
      if (separator < 0) continue;
      const name = pair.slice(0, separator);
      const value = pair.slice(separator + 1);
      if (!value) this.cookies.delete(name);
      else this.cookies.set(name, value);
    }
  }

  csrfToken() {
    return this.cookies.get("eventflow_csrf");
  }

  async request(path: string, init: RequestInit = {}) {
    const method = (init.method ?? "GET").toUpperCase();
    const hasExplicitCookie = new Headers(init.headers).has("cookie");
    if (!["GET", "HEAD"].includes(method) && !this.csrfToken() && !hasExplicitCookie) {
      await this.request("/api/csrf");
    }
    const headers = new Headers(init.headers);
    if (this.cookies.size > 0) headers.set("cookie", this.cookieHeader());
    if (init.body && !headers.has("content-type")) headers.set("content-type", "application/json");
    if (!["GET", "HEAD"].includes(method) && this.csrfToken()) {
      headers.set("x-csrf-token", this.csrfToken()!);
    }
    const response = await fetch(`${baseUrl}${path}`, { ...init, headers });
    this.rememberCookies(response);
    return response;
  }

  async json(path: string, init: RequestInit = {}) {
    const response = await this.request(path, init);
    const body = await response.json() as Record<string, unknown>;
    return { response, body };
  }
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

describe("EVENTFLOW Phase B backend", () => {
  it("serves health and returns safe validation errors", async () => {
    const client = new TestClient();
    const health = await client.json("/api/health");
    assert.equal(health.response.status, 200);
    assert.equal((health.body as { status: string }).status, "ok");

    const invalid = await client.json("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({ email: "not-an-email", password: "short" }),
    });
    assert.equal(invalid.response.status, 400);
    assert.equal((invalid.body.error as { code: string }).code, "VALIDATION_ERROR");
    assert.equal("stack" in invalid.body, false);
  });

  it("registers, authenticates, protects profile/preferences, and enforces CSRF", async () => {
    const client = new TestClient();
    const registration = await client.json("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({ email: "person@example.test", password: "correct horse battery", full_name: "Event Person" }),
    });
    assert.equal(registration.response.status, 201);
    assert.ok(client.csrfToken());
    assert.ok(registration.response.headers.getSetCookie().some((cookie) => cookie.startsWith("eventflow_session=") && cookie.includes("HttpOnly")));
    assert.ok(registration.response.headers.getSetCookie().some((cookie) => cookie.startsWith("eventflow_csrf=") && !cookie.includes("HttpOnly")));
    const registeredUser = await prisma.user.findUnique({ where: { email: "person@example.test" }, include: { sessions: true } });
    assert.ok(registeredUser);
    assert.match(registeredUser.passwordHash, /^\$argon2id\$/);
    const sessionCookie = registration.response.headers.getSetCookie().find((cookie) => cookie.startsWith("eventflow_session="));
    assert.ok(sessionCookie);
    assert.notEqual(registeredUser.sessions[0]?.tokenHash, sessionCookie!.split(";")[0].split("=")[1]);
    assert.notEqual(registeredUser.sessions[0]?.csrfTokenHash, client.csrfToken());

    const session = await client.json("/api/auth/session");
    assert.equal(session.response.status, 200);
    assert.equal((session.body.user as { email: string }).email, "person@example.test");
    const csrf = await client.json("/api/csrf");
    assert.equal(csrf.response.status, 200);
    assert.equal((csrf.body as { csrfToken: string }).csrfToken, client.csrfToken());

    const profile = await client.json("/api/profile");
    assert.equal(profile.response.status, 200);
    assert.equal((profile.body.profile as { full_name: string }).full_name, "Event Person");
    const preferences = await client.json("/api/preferences");
    assert.equal(preferences.response.status, 200);
    assert.equal((preferences.body.preferences as { theme: string }).theme, "light");

    const withoutCsrf = new TestClient();
    // Reuse only the session cookie to prove the header/cookie pair is required.
    const blocked = await withoutCsrf.request("/api/profile", {
      method: "PATCH",
      headers: { cookie: sessionCookie!.split(";")[0] },
      body: JSON.stringify({ full_name: "Blocked" }),
    });
    assert.equal(blocked.status, 403);

    const updatedProfile = await client.json("/api/profile", { method: "PATCH", body: JSON.stringify({ timezone: "UTC" }) });
    assert.equal(updatedProfile.response.status, 200);
    assert.equal((updatedProfile.body.profile as { timezone: string }).timezone, "UTC");
    const updatedPreferences = await client.json("/api/preferences", {
      method: "PATCH",
      body: JSON.stringify({ theme: "dark", notification_preferences: { weekly_summary: false } }),
    });
    assert.equal(updatedPreferences.response.status, 200);
    assert.equal((updatedPreferences.body.preferences as { theme: string }).theme, "dark");
  });

  it("rotates and revokes sessions on password change and logout", async () => {
    const firstClient = new TestClient();
    const login = await firstClient.json("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email: "person@example.test", password: "correct horse battery" }),
    });
    assert.equal(login.response.status, 200);
    const secondClient = new TestClient();
    const secondLogin = await secondClient.json("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email: "person@example.test", password: "correct horse battery" }),
    });
    assert.equal(secondLogin.response.status, 200);

    const changed = await secondClient.json("/api/auth/change-password", {
      method: "POST",
      body: JSON.stringify({ current_password: "correct horse battery", new_password: "a newer correct password" }),
    });
    assert.equal(changed.response.status, 200);
    const revoked = await firstClient.json("/api/profile");
    assert.equal(revoked.response.status, 401);
    const oldPassword = await new TestClient().json("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email: "person@example.test", password: "correct horse battery" }),
    });
    assert.equal(oldPassword.response.status, 401);

    const logout = await secondClient.json("/api/auth/logout", { method: "POST" });
    assert.equal(logout.response.status, 200);
    const afterLogout = await secondClient.json("/api/auth/session");
    assert.equal((afterLogout.body as { user: unknown }).user, null);
    const newPassword = await new TestClient().json("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email: "person@example.test", password: "a newer correct password" }),
    });
    assert.equal(newPassword.response.status, 200);
  });

  it("does not expose profile or preferences to unauthenticated callers", async () => {
    const client = new TestClient();
    const profile = await client.json("/api/profile");
    const preferences = await client.json("/api/preferences");
    assert.equal(profile.response.status, 401);
    assert.equal(preferences.response.status, 401);
  });

  it("enforces SQLite event eligibility, duplicate identity, and capacity guards", async () => {
    const owner = await prisma.user.create({
      data: { email: "integrity-owner@example.test", passwordHash: "test-hash" },
    });
    const firstAttendee = await prisma.user.create({
      data: { email: "integrity-first@example.test", passwordHash: "test-hash" },
    });
    const secondAttendee = await prisma.user.create({
      data: { email: "integrity-second@example.test", passwordHash: "test-hash" },
    });
    const event = await prisma.event.create({
      data: {
        organizerId: owner.id,
        title: "Capacity guard event",
        eventType: "online",
        startAt: new Date(Date.now() + 60 * 60 * 1000),
        endAt: new Date(Date.now() + 2 * 60 * 60 * 1000),
        meetingUrl: "https://example.test/eventflow",
        capacity: 1,
        status: "published",
        visibility: "public",
      },
    });

    assert.equal(await prisma.user.count({ where: { id: firstAttendee.id } }), 1);
    assert.equal(await prisma.event.count({ where: { id: event.id } }), 1);
    const firstRegistrationId = randomUUID();
    await prisma.$executeRaw`
      INSERT INTO "Registration" ("id", "eventId", "attendeeId", "status", "registeredAt", "createdAt", "updatedAt")
      VALUES (${firstRegistrationId}, ${event.id}, ${firstAttendee.id}, 'registered', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
    `;
    await assert.rejects(
      prisma.$executeRaw`
        INSERT INTO "Registration" ("id", "eventId", "attendeeId", "status", "registeredAt", "createdAt", "updatedAt")
        VALUES (${randomUUID()}, ${event.id}, ${secondAttendee.id}, 'registered', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
      `,
      /Event capacity reached/,
    );

    await prisma.$executeRaw`UPDATE "Registration" SET "status" = 'cancelled', "cancelledAt" = CURRENT_TIMESTAMP WHERE "id" = ${firstRegistrationId}`;
    const secondRegistrationId = randomUUID();
    await prisma.$executeRaw`
      INSERT INTO "Registration" ("id", "eventId", "attendeeId", "status", "registeredAt", "createdAt", "updatedAt")
      VALUES (${secondRegistrationId}, ${event.id}, ${secondAttendee.id}, 'registered', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
    `;
    await prisma.event.update({ where: { id: event.id }, data: { capacity: 2 } });

    await assert.rejects(
      prisma.$executeRaw`
        INSERT INTO "Registration" ("id", "eventId", "attendeeId", "status", "registeredAt", "createdAt", "updatedAt")
        VALUES (${randomUUID()}, ${event.id}, ${secondAttendee.id}, 'registered', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
      `,
      /UNIQUE constraint failed|Unique constraint failed/i,
    );
  });
});
