// Pure logic for the space tree, kept free of herdr imports so node can test it.

const SPACE = "herdr.space";
const TAB = "herdr.tab";

// Addresses are base-36 after the "t", so this is creation order.
const order = (a) => parseInt(String(a).replace(/^.*\//, "").slice(1), 36) || 0;

// A helper (`hc run`) carries no space or tab label: it lives paneless in its
// parent's tab, so both come from the nearest labelled ancestor. `known`
// remembers that place, for a helper that outlives its parent.
function placeOf(t, byAddress, known) {
  const seen = new Set();
  for (let at = t; at && !seen.has(at.address); at = byAddress.get(at.parent)) {
    seen.add(at.address);
    const l = at.labels ?? {};
    if (l[SPACE]) {
      const place = { space: l[SPACE], tab: l[TAB] ?? null };
      known.set(t.address, place);
      return place;
    }
  }
  return known.get(t.address) ?? { space: null, tab: null };
}

/** The agents of one space as a tree: { live, settled } lists of roots. */
export function spaceTree(spaceId, terms, tabs, known = new Map()) {
  const byAddress = new Map(terms.map((t) => [t.address, t]));
  const tabOf = new Map(tabs.map((t) => [t.id, t]));
  const nodes = new Map();
  for (const t of terms) {
    if (t.status == null) continue;
    const { space, tab } = placeOf(t, byAddress, known);
    if (space !== spaceId) continue;
    nodes.set(t.address, {
      address: t.address,
      name: t.name ?? tabOf.get(tab)?.name ?? t.address,
      status: t.status,
      msg: t.report?.msg || null,
      tab,
      helper: !(t.labels ?? {})[TAB],
      parent: t.parent,
      children: [],
      finished: [],
    });
  }
  const roots = [];
  for (const n of nodes.values()) {
    const up = nodes.get(n.parent);
    if (!up) roots.push(n);
    else (n.helper && n.status === "idle" ? up.finished : up.children).push(n);
  }
  const byOrder = (a, b) => order(a.address) - order(b.address);
  for (const n of nodes.values()) { n.children.sort(byOrder); n.finished.sort(byOrder); delete n.parent; }
  const changed = (n) => tabOf.get(n.tab)?.changed_at ?? -Infinity;
  roots.sort((a, b) => changed(b) - changed(a) || byOrder(a, b));
  const settled = (n) => Boolean(tabOf.get(n.tab)?.settled);
  return { live: roots.filter((n) => !settled(n)), settled: roots.filter(settled) };
}

function* walk(nodes) {
  for (const n of nodes) { yield n; yield* walk(n.children); yield* walk(n.finished); }
}

/** Space-wide numbers for its card. */
export function summary(tree, tabs) {
  const s = { working: 0, blocked: 0, done: 0, idle: 0, lastActivity: null, workingSince: null };
  for (const n of walk([...tree.live, ...tree.settled])) {
    if (n.status === "working" || n.status === "blocked" || n.status === "done") s[n.status]++;
    else s.idle++;
  }
  for (const t of tabs) {
    if (t.changed_at != null && t.changed_at > (s.lastActivity ?? -Infinity)) s.lastActivity = t.changed_at;
    if (t.working_since != null && t.working_since < (s.workingSince ?? Infinity)) s.workingSince = t.working_since;
  }
  return s;
}

/** Nothing working or waiting, and quiet for `idleMinutes`. */
export function shouldFold(s, now, idleMinutes) {
  if (s.working + s.blocked > 0) return false;
  return s.lastActivity == null || now - s.lastActivity >= idleMinutes * 60000;
}

export function ago(ms, now) {
  if (ms == null) return "";
  const m = Math.floor((now - ms) / 60000);
  if (m < 1) return "now";
  if (m < 60) return `${m}m`;
  if (m < 1440) return `${Math.floor(m / 60)}h`;
  return `${Math.floor(m / 1440)}d`;
}

/** 0 conflicts or failed checks, 1 changes requested, 2 open, 3 draft, 4 merged or closed. */
export function prRank(pr) {
  if (pr.state === "MERGED" || pr.state === "CLOSED") return 4;
  if (pr.mergeStateStatus === "DIRTY" || pr.failed) return 0;
  if (pr.reviewDecision === "CHANGES_REQUESTED") return 1;
  return pr.isDraft ? 3 : 2;
}

/** A space's open PRs, worst first. */
export function spacePrs(prs) {
  const byUrl = new Map();
  for (const p of prs) if (p && prRank(p) < 4) byUrl.set(p.url, p);
  const list = [...byUrl.values()].sort((a, b) => prRank(a) - prRank(b) || a.number - b.number);
  return { list, worst: list[0] ?? null };
}

/** What closing `address` ends: its whole tab (other terminals in it and their
 *  helpers), or for a helper, the helpers under it. */
export function closeScope(terms, address) {
  const me = terms.find((x) => x.address === address);
  const tab = me?.labels?.[TAB] ?? null;
  const members = tab ? terms.filter((x) => x.labels?.[TAB] === tab).map((x) => x.address) : [address];
  const under = new Set(members);
  for (let grew = true; grew;) {
    grew = false;
    for (const x of terms) if (!under.has(x.address) && under.has(x.parent) && !x.labels?.[TAB]) { under.add(x.address); grew = true; }
  }
  return { tab, helper: !tab, others: members.length - 1, helpers: under.size - members.length };
}

const SUBAGENT_QUIET_MS = 5 * 60000;

/** Claude Code subagents per session folder, oldest first, from lines of
 *  `@@\t<session dir>\t<agent id>\t<transcript mtime, s>` each followed by its meta.json. */
export function parseSubagents(text, now) {
  const out = new Map();
  const lines = String(text).split("\n");
  for (let i = 0; i < lines.length; i++) {
    const head = lines[i].split("\t");
    if (head[0] !== "@@" || head.length < 4) continue;
    let meta;
    try { meta = JSON.parse(lines[i + 1]); } catch { continue; }
    const at = Number(head[3]) * 1000;
    const working = !meta.finished && now - at < SUBAGENT_QUIET_MS;
    const list = out.get(head[1]) ?? [];
    list.push({ id: head[2], type: meta.agentType ?? "agent", name: meta.name ?? meta.description ?? head[2], status: working ? "working" : "done", at });
    out.set(head[1], list);
  }
  for (const list of out.values()) list.sort((a, b) => a.at - b.at);
  return out;
}

/** `terminals()` reports the core's "done"; `agents()` turns it into "idle" once you've looked. */
export function withSeen(terms, agents) {
  const seen = new Map(agents.map((a) => [a.address, a.status]));
  return terms.map((t) => (seen.has(t.address) ? { ...t, status: seen.get(t.address) } : t));
}

/** `hc` arguments that mark an agent read or unread: Herdr shows "done" while its
 *  `herdr.seen` label is behind the terminal's turn. Null when there's nothing to mark. */
export function seenMark(term, read) {
  const turn = Number(term?.turn);
  if (!Number.isInteger(turn) || (!read && turn < 1)) return null;
  return ["label", term.address, `herdr.seen=${read ? turn : turn - 1}`];
}

// Whether release tag a is newer than version b ("v0.2.0" vs "0.1.0").
export function newer(a, b) {
  const parts = (v) => String(v).replace(/^v/, "").split(".").map((n) => parseInt(n, 10) || 0);
  const [x, y] = [parts(a), parts(b)];
  for (let i = 0; i < 3; i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) > (y[i] ?? 0);
  return false;
}
