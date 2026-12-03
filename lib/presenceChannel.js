// 1.3.3.1: the firm's presence channel (lib/presence.js says what is sent and what it means).
//
// A private channel: Supabase lets a person join only if the database says they belong to the firm (the policies in
// supabase/release_1_3_3_1.sql). Until that script is run the join is refused and nobody is shown: the badge is
// simply absent. Nothing is saved anywhere; a person's line is gone the moment they close the page.
import { supabase } from "@/lib/cloud";
import { presenceTopic } from "./presence";

// join(wsId, state, onStates) -> { update(state), leave() }. onStates gets every person's state, mine included.
export function joinPresence(wsId, state, onStates) {
  // The browser tests have no live channel; they hand the page one of their own (tests/e2e/presence1331.e2e.cjs).
  const test = typeof window !== "undefined" ? window.__baywisePresence : null;
  if (test?.join) return test.join(presenceTopic(wsId), state, onStates);
  const sb = supabase();
  if (!sb?.channel || !wsId) return { update() {}, leave() {} };
  let mine = state, joined = false;
  const ch = sb.channel(presenceTopic(wsId), { config: { private: true, presence: { key: state.email || "someone" } } });
  ch.on("presence", { event: "sync" }, () => onStates(Object.values(ch.presenceState()).flat()));
  ch.subscribe((status) => {
    if (status === "SUBSCRIBED") { joined = true; ch.track(mine).catch(() => {}); }
    else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") { joined = false; onStates([]); }
  });
  return {
    update(next) { mine = next; if (joined) ch.track(mine).catch(() => {}); },
    leave() { joined = false; sb.removeChannel(ch); },
  };
}
