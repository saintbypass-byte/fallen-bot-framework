const startedAt = Date.now();
const state = { received: 0, handled: 0, errors: 0 };
export const stats = {
  increment(key) { if (key in state) state[key] += 1; },
  snapshot() { return { ...state, uptimeSeconds: (Date.now() - startedAt) / 1000, startedAt: new Date(startedAt).toISOString() }; },
};
