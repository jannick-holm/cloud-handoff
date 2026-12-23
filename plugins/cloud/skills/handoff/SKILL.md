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

Load the tool with ToolSearch `select:RemoteTrigger`. Call it with `action: "create"` and this body:

```json
{
  "name": "Handoff: <short thread title>",
  "enabled": false,
  "run_once_at": "<one hour from now, from date -u, as YYYY-MM-DDTHH:MM:SSZ>",
  "job_config": {"ccr": {
    "environment_id": "<the environment id>",
    "product_surface": "PRODUCT_SURFACE_CODE_REMOTE",
    "session_context": {
      "model": "<the model id you run on>",
      "sources": [{"git_repository": {"url": "https://github.com/OWNER/REPO"}}],
      "allowed_tools": ["Bash", "Read", "Write", "Edit", "Glob", "Grep", "WebFetch", "WebSearch"]
    },
    "events": [{"data": {
      "uuid": "<new lowercase v4 uuid>",
      "session_id": "",
      "type": "user",
      "parent_tool_use_id": null,
      "message": {"role": "user", "content": "<the prompt below>"}
    }}]
  }}
}
```

Then call it with `action: "run"` and the new `trigger_id`. The task stays off, so it runs this one time only.

Prompt for the cloud session:

```
You are taking over a coding thread from another machine. You cannot see that conversation, so the handover below is all you have.

First run: git fetch origin BRANCH && git switch BRANCH
Work only on BRANCH. After each finished step, commit and push to BRANCH on origin. Do not force-push, merge, or push to any other branch. Files that git ignores, such as .env, and services on the other machine are not available.

## Next task
<the user's next task, or what is left according to the handover>

## Handover
<goal, decisions and why, what is done, what is left, how to check it, what the user asked for or ruled out. Repository-relative paths. No passwords, keys or tokens.>
```

## 4. Remember it and report

1. Take `session_id` (`cse_...`) from the run response.
2. Run `git config branch.BRANCH.cloudsession <session id>` and `git config branch.BRANCH.cloudsha $(git rev-parse HEAD)`.
3. Reply with the link `https://claude.ai/code/session_...` (the same id with `session_` in place of `cse_`), the branch, what the cloud session will do, and the connected apps the create response lists for it, and anything it cannot do without this computer. Say that the computer can be turned off now, and that `/cloud:back` in this thread brings the work back.

Do no more work on the branch here until `/cloud:back`. If a step fails, say which one and what was already pushed or started.
