import { test } from "node:test";
import assert from "node:assert/strict";
import { PrWatch } from "../pr.js";

const ok = { code: 0, stdout: JSON.stringify({ number: 345, title: "t", url: "https://github.com/o/r/pull/345", state: "OPEN", isDraft: false, statusCheckRollup: [{ conclusion: "FAILURE" }] }), stderr: "" };

test("failed gh keeps last known PR", async () => {
  const replies = [ok, { code: 1, stdout: "", stderr: "error connecting to api.github.com" }];
  const w = new PrWatch(() => {}, async () => replies.shift());
  w.want([{ cwd: "/r", branch: "b" }]);
  w.commit();
  await w.tick();
  assert.equal(w.get("/r", "b").number, 345);
  assert.equal(w.get("/r", "b").failed, true);
  w.at.clear();
  await w.tick();
  assert.equal(w.get("/r", "b")?.number, 345);
});

test("no PR clears it", async () => {
  const replies = [ok, { code: 1, stdout: "", stderr: 'no pull requests found for branch "b"' }];
  const w = new PrWatch(() => {}, async () => replies.shift());
  w.want([{ cwd: "/r", branch: "b" }]);
  w.commit();
  await w.tick();
  w.at.clear();
  await w.tick();
  assert.equal(w.get("/r", "b"), null);
});

test("places no longer shown stop being polled", async () => {
  const asked = [];
  const w = new PrWatch(() => {}, async (_c, args, o) => { asked.push(o.cwd); return { code: 1, stderr: "no pull requests found" }; });
  w.want([{ cwd: "/a", branch: "x" }, { cwd: "/b", branch: "y" }]);
  w.commit();
  w.want([{ cwd: "/b", branch: "y" }]);
  w.commit();
  await w.tick();
  assert.deepEqual(asked, ["/b"]);
});
