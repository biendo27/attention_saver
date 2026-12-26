# Contributing to Attention

Search [existing issues](https://github.com/biendo27/attention_saver/issues) first. If you can reproduce a reported bug, add the missing steps or version details there. For a larger feature, describe the problem and desired behavior before investing in a patch.

## Share a safe example

Use a disposable Chrome profile and invented tasks, notes and links. For a broken feed filter, name the site, page type and selected region. Explain what should disappear and what should remain usable. Mention whether the problem happens after a reload or only after navigating inside the site.

Keep profile exports, browsing history, credentials and personal screenshots out of public issues and pull requests. [Report suspected vulnerabilities privately](SECURITY.md).

## Send a patch

1. Follow [setup and build](development.md#set-up-and-build). If you use a fork, add the original repository as `upstream`, fetch it and start from `upstream/develop`. If you push here directly, start from the latest `origin/develop`.
2. Pick a [branch name](development.md#branches-and-releases) such as `fix/feed-reload` or `docs/setup`. Keep the change focused and leave the extension version unchanged.
3. Add a regression test for a fix. For a [feed selector](development.md#reminders-and-page-layout), include a fixture covering hidden and preserved content. For [storage or permissions](development.md#state-privacy-and-time), cover existing profiles and revoked access as applicable.
4. Run the [relevant checks](development.md#test-the-right-build). For documentation, verify changed links and commands. Include results and any checks you skipped.
5. Use a Conventional Commit title such as `fix(feeds): preserve subscriptions after navigation`. Push to your branch and open a **draft PR into this repository’s develop branch**. Link any related issue and explain changes to permissions, stored data or network requests.

When the patch is ready, request review and resolve conversations. Maintainers follow the [merge and release rules](development.md#branches-and-releases).
