# YouTube Channel ID Copier

On a YouTube channel page, click the toolbar icon (or press **Alt+Shift+Y**). The extension:
1. Finds the channel ID (`UC…`, 24 chars) and copies it to the clipboard.
2. Shows the ID in the popup (with a Copy button if auto-copy fails).
3. Checks whether the channel exists on altcensored.com:
   - exists: shows "Copied!" and an **Open on altcensored.com** link
   - missing: shows `Does not Exist: UC…`
   - check failed: shows `Could not check altcensored.com (reason)`

If no channel ID is found, it shows "Channel ID not found." and copies nothing.

## Install (Chrome / Chromium)
1. Open `chrome://extensions/`
2. Enable **Developer mode** (top right)
3. Click **Load unpacked**
4. Select this `youtube-channel-id-copier/` directory
5. Optional: pin the extension from the puzzle-piece menu.

## Update / reload
After changing any file: open `chrome://extensions/` and click the **reload** arrow on the extension's card. Accept any new permission prompt.

## First-time setup for the altcensored check
altcensored.com uses a bot challenge. Open https://altcensored.com once in the same browser and let it finish. Otherwise the check reports `(bot challenge)`.

## Keyboard shortcut
Default **Alt+Shift+Y**. Change it at `chrome://extensions/shortcuts`.

## How it works
Supports `/@handle`, `/channel/UC…`, `/c/name`, `/user/name`. For `/channel/UC…` the ID comes from the URL. Otherwise the page re-fetches its own URL (same-origin) and reads, in order: `meta[itemprop=channelId]`, `link[rel=canonical]`, `channelMetadataRenderer.externalId`, `urlCanonical`. This avoids stale data after YouTube's in-app navigation. If the fetch fails, the live DOM / `ytInitialData` is used.

The altcensored check opens `altcensored.com` in a brief background tab, fetches `/channel/<ID>` from inside it (so the challenge cookie is sent), then closes the tab. Expect about a second of delay.

## Permissions
`activeTab`, `scripting`, `clipboardWrite`, and host access to `https://altcensored.com/*`. The only data sent anywhere is the channel ID in a request to altcensored.com. Nothing is collected or stored.

## Limitations
- Video, watch, Shorts and home pages report "not found" on purpose (their IDs belong to the uploader).
- The fallback path (if the page fetch is blocked) can be stale after in-app navigation.
- "Missing" is detected by HTTP 404 or the text "Page not found"; a change to altcensored.com's error page could break this.
- Depends on YouTube's current markup.
