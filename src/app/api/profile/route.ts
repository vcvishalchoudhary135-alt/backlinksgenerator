import { describeDevice } from "../../../lib/server/device";
import { db, fail, getProfile, requireUser } from "../../../lib/server/supabase-admin";

// Write the device at most this often, so page loads don't each cost a write.
const DEVICE_EVERY_MS = 10 * 60_000;

export async function GET(request: Request) {
  try {
    const user = await requireUser(request);
    const profile = await getProfile(user);
    // Remember the device the user was last active on, for the admin Users table.
    const device = describeDevice(request.headers.get("user-agent"));
    const row = profile as typeof profile & { last_device?: string | null; last_seen_at?: string | null };
    const stale = !row.last_seen_at || Date.now() - new Date(row.last_seen_at).getTime() > DEVICE_EVERY_MS;
    if (device && (device !== row.last_device || stale)) {
      const { error } = await db().from("lp_profiles").update({ last_device: device, last_seen_at: new Date().toISOString() }).eq("id", user.id);
      // Before the device migration the columns don't exist; the profile still loads.
      if (error) console.warn("Device not saved:", error.message);
    }
    return Response.json({ profile });
  } catch (cause) {
    return fail(cause);
  }
}
