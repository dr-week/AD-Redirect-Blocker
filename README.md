# AD Redirect Blocker

A lightweight Chrome/Edge Manifest V3 extension to block unexpected redirects, auto-open popup behavior, and suspicious ad-based navigation.

## Features

- Blocks suspicious `main_frame` and `sub_frame` navigation requests
- Detects and suppresses popup-style `window.open`, `location.assign`, and `location.replace` calls
- Observes injected DOM elements such as `iframe`, `script`, `a[target="_blank"]`, and `form[target="_blank"]`
- Records suspicious behavior into an internal runtime event log
- Includes options UI for toggling protection, debug mode, and logging
- Shows the current extension version in the UI

## Repository Structure

- `manifest.json` — Chrome/Edge extension metadata and permissions
- `core/service-worker.js` — background request blocking and behavior logging
- `core/content-script.js` — in-page popup/suspicious DOM interception
- `ui/` — popup, options, log, TODO, and chat UI pages
- `data/storage.js` — shared storage helper module

## Installation

1. Open Chrome or Edge and go to `chrome://extensions` or `edge://extensions`.
2. Enable `Developer mode`.
3. Click `Load unpacked`.
4. Select this repository folder.
5. Open the extension options and enable protection.

## Development

- Modify source files in `core/`, `ui/`, and `data/`.
- Reload the unpacked extension after edits.
- Use `ui/log.html` to inspect runtime logging behavior.
- Export logs from `ui/log.html` to JSON or text and save them into the `logs/` folder for later review.

## Contributing

Contributions are welcome. Please file issues for bugs and enhancement requests.

## License

This project is licensed under the MIT License. See `LICENSE` for details.
