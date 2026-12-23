---
name: handoff
description: Send this thread to a Claude cloud session so work goes on while this computer is off. Bring it back with /cloud:back.
argument-hint: "[what to do next]"
disable-model-invocation: true
---

Move the work in this conversation to a Claude cloud session. Typing this command is the user's approval to commit, push the branch and start or reopen one cloud session. Do not ask again unless a step says to.

Next task from the user, if any: $ARGUMENTS

Call the Skill tool with `cloud:helper` first. It explains how to find the cloud environment and how to run a helper job.

## 1. Push the branch

1. Run `git status --porcelain`, `git branch --show-current` and `git remote get-url origin`.
2. Stop and tell the user if origin is not on GitHub, or if the user gave no next task and this conversation has nothing left to do. If `git config branch.BRANCH.cloudsession` prints an id, the branch is already in the cloud: stop and tell the user to run `/cloud:back` first.
3. On the default branch, create a branch named after the work with `git switch -c`. Never push the default branch.
4. Look at the uncommitted files. If some do not belong to this conversation, or look like secrets (`.env`, keys, credentials), ask what to do with them.
5. Commit the rest and push with `git push -u origin HEAD`. Follow the repository's own commit rules. Never force-push.

## 2. Write the session prompt

Find the cloud environment. If GitHub is not connected for this repository, stop and tell the user to run `/web-setup`.

Then write this prompt:

```
You are taking over a coding thread from another machine. You cannot see that conversation, so the handover below is all you have.

First run: git fetch origin BRANCH && git switch BRANCH && git merge --ff-only FETCH_HEAD
The branch was handed off at commit <git rev-parse HEAD>.
Work only on BRANCH. After each finished step, commit and push to BRANCH on origin. Do not force-push, merge other branches, or push to any other branch. Files that git ignores, such as .env, and services on the other machine are not available.

## Check the setup before the task
The user is still at the computer and waits for this. Install what the project needs and run its tests, in 8 minutes at most. If the full suite is slow, run a part of it. A test that fails because the work is not finished is fine.
- If the setup works, write a message that starts with READY: and says what you ran and the result. Then go on with the task.
- If something is missing, such as a key, a service or network access, write a message that starts with NOT READY: and says what is missing and what the user can do about it. Then stop and wait.

## Tell the user
Load PushNotification with ToolSearch select:PushNotification. Send one message when the whole task is done, and one when you cannot go on without the user. Say in under 200 characters what is done or what you need. Do not send one for progress.

## Next task
<the user's next task, or what is left according to the handover>

## Handover
<goal, decisions and why, what is done, what is left, how to check it, what the user asked for or ruled out. Repository-relative paths. No passwords, keys or tokens.>
```

## 3. Start or reopen the session

If `git config branch.BRANCH.cloudlast` prints an id, that session worked on this branch before. Reopen it, so it remembers the last round:

1. Run this helper job: `Call unarchive_session once with session_id "<id>". Reply with REOPENED, or with the exact error.`
2. Change the first paragraph of the prompt to: `You worked on this branch before. The user brought that work home and now hands the thread over again. This handover replaces the older one.`
3. Save the prompt in a temporary file outside the repository, run `claude -p --cloud <id> --output-format json < <file>`, and delete the file. It worked if the output has `"ok": true`.

If there is no id, or reopening fails, start a new session with this helper job:

```
Call create_session once with:
- title: "Handoff: <short thread title>"
- model: "<the model id you run on>"
- environment_id: "<the environment id>"
- source_url: "https://github.com/OWNER/REPO"
- source_revision: "BRANCH"
- outcome_branch: "BRANCH"
- tags: ["handoff:OWNER/REPO:BRANCH"], cut to 128 characters
- extra_allowed_tools: ["PushNotification"]
- prompt: the text between the session_prompt tags, copied word for word, without the tags
Reply with SESSION=<the new session id>, or with the exact error.

<session_prompt>
<the session prompt>
</session_prompt>
```

Then run `git config branch.BRANCH.cloudsession <session id>` and `git config branch.BRANCH.cloudsha $(git rev-parse HEAD)`. If there is no session, stop and say so.

## 4. Wait for the setup check

Tell the user that the cloud session is checking the setup, and that the computer must stay on for now. Read the session with `action: "get_run_log"` about every 20 seconds. Check that its newest `user` row is your prompt. Then look for a message from the session that starts with READY: or NOT READY:. The words inside your own prompt do not count.

- **READY:** go to step 5.
- **NOT READY:** tell the user what is missing and how to fix it. Send their answer with `claude -p "<answer>" --cloud <session id> --output-format json` and wait again. If the environment itself was changed, archive the session with a helper job, unset `cloudsession` and `cloudlast`, and start a new one.
- **The session stopped without either line:** tell the user what the log says.
- **Nothing after 10 minutes:** say that the check is still running and has not been confirmed. The user can wait, or leave and get a notification if the session needs them.

## 5. Report

Reply with the link `https://claude.ai/code/<session id>` and the session's title, and say that it is in the list at https://claude.ai/code. Add the branch, whether the session is new or reopened, the result of the setup check, what the session will do, and anything it cannot do without this computer. Say that it can use the apps connected to the user's Claude account. After READY, say that the computer can be turned off now, that a notification comes to the phone if the Claude app may send them, and that `/cloud:back` brings the work back.

Do no more work on the branch here until `/cloud:back`. If a step fails, say which one and what was already pushed or started.
