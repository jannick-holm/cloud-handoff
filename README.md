# Cloud handoff

A Claude Code plugin that moves a thread to a Claude cloud session, so the work goes on while your computer is off, and brings it back into the same thread.

See how it works: https://jannick-holm.github.io/cloud-handoff/

## Install

```
claude plugin marketplace add jannick-holm/cloud-handoff
claude plugin install cloud@cloud-handoff
```

To get a new version later, run `claude plugin update cloud@cloud-handoff`.

You need:

- Claude Code 2.1.227 or later, signed in with a claude.ai plan (not an API key)
- GitHub connected to your Claude account: run `/web-setup` once
- A repository on GitHub

## Use

Before you leave, in the thread you are working in:

```
/cloud:handoff finish the form validation and get the tests passing
```

The cloud session installs the project and runs its tests first. Keep your computer on until the thread says that this worked, which can take some minutes. If something is missing, you hear what it is before you leave.

You get a link to the cloud session, and it is in your session list at [claude.ai/code](https://claude.ai/code). Follow it or reply to it there, or in the Claude app. The session sends a notification to your phone when it is done or needs an answer. When you are back, in the same thread:

```
/cloud:back
```

You can also come back on another computer: run `/cloud:back` in a clone of the same repository.

It works in any app that runs Claude Code, such as the terminal or T3 Code.

## What it does

`/cloud:handoff`

1. Commits the thread's work and pushes the branch. On the default branch it makes a new branch first. It asks about files that look like secrets or belong to other work.
2. Uses your cloud environment. If you have several, it asks which one and remembers it for the repository.
3. Writes a handover from the conversation and starts one cloud session with it. If the branch was in the cloud before, it reopens that session, so it remembers the last round.
4. Waits up to 10 minutes for the session to check that the project installs and its tests run.

`/cloud:back`

1. Finds the cloud session, also when you handed off on another computer, and reads what it did.
2. Fast-forwards the branch. It stops if both sides changed.
3. Archives the cloud session, so it leaves your list. It keeps the session if some work was not pushed.
4. Reports what was done, decided and left over.

To change the environment for a repository, run `git config --unset claude.cloudenvironment` and hand off again.

## Good to know

- The cloud session gets a written handover, not the full conversation.
- Files that git ignores, such as `.env`, and services on your computer are not available in the cloud.
- The cloud session can use the apps connected to your Claude account, such as Slack and Asana.
- Archived sessions stay readable under [Archived](https://claude.ai/code/sessions?surface=archived), and you can unarchive them.
- Notifications need the Claude app on your phone, signed in to the same account, with notifications allowed.
- The plugin keeps one switched-off task named "Cloud handoff helper" in your [scheduled tasks](https://claude.ai/code/routines). It starts, reopens, finds and archives your cloud sessions, and it never runs on its own. If you delete it, the next handoff makes a new one. The plugin works this way because `claude --cloud` only works in a terminal you opened yourself.

## Develop

Try local changes with `claude --plugin-dir ./plugins/cloud`, and check them with `claude plugin validate .` and `claude plugin validate ./plugins/cloud`.

Raise `version` in `plugins/cloud/.claude-plugin/plugin.json` with every release. Users keep their old copy until it changes.
