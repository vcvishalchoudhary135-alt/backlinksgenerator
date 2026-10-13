import { fail, getProfile, requireUser } from "../../../lib/server/supabase-admin";

export async function GET(request: Request) {
  try {
    const user = await requireUser(request);
    return Response.json({ profile: await getProfile(user) });
  } catch (cause) {
    return fail(cause);
  }
}
