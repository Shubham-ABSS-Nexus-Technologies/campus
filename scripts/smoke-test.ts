const BASE_URL = (process.env.BASE_URL ?? "http://localhost:3000").replace(/\/$/, "");

async function check(name: string, fn: () => Promise<void>) {
  try {
    await fn();
    console.log(`[PASS] ${name}`);
  } catch (err) {
    console.error(`[FAIL] ${name}:`, err instanceof Error ? err.message : err);
    process.exitCode = 1;
  }
}

async function main() {
  console.log(`Running CampusCore Smoke Tests against ${BASE_URL}...`);

  await check("GET /api/health returns 200 operational", async () => {
    const res = await fetch(`${BASE_URL}/api/health`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (!data.db) throw new Error(`Unexpected health payload: ${JSON.stringify(data)}`);
  });

  for (const path of ["/", "/book-demo", "/status", "/support"]) {
    await check(`GET ${path} responds without 500`, async () => {
      const res = await fetch(`${BASE_URL}${path}`);
      if (res.status >= 500) throw new Error(`HTTP ${res.status}`);
    });
  }

  await check("GET /demo-portal redirects to /book-demo", async () => {
    const res = await fetch(`${BASE_URL}/demo-portal`, { redirect: "manual" });
    if (res.status !== 307 && res.status !== 308) {
      throw new Error(`Expected 307/308 redirect, got HTTP ${res.status}`);
    }
    const loc = res.headers.get("location") ?? "";
    if (!loc.includes("/book-demo")) {
      throw new Error(`Unexpected redirect location: ${loc}`);
    }
  });

  for (const path of ["/api/admin/schools/onboard", "/api/school/import"]) {
    await check(`POST ${path} blocks unauthenticated requests (401/403)`, async () => {
      const res = await fetch(`${BASE_URL}${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      });
      if (res.status !== 401 && res.status !== 403) {
        throw new Error(`Expected 401/403, got HTTP ${res.status}`);
      }
    });
  }

  await check("POST /api/auth/demo-login is removed (4xx, not 2xx/5xx)", async () => {
    const res = await fetch(`${BASE_URL}/api/auth/demo-login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "invalid@example.com" }),
    });
    if (![401, 403, 404, 405].includes(res.status)) {
      throw new Error(`Expected 401/403/404/405, got HTTP ${res.status}`);
    }
  });
}

void main();
