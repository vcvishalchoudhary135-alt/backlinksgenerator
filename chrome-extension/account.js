// Runs only on backlinkgenerator.in. Copies the signed-in user's display name and email (never the
// login token) into the extension's local storage so the popup can greet them. Clears it on sign-out.
(() => {
  const read = () => {
    try {
      const key = Object.keys(localStorage).find(k => /^linkpulse-(?!admin-).*-auth-token$/.test(k));
      if (!key) return null;
      const user = JSON.parse(localStorage.getItem(key))?.user;
      if (!user?.email) return null;
      const m = user.user_metadata || {};
      return { name: (m.full_name || m.name || user.email.split("@")[0]).slice(0, 60), email: user.email, avatar: m.avatar_url || m.picture || "" };
    } catch { return null; }
  };
  let last = "";
  const sync = () => {
    const acct = read();
    const sig = JSON.stringify(acct);
    if (sig === last) return;
    last = sig;
    acct ? chrome.storage.local.set({ account: acct }) : chrome.storage.local.remove("account");
  };
  sync();
  setInterval(sync, 4000); // sign-in and sign-out happen without a page reload
})();
