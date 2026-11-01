import { shouldDrawDaily } from './daily-draw.js';

// Cancellation affects presentation only. The server keeps the assigned question.
export async function discoverDaily({ state, open, refresh, draw, signal }) {
  const result = await open();
  if (signal.aborted) return null;

  await refresh(result);
  if (signal.aborted) return null;

  const accepted = shouldDrawDaily(state, result) ? await draw(result, signal) : true;
  return signal.aborted ? null : { result, accepted };
}
