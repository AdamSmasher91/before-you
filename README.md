# Before You

**When you copy a Confluence page, Before You shows what most people who copied it before you went on to change, and lets you fix it in one click.**

Built on Atlassian Forge for Codegeist 2026 (Apps for Business Teams).

## The problem

Most teams have a page that everyone copies: a partner proposal, a statement of work, a runbook, an onboarding plan. Each copy starts with the same lines, and people keep fixing the same ones by hand. If the escrow clause no longer applies, every account manager deletes it, one copy at a time, and the next person copies the same mistake. What the team has learned is already in Confluence, spread across the copies and their version history. Nobody reads it.

## What it does

- **On your new copy**, a banner says how many earlier copies there are and what most of them changed:
  - lines most copies removed ("5 of 6 copies removed the source code escrow line")
  - lines most copies changed the same way ("48 hours" became "24 hours")
  - sections most copies added ("Data and security")
  - lines everyone rewrites in their own words (the customer name)
- Each suggestion shows how many copies did it and the notes people left when they saved the change ("Legal: escrow is only offered with on-prem controllers"). Apply it in one click, or keep the line as it is.
- **On the original**, the owner sees the same picture from the other side ("This page has been copied 7 times. Most copies change 5 things.") and can fix the original once, so the next person starts from a better page.
- **In Rovo**, the Before You agent answers "Is this page ready to send?" from the same data. The same tools are exposed through the Atlassian MCP server for outside agents.

## How it works

1. A Forge trigger on `avi:confluence:copied:page` records which original each copy came from (Forge key-value storage). A copy that loads before the event arrives is recognized by its title and content.
2. For every earlier copy, the engine compares the first version with the current version, line by line (paragraphs, headings, list items, table rows). It aligns unchanged lines first, then pairs similar lines to tell "changed" from "removed and added". Each change is traced to the version that made it, and that version's note becomes the reason.
3. A suggestion needs at least 3 copies and a majority of them. A change made by 2 of 6 copies stays quiet.
4. Reads run as the person viewing the page, so only pages they can open are counted. The app edits a page only when someone presses a button on that page, and saves a normal version with a note saying what changed and why.
5. Results are cached per page version, so a page view costs a few reads.

Forge modules: `confluence:pageBanner` and `confluence:globalPage` (UI Kit), `trigger`, `action` x2, `rovo:agent`, `rovo:skill`, `rovo:mcp`. Runs on Atlassian; the app sends no data to servers outside Atlassian.

## Try it

See [JUDGES.md](JUDGES.md). In short: install, open **Apps → Before You**, create the sample pages, copy the sample original, and look at the banner on the new page.

## Code

- `app/src/engine/` — parsing storage format into lines, version comparison, suggestions, applying a suggestion
- `app/src/state.js` — finding a page's original and earlier copies, caching
- `app/src/frontend/` — page banner and home page (UI Kit)
- `app/skills/before-you-review/SKILL.md` — Rovo skill, also usable as an Agent Skill elsewhere
- `app/test/engine.test.js` — `node app/test/engine.test.js`

All sample names (Fernhollow Robotics, Quillmark Retail and so on) are made up.
