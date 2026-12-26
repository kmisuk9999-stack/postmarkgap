# AWS Agent Toolkit evidence

Competition requirement: **evidence that the AWS Agent Toolkit with the Amplify skill was installed
and used to build the app.**

**Status of this file (2026-12-27): first deployment recorded, made from the AWS Amplify Gen 3
console, not with the AWS CLI.** The production app is live at https://postmarkgap.amplify.app.
The deployment session had no `aws` CLI, so the Agent Toolkit skill was not installed or loaded and
no `aws amplifygen3` or `aws agent-toolkit` command was run. Every such item below is marked
"not run" with **`requires local aws CLI v2.44.8+`**. What the console and the live site did show
is recorded as measured. No command output is invented.

## 1. Summary

| Item | Recorded value |
| --- | --- |
| Date and time (Asia/Seoul) | 2026-12-27 05:09 KST deployment created; 05:12 KST deployment complete; live checks through 05:20 KST |
| AWS CLI | not installed in this session; `aws --version` not run (`requires local aws CLI v2.44.8+`) |
| Region | `us-east-1` (from the console URL) |
| Skill | `aws-amplify` not installed in this session; `aws agent-toolkit add-skill` not run (`requires local aws CLI v2.44.8+`) |
| Coding agent that loaded the skill | none; the deployment was made in the AWS Amplify Gen 3 console through its GitHub connection |
| Install command | `aws agent-toolkit add-skill --skill-name aws-amplify` (not run; `requires local aws CLI v2.44.8+`) |
| Task the skill was used for | not used; console deployment of GitHub `kmisuk9999-stack/postmarkgap`, branch `main`, with "add database and auth" checked |
| Commit(s) produced | no commit from a skill session; the deployed build is commit `6b9b6fb` (`docs: Agent Toolkit evidence template (slots filled after the first deploy)`) |

## 2. Install output (redacted)

Not captured: no CLI was available in the deployment session, so there is no terminal output to
paste. All three commands below are not run and require local aws CLI v2.44.8+.

```text
$ aws --version
not run: requires local aws CLI v2.44.8+

$ aws agent-toolkit add-skill --skill-name aws-amplify
not run: requires local aws CLI v2.44.8+ and the AWS Agent Toolkit

$ aws agent-toolkit list-installed-skills
not run: requires local aws CLI v2.44.8+
```

## 3. Skill loaded by the agent

Not captured: no coding agent and no `aws-amplify` skill were loaded in this session, so there is
no `skill-loaded.png` screenshot in this folder. The console showed a button to sync app content
with coding agents and a link to the AWS Agent Toolkit; using them requires a local AWS CLI
v2.44.8 or later.

## 4. Prompts and commands

None of the three tasks was run through the CLI or a coding agent. Row 3 records what the console
deployment and the live checks did produce.

| # | Task | Prompt sent to the agent (verbatim) | Commands the agent ran | Result |
| --- | --- | --- | --- | --- |
| 1 | Check the migration | not run; no coding-agent or skill session | `aws amplifygen3 db lint --env preview --fail-on error` not run (`requires local aws CLI v2.44.8+`) | No `db lint` output exists. The console deployment applied `20261226090000_create_contracts.sql` instead: the migration step succeeded in 22 s and reported `row level security auto-enabled on public.contracts` |
| 2 | Deploy preview | not run; no coding-agent or skill session | `aws amplifygen3 deploy` not run (`requires local aws CLI v2.44.8+`) | No preview environment was created; the console deployment went to the `production` environment |
| 3 | Deploy production and run the two-account test | not run through the CLI; deployed in the AWS Amplify Gen 3 console with repository `kmisuk9999-stack/postmarkgap`, branch `main`, "add database and auth" checked, "Create and deploy" | `aws amplifygen3 deploy --env production` and `aws amplifygen3 app get --app postmarkgap` not run (`requires local aws CLI v2.44.8+`). Instead: console deployment `powgukjfq1`; `curl` against https://postmarkgap.amplify.app and https://postmarkgap.backend.amplify.app/rest/rpc/ping; signed-out `GET /rest/contracts`; two-account test through the live backend | Deployment succeeded: 22 s migration, 6 s build, 1 s deploy (32 s total), app state live at https://postmarkgap.amplify.app. `GET /` returned HTTP 200; `GET /rest/rpc/ping` returned `1`; signed-out `GET /rest/contracts` returned HTTP 401 with `42501` (permission denied). Two-account test: account B read none of account A's rows, and B's insert carrying A's `owner_id` was refused with HTTP 409 `WRITE_CONFLICT`; account A's own row read back through the API (HTTP 200) and was deleted afterwards (HTTP 204) |

## 5. Commit produced and what was verified

| Item | Recorded value |
| --- | --- |
| Commit | no code change from a skill session; deployed build `6b9b6fb` `docs: Agent Toolkit evidence template (slots filled after the first deploy)` |
| Files changed | none by the deployment; this evidence file is updated in a later documentation commit |
| Verified | Production URL loads signed out (HTTP 200, CloudFront); built bundle contains the injected backend URL and publishable key; signed-out `/rest/contracts` returns 401/42501; account A / account B isolation; B's write with A's `owner_id` refused with 409 `WRITE_CONFLICT`; `/rest/rpc/ping` returns `1`; keep-alive workflow `active`, repository variables set and manual run 52002640505 passed both steps; console 24-hour metrics: 17 requests, 0% web error rate, 8.9 MB database storage. Not verified: `aws amplifygen3 db lint` (not run, `requires local aws CLI v2.44.8+`), preview environment (none created), `aws amplifygen3 app get` usage and Last used (not run, `requires local aws CLI v2.44.8+`) |

## 6. What is masked in this folder

- AWS account ID, ARN, IAM user or role names, e-mail addresses, phone numbers.
- Local usernames, home-directory paths, tokens and keys. The Amplify publishable key is public by
  design, but it is left out here as well.
- Real people's e-mail addresses in any test-account screenshot; the two test accounts are ones
  created for this check.

## References

- [Deploy with AI coding agents (AWS Amplify)](https://docs.aws.amazon.com/amplify/latest/userguide/deploy-with-ai-agents.html)
- [`aws agent-toolkit add-skill` reference](https://docs.aws.amazon.com/cli/latest/reference/agent-toolkit/add-skill.html)

## Next step to complete the CLI evidence

On a machine with AWS CLI v2.44.8 or later (it includes `aws amplifygen3`), run
`aws agent-toolkit add-skill --skill-name aws-amplify`, then `aws amplifygen3 db lint`,
`aws amplifygen3 app get --app postmarkgap`, and replace the "not run" entries above with their
real output (masking account IDs, ARNs, e-mail addresses and tokens).
