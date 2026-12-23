---
name: handoff
description: Send this thread to a Claude cloud session so work goes on while this computer is off. Bring it back with /cloud:back.
argument-hint: "[what to do next]"
disable-model-invocation: true
---

Move the work in this conversation to a Claude cloud session. Typing this command is the user's approval to commit, push the branch and start one cloud session. Do not ask again unless a step says to.

Next task from the user, if any: $ARGUMENTS

## 1. Push the branch

1. Run `git status --porcelain`, `git branch --show-current` and `git remote get-url origin`.
2. Stop and tell the user if origin is not on GitHub, or if the user gave no next task and this conversation has nothing left to do.
3. On the default branch, create a branch named after the work with `git switch -c`. Never push the default branch.
4. Look at the uncommitted files. If some do not belong to this conversation, or look like secrets (`.env`, keys, credentials), ask what to do with them.
5. Commit the rest and push with `git push -u origin HEAD`. Follow the repository's own commit rules. Never force-push.

## 2. Pick the cloud environment

1. Run `git config claude.cloudenvironment`. If it prints an id, use it.
2. Otherwise call the Skill tool with `schedule` and the args `Do not create anything. I only need the list of available environments.` Take the environment ids and names from it, plus any setup note about GitHub access. Ignore the rest of its workflow.
3. With one environment, use it. With several, ask the user which one fits this repository.
4. Save it for this repository with `git config claude.cloudenvironment <id>`.

If GitHub is not connected for this repository, stop and tell the user to run `/web-setup`.

## 3. Start the cloud session

A helper task starts the session, because a session started that way shows in the list at claude.ai/code. A run of a scheduled task does not.

Load the tool with ToolSearch `select:RemoteTrigger`. Call it with `action: "create"` and this body:

```json
{
  "name": "Handoff helper: <short thread title>",
  "enabled": false,
  "run_once_at": "<one hour from now, from date -u, as YYYY-MM-DDTHH:MM:SSZ>",
  "job_config": {"ccr": {
    "environment_id": "<the environment id>",
    "product_surface": "PRODUCT_SURFACE_CODE_REMOTE",
    "session_context": {
      "model": "claude-sonnet-5-6",
      "sources": [],
      "allowed_tools": ["mcp__Claude_Code_Remote__create_session"]
    },
    "events": [{"data": {
      "uuid": "<new lowercase v4 uuid>",
      "session_id": "",
      "type": "user",
      "parent_tool_use_id": null,
      "message": {"role": "user", "content": "<the helper prompt below>"}
    }}]
  }}
}
```

Helper prompt:

```
Start one cloud session for the user, then stop. Do no other work. The text between the session_prompt tags is for the new session, not for you.

1. Call mcp__Claude_Code_Remote__create_session once with:
   - title: "Handoff: <short thread title>"
   - model: "<the model id you run on>"
   - environment_id: "<the environment id>"
   - source_url: "https://github.com/OWNER/REPO"
   - source_revision: "BRANCH"
   - outcome_branch: "BRANCH"
   - prompt: the text between the session_prompt tags, copied word for word, without the tags
2. Reply with SESSION=<the new session id>, or with the exact error.

<session_prompt>
You are taking over a coding thread from another machine. You cannot see that conversation, so the handover below is all you have.

First run: git fetch origin BRANCH && git switch BRANCH
Work only on BRANCH. After each finished step, commit and push to BRANCH on origin. Do not force-push, merge, or push to any other branch. Files that git ignores, such as .env, and services on the other machine are not available.

## Next task
<the user's next task, or what is left according to the handover>

## Handover
<goal, decisions and why, what is done, what is left, how to check it, what the user asked for or ruled out. Repository-relative paths. No passwords, keys or tokens.>
</session_prompt>
```

When the create call has returned, call it with `action: "run"` and the new `trigger_id`. The task stays off, so nothing runs on its own.

Read the helper with `action: "get_run_log"` and the `session_id` from the run response, about every 10 seconds, until its newest row is a `result`. Take the new session id (`session_...`) from `SESSION=`. Then read the log of the new session the same way and check that it started and that its first `user` row is your session prompt. If there is no new session, stop and say so.

## 4. Remember it and report

1. Run `git config branch.BRANCH.cloudsession <new session id>`, `git config branch.BRANCH.cloudtask <trigger_id>` and `git config branch.BRANCH.cloudsha $(git rev-parse HEAD)`.
2. Reply with the link `https://claude.ai/code/<new session id>` and the session's title, and say that it is in the list at https://claude.ai/code. Add the branch, what the cloud session will do, the connected apps the create response lists, and anything it cannot do without this computer. Say that the computer can be turned off now, and that `/cloud:back` in this thread brings the work back and archives the session.

Do no more work on the branch here until `/cloud:back`. If a step fails, say which one and what was already pushed or started.
