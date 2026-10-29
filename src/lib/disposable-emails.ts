// The most common throwaway-email services. Free plans need a permanent address, so the
// signup form rejects these and the server gives accounts on them no free runs.
const DISPOSABLE = new Set([
  "mailinator.com", "guerrillamail.com", "guerrillamail.net", "sharklasers.com", "10minutemail.com", "10minutemail.net", "tempmail.com",
  "temp-mail.org", "temp-mail.io", "tempmailo.com", "throwawaymail.com", "yopmail.com", "yopmail.net", "getnada.com", "nada.email",
  "trashmail.com", "dispostable.com", "maildrop.cc", "mailnesia.com", "mintemail.com", "fakeinbox.com", "emailondeck.com",
  "moakt.com", "tmail.ws", "tmpmail.org", "mohmal.com", "burnermail.io", "spamgourmet.com", "mailcatch.com", "inboxkitten.com",
  "1secmail.com", "1secmail.org", "1secmail.net", "dropmail.me", "emailfake.com", "fakemail.net", "mail.tm", "mail.gw", "tempr.email",
]);

export const isDisposableEmail = (email: string) => DISPOSABLE.has(email.trim().split("@")[1]?.toLowerCase() ?? "");
