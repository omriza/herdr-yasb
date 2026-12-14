// PR lookup per (folder, branch), this computer only. Kept apart from rendering
// so redraws never start gh. `exec` is herdr's, passed in so node can test this.

export const PR_POLL_MS = 60000;
const FIELDS = "number,title,url,state,isDraft,reviewDecision,mergeStateStatus,statusCheckRollup,headRefName,isCrossRepository";
const BAD = ["FAILURE", "ERROR", "TIMED_OUT", "ACTION_REQUIRED", "STARTUP_FAILURE"];
const key = (cwd, branch) => JSON.stringify([cwd, branch]);

export class PrWatch {
  constructor(onChange, exec) {
    this.onChange = onChange;
    this.exec = exec;
    this.prs = new Map(); // key -> Pr | null
    this.at = new Map(); // key -> last asked
    this.wanted = new Map(); // key -> { cwd, branch }, as of the last render
    this.next = new Map(); // places asked for during the render in progress
    this.busy = false;
  }

  want(places) {
    for (const p of places) {
      if (!p.cwd || !p.branch || p.branch === "main" || p.branch === "master") continue;
      this.next.set(key(p.cwd, p.branch), p);
    }
  }

  // End of a render: only what it showed stays polled.
  commit() {
    this.wanted = this.next;
    this.next = new Map();
    for (const k of [...this.prs.keys()]) if (!this.wanted.has(k)) { this.prs.delete(k); this.at.delete(k); }
  }

  get(cwd, branch) {
    return this.prs.get(key(cwd, branch)) ?? null;
  }

  // One gh at a time; each place at most once a minute.
  async tick() {
    if (this.busy) return;
    this.busy = true;
    try {
      const now = Date.now();
      for (const [k, { cwd, branch }] of this.wanted) {
        if (now - (this.at.get(k) ?? 0) < PR_POLL_MS) continue;
        this.at.set(k, now);
        const r = await this.exec("gh", ["pr", "list", "--head", branch, "--state", "open", "--json", FIELDS], { cwd, timeout: 15000 }).catch(() => null);
        // A network or auth failure keeps the last answer.
        if (r?.code !== 0) continue;
        let pr = null;
        try {
          // A fork's branch of the same name is someone else's PR.
          const d = JSON.parse(r.stdout).find((p) => p.headRefName === branch && !p.isCrossRepository);
          if (d) {
            const failed = (d.statusCheckRollup ?? []).some((c) => BAD.includes(String(c.conclusion || c.state || c.status).toUpperCase()));
            pr = { number: d.number, title: d.title, url: d.url, state: d.state, isDraft: d.isDraft, reviewDecision: d.reviewDecision ?? "", mergeStateStatus: d.mergeStateStatus ?? "", failed };
          }
        } catch { continue; }
        this.prs.set(k, pr);
        this.onChange();
      }
    } finally { this.busy = false; }
  }
}
