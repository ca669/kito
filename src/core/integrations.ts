// Mail-to-Task / Ticket integrations: Apple Reminders, Todoist, GitHub Issues, Jira Cloud, and Linear.
// Non-secret config lives in SQLite KV (`integrations.tasks`); API tokens live in the OS secret store.
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { t } from '../shared/i18n'
import { record } from './history'
import { deleteSecret, getSecret, setSecret } from './secrets'
import { getKV, setKV } from './settings'

const execFileAsync = promisify(execFile)

export type TaskProvider = 'apple-reminders' | 'todoist' | 'github' | 'jira' | 'linear'

export interface TaskIntegrationConfig {
  provider: TaskProvider
  enabled: boolean
  /** Apple Reminders list name (blank = default list). */
  listName?: string
  /** GitHub repo as "owner/repo". */
  repo?: string
  /** Jira base URL, e.g. "https://company.atlassian.net". */
  baseUrl?: string
  /** Jira account email. */
  email?: string
  /** Jira project key, e.g. "ENG". */
  projectKey?: string
  /** Jira issue type, e.g. "Task". */
  issueType?: string
  /** Linear team key, e.g. "ENG". */
  teamKey?: string
}

export interface TaskIntegrationView extends TaskIntegrationConfig {
  hasToken: boolean
  available: boolean
}

export interface CreateTaskInput {
  provider: TaskProvider
  title: string
  description?: string
  dueDate?: string
  threadId?: number
}

export interface CreateTaskResult {
  provider: TaskProvider
  id?: string
  url?: string
  title: string
}

const KV_KEY = 'integrations.tasks'
const PROVIDERS: TaskProvider[] = ['apple-reminders', 'todoist', 'github', 'jira', 'linear']

function secretKey(provider: TaskProvider): string {
  return `integration:${provider}:token`
}

function defaultConfig(provider: TaskProvider): TaskIntegrationConfig {
  if (provider === 'apple-reminders') {
    return { provider, enabled: process.platform === 'darwin', listName: '' }
  }
  if (provider === 'jira') {
    return { provider, enabled: false, baseUrl: '', email: '', projectKey: '', issueType: 'Task' }
  }
  if (provider === 'github') {
    return { provider, enabled: false, repo: '' }
  }
  if (provider === 'linear') {
    return { provider, enabled: false, teamKey: '' }
  }
  return { provider, enabled: false }
}

function loadAll(): Record<TaskProvider, TaskIntegrationConfig> {
  const saved = getKV<Partial<Record<TaskProvider, TaskIntegrationConfig>>>(KV_KEY, {})
  const out = {} as Record<TaskProvider, TaskIntegrationConfig>
  for (const p of PROVIDERS) {
    out[p] = { ...defaultConfig(p), ...(saved[p] || {}), provider: p }
  }
  return out
}

export function listTaskIntegrations(): TaskIntegrationView[] {
  const all = loadAll()
  return PROVIDERS.map((p) => {
    const cfg = all[p]
    const available = p === 'apple-reminders' ? process.platform === 'darwin' : true
    const hasToken = p === 'apple-reminders' ? available : Boolean(getSecret(secretKey(p)))
    return { ...cfg, hasToken, available }
  })
}

export function saveTaskIntegration(
  provider: TaskProvider,
  patch: Partial<TaskIntegrationConfig>,
  token?: string | null,
): TaskIntegrationView {
  const all = loadAll()
  const next: TaskIntegrationConfig = { ...all[provider], ...patch, provider }
  all[provider] = next
  setKV(KV_KEY, all)
  if (provider !== 'apple-reminders') {
    if (token === null) {
      deleteSecret(secretKey(provider))
    } else if (typeof token === 'string' && token.trim()) {
      setSecret(secretKey(provider), token.trim())
    }
  }
  return listTaskIntegrations().find((x) => x.provider === provider)!
}

function fullBody(description: string | undefined, threadId: number | undefined): string {
  const parts: string[] = []
  if (description?.trim()) {
    parts.push(description.trim())
  }
  if (threadId) {
    parts.push(`Kito: kito-mail://thread/${threadId}`)
  }
  return parts.join('\n\n')
}

async function createAppleReminder(cfg: TaskIntegrationConfig, input: CreateTaskInput): Promise<CreateTaskResult> {
  if (process.platform !== 'darwin') {
    throw new Error(t('Apple Reminders is only available on macOS.'))
  }
  const title = input.title.trim()
  const body = fullBody(input.description, input.threadId)
  const listName = (cfg.listName || '').trim()
  const dueDate = (input.dueDate || '').trim()
  // Pass all user strings as argv to AppleScript so no escaping/injection issues can occur.
  const script = [
    'on run argv',
    '  set rTitle to item 1 of argv',
    '  set rBody to item 2 of argv',
    '  set rList to item 3 of argv',
    '  set rDue to item 4 of argv',
    '  tell application "Reminders"',
    '    if rList is not "" then',
    '      set targetList to list rList',
    '    else',
    '      set targetList to default list',
    '    end if',
    '    set props to {name:rTitle, body:rBody}',
    '    if rDue is not "" then',
    '      set d to current date',
    '      set year of d to (text 1 thru 4 of rDue) as integer',
    '      set month of d to (text 6 thru 7 of rDue) as integer',
    '      set day of d to (text 9 thru 10 of rDue) as integer',
    '      set hours of d to 9',
    '      set minutes of d to 0',
    '      set seconds of d to 0',
    '      set props to {name:rTitle, body:rBody, due date:d}',
    '    end if',
    '    set createdItem to make new reminder at end of reminders of targetList with properties props',
    '    return id of createdItem',
    '  end tell',
    'end run',
  ].join('\n')
  const { stdout } = await execFileAsync('osascript', ['-e', script, title, body, listName, dueDate], { timeout: 15_000 })
  return { provider: 'apple-reminders', id: stdout.trim() || undefined, title }
}

async function createTodoistTask(input: CreateTaskInput): Promise<CreateTaskResult> {
  const token = getSecret(secretKey('todoist'))
  if (!token) {
    throw new Error(t('Add a Todoist API token in Settings → Integrations first.'))
  }
  const res = await fetch('https://api.todoist.com/rest/v2/tasks', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      content: input.title.trim(),
      description: fullBody(input.description, input.threadId),
      ...(input.dueDate?.trim() ? { due_date: input.dueDate.trim() } : {}),
    }),
  })
  if (!res.ok) {
    throw new Error(`Todoist (${res.status}): ${(await res.text()).slice(0, 200)}`)
  }
  const data = (await res.json()) as { id?: string; url?: string }
  return { provider: 'todoist', id: data.id, url: data.url, title: input.title.trim() }
}

async function createGitHubIssue(cfg: TaskIntegrationConfig, input: CreateTaskInput): Promise<CreateTaskResult> {
  const token = getSecret(secretKey('github'))
  const repo = (cfg.repo || '').trim().replace(/^https?:\/\/github\.com\//i, '').replace(/\/+$/, '')
  if (!token || !repo.includes('/')) {
    throw new Error(t('Configure a GitHub repository (owner/repo) and token in Settings → Integrations first.'))
  }
  const res = await fetch(`https://api.github.com/repos/${repo}/issues`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'Content-Type': 'application/json',
      'User-Agent': 'Kito-Mail',
    },
    body: JSON.stringify({
      title: input.title.trim(),
      body: fullBody(input.description, input.threadId),
    }),
  })
  if (!res.ok) {
    throw new Error(`GitHub (${res.status}): ${(await res.text()).slice(0, 200)}`)
  }
  const data = (await res.json()) as { number?: number; html_url?: string }
  return { provider: 'github', id: data.number ? `#${data.number}` : undefined, url: data.html_url, title: input.title.trim() }
}

async function createJiraIssue(cfg: TaskIntegrationConfig, input: CreateTaskInput): Promise<CreateTaskResult> {
  const token = getSecret(secretKey('jira'))
  const baseUrl = (cfg.baseUrl || '').trim().replace(/\/+$/, '')
  const email = (cfg.email || '').trim()
  const projectKey = (cfg.projectKey || '').trim()
  if (!token || !baseUrl || !email || !projectKey) {
    throw new Error(t('Configure Jira URL, email, project key and API token in Settings → Integrations first.'))
  }
  const bodyText = fullBody(input.description, input.threadId)
  const paragraphs = bodyText
    .split(/\n{2,}/)
    .filter(Boolean)
    .map((p) => ({
      type: 'paragraph',
      content: [{ type: 'text', text: p }],
    }))
  const auth = Buffer.from(`${email}:${token}`).toString('base64')
  const res = await fetch(`${baseUrl}/rest/api/3/issue`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${auth}`,
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      fields: {
        project: { key: projectKey },
        issuetype: { name: (cfg.issueType || 'Task').trim() || 'Task' },
        summary: input.title.trim(),
        ...(paragraphs.length ? { description: { type: 'doc', version: 1, content: paragraphs } } : {}),
        ...(input.dueDate?.trim() ? { duedate: input.dueDate.trim() } : {}),
      },
    }),
  })
  if (!res.ok) {
    throw new Error(`Jira (${res.status}): ${(await res.text()).slice(0, 200)}`)
  }
  const data = (await res.json()) as { key?: string }
  return {
    provider: 'jira',
    id: data.key,
    url: data.key ? `${baseUrl}/browse/${data.key}` : undefined,
    title: input.title.trim(),
  }
}

async function createLinearIssue(cfg: TaskIntegrationConfig, input: CreateTaskInput): Promise<CreateTaskResult> {
  const token = getSecret(secretKey('linear'))
  const teamKey = (cfg.teamKey || '').trim().toUpperCase()
  if (!token || !teamKey) {
    throw new Error(t('Configure a Linear team key and API key in Settings → Integrations first.'))
  }
  const headers = { Authorization: token, 'Content-Type': 'application/json' }
  const teamRes = await fetch('https://api.linear.app/graphql', {
    method: 'POST',
    headers,
    body: JSON.stringify({ query: '{ teams { nodes { id key } } }' }),
  })
  if (!teamRes.ok) {
    throw new Error(`Linear (${teamRes.status}): ${(await teamRes.text()).slice(0, 200)}`)
  }
  const teamJson = (await teamRes.json()) as { data?: { teams?: { nodes?: { id: string; key: string }[] } } }
  const team = teamJson.data?.teams?.nodes?.find((n) => n.key.toUpperCase() === teamKey)
  if (!team) {
    throw new Error(t('Linear team “{key}” was not found.', { key: teamKey }))
  }
  const createRes = await fetch('https://api.linear.app/graphql', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      query: 'mutation($input: IssueCreateInput!) { issueCreate(input: $input) { success issue { identifier url } } }',
      variables: {
        input: {
          teamId: team.id,
          title: input.title.trim(),
          description: fullBody(input.description, input.threadId),
          ...(input.dueDate?.trim() ? { dueDate: input.dueDate.trim() } : {}),
        },
      },
    }),
  })
  if (!createRes.ok) {
    throw new Error(`Linear (${createRes.status}): ${(await createRes.text()).slice(0, 200)}`)
  }
  const created = (await createRes.json()) as { data?: { issueCreate?: { success?: boolean; issue?: { identifier?: string; url?: string } } } }
  const issue = created.data?.issueCreate?.issue
  if (!created.data?.issueCreate?.success || !issue) {
    throw new Error(t('Linear did not create the issue.'))
  }
  return { provider: 'linear', id: issue.identifier, url: issue.url, title: input.title.trim() }
}

export async function createTask(input: CreateTaskInput, actor = 'ui'): Promise<CreateTaskResult> {
  if (!input.title.trim()) {
    throw new Error(t('Task title is required.'))
  }
  const all = loadAll()
  const cfg = all[input.provider]
  let res: CreateTaskResult
  switch (input.provider) {
    case 'apple-reminders':
      res = await createAppleReminder(cfg, input)
      break
    case 'todoist':
      res = await createTodoistTask(input)
      break
    case 'github':
      res = await createGitHubIssue(cfg, input)
      break
    case 'jira':
      res = await createJiraIssue(cfg, input)
      break
    case 'linear':
      res = await createLinearIssue(cfg, input)
      break
  }
  record(actor, 'integration.task', input.threadId ?? null, { provider: input.provider, id: res.id, title: res.title })
  return res
}
