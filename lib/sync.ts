// Pure sync rules, no network and no storage, so they can be tested alone.
// Each side has a list of {id, updated}. The newer copy wins; a copy on one side only is copied to the other.
export type Stamp = { id: string; updated: number };
export function plan(local: Stamp[], remote: Stamp[]) {
  const r = new Map(remote.map((x) => [x.id, x.updated])); const l = new Map(local.map((x) => [x.id, x.updated]));
  const push: string[] = []; const pull: string[] = [];
  for (const [id, u] of l) { const ru = r.get(id); if (ru === undefined || u > ru) push.push(id); else if (ru > u) pull.push(id); }
  for (const [id] of r) if (!l.has(id)) pull.push(id);
  return { push, pull };
}
