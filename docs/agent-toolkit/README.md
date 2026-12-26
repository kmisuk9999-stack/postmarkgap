# AWS Agent Toolkit evidence

Competition requirement: **evidence that the AWS Agent Toolkit with the Amplify skill was installed
and used to build the app.**

**Status of this file: template, awaiting the first deploy.** Every slot written as
`<<AFTER-DEPLOY: ...>>` is filled in the commit made right after the first `aws amplifygen3 deploy`
(preview, `db lint`, production). Nothing is filled in advance. A slot that still reads
`<<AFTER-DEPLOY ...>>` means the command behind it has not been run yet, so it is not evidence.
Before submission, `grep -n "AFTER-DEPLOY" docs/agent-toolkit/README.md` must print nothing.

## 1. Summary

| Item | Recorded value |
| --- | --- |
| Date and time (Asia/Seoul) | `<<AFTER-DEPLOY: YYYY-MM-DD HH:MM KST>>` |
| AWS CLI | `<<AFTER-DEPLOY: output of aws --version>>` |
| Region | `<<AFTER-DEPLOY: region used for amplifygen3, e.g. us-east-1>>` |
| Skill | `aws-amplify` `<<AFTER-DEPLOY: version shown by the installer, e.g. v1>>` |
| Coding agent that loaded the skill | `<<AFTER-DEPLOY: agent name and version>>` |
| Install command | `aws agent-toolkit add-skill --skill-name aws-amplify` |
| Task the skill was used for | `<<AFTER-DEPLOY: one line, e.g. lint the migration and deploy preview and production>>` |
| Commit(s) produced | `<<AFTER-DEPLOY: commit hash and subject>>` |

## 2. Install output (redacted)

Paste the real terminal output. Mask the AWS account ID, ARNs, e-mail addresses, home-directory
usernames and any token.

```text
$ aws --version
<<AFTER-DEPLOY: aws-cli/2.x.y ...>>

$ aws agent-toolkit add-skill --skill-name aws-amplify
<<AFTER-DEPLOY: actual output of the installer; mask account ID / ARN / e-mail as [redacted]>>

$ aws agent-toolkit list-installed-skills
<<AFTER-DEPLOY: actual output of the list command>>
```

## 3. Skill loaded by the agent

Screenshot: `docs/agent-toolkit/skill-loaded.png` (added in the fill-in commit).

`<<AFTER-DEPLOY: embed the screenshot here as ![agent loading the aws-amplify skill](skill-loaded.png) and write one caption line: which agent, which session and what on screen shows the aws-amplify skill being read>>`

## 4. Prompts and commands

Record the prompt text as it was actually sent, and the commands the agent ran. If the wording
differs from the task line, the recorded text wins.

| # | Task | Prompt sent to the agent (verbatim) | Commands the agent ran | Result |
| --- | --- | --- | --- | --- |
| 1 | Check the migration | `<<AFTER-DEPLOY: prompt 1>>` | `<<AFTER-DEPLOY: e.g. aws amplifygen3 db lint --env preview --fail-on error>>` | `<<AFTER-DEPLOY: exit code and what db lint reported>>` |
| 2 | Deploy preview | `<<AFTER-DEPLOY: prompt 2>>` | `<<AFTER-DEPLOY: e.g. aws amplifygen3 deploy>>` | `<<AFTER-DEPLOY: preview URL, build result>>` |
| 3 | Deploy production and run the two-account test | `<<AFTER-DEPLOY: prompt 3>>` | `<<AFTER-DEPLOY: e.g. aws amplifygen3 deploy --env production, aws amplifygen3 app get --app postmarkgap>>` | `<<AFTER-DEPLOY: production URL, two-account result, signed-out 401/42501 result>>` |

## 5. Commit produced and what was verified

| Item | Recorded value |
| --- | --- |
| Commit | `<<AFTER-DEPLOY: hash and subject of the commit made in the skill session, or "no code change needed">>` |
| Files changed | `<<AFTER-DEPLOY: list, or "evidence file only">>` |
| Verified | `<<AFTER-DEPLOY: db lint exit code; preview and production URL load signed out; account A / account B isolation; signed-out /rest/contracts returns 401/42501; aws amplifygen3 app get usage and Last used>>` |

## 6. What is masked in this folder

- AWS account ID, ARN, IAM user or role names, e-mail addresses, phone numbers.
- Local usernames, home-directory paths, tokens and keys. The Amplify publishable key is public by
  design, but it is left out here as well.
- Real people's e-mail addresses in any test-account screenshot; the two test accounts are ones
  created for this check.

## References

- [Deploy with AI coding agents (AWS Amplify)](https://docs.aws.amazon.com/amplify/latest/userguide/deploy-with-ai-agents.html)
- [`aws agent-toolkit add-skill` reference](https://docs.aws.amazon.com/cli/latest/reference/agent-toolkit/add-skill.html)
