// LLM access: local Ollama by default, OpenCode API or Anthropic Claude when configured.
import Anthropic from '@anthropic-ai/sdk'
import { t } from '../../shared/i18n'
import type { AiResult } from '../../shared/types'
import { claudeKeyName, opencodeKeyName, getSecret, setSecret, deleteSecret } from '../secrets'
import { getSettings } from '../settings'

export interface ChatTurn {
  role: 'user' | 'assistant'
  content: string
}

export interface CompleteOptions {
  system: string
  messages: ChatTurn[]
  maxTokens?: number
  json?: boolean
  onDelta?: (text: string) => void
  /** Claude effort level; small tasks (classification, quick replies) use 'low' */
  effort?: 'low' | 'medium' | 'high'
  signal?: AbortSignal
  provider?: 'ollama' | 'claude' | 'opencode'
}

export function claudeModels(): { id: string; label: string }[] {
  return [
    { id: 'claude-opus-5-5', label: `Claude Opus 5.5 (${t('default, best')})` },
    { id: 'claude-sonnet-5-5', label: `Claude Sonnet 5.5 (${t('faster, cheaper')})` },
    { id: 'claude-haiku-5-5', label: `Claude Haiku 5.5 (${t('cheapest')})` },
    { id: 'claude-fable-5-1', label: `Claude Fable 5.1 (${t('most capable, most expensive')})` },
  ]
}

export function setClaudeKey(key: string | null): void {
  if (key) setSecret(claudeKeyName, key.trim())
  else deleteSecret(claudeKeyName)
}

export function hasClaudeKey(): boolean {
  return !!(getSecret(claudeKeyName) || process.env.ANTHROPIC_API_KEY)
}

function claudeClient(): Anthropic {
  const key = getSecret(claudeKeyName) || process.env.ANTHROPIC_API_KEY
  if (!key) throw new Error(t('No Claude API key — add it in Settings → AI.'))
  return new Anthropic({ apiKey: key })
}

export function setOpencodeKey(key: string | null): void {
  if (key) {
    setSecret(opencodeKeyName, key.trim())
  } else {
    deleteSecret(opencodeKeyName)
  }
}

export function hasOpencodeKey(): boolean {
  return !!(getSecret(opencodeKeyName) || process.env.OPENCODE_API_KEY)
}

const OPENCODE_FALLBACK_MODELS: { id: string; label: string }[] = [
  { id: 'big-pickle', label: 'Big Pickle' },
  { id: 'gpt-5.2', label: 'GPT-5.2' },
  { id: 'claude-sonnet-4-5', label: 'Claude Sonnet 4.5' },
  { id: 'gemini-2.5-pro', label: 'Gemini 2.5 Pro' },
  { id: 'kimi-k2.5', label: 'Kimi K2.5' },
  { id: 'glm-4.7', label: 'GLM-4.7' },
]

export const DEFAULT_OPENCODE_URL = 'https://opencode.ai/inference/openai/v1'

export async function opencodeModels(): Promise<{ id: string; label: string }[]> {
  const base = (getSettings().ai.opencodeUrl || DEFAULT_OPENCODE_URL).replace(/\/$/, '')
  const key = getSecret(opencodeKeyName) || process.env.OPENCODE_API_KEY
  const urls = [`${base}/models`]
  if (/\/inference\/openai\/v1$/i.test(base)) {
    urls.push(`${base.replace(/\/openai\/v1$/i, '/v1')}/models`)
  }
  const headers: Record<string, string> = {}
  if (key) {
    headers.Authorization = `Bearer ${key}`
  }
  for (const url of urls) {
    try {
      const r = await fetch(url, {
        headers,
        signal: AbortSignal.timeout(5000),
      })
      if (!r.ok) {
        continue
      }
      const j = (await r.json()) as { data?: { id: string; name?: string }[]; models?: { id: string; name?: string }[] }
      const raw = j.data || j.models || []
      if (!raw.length) {
        continue
      }
      const seen = new Set<string>()
      const out: { id: string; label: string }[] = []
      for (const m of raw) {
        if (!m?.id || seen.has(m.id)) {
          continue
        }
        seen.add(m.id)
        out.push({ id: m.id, label: m.name && m.name !== m.id ? `${m.name} (${m.id})` : m.id })
      }
      if (out.length) {
        return out
      }
    } catch {
      /* try next candidate */
    }
  }
  return OPENCODE_FALLBACK_MODELS
}

export function activeProvider(): 'ollama' | 'claude' | 'opencode' | 'off' {
  return getSettings().ai.provider
}

export async function complete(opts: CompleteOptions): Promise<AiResult> {
  const provider = opts.provider || activeProvider()
  if (provider === 'off') throw new Error(t('AI features are turned off (Settings → AI).'))
  if (provider === 'claude') {
    return completeClaude(opts)
  }
  if (provider === 'opencode') {
    return completeOpencode(opts)
  }
  return completeOllama(opts)
}

async function completeOpencode(opts: CompleteOptions): Promise<AiResult> {
  const s = getSettings().ai
  const base = (s.opencodeUrl || DEFAULT_OPENCODE_URL).replace(/\/$/, '')
  const key = getSecret(opencodeKeyName) || process.env.OPENCODE_API_KEY
  if (!key) {
    throw new Error(t('No OpenCode API key — add it in Settings → AI.'))
  }
  const model = (s.opencodeModel || 'big-pickle').trim()
  const payload: Record<string, unknown> = {
    model,
    stream: !!opts.onDelta,
    temperature: opts.json ? 0.1 : 0.4,
    max_tokens: opts.maxTokens ?? 4096,
    messages: [{ role: 'system', content: opts.system }, ...opts.messages],
  }
  if (opts.json) {
    payload.response_format = { type: 'json_object' }
  }
  const sendReq = (body: Record<string, unknown>) =>
    fetch(`${base}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: opts.onDelta ? 'text/event-stream' : 'application/json',
        'User-Agent': 'Kito/0.5.0',
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify(body),
      signal: opts.signal,
    })

  let r = await sendReq(payload)
  if (!r.ok && opts.json && r.status === 400) {
    // Some OpenCode-routed models reject response_format: retry without it.
    const fallbackPayload = { ...payload }
    delete fallbackPayload.response_format
    r = await sendReq(fallbackPayload)
  }
  if (!r.ok) {
    const rawErr = await r.text().catch(() => '')
    let detail = rawErr.trim()
    try {
      const parsed = JSON.parse(rawErr) as { error?: { message?: string } | string; message?: string }
      if (typeof parsed.error === 'string') {
        detail = parsed.error
      } else if (parsed.error?.message) {
        detail = parsed.error.message
      } else if (parsed.message) {
        detail = parsed.message
      }
    } catch {
      /* plain text error */
    }
    if (detail.length > 240) {
      detail = detail.slice(0, 240) + '…'
    }
    if (r.status === 401 || r.status === 403) {
      throw new Error(detail ? `${t('Invalid OpenCode API key.')} (${detail})` : t('Invalid OpenCode API key.'))
    }
    if (r.status === 429) {
      const baseMsg = t('OpenCode API rate limit reached — try again in a moment.')
      throw new Error(detail ? `${baseMsg} (${detail})` : baseMsg)
    }
    throw new Error(`OpenCode API (${r.status}): ${detail || r.statusText}`)
  }

  if (!opts.onDelta) {
    const j = (await r.json()) as {
      model?: string
      choices?: { message?: { content?: string | { type?: string; text?: string }[] } }[]
    }
    const rawContent = j.choices?.[0]?.message?.content
    const content = Array.isArray(rawContent)
      ? rawContent.map((p) => p?.text || '').join('')
      : rawContent || ''
    return { text: stripThink(content), provider: 'opencode', model: j.model || model }
  }

  let text = ''
  let usedModel = model
  const reader = r.body!.getReader()
  const dec = new TextDecoder()
  let buf = ''
  for (;;) {
    const { done, value } = await reader.read()
    if (done) {
      break
    }
    buf += dec.decode(value, { stream: true })
    let nl: number
    while ((nl = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, nl).trim()
      buf = buf.slice(nl + 1)
      if (!line || !line.startsWith('data:')) {
        continue
      }
      const data = line.slice(5).trim()
      if (data === '[DONE]') {
        continue
      }
      try {
        const j = JSON.parse(data) as {
          model?: string
          choices?: { delta?: { content?: string } }[]
        }
        if (j.model) {
          usedModel = j.model
        }
        const piece = j.choices?.[0]?.delta?.content || ''
        if (piece) {
          text += piece
          opts.onDelta(piece)
        }
      } catch {
        /* partial SSE chunk */
      }
    }
  }
  return { text: stripThink(text), provider: 'opencode', model: usedModel }
}

async function completeClaude(opts: CompleteOptions): Promise<AiResult> {
  const client = claudeClient()
  const model = getSettings().ai.claudeModel || 'claude-opus-5-5'
  const params = {
    model,
    max_tokens: opts.maxTokens ?? 16000,
    system: opts.system,
    messages: opts.messages,
    output_config: { effort: opts.effort ?? 'medium' },
    // on a safety decline the API retries on a suitable fallback model inside the same call
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default' as const,
  }
  let message: Anthropic.Beta.BetaMessage
  try {
    if (opts.onDelta) {
      const stream = client.beta.messages.stream(params, { signal: opts.signal })
      stream.on('text', (delta) => opts.onDelta!(delta))
      message = await stream.finalMessage()
    } else {
      message = await client.beta.messages.create(params, { signal: opts.signal })
    }
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError) throw new Error(t('Invalid Claude API key.'))
    if (e instanceof Anthropic.RateLimitError) throw new Error(t('Claude API rate limit reached — try again in a moment.'))
    if (e instanceof Anthropic.APIError) throw new Error(`Claude API (${e.status}): ${e.message}`)
    throw e
  }
  if (message.stop_reason === 'refusal') throw new Error(t('The model declined to do this task.'))
  const text = message.content
    .filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === 'text')
    .map((b) => b.text)
    .join('')
  return { text, provider: 'claude', model: message.model }
}

export async function ollamaModels(): Promise<{ name: string; size: number }[]> {
  const base = getSettings().ai.ollamaUrl.replace(/\/$/, '')
  try {
    const r = await fetch(`${base}/api/tags`, { signal: AbortSignal.timeout(4000) })
    if (!r.ok) return []
    const j = (await r.json()) as { models?: { name: string; size: number }[] }
    return (j.models || []).map((m) => ({ name: m.name, size: m.size }))
  } catch {
    return []
  }
}

async function completeOllama(opts: CompleteOptions): Promise<AiResult> {
  const s = getSettings().ai
  const base = s.ollamaUrl.replace(/\/$/, '')
  let model = s.ollamaModel
  const installed = await ollamaModels()
  if (!installed.length) throw new Error(t('Ollama is not responding at {url}. Start Ollama or switch AI to Claude.', { url: base }))
  if (!installed.some((m) => m.name === model)) {
    const pick = installed.find((m) => /gemma3:12b|qwen3:8b|qwen3\.5|gemma/.test(m.name)) || installed[0]
    model = pick.name
  }
  const body = {
    model,
    stream: !!opts.onDelta,
    think: false,
    format: opts.json ? 'json' : undefined,
    options: { temperature: opts.json ? 0.1 : 0.4, num_ctx: 16384, num_predict: opts.maxTokens ?? 2048 },
    messages: [{ role: 'system', content: opts.system }, ...opts.messages],
  }
  const r = await fetch(`${base}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: opts.signal,
  })
  if (!r.ok) {
    const err = await r.text()
    // older models reject "think": retry once without it
    if (/think/i.test(err)) {
      const r2 = await fetch(`${base}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...body, think: undefined }),
        signal: opts.signal,
      })
      if (!r2.ok) throw new Error(`Ollama: ${await r2.text()}`)
      return readOllama(r2, !!opts.onDelta, opts.onDelta, model)
    }
    throw new Error(`Ollama: ${err}`)
  }
  return readOllama(r, !!opts.onDelta, opts.onDelta, model)
}

async function readOllama(r: Response, streaming: boolean, onDelta: ((t: string) => void) | undefined, model: string): Promise<AiResult> {
  if (!streaming) {
    const j = (await r.json()) as { message?: { content?: string } }
    return { text: stripThink(j.message?.content || ''), provider: 'ollama', model }
  }
  let text = ''
  const reader = r.body!.getReader()
  const dec = new TextDecoder()
  let buf = ''
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    buf += dec.decode(value, { stream: true })
    let nl: number
    while ((nl = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, nl).trim()
      buf = buf.slice(nl + 1)
      if (!line) continue
      try {
        const j = JSON.parse(line) as { message?: { content?: string } }
        const piece = j.message?.content || ''
        if (piece) {
          text += piece
          onDelta?.(piece)
        }
      } catch {
        /* partial line */
      }
    }
  }
  return { text: stripThink(text), provider: 'ollama', model }
}

function stripThink(s: string): string {
  return s.replace(/<think>[\s\S]*?<\/think>/g, '').trim()
}

/** Parse JSON from a model reply that may be wrapped in prose or code fences. */
export function parseJsonLoose<T>(text: string, fallback: T): T {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/)
  const candidate = fenced ? fenced[1] : text
  const start = candidate.search(/[[{]/)
  if (start < 0) return fallback
  const open = candidate[start]
  const close = open === '{' ? '}' : ']'
  const end = candidate.lastIndexOf(close)
  if (end <= start) return fallback
  try {
    return JSON.parse(candidate.slice(start, end + 1)) as T
  } catch {
    return fallback
  }
}
