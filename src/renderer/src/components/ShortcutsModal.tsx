import { Keyboard } from 'lucide-react'
import { t } from '../../../shared/i18n'
import { Modal } from './ui'

interface ShortcutRow {
    keys: string[]
    label: string
}

interface ShortcutGroup {
    title: string
    items: ShortcutRow[]
}

export default function ShortcutsModal({ open, onClose }: { open: boolean; onClose: () => void }) {
    const isMac = typeof navigator !== 'undefined' && /mac/i.test(navigator.platform)
    const mod = isMac ? '⌘' : 'Ctrl'

    const groups: ShortcutGroup[] = [
        {
            title: t('Navigation'),
            items: [
                { keys: ['J', '↓'], label: t('Next conversation') },
                { keys: ['K', '↑'], label: t('Previous conversation') },
                { keys: ['/', `${mod}+F`], label: t('Search mail') },
                { keys: [`${mod}+K`], label: t('Command palette') },
                { keys: ['G', 'I'], label: t('Go to Smart Inbox') },
                { keys: ['G', 'S'], label: t('Go to Sent') },
                { keys: ['G', 'D'], label: t('Go to Drafts') },
                { keys: ['G', 'C'], label: t('Go to Calendar') },
                { keys: [`${mod}+,`], label: t('Settings') },
            ],
        },
        {
            title: t('Message actions'),
            items: [
                { keys: ['E'], label: t('Done (archive)') },
                { keys: ['#', 'Del'], label: t('Move to Trash') },
                { keys: ['S'], label: t('Pin / unpin') },
                { keys: ['H'], label: t('Snooze…') },
                { keys: ['V'], label: t('Move to folder…') },
                { keys: ['U'], label: t('Mark read / unread') },
                { keys: ['M'], label: t('Mute conversation') },
                { keys: ['N'], label: t('Add or edit private note') },
                { keys: ['T'], label: t('Create task or ticket…') },
                { keys: ['X'], label: t('Select conversation') },
                { keys: [`${mod}+Z`], label: t('Undo last action') },
            ],
        },
        {
            title: t('Compose & reply'),
            items: [
                { keys: ['C', `${mod}+N`], label: t('New message') },
                { keys: [`${mod}+R`], label: t('Reply') },
                { keys: ['R', 'A'], label: t('Reply to all') },
                { keys: ['F'], label: t('Forward message') },
                { keys: [`${mod}+Enter`], label: t('Send message') },
                { keys: ['?'], label: t('Show keyboard shortcuts') },
            ],
        },
    ]

    return (
        <Modal open={open} onClose={onClose} title={t('Keyboard shortcuts')} width={680}>
            <div className="p-5">
                <div className="mb-4 flex items-center gap-2 text-[12.5px] text-muted">
                    <Keyboard size={15} className="text-accent" />
                    <span>{t('Press Esc to close this overlay or clear selection.')}</span>
                </div>
                <div className="grid grid-cols-2 gap-5 max-sm:grid-cols-1">
                    {groups.map((g) => (
                        <div key={g.title} className="rounded-xl border border-line bg-surface-2/60 p-3.5">
                            <div className="mb-2.5 text-[11.5px] font-semibold uppercase tracking-wide text-faint">
                                {g.title}
                            </div>
                            <div className="flex flex-col gap-1.5">
                                {g.items.map((item) => (
                                    <div key={item.label} className="flex items-center justify-between gap-2 text-[12.5px]">
                                        <span className="truncate text-fg">{item.label}</span>
                                        <span className="flex shrink-0 items-center gap-1">
                                            {item.keys.map((k) => (
                                                <kbd key={k} className="kbd">{k}</kbd>
                                            ))}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </Modal>
    )
}
