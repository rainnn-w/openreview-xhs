import assert from "node:assert/strict";
import http from "node:http";
import test from "node:test";
import { createServer } from "../server.mjs";

function rawGet(port, rawPath) {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: "127.0.0.1", port, path: rawPath, method: "GET" }, (res) => {
      res.resume();
      res.on("end", () => resolve(res.statusCode));
    });
    req.on("error", reject);
    req.end();
  });
}

test("local server serves static assets, health endpoint, and blocks path traversal", async () => {
  const server = createServer();
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const addr = server.address();
  const base = `http://127.0.0.1:${addr.port}`;

  try {
    const htmlRes = await fetch(`${base}/`);
    assert.equal(htmlRes.status, 200);
    const html = await htmlRes.text();
    assert.match(html, /小论书/);

    const dataRes = await fetch(`${base}/data/papers.json`);
    assert.equal(dataRes.status, 200);
    const snap = await dataRes.json();
    assert.ok(snap.papers.length >= 35);

    const healthRes = await fetch(`${base}/api/health`);
    assert.equal(healthRes.status, 200);
    const health = await healthRes.json();
    assert.equal(health.ok, true);
    assert.equal(health.mode, "local");

    assert.equal(await rawGet(addr.port, "/%2e%2e/package.json"), 403);
    assert.equal(await rawGet(addr.port, "/../../etc/passwd"), 403);
    assert.equal(await rawGet(addr.port, "/.env"), 403);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
