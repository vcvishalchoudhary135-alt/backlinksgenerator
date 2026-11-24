import { askAssistant, cleanHistory } from "../../../lib/server/assistant";
import { consumeDaily, visitorKeys } from "../../../lib/server/support";
import { fail, getProfile, optionalUser } from "../../../lib/server/supabase-admin";
import { PLANS } from "../../../lib/site";

// Daily assistant questions per visitor, so the shared Groq keys can't be used up.
const LIMITS = { guest: 6, free: 15, paid: 60 };

// The website assistant. Body: { messages: [{ role, content }] } (only the last few are used).
export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const history = cleanHistory(body.messages);
    const user = await optionalUser(request).catch(() => null);
    const profile = user ? await getProfile(user).catch(() => null) : null;
    const paid = profile?.plan === "pro";
    const limit = paid ? LIMITS.paid : user ? LIMITS.free : LIMITS.guest;
    const remaining = await consumeDaily(
      visitorKeys("assistant", request, user?.id ?? null, limit, LIMITS.guest),
      user ? `You've used today's ${limit} assistant questions. They reset tomorrow, or create a support ticket.` : `You've used today's ${LIMITS.guest} free questions. Sign in for more, or use Contact us.`,
    );
    // Only the plan, never the email or other account data.
    const context = !user ? "Not signed in." : paid
      ? `Signed in, ${PLANS[profile!.tier].name} plan${profile?.pro_until ? ` until ${new Date(profile.pro_until).toDateString()}` : ""}.`
      : "Signed in, Free plan.";
    const reply = await askAssistant(history, context);
    return Response.json({ reply, remaining, limit });
  } catch (cause) {
    return fail(cause);
  }
}
