import { fail, requireAdmin } from "../../../../lib/server/supabase-admin";

// Lets the admin login page confirm an account really is the admin.
export async function GET(request: Request) {
  try {
    const user = await requireAdmin(request);
    return Response.json({ email: user.email });
  } catch (cause) {
    return fail(cause);
  }
}
