// Sync layer. The prototype has no backend, so `pushCases` only simulates a
// network round-trip. Replace its body with a real POST to the ANM server;
// the rest of the app (offline queue, auto-sync on reconnect) stays the same.
export async function pushCases(cases) {
  await new Promise((r) => setTimeout(r, 700))
  return cases.map((c) => c.id)
}
