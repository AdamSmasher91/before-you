# Testing Before You

Takes about five minutes. You need Confluence on the site, and Rovo for step 6.

1. **Install** the app with the installation link (choose Confluence).
2. Open **Apps → Before You** in the Confluence top bar. Choose a space and press **Create sample pages**.
   This adds one sample original, "Partner Proposal · Master (sample)", and six earlier copies of it. Each copy has its own edits, saved as separate versions with notes. All of them sit under one parent page whose title starts with "Before You sample".
3. Press **Open the original**. Copy it with **••• → Copy**. If Confluence opens the copy in the editor, publish it.
4. On the new page, a purple banner appears within a few seconds: "6 earlier copies of this page changed 5 things you still have." Press **Review 5 things**.
   - Each card shows how many copies made the change and the notes people left.
   - **Take it out**, **Use this** and **Add it** edit your copy. **Keep it** hides the suggestion for this page.
   - Press **Done, show the page** to see the result. Page history shows one version per change, with a note.
5. Open the original again. A blue banner says how many times it was copied and offers **Fix the original**.
6. **Rovo:** on your copy, open Rovo chat, pick the **Before You** agent and ask "Is this page ready to send?" The agent calls the app's `get-copy-hints` action.
7. **MCP (optional):** an organization admin can turn on the app's MCP tools in Atlassian Administration (connected apps). An MCP client at `https://mcp.atlassian.com/forge/<app id>` can then call `get-copy-hints` and `list-page-copies`.
8. To clean up, press **Remove sample pages** on the Apps → Before You page. Sample pages go to the space trash. Copies you made yourself stay.

The banner only appears on pages that belong to a family with at least three earlier copies, so most pages show nothing.
