# Attention for Chrome

[Homepage](https://biendo27.github.io/attention_saver/focus/) · [User guide](docs/README.md) · [Privacy](docs/privacy.md) · [Development](docs/development.md) · [CI runs](https://github.com/biendo27/attention_saver/actions/workflows/ci.yml)

Set one daily goal on your new tab, start a focus timer and bring that goal back into view when you open a distracting feed. Choose which sites to filter. On YouTube, for example, you can hide recommendations while keeping your subscriptions.

![Attention showing a goal for the day](docs/focus/daily-goal.png)

Goals, notes and focus history stay in your Chrome profile. Weather and site filters are optional. Some reminders contain strong language. See [what leaves your device](docs/privacy.md#when-information-leaves-your-device) before enabling extra features.

## Try it locally

Use desktop Chrome 120 or newer. On Linux, install [Node.js](.node-version), the pnpm version in [package.json](package.json) and unzip. From a fresh checkout run

```sh
pnpm install --frozen-lockfile
pnpm release
```

Open `chrome://extensions/`, enable **Developer mode**, choose **Load unpacked** and select `release/attention`. Keep that folder in place. [Read the migration guide](docs/README.md#switch-to-a-different-extension-id) before switching to another installation.

## Contribute

Run `make help` to see local checks and release commands. Start with the [development guide](docs/development.md) and [branch and release workflow](docs/development.md#branches-and-releases). For bug reports, include Chrome and Attention versions and steps using sample data. Leave out goals, browsing history, private links and profile exports.

## License

Copyright © 2026 Attention contributors. The original Attention code is licensed under the [GNU GPL version 3 or any later version](LICENSE) (`GPL-3.0-or-later`). It comes without warranty. See [credits and licenses](docs/credits.md) for third-party terms, including photographs, fonts and quotes.
