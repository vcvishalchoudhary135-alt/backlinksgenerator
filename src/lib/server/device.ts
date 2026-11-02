// Turns a user agent into a short summary such as "Chrome · Windows · Desktop".
// Only this summary is stored, never the raw user agent.
export function describeDevice(userAgent: string | null) {
  const ua = userAgent ?? "";
  if (!ua) return null;
  const browser =
    /Edg\//.test(ua) ? "Edge" :
    /OPR\/|Opera/.test(ua) ? "Opera" :
    /SamsungBrowser/.test(ua) ? "Samsung Internet" :
    /Firefox\/|FxiOS/.test(ua) ? "Firefox" :
    /Chrome\/|CriOS/.test(ua) ? "Chrome" :
    /Safari\//.test(ua) ? "Safari" : "Other browser";
  const os =
    /Windows NT/.test(ua) ? "Windows" :
    /iPhone|iPad|iPod/.test(ua) ? "iOS" :
    /Android/.test(ua) ? "Android" :
    /Mac OS X|Macintosh/.test(ua) ? "macOS" :
    /CrOS/.test(ua) ? "ChromeOS" :
    /Linux/.test(ua) ? "Linux" : "Other OS";
  const type =
    /iPad|Tablet/.test(ua) || (/Android/.test(ua) && !/Mobile/.test(ua)) ? "Tablet" :
    /Mobi|iPhone|Android/.test(ua) ? "Mobile" : "Desktop";
  return `${browser} · ${os} · ${type}`;
}
