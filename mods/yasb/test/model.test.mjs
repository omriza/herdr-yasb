import { test } from "node:test";
import assert from "node:assert/strict";
import { spaceTree } from "../model.js";

const term = (address, { space = "S", tab = "T", parent = null, status = "working", name = null, labels } = {}) => ({
  address, parent, status, name,
  labels: labels ?? (space ? { "herdr.space": space, "herdr.tab": tab } : {}),
});
const tab = (id, { changed_at = 0, settled = false, name = id } = {}) => ({ id, changed_at, settled, name });
const ids = (nodes) => nodes.map((n) => n.address);

test("nests children under parent", () => {
  const terms = [term("t2b"), term("t2c", { space: null, parent: "t2b" }), term("t39", { space: null, parent: "t2b" })];
  const { live } = spaceTree("S", terms, [tab("T")]);
  assert.deepEqual(ids(live), ["t2b"]);
  assert.deepEqual(ids(live[0].children), ["t2c", "t39"]);
});

test("orphan becomes root", () => {
  const terms = [term("t5", { parent: "t1" })];
  assert.deepEqual(ids(spaceTree("S", terms, [tab("T")]).live), ["t5"]);
});

test("cross-space parent", () => {
  const terms = [term("t1", { space: "OTHER" }), term("t5", { parent: "t1" })];
  const { live } = spaceTree("S", terms, [tab("T")]);
  assert.deepEqual(ids(live), ["t5"]);
});

test("newest tab first", () => {
  const terms = [term("t1", { tab: "A" }), term("t2", { tab: "B" }), term("t3", { tab: "C" })];
  const tabs = [tab("A", { changed_at: 10 }), tab("B", { changed_at: 30 }), tab("C", { changed_at: null })];
  assert.deepEqual(ids(spaceTree("S", terms, tabs).live), ["t2", "t1", "t3"]);
});

test("non-agents ignored", () => {
  const terms = [term("t1"), term("t2", { status: null })];
  assert.deepEqual(ids(spaceTree("S", terms, [tab("T")]).live), ["t1"]);
});

test("settled follows tab flag", () => {
  const terms = [term("t1", { tab: "A" }), term("t2", { tab: "B" })];
  const r = spaceTree("S", terms, [tab("A"), tab("B", { settled: true })]);
  assert.deepEqual(ids(r.live), ["t1"]);
  assert.deepEqual(ids(r.settled), ["t2"]);
});

test("helper placed by ancestor", () => {
  const terms = [term("t2b"), term("t2c", { space: null, parent: "t2b" })];
  const [root] = spaceTree("S", terms, [tab("T", { name: "skill-scan" })]).live;
  const [helper] = root.children;
  assert.equal(helper.tab, "T");
  assert.equal(helper.helper, true);
  assert.equal(root.helper, false);
});

test("ancestor chain of two", () => {
  const terms = [term("t1"), term("t2", { space: null, parent: "t1" }), term("t3", { space: null, parent: "t2" })];
  const [root] = spaceTree("S", terms, [tab("T")]).live;
  assert.deepEqual(ids(root.children[0].children), ["t3"]);
});

test("seen done helper is finished", () => {
  const terms = [term("t1"), term("t2", { space: null, parent: "t1", status: "idle" }), term("t3", { space: null, parent: "t1", status: "done" })];
  const [root] = spaceTree("S", terms, [tab("T")]).live;
  assert.deepEqual(ids(root.children), ["t3"]);
  assert.deepEqual(ids(root.finished), ["t2"]);
});

test("name falls back to tab name", () => {
  const terms = [term("t1"), term("t2", { space: null, parent: "t1", name: "edge-matrix" })];
  const [root] = spaceTree("S", terms, [tab("T", { name: "s2c-gating" })]).live;
  assert.equal(root.name, "s2c-gating");
  assert.equal(root.children[0].name, "edge-matrix");
});

import { summary, shouldFold, ago } from "../model.js";

const node = (address, status, children = [], finished = []) => ({ address, status, children, finished });
const treeOf = (live, settled = []) => ({ live, settled });

test("counts by state", () => {
  const tree = treeOf([node("t1", "working", [node("t2", "blocked"), node("t3", "done")], [node("t4", "idle")])], [node("t5", "done")]);
  const s = summary(tree, []);
  assert.deepEqual([s.working, s.blocked, s.done], [1, 1, 2]);
});

test("idle is every other session", () => {
  const tree = treeOf([node("t1", "working", [node("t2", "idle")], [node("t4", "idle")])], [node("t5", "done"), node("t6", "unknown")]);
  assert.equal(summary(tree, []).idle, 3);
  assert.equal(summary(treeOf([]), []).idle, 0);
});

test("last activity is newest tab change", () => {
  const s = summary(treeOf([]), [{ changed_at: 5 }, { changed_at: null }, { changed_at: 9 }]);
  assert.equal(s.lastActivity, 9);
  assert.equal(summary(treeOf([]), [{ changed_at: null }]).lastActivity, null);
});

const s0 = (o) => ({ working: 0, blocked: 0, done: 0, lastActivity: null, ...o });

test("folds when idle 30m", () => {
  const now = 100 * 60000;
  assert.equal(shouldFold(s0({ lastActivity: now - 30 * 60000 }), now, 30), true);
  assert.equal(shouldFold(s0({ lastActivity: now - 29 * 60000 }), now, 30), false);
  assert.equal(shouldFold(s0({}), now, 30), true);
});

test("never folds while blocked", () => {
  assert.equal(shouldFold(s0({ blocked: 1 }), 1e12, 30), false);
  assert.equal(shouldFold(s0({ working: 1 }), 1e12, 30), false);
});

test("ago formats", () => {
  const now = 1e12;
  assert.equal(ago(now - 59e3, now), "now");
  assert.equal(ago(now - 12 * 60e3, now), "12m");
  assert.equal(ago(now - 3 * 3600e3, now), "3h");
  assert.equal(ago(now - 2 * 86400e3, now), "2d");
  assert.equal(ago(null, now), "");
});

import { prRank, spacePrs } from "../model.js";

const pr = (number, o = {}) => ({ number, url: `u${number}`, title: `pr ${number}`, state: "OPEN", isDraft: false, reviewDecision: "", mergeStateStatus: "CLEAN", failed: false, ...o });

test("pr rank order", () => {
  assert.equal(prRank(pr(1, { mergeStateStatus: "DIRTY" })), 0);
  assert.equal(prRank(pr(1, { failed: true })), 0);
  assert.equal(prRank(pr(1, { reviewDecision: "CHANGES_REQUESTED" })), 1);
  assert.equal(prRank(pr(1)), 2);
  assert.equal(prRank(pr(1, { isDraft: true })), 3);
  assert.equal(prRank(pr(1, { state: "MERGED" })), 4);
  assert.equal(prRank(pr(1, { state: "CLOSED", failed: true })), 4);
});

test("dedupe by url", () => {
  assert.deepEqual(spacePrs([pr(5), pr(5), pr(6)]).list.map((p) => p.number), [5, 6]);
});

test("merged and closed drop", () => {
  const r = spacePrs([pr(1, { state: "MERGED" }), pr(2, { state: "CLOSED" })]);
  assert.deepEqual(r.list, []);
  assert.equal(r.worst, null);
});

test("worst first", () => {
  const r = spacePrs([pr(9), pr(3, { isDraft: true }), pr(7, { failed: true }), pr(2)]);
  assert.deepEqual(r.list.map((p) => p.number), [7, 2, 9, 3]);
  assert.equal(r.worst.number, 7);
});

import { closeScope } from "../model.js";

test("orphaned helper keeps its last known place", () => {
  const known = new Map();
  const before = [term("t1"), term("t2", { space: null, parent: "t1" })];
  spaceTree("S", before, [tab("T")], known);
  const after = [term("t2", { space: null, parent: "t1" })];
  assert.deepEqual(ids(spaceTree("S", after, [tab("T")], known).live), ["t2"]);
});

test("close scope of a tab counts every agent in it", () => {
  const terms = [term("t1", { tab: "A" }), term("t2", { tab: "A" }), term("t3", { space: null, parent: "t2" }), term("t4", { tab: "B" })];
  assert.deepEqual(closeScope(terms, "t1"), { tab: "A", helper: false, others: 1, helpers: 1 });
});

test("close scope of a helper counts its own helpers", () => {
  const terms = [term("t1"), term("t2", { space: null, parent: "t1" }), term("t3", { space: null, parent: "t2" })];
  assert.deepEqual(closeScope(terms, "t2"), { tab: null, helper: true, others: 0, helpers: 1 });
});

import { parseSubagents } from "../model.js";

test("parseSubagents: groups by session, working only while unfinished and recently written", () => {
  const now = 1_000_000_000;
  const s = Math.floor(now / 1000);
  const text = [
    `@@\t/p/s1\tagent-a1\t${s - 10}`,
    JSON.stringify({ agentType: "Explore", description: "Audit devops infra crypto" }),
    `@@\t/p/s1\tagent-a2\t${s - 20}`,
    JSON.stringify({ agentType: "Explore", description: "Audit proxy", finished: true }),
    `@@\t/p/s1\tagent-a3\t${s - 3600}`,
    JSON.stringify({ agentType: "general-purpose", name: "code-review", description: "/code-review 8091" }),
    `@@\t/p/s2\tagent-b1\t${s - 5}`,
    "not json",
  ].join("\n");
  const m = parseSubagents(text, now);
  assert.deepEqual(m.get("/p/s1"), [
    { id: "agent-a3", type: "general-purpose", name: "code-review", status: "done", at: (s - 3600) * 1000 },
    { id: "agent-a2", type: "Explore", name: "Audit proxy", status: "done", at: (s - 20) * 1000 },
    { id: "agent-a1", type: "Explore", name: "Audit devops infra crypto", status: "working", at: (s - 10) * 1000 },
  ]);
  assert.equal(m.has("/p/s2"), false);
});

import { withSeen } from "../model.js";

test("withSeen: an agent you looked at is idle, terminals without a pane keep their own status", () => {
  const terms = [{ address: "t1", status: "done" }, { address: "t2", status: "done" }, { address: "t3", status: null }];
  const out = withSeen(terms, [{ address: "t1", status: "idle" }]);
  assert.deepEqual(out.map((t) => t.status), ["idle", "done", null]);
  assert.equal(terms[0].status, "done");
});

import { seenMark } from "../model.js";

test("seenMark: read marks the current turn seen, unread the one before", () => {
  assert.deepEqual(seenMark({ address: "t4", turn: 562 }, true), ["label", "t4", "herdr.seen=562"]);
  assert.deepEqual(seenMark({ address: "t4", turn: 562 }, false), ["label", "t4", "herdr.seen=561"]);
  assert.equal(seenMark({ address: "t4", turn: 0 }, false), null);
});

test("workingSince is the earliest of the tabs' working_since", () => {
  const tree = { live: [], settled: [] };
  assert.equal(summary(tree, [{ working_since: 50 }, { working_since: null }, { working_since: 20 }]).workingSince, 20);
  assert.equal(summary(tree, [{ working_since: null }]).workingSince, null);
});

test("an agent's node carries the message it reported to Herdr", () => {
  const t1 = { ...term("t1"), report: { app: "claude-code", msg: "running the probe", state: "working" } };
  const { live } = spaceTree("S", [t1, term("t2")], [tab("T")]);
  assert.deepEqual(live.map((n) => n.msg), ["running the probe", null]);
});

test("newer compares release tags", async () => {
  const { newer } = await import("../model.js");
  assert.equal(newer("v0.2.0", "0.1.0"), true);
  assert.equal(newer("v0.1.10", "0.1.9"), true);
  assert.equal(newer("v0.2.0", "0.2.0"), false);
  assert.equal(newer("v0.1.0", "0.2.0"), false);
});

test("the version is the same everywhere", async () => {
  const fs = await import("node:fs");
  const here = new URL("../", import.meta.url);
  const pkg = JSON.parse(fs.readFileSync(new URL("../../package.json", here), "utf8")).version;
  const mod = JSON.parse(fs.readFileSync(new URL("mod.json", here), "utf8")).version;
  const code = fs.readFileSync(new URL("update.js", here), "utf8").match(/VERSION = "([^"]+)"/)?.[1];
  assert.equal(mod, pkg);
  assert.equal(code, pkg);
});
