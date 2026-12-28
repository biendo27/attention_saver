# Attention for Chrome

Set one daily goal on your Chrome new tab. Choose **Start now** to start a focus timer. On YouTube, you can hide home recommendations while keeping the Subscriptions menu. Feed filters are optional.

On builds with [Insights](docs/README.md#review-time-in-chrome), press **I** on a new tab to choose which sites to measure and set a daily budget. Tracking starts off. Activity stays in this Chrome profile. [Review the data kept on your device](docs/privacy.md#optional-insights) before turning it on.

[View in Chrome Web Store](https://chromewebstore.google.com/detail/attention/daoccffdkcpoiofdcknpkjcefjgofgpn) · [See how it works](https://biendo27.github.io/attention_saver/focus/) · [Install locally](#try-it-locally) · [User guide](docs/README.md) · [Privacy](https://biendo27.github.io/attention_saver/) · [Support](https://github.com/biendo27/attention_saver/issues)

The Store listing is rated **Mature** and may require Google sign-in. Already using a local copy? [Back up your data before switching](docs/README.md#switch-to-a-different-extension-id).

![Attention showing a goal for the day](docs/focus/daily-goal.png)

Goals, notes and focus history stay in your Chrome profile. Anyone viewing a filtered page may see your goal. Weather and online photos are optional. Some reminders contain strong language. See [what leaves your device](docs/privacy.md#when-information-leaves-your-device) before enabling extra features.

## Try it locally

Use desktop Chrome 120 or newer. Already using Attention? [Back up your data before switching installations](docs/README.md#switch-to-a-different-extension-id). On Linux, install [Node.js](.node-version), the pnpm version in [package.json](package.json) and unzip. From a fresh checkout run

```sh
pnpm install --frozen-lockfile
pnpm release
```

Open `chrome://extensions/`, enable **Developer mode**, choose **Load unpacked** and select `release/attention`. Keep that folder in place. Open a new tab and [start a focus session](docs/README.md#start-a-focus-session).

## Contribute

[Read the contribution guide](docs/CONTRIBUTING.md) for issue reports and pull requests. [Report vulnerabilities privately](docs/SECURITY.md).

[Check CI runs](https://github.com/biendo27/attention_saver/actions/workflows/ci.yml) or run `make help` to see local checks and release commands. Start with the [development guide](docs/development.md) and [branch and release workflow](docs/development.md#branches-and-releases). For bug reports, include Chrome and Attention versions and steps using sample data. Leave out goals, browsing history, private links and profile exports.

Follow the [community guidelines](docs/CODE_OF_CONDUCT.md). Use a PR title like `fix(feeds): preserve subscriptions` or `docs: clarify setup`. See the [accepted title types](.github/workflows/pr-title.yml).

## License

Copyright © 2026 Attention contributors. The original Attention code is licensed under the [GNU GPL version 3 or any later version](LICENSE) (`GPL-3.0-or-later`). It comes without warranty. See [credits and licenses](docs/credits.md) for third-party terms, including photographs, fonts and quotes.
