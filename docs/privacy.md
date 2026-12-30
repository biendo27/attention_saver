# Attention privacy policy

Updated December 30, 2026

Attention replaces Chrome’s new tab page with a place to choose a daily goal and run a focus session. You can also ask it to hide distracting feeds or measure time on sites you choose. You can use Attention without creating an account.

**Your workspace stays in your Chrome profile.** The extension has no developer-operated server, analytics service or advertising integration. It does not sync your workspace between devices. Optional photo downloads, city lookup, weather, web search and opening links can contact other services as described below.

## What Attention keeps on your device

| Information | Purpose and retention |
| --- | --- |
| Your optional name, daily goal, completion status and work link | Personalize the greeting and return you to the task. The goal and its link expire at the next 4 a.m. local day boundary, processed when Attention runs. Your name remains until you change or clear it. |
| Notes, tasks, quick links, custom quotations and authors | Keep your work and reminders available across tabs and restarts. You can edit or delete them in Attention. |
| Language, appearance, city name and coordinates, filter settings, timer settings and hidden quotes | Remember your choices. You can change settings, delete the saved city or restore hidden quotes. Turning off a feature can leave its settings in place. |
| Timer state and daily focus totals | Resume sessions and show time spent focusing. The chart shows a week of activity. Older daily totals can remain in local storage until you remove the extension. |

Attention restricts the workspace to trusted extension pages and its background worker. On browsers without that storage control, it moves the workspace and hidden quote preferences to a private IndexedDB database in the extension. That database stays in use after a browser upgrade. It is separate from Insights. A change signal in extension session storage can contain a revision number and photo settings.

If you enable **Change photos by time of day**, Attention saves up to 28 photos with their credits in local Cache Storage. It keeps the next check time and a photo availability marker in extension storage. Turning off the option or disabling background photos clears this cache.

Attention also keeps temporary information in Chrome’s extension session storage. This includes tab and document identifiers, quote selections, feed visits by site, focus time used in reminders, and weather results keyed by city coordinates. A quote identifier can contain the text of a custom quote. When a new feed visit is counted, Attention uses the preceding ten minutes to decide whether to show a repeat-visit reminder.

Turning off a filter or deleting a city can leave temporary entries until Chrome clears the session. Restarting Chrome or disabling, reloading or updating the extension clears [session storage](https://developer.chrome.com/docs/extensions/reference/api/storage#storage_areas).

## What happens on sites you choose

Filters start off. When you enable a site, Attention requests access to its supported addresses. Chrome may already have that permission. Attention uses the page address and structure to find feeds and navigation elements. On Facebook it also checks video sources, player identifiers, visibility and tab focus to keep the wait tied to the current video. This processing happens on your device. Attention does not request Chrome’s history permission or import past visits. Optional Insights can create a new local activity record as described below.

A reminder on a filtered page can show your goal, completion status, a quote and its author, time spent focusing or the number of recent visits. **Anyone who can see the page can see that information.** Avoid putting confidential text in a goal or quote you plan to display. The script that draws the reminder receives the information needed for that site, including a goal identifier. It does not receive your notes, task list, name, city, saved links or work URL. Choosing **Back to work** can open your work URL in that tab.

Turning off a filter removes its access unless another setting still needs it. Pausing a feed keeps the permission and, on Facebook, keeps the video guard active. When you open the popup on a permitted site, Attention can check the current page and its source to offer a rule. The popup can show a verified group, Page, profile or channel name from the source header or link. When you open a Facebook Page, profile or group directly, the popup can use its ID or handle to find or save a category while the page loads. The address alone cannot grant video access or identify the source in activity history.

**Source names.** For saved source rules, Attention can remember the verified name on this device when you open the popup or visit a matching page with tracking enabled. This setting starts on. Names stay separate from activity records. Removing the last rule for a source removes its learned name. Turn off **Remember source names on this device** in **Insights → Settings → Rules** to clear learned names and stop saving them. A name you enter stays with its rule until you clear it or remove the rule. Opening a saved source visits that site.

On Facebook Feed, Watch and Reels, Attention checks the visible player, its video ID, the source link in its heading and the video link or page address. This lets a saved Page, profile or group rule apply to an individual video. If you enable Insights, the verified source and numeric video ID can appear together in local activity records, including for videos viewed in the feed.

When a video opens in Facebook’s larger viewer, Attention checks the click, the video link or player IDs, the poster or media source, and any source heading in the same tab. If the viewer has no heading, Attention can use matching player IDs and the video address to confirm the same clip. It can keep the verified source name in memory for that viewer’s popup. The comparison runs locally. Attention does not save the poster, media address or click coordinates. A Valuable rule for a verified Facebook source allows its videos by default and leaves feed filtering unchanged. You can change either control without enabling time measurement.

## Optional Insights

**Tracking is off when you first install Attention or update from a version without Insights.** On builds that include Insights, you can choose all supported HTTP and HTTPS sites or enter selected domains. Both include subdomains. You can exclude domains. Chrome may grant broader access than the sites you measure. An exclusion prevents recording even when permission still exists. This choice is separate from feed filters and weather.

**What is measured.** Chrome supplies tab, window and idle or lock status. On permitted pages Attention checks the address, visible page structure, navigation and video state to identify the current section or source. It compares an active goal’s work link locally to detect a return. Only the visible, selected tab in a focused window counts. Visible playback can count during inactivity. Locked screens, incognito windows, internal pages and background tabs are excluded. Measurements are estimates and gaps are possible.

**Local history.** Attention keeps the following records in this extension’s IndexedDB database in your Chrome profile. This history is separate from the focus timer and quote lists. Attention does not sync it, send it to an analytics provider or use a remote service to classify a page.

| Record | Contents and retention |
| --- | --- |
| Detailed activity | The latest 90 local calendar dates, including today. Records can include a domain, section, selected canonical paths and identifiers for groups, people, channels, posts or videos (including the source page of a verified video), times and time zone offsets, visit and Focus identifiers, matched work-link status, media state, original and edited labels, rule identifiers, reasons and notes you enter. Page titles, message text, arbitrary query strings and page contents are excluded. |
| Alerts and continuity | Local checkpoints help resume after worker suspension. Alert records can include budget values, time reached, requests, Chrome acceptance, on-page display, clicks and observed returns. Alert details expire with detailed activity. A random session marker in Chrome session storage distinguishes restarts. |
| Older activity | At local day changes and when Attention next runs or reads history, older details are replaced with elapsed time by day, site and group. These totals remain until deleted. **Domains still reveal browsing activity.** |
| Settings | Selected and excluded domains, labels, categories, rules, budgets and reminder choices remain until you change or remove them. A saved rule can identify a site, group, profile, channel or page even after activity is deleted. |

**Who can see reminders.** An on-page alert can show a budget name, elapsed time and threshold. Anyone looking at your screen can see it. You choose whether to grant the separate notification permission. System notifications omit site names, URLs, task text and time totals. At maximum intensity, they can include profanity and insults. They can appear on your lock screen or in your operating system’s notification history. Chrome accepting a notification does not tell Attention whether you saw it.

**Your controls.** Open **Insights → Settings → Access** to stop tracking. This preserves existing data. **Release unused access** can finish reducing a shared permission if a prior prompt or tab closed. Review permissions at `chrome://extensions/`. Removing required access stops measurement. If you also use filters or weather, Chrome may retain permission for them.

In **Export & delete**, remove a day, all activity for a site, or all activity. This covers related notes, totals and affected alerts. Stop tracking first to avoid new records. Export previews let you choose dates and a site. CSV and JSON reports can include domains, sections, dates, times, group, Focus and media status. They exclude reasons, notes, titles, source names, page URLs and identifiers. Reports leave extension storage when downloaded. Delete any copies separately.

## When information leaves your device

- **Optional backgrounds.** Online photos are off by default. When enabled, Attention requests a shared catalog and images from `biendo27.github.io/attention_saver/photos/` on GitHub Pages. It checks daily and can retry after an interrupted download. GitHub receives your IP address, request times and requested file names. The requests omit cookies and referrer information. Attention does not send your goals, saved city or browsing history with these requests. See the [GitHub Privacy Statement](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement).
- **City lookup.** Selecting **Find** requests access to the city search service only. If allowed, Attention sends the search text to `geocoding-api.open-meteo.com`. This also happens when choosing a city for the sunrise and sunset theme with weather off. Once you choose a city, sunrise and sunset are calculated locally. Attention does not request GPS access.
- **Weather.** Attention requests forecast access separately when you enable Weather with a saved city or choose a city with Weather on. If you decline, the city stays saved and Weather turns off. With your permission, Attention sends that city’s latitude and longitude to `api.open-meteo.com` to retrieve conditions. A visible new tab checks on display, on reconnect and every 30 minutes. It can reuse a result for 20 minutes. If a request fails, it can show an older result for the same city with its update time while access is granted. Turning off weather stops automatic forecast updates. It leaves the city and host permissions available for later use.
- **Provider records.** Open-Meteo receives connection information such as your IP address. Its [free API privacy notice](https://open-meteo.com/en/terms) says troubleshooting logs may include coordinates and are deleted after 90 days. Attention omits cookies and referrer information from its API requests.
- **Search and links.** When you submit a web search, Attention passes the query to Chrome’s default search provider. Following a work link, quick link, saved activity page or credit opens the destination under that site’s own privacy policy. Opening a photo credit visits Unsplash or Wikimedia Commons. Displaying the bundled backgrounds, fonts and quotes requires no request to their sources.
- **This policy page.** GitHub Pages serves this page and can log visitor IP addresses for security. See the [GitHub Privacy Statement](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement). The extension does not load this page in the background.

## Your choices

Upgrading from a version before 1.7 turns off filters and forecasts until you choose to enable them again. Your city and filter preferences remain on the device. Chrome can retain earlier permissions. You can review or revoke these permissions, including unused ones, under **Details** for Attention at `chrome://extensions/`. To remove all of Attention’s local extension data, uninstall it. Save anything you need first. Exported quote CSV files contain quote text and authors and stay wherever you saved them. Delete those files separately. Removing the extension cannot erase records held by sites or services you visited.

Attention’s use and transfer of information received from Google APIs will adhere to the [Chrome Web Store User Data Policy](https://developer.chrome.com/docs/webstore/program-policies/policies), including the Limited Use requirements. Attention does not sell your data or use it for advertising, profiling for credit decisions or lending.

## Contact

For private questions about a Chrome Web Store installation, use the developer contact on the Attention item page. For general questions, you can [contact the maintainer through GitHub](https://github.com/biendo27/attention_saver/issues). GitHub issues are public. Do not post private notes, installation links, account details or screenshots containing personal information.
