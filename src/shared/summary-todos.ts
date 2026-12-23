// Extracts actionable To-Do items from an AI email summary (EN / DE / PL).

const TODO_HEADING_RE =
    /^\s*(?:#{1,4}\s*)?(?:\*\*|__)?\s*(?:to\s*-?\s*do|action\s*items?|zu\s+erledigen|aufgaben|do\s+zrobienia|zadania)\s*:?\s*(?:\*\*|__)?\s*:?\s*(.*)$/i

const EMPTY_TODO_RE =
    /^(?:nothing|none|no\s+actions?(?:\s+needed|\s+required)?|n\/a|nichts|keine(?:\s+aufgaben|\s+aktion(?:en)?)?|brak(?:\s+zadań)?|nic|[-–—•.*()]+|\(?\s*(?:or\s+)?[„"“]?(?:nothing|nichts|nic|brak)[”"“]?\s*\)?)\.?$/i

function cleanTodoLine(raw: string): string | null {
    const cleaned = raw
        .trim()
        .replace(/^[-*•–—]\s*/, '')
        .replace(/^\d+[.)]\s*/, '')
        .replace(/^\[[ xX]?\]\s*/, '')
        .replace(/^\*\*(.+)\*\*$/, '$1')
        .trim()
    if (!cleaned || cleaned.length < 2) {
        return null
    }
    if (EMPTY_TODO_RE.test(cleaned)) {
        return null
    }
    return cleaned
}

export interface ParsedSummary {
    body: string
    todos: string[]
}

/**
 * Splits a markdown email summary into its main body (summary + key points)
 * and a deduplicated list of actionable To-Do items (empty if none exist).
 */
export function parseSummaryTodos(markdown: string): ParsedSummary {
    const raw = (markdown || '').replace(/\r\n/g, '\n')
    const lines = raw.split('\n')
    let headingIdx = -1
    let inlineRemainder = ''

    for (let i = 0; i < lines.length; i++) {
        const m = lines[i].match(TODO_HEADING_RE)
        if (m) {
            headingIdx = i
            inlineRemainder = (m[1] || '').trim()
            break
        }
    }

    if (headingIdx < 0) {
        return { body: raw.trim(), todos: [] }
    }

    const body = lines.slice(0, headingIdx).join('\n').trim()
    const rawItems: string[] = []
    if (inlineRemainder) {
        rawItems.push(inlineRemainder)
    }
    for (let i = headingIdx + 1; i < lines.length; i++) {
        const line = lines[i].trim()
        if (!line) {
            continue
        }
        rawItems.push(line)
    }

    const seen = new Set<string>()
    const todos: string[] = []
    for (const item of rawItems) {
        const clean = cleanTodoLine(item)
        if (!clean) {
            continue
        }
        const key = clean.toLowerCase()
        if (seen.has(key)) {
            continue
        }
        seen.add(key)
        todos.push(clean)
    }

    return { body, todos }
}

/**
 * Checks whether a sender email matches any configured auto-analyze entry
 * (exact address like "anna@example.com" or domain like "@company.com").
 */
export function matchesAutoAnalyzeSender(fromEmail: string | null | undefined, patterns: string[] | null | undefined): boolean {
    if (!fromEmail || !patterns?.length) {
        return false
    }
    const email = fromEmail.trim().toLowerCase()
    const at = email.lastIndexOf('@')
    if (at < 1) {
        return false
    }
    const domain = email.slice(at + 1)
    for (const raw of patterns) {
        const p = (raw || '').trim().toLowerCase()
        if (!p) {
            continue
        }
        if (p.startsWith('@')) {
            const target = p.slice(1)
            if (target && (domain === target || domain.endsWith(`.${target}`))) {
                return true
            }
        } else if (email === p) {
            return true
        }
    }
    return false
}
