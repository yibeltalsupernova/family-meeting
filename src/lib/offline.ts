import { openDB, IDBPDatabase } from "idb";
import { supabase } from "./supabase";

export type Submission = {
  meeting: Record<string, unknown> & { id: string };
  attendance: Record<string, unknown>[];
  minutes: Record<string, unknown>;
};

let dbPromise: Promise<IDBPDatabase> | null = null;
function db() {
  dbPromise ??= openDB("family-meeting", 1, {
    upgrade(d) {
      d.createObjectStore("queue");
      d.createObjectStore("cache");
    },
  });
  return dbPromise;
}

export async function cacheSet(key: string, value: unknown) {
  await (await db()).put("cache", value, key);
}
export async function cacheGet<T>(key: string): Promise<T | undefined> {
  return (await db()).get("cache", key);
}
export async function pendingCount() {
  return (await db()).count("queue");
}
export async function queueSubmission(s: Submission) {
  await (await db()).put("queue", s, s.meeting.id);
}

let syncing = false;
// Sends waiting meetings. Returns an error message, or "" on success.
export async function syncQueue(): Promise<string> {
  if (syncing || !navigator.onLine) return "";
  syncing = true;
  try {
    const d = await db();
    for (const key of await d.getAllKeys("queue")) {
      const s: Submission = await d.get("queue", key);
      let r = await supabase.from("meetings").upsert(s.meeting);
      if (r.error) return r.error.message;
      if (s.attendance.length) {
        r = await supabase.from("attendance").upsert(s.attendance, { onConflict: "meeting_id,member_id" });
        if (r.error) return r.error.message;
      }
      r = await supabase.from("minutes").upsert(s.minutes);
      if (r.error) return r.error.message;
      await d.delete("queue", key);
    }
    return "";
  } finally {
    syncing = false;
  }
}

export async function hashPin(memberId: string, pin: string) {
  const bytes = new TextEncoder().encode(`${memberId}:${pin}`);
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, "0")).join("");
}
