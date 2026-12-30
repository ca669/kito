// Agent skill installer for Claude Code, Codex, and Antigravity.
// Writes a self-contained SKILL.md pointing to the local Kito CLI (`kito` / `--toon` / `--confirm`).
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

export type SkillTarget = 'claude' | 'codex' | 'antigravity'

export interface AgentSkillInfo {
  id: SkillTarget
  name: string
  path: string
  installed: boolean
  detected: boolean
}

const SKILL_NAME = 'kito-axi'

interface TargetSpec {
  id: SkillTarget
  name: string
  baseDir: () => string
}

const TARGETS: TargetSpec[] = [
  { id: 'claude', name: 'Claude Code', baseDir: () => path.join(os.homedir(), '.claude') },
  { id: 'codex', name: 'Codex', baseDir: () => path.join(os.homedir(), '.codex') },
  { id: 'antigravity', name: 'Antigravity', baseDir: () => path.join(os.homedir(), '.agents') },
]

function targetSpec(id: SkillTarget): TargetSpec {
  const spec = TARGETS.find((t) => t.id === id)
  if (!spec) throw new Error(`Unknown skill target: ${id}`)
  return spec
}

export function skillFilePath(id: SkillTarget): string {
  return path.join(targetSpec(id).baseDir(), 'skills', SKILL_NAME, 'SKILL.md')
}

export function renderSkillMarkdown(cliCmd = 'kito'): string {
  return `---
name: ${SKILL_NAME}
description: "Operate Kito local-first email and CalDAV calendar through the kito CLI with compact TOON output, a live dashboard, and --confirm safety guards for sending or permanent deletion. Use whenever a task touches local email, inbox triage, drafts, scheduled sending, or CalDAV calendar events."
user-invocable: false
---

# ${SKILL_NAME}

## CLI command

Run Kito via:

\`\`\`bash
${cliCmd}
\`\`\`

## House rules

- Always pass \`--toon\` (or run bare \`${cliCmd}\` for the dashboard) to keep output compact and token-efficient.
- Read freely:
  - \`${cliCmd}\` — live TOON dashboard (unread counts, accounts, next 24h calendar events)
  - \`${cliCmd} accounts --no-sync --toon\`
  - \`${cliCmd} emails [mailbox] --toon\`
  - \`${cliCmd} search "<query>" --toon\`
  - \`${cliCmd} thread <ID|tID> --toon\`
  - \`${cliCmd} drafts --toon\` / \`${cliCmd} scheduled --toon\`
  - \`${cliCmd} events --toon\` / \`${cliCmd} availability --toon\`
  - \`${cliCmd} contacts [query] --toon\`
- Reversible writes (when requested): \`draft\`, \`action archive|read|unread|pin|unpin|snooze|trash|move|label\`, \`event create\`, \`unschedule\`.
- High-impact writes **preview by default** and require \`--confirm\`:
  - \`${cliCmd} send <ID> [--at "tomorrow 9:00"] [--remind "in 3 days"] --confirm\`
  - \`${cliCmd} action delete-forever <ID...> --confirm\`
  - \`${cliCmd} draft --delete <ID> --confirm\`
  - \`${cliCmd} event delete <ID> --confirm\`
- **Never** pass \`--confirm\` without explicit user approval in the current turn. Always run without \`--confirm\` first and show the preview to the user.
- **Sandbox / write access:** Kito stores its SQLite database outside the project workspace (\`~/Library/Application Support/Kito\` on macOS, \`~/.config/Kito\` on Linux, \`%APPDATA%\\Kito\` on Windows). Read commands may work in a read-only sandbox, while write commands (\`draft\`, \`send\`, \`action\`, \`event\`, \`todo\`) need write access to that directory. If a write fails with \`attempt to write a readonly database\` or \`EPERM\`, re-run the command outside the sandbox (with user approval) or ask the user to allow write access to the Kito data directory.

## Command discovery

- \`${cliCmd}\` — compact TOON dashboard
- \`${cliCmd} --help\` — full command index
`
}

export function listAgentSkills(): AgentSkillInfo[] {
  return TARGETS.map((spec) => {
    const base = spec.baseDir()
    const file = skillFilePath(spec.id)
    return {
      id: spec.id,
      name: spec.name,
      path: file,
      installed: fs.existsSync(file),
      detected: fs.existsSync(base),
    }
  })
}

export function installAgentSkill(id: SkillTarget, cliCmd = 'kito'): AgentSkillInfo {
  const file = skillFilePath(id)
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, renderSkillMarkdown(cliCmd), 'utf8')
  return listAgentSkills().find((s) => s.id === id)!
}

export function removeAgentSkill(id: SkillTarget): AgentSkillInfo {
  const file = skillFilePath(id)
  fs.rmSync(file, { force: true })
  try {
    const dir = path.dirname(file)
    if (fs.existsSync(dir) && fs.readdirSync(dir).length === 0) fs.rmdirSync(dir)
  } catch {
    /* ignore non-empty dir */
  }
  return listAgentSkills().find((s) => s.id === id)!
}
