// Pure helpers for Pre-Send Attachment Guard (EN / DE / PL) and Attachment Quick-Preview classification.

const ATTACHMENT_PATTERNS: RegExp[] = [
    // English
    /\b(?:see|find|check|review|here(?:'s| is| are)|sending|sent|have|i've|ive|we've|weve)\s+(?:the\s+|my\s+|our\s+|this\s+|an?\s+)?attached\b/i,
    /\b(?:attached|attaching)\s+(?:is|are|here|below|file|files|document|documents|pdf|invoice|report|screenshot|photo|image|spreadsheet|copy|cv|resume)\b/i,
    /\b(?:in|as)\s+(?:the|an?)\s+attachment\b/i,
    /\bplease\s+find\s+(?:the\s+)?(?:attached|enclosed)\b/i,
    /\battached\s+for\s+your\b/i,
    /\battachment(?:s)?\s+(?:included|attached|below|here)\b/i,
    /\bi(?:'ve| have)\s+attached\b/i,
    /\bwe(?:'ve| have)\s+attached\b/i,
    // German
    /\bim\s+anhang\b/i,
    /\bsiehe\s+anhang\b/i,
    /\banbei\b/i,
    /\b(?:habe|hab)\s+(?:ich\s+)?(?:die\s+|den\s+|das\s+|eine?\s+)?(?:datei|rechnung|dokument|pdf|bild|unterlagen|anhang)?\s*(?:angehängt|beigefügt)\b/i,
    /\b(?:angehängt|beigefügt|beiliegend)\b/i,
    /\bals\s+anhang\b/i,
    /\banhängende(?:n|r|s)?\b/i,
    // Polish
    /\bw\s+załączniku\b/i,
    /\bw\s+załączeniu\b/i,
    /\bzałączam\b/i,
    /\bzałączył(?:em|am)\b/i,
    /\bprzesyłam\s+w\s+załączniku\b/i,
    /\bzałączon(?:y|a|e|ych)\s+(?:plik|dokument|faktur|pdf|zdjęci)/i,
]

/** Strip quoted reply lines and URLs so we don't trigger on old thread text or links. */
function cleanForScan(text: string): string {
    return text
        .replace(/\r\n/g, '\n')
        .split('\n')
        .filter((line) => !/^\s*>/.test(line))
        .join('\n')
        .replace(/https?:\/\/\S+/gi, ' ')
        .replace(/\b[\w.+-]+@[\w.-]+\.\w+\b/g, ' ')
}

/**
 * Checks whether the outgoing subject/body mentions an attachment when none are attached.
 * Returns the matched phrase if a forgotten attachment is likely, otherwise null.
 */
export function detectForgottenAttachment(
    subject: string,
    plainBody: string,
    attachmentCount: number,
): { matched: string } | null {
    if (attachmentCount > 0) {
        return null
    }
    const combined = `${cleanForScan(subject || '')}\n${cleanForScan(plainBody || '')}`.trim()
    if (!combined) {
        return null
    }
    for (const re of ATTACHMENT_PATTERNS) {
        const m = combined.match(re)
        if (m && m[0]) {
            return { matched: m[0].trim() }
        }
    }
    return null
}

export type PreviewKind = 'image' | 'pdf' | 'text' | 'unsupported'

const IMAGE_EXT = new Set(['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp', 'svg', 'ico', 'avif'])
const TEXT_EXT = new Set([
    'txt', 'md', 'markdown', 'json', 'csv', 'tsv', 'xml', 'yaml', 'yml', 'toml', 'ini', 'conf', 'cfg',
    'log', 'html', 'htm', 'css', 'js', 'mjs', 'cjs', 'ts', 'tsx', 'jsx', 'py', 'rb', 'go', 'rs', 'java',
    'c', 'h', 'cpp', 'hpp', 'sh', 'bash', 'zsh', 'sql', 'ics', 'vcf', 'env', 'diff', 'patch',
])

export function classifyAttachmentPreview(filename: string, mime: string): PreviewKind {
    const m = (mime || '').toLowerCase().split(';')[0].trim()
    const ext = (filename || '').toLowerCase().split('.').pop() || ''
    if (m.startsWith('image/') || IMAGE_EXT.has(ext)) {
        return 'image'
    }
    if (m === 'application/pdf' || ext === 'pdf') {
        return 'pdf'
    }
    if (
        m.startsWith('text/') ||
        m === 'application/json' ||
        m === 'application/xml' ||
        m === 'application/javascript' ||
        m === 'application/x-yaml' ||
        TEXT_EXT.has(ext)
    ) {
        return 'text'
    }
    return 'unsupported'
}
