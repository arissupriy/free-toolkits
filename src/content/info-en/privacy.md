---
title: "Privacy Policy"
heading: "Privacy Policy"
lead: "In short: your files and text are processed on your own device. We do not receive, store, or see them."
description: "free-toolkits privacy policy: every tool runs 100% in your browser with no uploads and no account, no tracking scripts, and local data stays on your device."
---

*Last updated: December 27, 2026.*

## Data you process in the tools

Every tool on free-toolkits runs **entirely in your browser** (client-side). The files you open, the text you type, and the results are not sent to our servers — there is no processing server to receive them. Closing the tab ends that processing.

One optional, openly stated exception: **AI Arena online battle mode**. Every tool processes your data on your device and does not upload your files, but online battle sends moves, cube state, the model name you enter, and match times to our match server so two models on different devices can meet; the room is deleted after the match (within about an hour of finishing). No account, no cookies, no chat, no analytics, and replays are not stored on the server. If the host chooses to publish results, attempts with server-verified replay hashes appear on a public data board under the user-entered model name (self-reported, not an official global leaderboard). Single mode and one-browser battle stay fully local.

Another openly stated exception: the [Site Reachability Checker](/tools/site-reachability-checker/) tool exists to contact the address *you yourself* enter, directly from your browser, to check whether that site is reachable. That request goes to your chosen destination, not to us.

## Accounts and tracking

- **No accounts** — there is no registration, login, or user profile.
- **No third-party analytics or tracking scripts** on this site's pages.
- **No tracking cookies.** This site does not set cookies to follow your activity.

## Data stored on your device

Some features store preferences **in your own browser** (localStorage and IndexedDB), never sent to us, including:

- light/dark theme and sidebar state;
- tools you pinned and tools you recently used (deletable via the "Clear history" button on the homepage);
- preferences for process-finished notifications and OCR language;
- Security Lab mission progress;
- **Edit PDF autosave drafts** (when enabled, on by default): a copy of the PDF you are editing, overlay elements, pasted images, and form entries, stored in your device's IndexedDB so the edit can be recovered if the tab closes. This can be turned off and deleted on the Edit PDF page, and is also deleted via the "Clear history" button on the homepage;
- **Markdown Editor autosave drafts**: the Markdown text you are writing, stored in your device's localStorage for recovery; deletable on that tool's page and via "Clear history";
- **explicitly saved projects**: when you press "Save project" and give it a name in a studio (Photo Editor, CSV Studio, PDF Reader & Annotator, Edit PDF, Social Image Maker, Screenshot Studio, Markdown Suite), the editor state — including a copy of the image or PDF you are editing — is stored in your device's IndexedDB so you can reopen it. A tool never saves your project or a copy of your last file automatically; a project exists only because you pressed save, it is listed with its size in the [Privacy Center](/en/privacy-center/), and it can be deleted per project there or in the studio. The "Clear history" button on the homepage does *not* delete saved projects (that is work you deliberately saved); the delete-all button in the Privacy Center does;
- drafts and preferences of other tools you use (for example business documents, CVs, prayer schedules, custom Truth or Dare cards, code playgrounds) — the exact list on your device, with sizes, is shown in the [Privacy Center](/en/privacy-center/).

You can view and delete all of it at any time through the [Privacy Center](/en/privacy-center/) — a dashboard that reads your device's local storage and provides a delete-all button — or through your browser settings (clear site data for arc.ai.id). The Service Worker also stores copies of the site's public files on your device so pages load quickly and can open offline; those are site files, not your data. If you press "Save for offline" on a tool page, a complete copy of that tool (page, chunks, and where needed its wasm/vendor modules) is stored explicitly, with its size shown and confirmation for heavy files — no silent heavy downloads — and listed in the Privacy Center for per-tool deletion. Installing the site as an app (PWA) adds no tracking of any kind.

The "Drop a file" area on the homepage only reads the first few bytes of your file on your device to guess its type and suggest a tool. That file is not stored, not uploaded, and not carried to the tool page — you drop it again there.

## Official domain

This policy applies only to the official site at **arc.ai.id**. Imitation sites with a similar name or look are outside our control and are not bound by the zero-upload promise above — always check the domain in your browser's address bar. How to verify is explained on the [About page](/en/about/).

## Hosting

This site's static files are hosted on **Cloudflare**. As hosting providers generally do, Cloudflare processes standard connection metadata (for example, IP address and browser type) to serve pages and keep the network secure, in line with their privacy policy. That metadata does not contain the contents of files or text you process in the tools.

## Outbound links

The contact page and some tools link to other sites (for example GitHub and LinkedIn). Once you open them, the destination site's privacy policy applies.

## Policy changes

If the way this site handles data changes, this page is updated and the date above is changed. Privacy questions can be sent via the [contact page](/en/contact/).
