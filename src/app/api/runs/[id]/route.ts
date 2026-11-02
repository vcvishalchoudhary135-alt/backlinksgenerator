import { db, fail, HttpError, requireUser } from "../../../../lib/server/supabase-admin";

// Saves how far a run has got: { done, status: "running" | "paused" | "stopped" }.
// Called every few dozen links and when the run pauses, stops or the tab closes.
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser(request);
    const { id } = await params;
    const body = await request.json().catch(() => ({}));
    const done = Math.max(0, Math.floor(Number(body.done) || 0));
    const status = ["running", "paused", "stopped"].includes(body.status) ? body.status : "running";
    const { data, error } = await db().rpc("lp_run_progress", { p_run: id, p_user: user.id, p_done: done, p_status: status });
    if (error) throw error;
    if (data === null) throw new HttpError(404, "Run not found.");
    return Response.json({ done: data });
  } catch (cause) {
    return fail(cause);
  }
}
