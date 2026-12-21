---
title: "About"
heading: "About free-toolkits"
lead: "A collection of free web tools that run entirely in your browser — no uploads, no account, no processing server."
description: "free-toolkits is a collection of free, 100% client-side web tools by Aris Supriyanto: your files and text are processed on your device, never uploaded to a server."
---

## What is this?

free-toolkits is a collection of web utilities for everyday needs and technical work: compressing and converting images, merging PDFs and adding watermarks, formatting JSON, calculating taxes and zakat, checking security, and dozens of Security Lab missions for learning pentesting in a safe virtual world. The site is built in Indonesian first, with an English version rolling out in stages, and is designed to be used from a phone as well as a desktop.

## The zero-upload principle

Most online tool sites upload your file to their servers. This one does not: **every tool processes files and text directly on your device**, using JavaScript and WebAssembly running in your browser. There is no account, no upload, and no server receiving the contents of your files — because there is no processing backend at all.

The honest trade-off: processing speed depends on your device, and very large files can feel heavy on an older phone. In return, your sensitive documents never leave your device. The details are on the [privacy page](/en/privacy/).

## Who made it?

free-toolkits is built and maintained by **Aris Supriyanto**, a software developer from Yogyakarta, Indonesia. The project started from a simple need: the small tools people reach for often, without having to trust someone else's server with private files.

- GitHub: [github.com/arissupriy](https://github.com/arissupriy)
- LinkedIn: [linkedin.com/in/arissupriy](https://www.linkedin.com/in/arissupriy)

Want to say hello, report a bug, or suggest a new tool? See the [contact page](/en/contact/).

## The technology behind it

- **Astro** for light, fast-loading static pages.
- **WebAssembly** (Go and TinyGo) for heavy processing such as PDF work and cryptography, run in Web Workers so the page stays responsive.
- **SQLite WASM and xterm.js** for the Security Lab's virtual world.
- **Cloudflare** as the static file host.
- **PWA** — the site can be installed on your home screen, and many tools keep working offline after the first visit.

The third-party components this site uses — their names, installed versions, and licences — are listed openly at [/licenses.txt](/licenses.txt), generated from the actual dependency metadata every time the site is built.

## There is only one official site

The official free-toolkits exists only at **arc.ai.id**. Other sites using the same name, look, or tool list are not ours — do not enter sensitive files or text there, because the zero-upload promise on this page applies only on the official domain.

How to verify you are in the right place:

- Check your browser's address bar: the domain is exactly **arc.ai.id**, not a look-alike (swapped letters, extra words, or a different domain).
- The official link is also listed on the maker's profiles on [GitHub](https://github.com/arissupriy) and [LinkedIn](https://www.linkedin.com/in/arissupriy).
- The official site never asks for an account, a password, payment, or a file upload to use its tools. If a site claiming to be free-toolkits asks for any of that, it is not us.

## Is it free?

Yes. Every tool is free to use, with no account and no usage limits from us. If a tool has technical limits (file size, supported formats), those limits are stated plainly on the tool's own page.
