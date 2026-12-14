import { test } from "node:test";
import assert from "node:assert/strict";
import { PrWatch } from "../pr.js";

const pr = (o = {}) => ({ number: 345, title: "t", url: "https://github.com/o/r/pull/345", state: "OPEN", isDraft: false,
  headRefName: "b", isCrossRepository: false, statusCheckRollup: [{ conclusion: "FAILURE" }], ...o });
const list = (...prs) => ({ code: 0, stdout: JSON.stringify(prs), stderr: "" });
const watch = (replies, asked = []) => {
  const w = new PrWatch(() => {}, async (cmd, args, o) => { asked.push([cmd, ...args, o.cwd]); return replies.shift(); });
  w.want([{ cwd: "/r", branch: "b" }]);
  w.commit();
  return w;
};

test("asks gh for open PRs whose head is the branch", async () => {
  const asked = [];
  const w = watch([list(pr())], asked);
  await w.tick();
  assert.deepEqual(asked[0].slice(0, 7), ["gh", "pr", "list", "--head", "b", "--state", "open"]);
  assert.equal(w.get("/r", "b").number, 345);
  assert.equal(w.get("/r", "b").failed, true);
});

test("a fork's PR or another branch's PR is not this checkout's", async () => {
  const w = watch([list(pr({ isCrossRepository: true }), pr({ number: 7, headRefName: "b-old" }))]);
  await w.tick();
  assert.equal(w.get("/r", "b"), null);
});

test("failed gh keeps last known PR", async () => {
  const w = watch([list(pr()), { code: 1, stdout: "", stderr: "error connecting to api.github.com" }]);
  await w.tick();
  w.at.clear();
  await w.tick();
  assert.equal(w.get("/r", "b")?.number, 345);
});

test("no open PR clears it", async () => {
  const w = watch([list(pr()), list()]);
  await w.tick();
  w.at.clear();
  await w.tick();
  assert.equal(w.get("/r", "b"), null);
});

test("places no longer shown stop being polled", async () => {
  const asked = [];
  const w = new PrWatch(() => {}, async (_c, _a, o) => { asked.push(o.cwd); return list(); });
  w.want([{ cwd: "/a", branch: "x" }, { cwd: "/b", branch: "y" }]);
  w.commit();
  w.want([{ cwd: "/b", branch: "y" }]);
  w.commit();
  await w.tick();
  assert.deepEqual(asked, ["/b"]);
});
