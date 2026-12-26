const $ = (id) => document.getElementById(id);

// Runs inside the YouTube tab. Must be self-contained.
async function findChannelId() {
  const UC = "UC[\\w-]{22}";
  const path = location.pathname;

  let m = path.match(new RegExp("^/channel/(" + UC + ")(?:/|$)"));
  if (m) return m[1];

  // Only channel pages; video pages etc. would yield the uploader's ID.
  if (!/^\/(@[^/]+|c\/[^/]+|user\/[^/]+)(\/|$)/.test(path)) return null;

  const extract = (doc, text) => {
    const meta = doc.querySelector('meta[itemprop="channelId"]')?.content;
    if (meta && new RegExp("^" + UC + "$").test(meta)) return meta;
    const canon = doc.querySelector('link[rel="canonical"]')?.href || "";
    m = canon.match(new RegExp("/channel/(" + UC + ")"));
    if (m) return m[1];
    m = text.match(new RegExp('"channelMetadataRenderer":\\{.{0,4000}?"externalId":"(' + UC + ')"', "s"));
    if (m) return m[1];
    m = text.match(new RegExp('"urlCanonical":"[^"]*?channel(?:\\\\u002F|\\\\/|/)(' + UC + ')"'));
    return m ? m[1] : null;
  };

  // Fresh HTML for the current URL: immune to stale SPA state.
  try {
    const html = await (await fetch(location.href, { credentials: "omit" })).text();
    const id = extract(new DOMParser().parseFromString(html, "text/html"), html);
    if (id) return id;
  } catch (e) {}

  // Fallback: live DOM plus embedded page data (may be stale after SPA navigation).
  return extract(document, JSON.stringify(window.ytInitialData?.metadata || ""));
}

async function copy(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch (e) { return false; }
}

// "yes" | "no" | "unknown: <reason>". Runs the fetch inside a background
// altcensored.com tab so the request is first-party (carries the bot-challenge cookie).
async function existsOnAltcensored(id) {
  let tab, last = "no response";
  const probe = async (id) => {
    const r = await fetch("/channel/" + id, { credentials: "include" });
    return { status: r.status, url: r.url, text: r.ok ? await r.text() : "" };
  };
  try {
    tab = await chrome.tabs.create({ url: "https://altcensored.com/", active: false });
    for (let i = 0; i < 8; i++) {
      await new Promise((r) => setTimeout(r, 1000));
      let v;
      try {
        [{ result: v }] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: probe, args: [id] });
      } catch (e) { last = e.message; continue; }
      if (!v) continue;
      if (v.status === 404 || /Page not found/i.test(v.text)) return "no";
      if (v.url.includes(".within.website")) { last = "bot challenge"; continue; }
      if (v.status >= 200 && v.status < 300) return "yes";
      last = "status " + v.status;
    }
  } catch (e) { last = e.message; }
  finally { if (tab) chrome.tabs.remove(tab.id).catch(() => {}); }
  return "unknown: " + last;
}

(async () => {
  let id = null;
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab && /^https:\/\/(www\.|m\.)?youtube\.com\//.test(tab.url || "")) {
      const [res] = await chrome.scripting.executeScript({
        target: { tabId: tab.id }, world: "MAIN", func: findChannelId,
      });
      id = res?.result || null;
    }
  } catch (e) {}

  if (!id) {
    $("msg").textContent = "Channel ID not found.";
    $("msg").className = "err";
    return;
  }
  $("id").textContent = id;
  const btn = $("copy");
  const exists = await existsOnAltcensored(id);
  const note = exists === "no" ? "Does not Exist: " + id
    : exists.startsWith("unknown") ? "Could not check altcensored.com (" + exists.slice(9) + ")" : "";
  if (exists === "yes") {
    $("link").href = "https://altcensored.com/channel/" + id;
    $("link").hidden = false;
  }
  if (await copy(id)) {
    $("msg").textContent = note || "Copied!";
    $("msg").className = exists === "yes" ? "ok" : "err";
  } else {
    $("msg").textContent = (note ? note + " — " : "") + "Auto-copy failed. Click Copy:";
    $("msg").className = "err";
    btn.hidden = false;
    btn.onclick = async () => {
      if (await copy(id)) { $("msg").textContent = note || "Copied!"; $("msg").className = exists === "yes" ? "ok" : "err"; btn.hidden = true; }
    };
  }
})();
