# Attention for Chrome

[Attention for Chrome](https://biendo27.github.io/attention_saver/focus/) puts a daily goal and a focus timer on your new tab. Start a Pomodoro session, then choose which feeds to hide. On YouTube, you can replace the home feed with your goal and keep the Subscriptions menu.

[Install](#install-attention) · [Support](https://github.com/biendo27/attention_saver/issues) · [Start a session](#start-a-focus-session) · [Filter feeds](#filter-feeds) · [Keyboard shortcuts](#keyboard-shortcuts) · [Privacy](https://biendo27.github.io/attention_saver/) · [Development](./development.md) · [Credits](./credits.md)

![A daily goal on the new tab, with the focus control at the top left and time spent focusing at the top right](./images/1.3.2/ready.jpg)

## Install Attention

Use one copy at a time in desktop Chrome 120 or newer. If you already use a local build, read [how to switch installations](#switch-to-a-different-extension-id) before installing another copy.

### From the Chrome Web Store

[View in Chrome Web Store](https://chromewebstore.google.com/detail/attention/daoccffdkcpoiofdcknpkjcefjgofgpn) and select **Add to Chrome**. Review the permissions and confirm. Open a new tab to get started.

The Store’s **Mature** rating reflects strong language in new-tab reminders, feed reminders and Facebook video warnings. If the listing is unavailable, try signing in with an adult Google account.

### With a local build

1. [Build from source](../README.md#try-it-locally) to create `release/attention` or extract a ZIP from a trusted source into a folder you will keep.
2. Open `chrome://extensions/`, turn on **Developer mode** and choose **Load unpacked**. Select the folder that directly contains `manifest.json`. [Chrome’s illustrated instructions](https://developer.chrome.com/docs/extensions/get-started/tutorial/hello-world#load-unpacked)
3. Keep the folder in place. Moving it or changing profiles can give you a separate installation.

### First launch

Pin Attention from Chrome’s Extensions menu. Open the toolbar popup and select **English** or **Tiếng Việt** next to the Attention logo. Switching languages preserves the text you entered. Open a new tab and keep Attention’s page if Chrome asks. If another extension controls new tabs, disable that extension first. [Insights](#review-time-in-chrome) stays off until you enable tracking.

Feed filters and weather start off. You can use goals and the timer without granting access to any website. **Built-in reminders on new tabs and feeds contain profanity, as do Facebook video warnings.** Your goal can appear on sites you choose to filter, so pick wording you are comfortable showing on screen. Read the [privacy policy](https://biendo27.github.io/attention_saver/) or its [offline copy](./privacy.md).

## Change the background by time of day

By default the new tab uses a bundled daily photo. In **Settings**, leave **Background photo** on and enable **Change photos by time of day** for a morning, afternoon, sunset and night scene. They change at 5 a.m., 11 a.m., 5 p.m. and 8 p.m. on your local clock. A running focus session keeps its scene.

Attention downloads up to seven days of photos from GitHub Pages in the background and checks daily for the next set. New tabs use cached images or a built-in scene while offline. Turn off the option to clear downloaded photos. See [what leaves your device](./privacy.md#when-information-leaves-your-device).

## Start a focus session

1. On a new tab, type your goal and press **Enter** or click **Save**. Press **Enter** again or select **Start now** at the top left. Before your first session, a second start button below the goal shows the configured duration.
2. To open a document when you start, hover over the goal or use **Tab** to reach [Goal options](./images/1.6.0/goal-menu.jpg). Choose **Add work link**, enter the full address and press **Enter**. Prefer an HTTPS address without login details.
3. The [focus timer](./images/1.6.0/focus.jpg) shows time left. The arc shows time elapsed. Use **Pause** and **Resume** as needed. Choose **Back to new tab** to minimize the timer. Select the small timer to expand it again without changing its paused state.
4. Use **Return to work** to resume the same session and reopen the work link. The square button at the top stops the session. A completed focus interval starts a break automatically. Start the next interval when you are ready.

The defaults are 25 minutes of focus and 5 minutes of rest. Change them in **Settings**. Select **Focused Today** at the top right to see the past week. Paused time and breaks do not count.

Select the goal text to edit it. Use the checkbox to mark it complete, then choose **Set another goal** if needed. The day starts at **4 a.m. on your device**. At that boundary the old goal expires, even if unfinished. Tasks, links, notes and focus totals carry over.

## Tasks, notes and quick links

Open the gear at the bottom left for **Tools** and **Settings**.

- In **Tasks**, press **Enter** to add a task. Double-click a row to edit it. Use **Set as daily goal** from its menu to copy the text into a goal. The task keeps its own checkbox. The new goal starts without a work link. Shorten a long task to fit the goal field when prompted.
- Drag a task or quick link to reorder it. Press **Esc** during a drag to cancel. To add a quick link, enter the full address and optionally give it a name.
- Task and link drafts stay in this tab when you switch panels. Save or discard them before reloading or closing the tab.
- **Notes** saves as you type. Use **Check saved notes** after a connection error or **Copy draft** to keep a separate copy. If another tab saved changes first, choose **Save my draft** to keep your version or **Load saved notes** to use the other version.

## Keyboard shortcuts

Click the tab background first if Chrome’s address bar has focus. Most shortcuts are inactive while you type. Close an open panel before switching tools.

| Key | Action |
| --- | --- |
| **G** | Enter or edit the daily goal |
| **T** · **N** · **L** | Open Tasks, Notes or Quick links |
| **↑** / **↓** | Select a task from the empty task input or a task checkbox |
| **Alt + Enter** | Set the selected task as today’s goal |
| **Alt + ↑** / **Alt + ↓** | Move the focused task or link |
| **F** · **W** | Open Focus time or Weather |
| **I** | Open Insights |
| **/** | Search the web with Chrome’s default provider. Press **Enter** to open results in another tab. |
| **,** · **?** | Open Settings or Keyboard shortcuts |
| **Esc** | Dismiss a menu or panel, or cancel a goal edit |
| **Alt + Q** | Open quote options on a filtered feed |

## Review time in Chrome

**Insights is off when you first install Attention or update from a version without Insights.** On a build that includes Insights, click the new tab background and press **I**, or open **Insights** in the toolbar popup. You can use it with every feed filter off.

1. Choose **All supported sites** or **Only sites I choose**. Enter domains without paths. Each domain includes its subdomains. An exclusion always wins. Chrome can still grant access to an excluded site as part of a broader permission.
2. Enter a daily **Wasted** budget. The initial value is 30 minutes. Select **Enable tracking** to request site access and idle detection. Choose **Not now** to leave tracking off.
3. Choose whether to allow system notifications separately. At the default settings you get a warning at 24 minutes and another at 30 minutes, on a matching page and through Chrome if allowed. **Strong language can appear on a lock screen.** Choose **On page only** to decline. Change channels and limits under **Budgets**. A limit never blocks a site. If a native player is fullscreen, exit fullscreen to use the alert buttons.
4. Under **Settings → Reminders**, adjust intensity, profanity, optional questions after long visits and the review schedule. Preview both thresholds for on-page and system alerts before saving. Click the alert text or use **Back to work** to return to your goal. The examples use the configured daily budget and send no notifications. Level 0 shows facts only. Level 5 can include explicit personal insults when profanity is enabled. These choices apply to Insights. Built-in feed quotes and Facebook video warnings have their own behavior.

Only the visible tab in the focused Chrome window counts. Time pauses outside Chrome, while locked and by default after two minutes idle. Visible video playback can still count during idle time. A locked video is recorded separately from playback. Incognito windows, internal pages, unsupported pages and unverified intervals are skipped. A sleeping computer or a missing page response can leave gaps. If a fully loaded page stays active but stops responding to Attention, Insights marks the day incomplete and leaves it out of comparisons. Insights days start at local midnight. The goal and Focus day still start at 4 a.m.

### Find and correct a visit

**Overview** splits measured time into Valuable, Wasted, Neutral and Unclassified. The percentage uses all four groups. Select a total, a day or a source to open **Activity**. If you opened the same video from different sources, **Saved page** shows one total labeled **Multiple sources**. Select it to see where each visit came from.

Search by site, group, profile, channel or section, filter by group or select **During Focus**. Vietnamese searches work with or without accents. Expand a row to see the original and current label, the matching rule and the preceding visit when observed. You can correct the whole visit, add a private note, mark it unplanned, record a reason or skip the question. Activity can split a single visit into several rows, for example when Focus ends.

Facebook and YouTube start as Wasted. Other sites start as Unclassified. Open the Attention popup, check the name and choose a **Category** from the menu. It includes your own categories. The first option follows the broader rule when one exists. For example, **Site rule (Wasted)** follows later changes to the site's category. Choosing **Wasted** directly keeps this source in that category. Choosing a category saves it immediately. Use **Undo** before closing the popup to reverse the last change. The daily total below the card covers all tracked sites.

To mark a Facebook Page, profile or group as **Valuable**, open it directly and choose that category in the popup. This leaves the rest of Facebook unchanged. You can save the category while the source loads. The status below the menu shows which category applies until Attention verifies the source. Attention checks again automatically, or you can select **Retry**. When Facebook opens a video from that source as a Reel in the same tab, the exception can follow the clip you clicked.

On **Feed, Watch and Reels**, open the popup to see which source Attention recognized for the largest visible player. When the player’s own heading and video ID agree with the video link or address, the matching Page, profile or group rule can apply even if you opened the video directly. A group named alongside a member in the same heading takes priority. Links in comments or captions do not identify the source. A source exception applies only to the verified player. If two videos are equally prominent, the source is unclear or the clip changes, the usual controls apply until Attention can verify the current video.

In **Settings → Rules**, paste a direct link to a Facebook Page, profile, group or YouTube channel to add a source. A YouTube @handle also works. To identify an unnamed group, select its rule and choose **Open group**. Attention can pick up the name on a permitted, verified visit, or when you open the popup there. You can also enter a **Name in Attention**. Clearing that field restores the original name when available. Turn off **Remember source names on this device** to clear automatically learned names and keep your own names.

Search **Settings → Rules** by name or website. Search covers every page of results. Use the arrows below the list to browse. After editing a match, press **Esc** to cancel or choose **Save rule** to return to your search. To delete a rule, choose **Remove rule**, check the source shown and confirm. Leave the history option unchecked to leave past visits unchanged.

A manual label wins, followed by a specific page, verified source, section and site, in that order. New rules apply going forward. Preview the number of affected segments before updating retained history. Manual labels are preserved. Change a supported feed or video control independently using **Edit rule**. Marking a verified Facebook group, page or profile Valuable allows its videos by default and leaves feed filtering unchanged. Use the popup switches to override either choice for that source. A manual label on a past visit does not change protection. If the source cannot be verified, the exception pauses. A filter must be enabled for that site before these controls apply.

### Understand alerts and reviews

**Patterns** shows when time was lost, site transitions, repeat visits and reasons you supplied. Missing answers stay unknown. In **Review**, the period picker offers **Last 7 full days** (ending yesterday) and **Previous week** (Monday through Sunday), as well as individual dates and custom ranges. When a comparison offers **View evidence**, the timeline shows each period’s subtotal. Select **Back to Review** to return to the same dates and reading position. The default reminder is at 8 p.m. local time, with a weekly check on Sunday. A dot on the extension icon signals a review. Comparisons require matching measurement rules and data on each day. When a day is incomplete because tracking started, stopped, changed scope or lost data, Attention omits comparisons and weekly projections that need it. Deleting part of a day has the same effect. Eight-hour workdays and a repeated week are illustrations based on measured time.

When a review is due, a dot appears on the toolbar icon and **Review** shows **Today** or **Past week**. Open it to see the scheduled period. The weekly review covers the seven full days ending yesterday and takes precedence if both are due. You can still choose **Today** in the period picker.

Choose **View evidence** on an alert to inspect the supporting activity. Clicking the reminder text or **Back to work** opens your current work link, goal or goal editor in a new tab. A click and a measured return are separate. A return requires observing the matching work link within five minutes. Chrome can accept a system notification while Do Not Disturb delays its display. Attention cannot tell whether you read it.

### Stop tracking or delete history

Open **Insights → Settings → Access** and select **Turn off tracking**. This keeps saved history. Filters can retain site access. If Chrome could not narrow a shared grant, select **Release unused access** and review the remaining permissions at `chrome://extensions/`.

**Settings → Export & delete** offers a CSV or JSON preview for selected dates and an optional site. Delete one day, a site across all days or all activity. Deletion includes affected alerts, notes and older totals. Rules and budgets stay until you change them. The latest 90 local dates include details. Older dates retain only time by day, site and group. A site name can reveal browsing activity. See [optional Insights data](./privacy.md#optional-insights). If storage fails, a **!** badge warns that recording stopped. Free space or delete activity and check the status before retrying.

## Appearance and weather

Double-click the greeting to change your name. Use the clock menu to switch to 24-hour time. Under **Settings**, choose **System**, **Light**, **Dark** or **Sunrise & sunset**. To override the appearance on one site, open **Customize feed sections**, select the site and change **Card theme**. Choose **Follow Attention** to return to the shared theme.

**Sunrise & sunset** and **Weather** share a city. Both city pickers send the search text to Open-Meteo when you submit it and grant access. Once you select a city, sunrise and sunset are calculated locally, even offline. The next change is shown in device time. You can leave forecasts off. When you turn on Weather with a saved city, or choose a city with Weather on, Attention asks for separate forecast access. Declining that request keeps your city and turns Weather off. You can enable it later in Settings. [Weather privacy and controls](./privacy.md#when-information-leaves-your-device)

When a forecast fails, Attention can show the last reading for that city and its update time while you still have forecast access. A visible tab checks again when you reconnect.

## Filter feeds

In the toolbar popup, select **Choose sites to filter** or the current filtering status. Turn on a site and grant access when Chrome asks. If the popup closes during the prompt, reopen it to check the status. Select the filtering status again to return to the popup shortcuts. Open [Customize feed sections](./images/1.6.0/filters.png) to select the parts of each site to hide. You can also use **Settings** and then **Feed filters & quotes** on a new tab.

- The mountain background on feed reminders changes at 5 a.m., 11 a.m., 5 p.m. and 8 p.m. local time. The scenery is drawn on your device. Turn on reduced motion in your operating system to stop the animation.
- **Back to work** on a reminder takes you to the work link or your goal. If you have no active goal, it opens the goal editor.
- **Pause filters** temporarily restores a feed. Choose a duration in the site’s filter settings. **Resume now** ends the pause early. Turn off the site to remove filter access. Insights can still use a site you have opted to measure.
- On YouTube, control Explore and Subscriptions independently. On Facebook, you can hide Stories, Reels and Watch shortcuts, Marketplace or Gaming while keeping access to other parts of the site.

### Facebook video guard

**Pausing the feed leaves the video guard on.** A video page gets a full-page warning. An embedded video gets a cover over the player so you can still read the surrounding post. Calls, Messenger and search have separate exemptions.

A blocked video requires a three-minute wait. The timer only advances for the selected player while it is visible and the page has focus. Switching tabs or focusing the address bar pauses it. If several videos are present, select the countdown on the one you want. A poster without a playable source may stay at 03:00.

When the wait ends, choose **Watch this video**. Click the center of that player to continue in Facebook’s larger viewer. Attention checks the clip and its source before carrying the unlock across. If it cannot confirm a match, the guard stays on. Opening the comments on the same identified Reel keeps your progress. Reloading the page or switching videos starts a new wait unless another rule applies. You can choose **Get back to work** at any time.

## Change the reminders

Select the quote on a new tab, or press **Alt + Q** on a filtered feed. You can skip or hide a line. Open [Quotes](./images/1.6.1/quotes.png) from the toolbar popup to restore hidden lines, turn off the built-in collection or add your own list. The **Quotes** switch in new-tab settings only controls the line on the new tab. Changing quote lists leaves Facebook’s video warning in place.

Built-in feed prompts can reflect an active session, an unfinished goal or repeat visits. On the fifth visit to the same feed site within ten minutes, the visit count takes priority. Returning from another page on the site can count as a new visit. Switching tabs or asking for another quote does not. The examples of activities in the prompts are prewritten.

In lists of more than 20 quotes, search by quote or author across all pages. Vietnamese searches work with or without accents. Edits stay in the draft as you change pages. If a row no longer matches, it stays visible until you change or clear the search. Follow the empty quote link to find a missing line before saving.

To import a list, choose **New list**, name it, select **Import CSV** and use a UTF-8 file with `text,author` columns. Review the rows and choose **Save list**. Use **List options** to export a list. Your own quotes keep their original language. If another tab changes the same list, export your draft as CSV before reopening the saved list. [Sources and translations](./credits.md#quotations)

## Update an unpacked installation

Back up anything important before updating. Keep the same Chrome profile and installation folder. Rebuild in place or replace the folder’s contents with the new extracted build. At `chrome://extensions/`, choose **Reload** on Attention, reload filtered pages and open a fresh tab. Leave the old installation registered so Chrome can retain its local data.

When you update from a version before 1.7, filters and weather turn off once. Read the notices before turning them back on. Your city, filter choices and saved work remain in place. Chrome can retain old grants. Review them under **Details** at `chrome://extensions/` even if you leave those features off. If Chrome still runs the previous background worker, the new tab will ask you to reload Attention. Older builds cannot read the new storage format.

### Switch to a different extension ID

Treat a move from an unpacked copy to a Store copy with a different ID as a fresh installation.

1. Pause or stop Focus. Export each custom quote list as CSV. Copy your goal, work link, tasks, completion marks, notes, links and preferences somewhere private. Quote CSV files contain only quotes and authors. Save any Insights export you want to keep separately. Activity exports are reports and cannot restore visits or rules.
2. Disable the old copy and keep its folder and profile. Reload filtered pages. Install the new copy and open a fresh tab.
3. Import each list and compare names, quote counts and enabled lists. Re-enter the rest and grant site access again. Hidden quotes, focus history, Insights settings and activity do not transfer automatically.
4. Keep the old copy disabled until you are satisfied. To go back, disable the new copy, enable the old one and reload affected pages. **Uninstalling a copy deletes its local data.**

## Check filtering on your own account

If a feed is still visible, confirm the site is enabled, its pause has ended and Chrome allows site access. Reload the page. If two reminders appear, check for a second copy or a competing filter.

- On Facebook, verify that posting, Messenger and search remain usable. Switch tabs during a video countdown and confirm that it pauses.
- On YouTube, expand and collapse the sidebar, open the reminder options and then visit a video. Check that the controls are clickable and normal navigation returns.
- If a site changes its layout, report the general page type, the area that stayed visible and your Chrome and Attention versions. Omit account details, private links and personal text.
