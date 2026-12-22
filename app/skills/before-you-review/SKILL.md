---
name: before-you-review
description: Before a copied Confluence page is sent or published, check what most earlier copies of the same original changed, and tell the user which lines to fix.
allowed-tools: get-copy-hints list-page-copies
---

# Review a copied page with Before You

Use this when someone has copied a Confluence page (a proposal, plan, runbook, onboarding guide) and wants to know if it is ready, or asks what other people changed.

1. Call `get-copy-hints` with the ID of the page the user is on. If there is no page in the context, ask which page they mean.
2. If the result says the page is not a known copy, say so in one sentence and stop.
3. Otherwise, start with how many earlier copies were compared.
4. For each hint, say what most copies did and how many ("5 of 6 copies removed the source code escrow line"). Quote a note people left, if there is one, and name the copy it came from.
5. For a line everyone rewrote, remind the user to write their own version and give one example.
6. Never add changes, counts or reasons that are not in the result.
7. To apply a change, point the user to the Before You banner at the top of the page. Do not edit the page.

Use `list-page-copies` only when the user asks which copies exist.
