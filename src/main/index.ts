import fs from 'node:fs'
import path from 'node:path'
import {
  app, BrowserWindow, clipboard, dialog, ipcMain, Menu, nativeImage, Notification, protocol, net, session, shell, Tray, type MenuItemConstructorOptions,
} from 'electron'
import os from 'node:os'
import { getLang, initLang, t, tp, type Lang, type LangSetting } from '../shared/i18n'
import { type OpenTalkConfig, resolveOpenTalkJoinUrl } from '../shared/opentalk'
import type { CoreEvent } from '../shared/types'
import { fetchLatestRelease } from '../shared/updates'
import { APP_VERSION } from '../shared/version'
import { resolveSenderLogo } from '../core/avatars'
import { log } from '../core/events'
import { startOAuth, type OAuthClient, type OAuthProvider } from '../core/oauth'
import { dataDir } from '../core/paths'
import { installAgentSkill, listAgentSkills, removeAgentSkill, type SkillTarget } from '../core/skills'
import { type Backend, LocalBackend, loadRemoteConfig, RemoteBackend, remoteConfigPath } from './backend'

const PROTOCOL = 'kito-mail'
let win: BrowserWindow | null = null
const childWindows = new Set<BrowserWindow>()
const composeRequests = new Map<string, unknown>()
let composeSeq = 0
let tray: Tray | null = null
let quitting = false
let pendingDeepLink: string | null = null

// Test/demo profiles (OCTO_HOME) get their own Chromium profile and single-instance lock,
// so they never collide with — or wake up — the installed app running on the real profile.
const isolatedProfile = !!process.env.OCTO_HOME
if (isolatedProfile) app.setPath('userData', path.join(process.env.OCTO_HOME!, 'electron-profile'))

// Data lives either in the local engine or on a paired home server (Settings → Home server).
const remoteConfig = loadRemoteConfig()
const backend: Backend = remoteConfig ? new RemoteBackend(remoteConfig) : new LocalBackend()

// one instance only; a second launch (e.g. an kito-mail:// link) is forwarded to the first
if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  app.on('second-instance', (_e, argv) => {
    showWindow()
    const link = argv.find((a) => a.startsWith(`${PROTOCOL}://`))
    if (link) openDeepLink(link)
  })
}

if (process.platform === 'win32') app.setAppUserModelId('dev.kito.mail')
if (isolatedProfile) {
  // never take over kito-mail:// links from the installed app
} else if (process.defaultApp) {
  if (process.argv.length >= 2) app.setAsDefaultProtocolClient(PROTOCOL, process.execPath, [path.resolve(process.argv[1])])
} else {
  app.setAsDefaultProtocolClient(PROTOCOL)
}

// macOS delivers kito-mail:// links via open-url (including before app.whenReady)
app.on('open-url', (e, url) => {
  e.preventDefault()
  if (win && !win.isDestroyed()) {
    showWindow()
    openDeepLink(url)
  } else {
    pendingDeepLink = url
  }
})

/** Tray images: ICO on Windows, PNG elsewhere (Linux/macOS trays cannot read ICO). */
function trayIcon(unread: boolean): Electron.NativeImage {
  const base = unread ? 'tray-unread' : 'tray'
  const file = iconPath(process.platform === 'win32' ? `${base}.ico` : `${base}.png`)
  if (!file) return nativeImage.createEmpty()
  const img = nativeImage.createFromPath(file)
  return process.platform === 'darwin' ? img.resize({ width: 18, height: 18 }) : img
}

protocol.registerSchemesAsPrivileged([
  { scheme: 'octo-cid', privileges: { standard: true, secure: true, supportFetchAPI: true, bypassCSP: false } },
  { scheme: 'octo-avatar', privileges: { standard: true, secure: true, supportFetchAPI: true, bypassCSP: false } },
])

const demoTitle = () => t('Kito — DEMO (test profile)')

function iconPath(filename = 'icon.png'): string {
  const candidates = [
    path.join(process.resourcesPath || '', filename),
    path.join(app.getAppPath(), 'resources', filename),
    path.join(__dirname, '../../resources', filename),
  ]
  return candidates.find((p) => fs.existsSync(p)) || ''
}

function createWindow(show = true): void {
  const icon = iconPath()
  win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 960,
    minHeight: 600,
    show: false,
    title: 'Kito',
    icon: icon || undefined,
    backgroundColor: '#f7f7f9',
    autoHideMenuBar: true,
    ...(process.platform === 'darwin'
      ? { titleBarStyle: 'hiddenInset' as const, trafficLightPosition: { x: 14, y: 15 } }
      : {}),
    webPreferences: {
      preload: path.join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      sandbox: false,
      nodeIntegration: false,
      spellcheck: true,
      webviewTag: false,
    },
  })
  if (isolatedProfile) {
    // make test/demo windows obviously different from the real app
    win.setTitle(demoTitle())
    win.on('page-title-updated', (e) => e.preventDefault())
  }
  win.webContents.session.setSpellCheckerLanguages(['pl', 'en-US'])
  win.once('ready-to-show', () => show && win?.show())
  win.on('close', (e) => {
    if (!quitting && backend.settings().minimizeToTray) {
      e.preventDefault()
      win?.hide()
    }
  })
  win.on('closed', () => {
    win = null
  })
  // every link from an e-mail or the UI opens in the default browser; internal kito-modal:* windows open as native dialogs
  win.webContents.setWindowOpenHandler(({ url, frameName }) => {
    if (frameName.startsWith('kito-modal:') && (!url || url === 'about:blank')) {
      return {
        action: 'allow',
        overrideBrowserWindowOptions: {
          icon: iconPath() || undefined,
          autoHideMenuBar: true,
          backgroundColor: '#ffffff',
          minimizable: false,
          maximizable: false,
          ...(process.platform === 'darwin'
            ? { titleBarStyle: 'hiddenInset' as const, trafficLightPosition: { x: 14, y: 15 } }
            : {}),
          webPreferences: {
            contextIsolation: true,
            sandbox: false,
            nodeIntegration: false,
            spellcheck: true,
          },
        },
      }
    }
    if (/^(https?|mailto):/i.test(url)) void shell.openExternal(url)
    return { action: 'deny' }
  })
  win.webContents.on('will-navigate', (e, url) => {
    if (!url.startsWith('http://localhost') && !url.startsWith('file://')) {
      e.preventDefault()
      if (/^(https?|mailto):/i.test(url)) void shell.openExternal(url)
    }
  })
  win.webContents.on('context-menu', (_e, params) => {
    const items: MenuItemConstructorOptions[] = []
    for (const s of params.dictionarySuggestions.slice(0, 5)) items.push({ label: s, click: () => win?.webContents.replaceMisspelling(s) })
    if (params.misspelledWord) items.push({ label: t('Add to dictionary'), click: () => win?.webContents.session.addWordToSpellCheckerDictionary(params.misspelledWord) }, { type: 'separator' })
    if (params.linkURL) items.push({ label: t('Copy link'), click: () => clipboard.writeText(params.linkURL) })
    if (params.isEditable) items.push({ role: 'cut', label: t('Cut') }, { role: 'copy', label: t('Copy') }, { role: 'paste', label: t('Paste') }, { role: 'pasteAndMatchStyle', label: t('Paste as plain text') })
    else if (params.selectionText) items.push({ role: 'copy', label: t('Copy') })
    if (items.length) Menu.buildFromTemplate(items).popup()
  })

  if (process.env.OCTO_SCREENSHOT) scheduleScreenshots(win)
  let reloadRetried = false
  win.webContents.on('did-fail-load', (_e, code) => {
    // Ignore benign aborts (-3); retry once ignoring cache if an asset failed after an update
    if (code === -3 || reloadRetried || !win || win.isDestroyed()) {
      return
    }
    reloadRetried = true
    log('main', 'renderer failed to load, retrying without cache', code)
    void win.webContents.session.clearCache().finally(() => {
      if (win && !win.isDestroyed()) {
        win.webContents.reloadIgnoringCache()
      }
    })
  })
  if (process.env.ELECTRON_RENDERER_URL) void win.loadURL(process.env.ELECTRON_RENDERER_URL)
  else void win.loadFile(path.join(__dirname, '../renderer/index.html'))
}

/**
 * Development aid: OCTO_SCREENSHOT=<dir> captures the window to PNG files after load.
 * OCTO_SCREENSHOT_STEPS is a JSON array of {js?: string, wait?: number, name: string}
 * evaluated in the renderer before each capture. The app quits afterwards.
 */
function scheduleScreenshots(w: BrowserWindow): void {
  const dir = process.env.OCTO_SCREENSHOT!
  fs.mkdirSync(dir, { recursive: true })
  const steps: { js?: string; wait?: number; name: string }[] = process.env.OCTO_SCREENSHOT_STEPS
    ? JSON.parse(process.env.OCTO_SCREENSHOT_STEPS)
    : [{ name: 'main', wait: 4000 }]
  w.webContents.once('did-finish-load', async () => {
    for (const step of steps) {
      try {
        if (step.js) await w.webContents.executeJavaScript(step.js, true)
      } catch (e) {
        log('screenshot', step.name, 'js failed', (e as Error).message)
      }
      await new Promise((r) => setTimeout(r, step.wait ?? 1500))
      const img = await w.webContents.capturePage()
      fs.writeFileSync(path.join(dir, `${step.name}.png`), img.toPNG())
    }
    quitting = true
    app.quit()
  })
}

function showWindow(): void {
  if (!win) createWindow()
  if (win?.isMinimized()) win.restore()
  win?.show()
  win?.focus()
}

function send(channel: string, payload: unknown): void {
  if (win && !win.isDestroyed()) win.webContents.send(channel, payload)
  if (channel === 'core-event') {
    for (const cw of childWindows) {
      if (!cw.isDestroyed()) cw.webContents.send(channel, payload)
    }
  }
}

function openComposeWindow(req: unknown): void {
  const id = `c${++composeSeq}`
  composeRequests.set(id, req)
  const icon = iconPath()
  const child = new BrowserWindow({
    width: 820,
    height: 640,
    minWidth: 540,
    minHeight: 420,
    show: false,
    title: t('New message'),
    icon: icon || undefined,
    backgroundColor: '#ffffff',
    autoHideMenuBar: true,
    ...(process.platform === 'darwin'
      ? { titleBarStyle: 'hiddenInset' as const, trafficLightPosition: { x: 14, y: 15 } }
      : {}),
    webPreferences: {
      preload: path.join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      sandbox: false,
      nodeIntegration: false,
      spellcheck: true,
      webviewTag: false,
    },
  })
  childWindows.add(child)
  child.webContents.session.setSpellCheckerLanguages(['pl', 'en-US'])
  child.once('ready-to-show', () => child.show())
  child.on('closed', () => {
    childWindows.delete(child)
    composeRequests.delete(id)
  })
  child.webContents.setWindowOpenHandler(({ url }) => {
    if (/^(https?|mailto):/i.test(url)) void shell.openExternal(url)
    return { action: 'deny' }
  })
  child.webContents.on('will-navigate', (e, url) => {
    if (url !== child.webContents.getURL()) {
      e.preventDefault()
      if (/^(https?|mailto):/i.test(url)) void shell.openExternal(url)
    }
  })
  child.webContents.on('context-menu', (_e, params) => {
    const items: MenuItemConstructorOptions[] = []
    for (const s of params.dictionarySuggestions.slice(0, 5)) items.push({ label: s, click: () => child.webContents.replaceMisspelling(s) })
    if (params.misspelledWord) items.push({ label: t('Add to dictionary'), click: () => child.webContents.session.addWordToSpellCheckerDictionary(params.misspelledWord) }, { type: 'separator' })
    if (params.linkURL) items.push({ label: t('Copy link'), click: () => clipboard.writeText(params.linkURL) })
    if (params.isEditable) items.push({ role: 'cut', label: t('Cut') }, { role: 'copy', label: t('Copy') }, { role: 'paste', label: t('Paste') }, { role: 'pasteAndMatchStyle', label: t('Paste as plain text') })
    else if (params.selectionText) items.push({ role: 'copy', label: t('Copy') })
    if (items.length) Menu.buildFromTemplate(items).popup()
  })

  if (process.env.ELECTRON_RENDERER_URL) {
    const u = new URL(process.env.ELECTRON_RENDERER_URL)
    u.searchParams.set('composeWindow', id)
    void child.loadURL(u.toString())
  } else {
    void child.loadFile(path.join(__dirname, '../renderer/index.html'), { query: { composeWindow: id } })
  }
}

function openDeepLink(link: string): void {
  const m = link.match(/^(?:kito-mail|octopus-mail):\/\/(draft|thread|message)\/(\d+)/)
  if (m) send('deep-link', { kind: m[1], id: Number(m[2]) })
}

// ---------- notifications ----------

function notify(title: string, body: string, onClick?: () => void): void {
  const st = backend.settings()
  if (!st.notifications || !Notification.isSupported()) return
  const n = new Notification({ title, body, silent: !st.notificationSound, icon: iconPath() || undefined })
  n.on('click', () => {
    showWindow()
    onClick?.()
  })
  n.show()
}

async function onNewMail(ev: Extract<CoreEvent, { type: 'new-mail' }>): Promise<void> {
  const rows = await backend.newMailInfo(ev.accountId, ev.messageIds).catch(() => [])
  if (!rows.length) return
  if (rows.length > 3) {
    notify(tp(rows.length, '{n} new message', '{n} new messages'), rows.map((r) => r.from_name || r.from_email).slice(0, 4).join(', '))
    return
  }
  for (const m of rows) notify(m.from_name || m.from_email, `${m.subject}\n${(m.snippet || '').slice(0, 120)}`, () => send('deep-link', { kind: 'thread', id: m.thread_id }))
}

let pendingMailboxEvent: NodeJS.Timeout | null = null
function forwardEvent(ev: CoreEvent): void {
  if (ev.type === 'mailbox-changed') {
    // coalesce bursts from sync into one UI refresh
    if (pendingMailboxEvent) return
    pendingMailboxEvent = setTimeout(() => {
      pendingMailboxEvent = null
      send('core-event', { type: 'mailbox-changed' })
      void updateBadge()
    }, 250)
    return
  }
  if (ev.type === 'new-mail') void onNewMail(ev)
  if (ev.type === 'server-connection') tray?.setToolTip(ev.online ? t('Kito — home server connected') : t('Kito — no connection to the home server'))
  if (ev.type === 'reminder') notify(t('⏰ Reminder'), ev.subject || t('(no subject)'), () => send('deep-link', { kind: 'thread', id: ev.threadId }))
  if (ev.type === 'calendar-changed') void refreshTrayMeeting()
  if (ev.type === 'toast' && ev.message.startsWith('📅') && backend.settings().calendarNotifications !== false) {
    notify(t('Calendar'), ev.message, () => send('command', 'calendar'))
  }
  send('core-event', ev)
}

async function updateBadge(): Promise<void> {
  try {
    const n = await backend.unreadCount()
    const icon = trayIcon(n > 0)
    if (!icon.isEmpty()) tray?.setImage(icon)
    tray?.setToolTip(n ? t('Kito — {n} unread', { n }) : 'Kito')
    send('badge-request', n)
  } catch {
    /* db busy */
  }
}

// ---------- IPC ----------

function registerIpc(): void {
  ipcMain.handle('svc', (_e, method: string, args: unknown[]) => backend.call(method, args || []))

  ipcMain.handle('svc-stream', (e, method: string, args: unknown[], streamId: string) =>
    backend.stream(method, args || [], (text) => e.sender.send('ai-delta', { streamId, text })),
  )

  ipcMain.handle('oauth-add-account', async (_e, provider: OAuthProvider, email?: string, name?: string) => {
    // the browser flow always runs here (it needs this computer's browser); with a home server
    // the client ID comes from the server and the resulting tokens are stored there
    const client = backend.kind === 'remote' ? ((await backend.call('getKV', [`oauth.${provider}`, null])) as OAuthClient | null) : null
    if (backend.kind === 'remote' && !client?.clientId) throw new Error(t('The home server has no OAuth Client ID set (Settings → Accounts → OAuth).'))
    const { url, done } = await startOAuth(provider, email, client)
    await shell.openExternal(url)
    const tokens = await done
    const address = (email || tokens.email || '').toLowerCase()
    if (!address) throw new Error(t("Couldn't determine the account's email address"))
    return backend.call('addAccount', [{
      email: address,
      name,
      provider: provider === 'google' ? 'gmail' : 'outlook',
      auth: provider === 'google' ? 'oauth-google' : 'oauth-microsoft',
      username: address,
      oauthTokens: tokens,
    }])
  })

  // ---- home server pairing ----
  ipcMain.handle('server-status', async () => {
    if (backend.kind !== 'remote') return { mode: 'local' as const }
    const r = backend as RemoteBackend
    let devices: unknown[] = []
    try {
      const res = await fetch(`${r.cfg.url}/api/devices`, { headers: { Authorization: `Bearer ${r.cfg.token}` } })
      devices = ((await res.json()) as { devices: unknown[] }).devices
    } catch {
      /* offline */
    }
    return { mode: 'remote' as const, url: r.cfg.url, deviceId: r.cfg.deviceId, deviceName: r.cfg.deviceName, serverName: r.cfg.serverName, online: r.online, devices }
  })
  ipcMain.handle('server-probe', (_e, url: string) => RemoteBackend.probe(url))
  ipcMain.handle('server-connect', async (_e, url: string, code: string, deviceName: string) => {
    const cfg = await RemoteBackend.pair(url, code, deviceName || os.hostname())
    fs.writeFileSync(remoteConfigPath(), JSON.stringify(cfg, null, 2), { mode: 0o600 })
    relaunch()
  })
  ipcMain.handle('server-disconnect', () => {
    fs.rmSync(remoteConfigPath(), { force: true })
    relaunch()
  })
  ipcMain.handle('server-new-code', async (_e, name?: string) => {
    if (backend.kind !== 'remote') throw new Error(t('The app is not connected to a home server'))
    const r = backend as RemoteBackend
    const res = await fetch(`${r.cfg.url}/api/devices/pair`, { method: 'POST', headers: { Authorization: `Bearer ${r.cfg.token}` }, body: JSON.stringify({ name }) })
    return res.json()
  })
  ipcMain.handle('server-revoke', async (_e, id: string) => {
    if (backend.kind !== 'remote') return false
    const r = backend as RemoteBackend
    await fetch(`${r.cfg.url}/api/devices/${id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${r.cfg.token}` } })
    return true
  })

  ipcMain.handle('pick-files', async (e) => {
    const target = BrowserWindow.fromWebContents(e.sender) || win!
    const r = await dialog.showOpenDialog(target, { properties: ['openFile', 'multiSelections'] })
    return r.canceled ? [] : r.filePaths.map((p) => ({ filename: path.basename(p), path: p, size: fs.statSync(p).size }))
  })

  ipcMain.handle('open-attachment', async (_e, attId: number) => {
    const file = await backend.attachmentFile(attId)
    const err = await shell.openPath(file)
    if (err) throw new Error(err)
    return file
  })

  ipcMain.handle('save-attachment', async (_e, attId: number) => {
    const file = await backend.attachmentFile(attId)
    const r = await dialog.showSaveDialog(win!, { defaultPath: path.join(app.getPath('downloads'), path.basename(file).replace(/^\d+(_\d+)*-/, '')) })
    if (r.canceled || !r.filePath) return null
    fs.copyFileSync(file, r.filePath)
    return r.filePath
  })

  ipcMain.handle('save-all-attachments', async (_e, attIds: number[]) => {
    const r = await dialog.showOpenDialog(win!, { properties: ['openDirectory', 'createDirectory'], defaultPath: app.getPath('downloads') })
    if (r.canceled || !r.filePaths[0]) return 0
    for (const id of attIds) {
      const file = await backend.attachmentFile(id)
      fs.copyFileSync(file, path.join(r.filePaths[0], path.basename(file).replace(/^\d+(_\d+)*-/, '')))
    }
    return attIds.length
  })

  ipcMain.handle('open-external', (_e, url: string) => {
    if (/^(https?|mailto):/i.test(url)) return shell.openExternal(url)
  })
  ipcMain.handle('show-item', (_e, p: string) => shell.showItemInFolder(p))
  ipcMain.handle('data-dir', () => dataDir())
  ipcMain.handle('check-for-updates', () =>
    fetchLatestRelease(APP_VERSION, process.platform, process.arch, { 'User-Agent': `Kito/${APP_VERSION}` }),
  )
  const cliInfo = () => {
    // installed: the kito-cli / kito.cmd wrapper next to the executable runs the CLI with Electron's own Node; dev: plain node + bundle
    const wrapper = process.platform === 'win32' ? 'kito.cmd' : 'kito-cli'
    if (app.isPackaged) {
      return { script: path.join(path.dirname(process.execPath), wrapper), node: '', packaged: true }
    }
    return { script: path.join(app.getAppPath(), 'out', 'cli', 'kito.js'), node: 'node', packaged: false }
  }
  const cliCommand = () => {
    const c = cliInfo()
    return c.packaged ? `"${c.script}"` : `node "${c.script}"`
  }
  ipcMain.handle('cli-path', cliInfo)
  ipcMain.handle('skills-list', () => listAgentSkills())
  ipcMain.handle('skills-install', (_e, target: SkillTarget) => installAgentSkill(target, cliCommand()))
  ipcMain.handle('skills-remove', (_e, target: SkillTarget) => removeAgentSkill(target))
  ipcMain.handle('set-badge', (_e, dataUrl: string | null, count: number) => {
    if (!win) return
    if (process.platform !== 'win32') {
      // Linux launchers (Unity/GNOME docks) and the macOS dock show a numeric badge
      app.setBadgeCount(count || 0)
      return
    }
    if (!dataUrl || !count) win.setOverlayIcon(null, '')
    else win.setOverlayIcon(nativeImage.createFromDataURL(dataUrl), tp(count, '{n} unread', '{n} unread'))
  })
  ipcMain.handle('set-login-item', (_e, on: boolean) => setLaunchAtLogin(on))
  ipcMain.handle('open-compose-window', (_e, req: unknown) => openComposeWindow(req))
  ipcMain.handle('get-compose-request', (_e, id: string) => composeRequests.get(id) ?? null)
  ipcMain.handle('window', (e, cmd: 'minimize' | 'close' | 'reload') => {
    const target = BrowserWindow.fromWebContents(e.sender) || win
    if (cmd === 'minimize') target?.minimize()
    if (cmd === 'close') target?.close()
    if (cmd === 'reload') target?.reload()
  })
}

/** Start with the system: login items on Windows/macOS, an XDG autostart entry on Linux. */
function setLaunchAtLogin(on: boolean): void {
  if (process.platform !== 'linux') {
    app.setLoginItemSettings({ openAtLogin: on, args: ['--hidden'] })
    return
  }
  const dir = path.join(process.env.XDG_CONFIG_HOME || path.join(os.homedir(), '.config'), 'autostart')
  const file = path.join(dir, 'kito.desktop')
  if (!on) {
    fs.rmSync(file, { force: true })
    return
  }
  // AppImages run from a temporary mount: the stable path is in $APPIMAGE
  const exe = process.env.APPIMAGE || process.execPath
  fs.mkdirSync(dir, { recursive: true })
  fs.writeFileSync(
    file,
    ['[Desktop Entry]', 'Type=Application', 'Name=Kito', `Exec="${exe}" --hidden`, 'Icon=kito', 'X-GNOME-Autostart-enabled=true', ''].join('\n'),
  )
}

// inline images (cid:) from e-mails, fetched lazily from the IMAP server
function registerCidProtocol(): void {
  protocol.handle('octo-cid', async (req) => {
    const u = new URL(req.url)
    try {
      const parts = u.pathname.replace(/^\/+/, '').split('/')
      const messageId = u.hostname === 'msg' ? Number(parts.shift()) : Number(u.hostname)
      const cid = decodeURIComponent(parts.join('/'))
      if (!Number.isFinite(messageId) || !cid) {
        return new Response('bad request', { status: 400 })
      }
      return await backend.cid(messageId, cid)
    } catch {
      return new Response('error', { status: 502 })
    }
  })
  protocol.handle('octo-avatar', async (req) => {
    try {
      if (backend.settings().loadSenderLogos === false) return new Response(null, { status: 404 })
      const u = new URL(req.url)
      const email = decodeURIComponent(u.pathname.replace(/^\/+/, '') || u.hostname)
      const logo = await resolveSenderLogo(email)
      if (!logo) return new Response(null, { status: 404 })
      return new Response(new Uint8Array(logo.data), {
        headers: { 'Content-Type': logo.contentType, 'Cache-Control': 'public, max-age=86400' },
      })
    } catch {
      return new Response(null, { status: 404 })
    }
  })
}

let trayTimer: NodeJS.Timeout | null = null

interface TrayEvent {
  summary: string
  start: number
  end: number
  all_day: boolean
  status: string | null
  my_status: string | null
  conference_url: string | null
}

let nextTrayEvent: TrayEvent | null = null
let trayOpenTalkCfg: OpenTalkConfig = { guestUrl: '', hostUrl: '', prompted: false }

function createTray(): void {
  tray = new Tray(trayIcon(false))
  tray.setToolTip('Kito')
  buildTrayMenu()
  void refreshTrayMeeting()
  if (!trayTimer) {
    trayTimer = setInterval(() => void refreshTrayMeeting(), 60_000)
  }
  if (process.platform !== 'darwin') tray.on('click', showWindow)
}

async function refreshTrayMeeting(): Promise<void> {
  if (!tray) return
  try {
    const nowMs = Date.now()
    const [list, ot] = await Promise.all([
      backend.call('listEvents', [nowMs - 5 * 60_000, nowMs + 24 * 3600_000]) as Promise<TrayEvent[]>,
      backend.call('getOpenTalkConfig', []).catch(() => null) as Promise<OpenTalkConfig | null>,
    ])
    if (ot) {
      trayOpenTalkCfg = ot
    }
    const upcoming = (list || [])
      .filter((e) => !e.all_day && e.status !== 'CANCELLED' && e.my_status !== 'DECLINED' && e.end > nowMs)
      .sort((a, b) => a.start - b.start)
    nextTrayEvent = upcoming[0] ?? null
  } catch {
    nextTrayEvent = null
  }
  buildTrayMenu()
}

function formatTrayWhen(startMs: number, nowMs: number): string {
  const diffMin = Math.round((startMs - nowMs) / 60_000)
  if (diffMin <= 0) return t('now')
  if (diffMin < 60) return t('in {n} min', { n: diffMin })
  return new Date(startMs).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })
}

function setAppMenu(): void {
  if (process.platform !== 'darwin') {
    Menu.setApplicationMenu(null)
    return
  }
  Menu.setApplicationMenu(
    Menu.buildFromTemplate([
      { role: 'appMenu' },
      { role: 'fileMenu' },
      { role: 'editMenu' },
      {
        label: 'View',
        submenu: [
          { role: 'forceReload' },
          { role: 'toggleDevTools' },
          { type: 'separator' },
          { role: 'resetZoom' },
          { role: 'zoomIn' },
          { role: 'zoomOut' },
          { type: 'separator' },
          { role: 'togglefullscreen' },
        ],
      },
      { role: 'windowMenu' },
    ]),
  )
}

function buildTrayMenu(): void {
  if (!tray) return
  const nowMs = Date.now()
  const items: MenuItemConstructorOptions[] = []

  if (nextTrayEvent && nextTrayEvent.end > nowMs) {
    const ev = nextTrayEvent
    const summary = (ev.summary || t('(no title)')).slice(0, 36)
    const when = formatTrayWhen(ev.start, nowMs)
    items.push({
      label: `📅 ${summary} — ${when}`,
      click: () => {
        showWindow()
        send('command', 'calendar')
      },
    })
    if (ev.conference_url && /^https?:\/\//i.test(ev.conference_url)) {
      const resolved = resolveOpenTalkJoinUrl(ev.conference_url, trayOpenTalkCfg.guestUrl, trayOpenTalkCfg.hostUrl)
      items.push({
        label: resolved.isHost ? t('Join as host') : t('Join meeting'),
        click: () => void shell.openExternal(resolved.url),
      })
    }
    items.push({ type: 'separator' })

    if (process.platform === 'darwin') {
      const diffMin = Math.round((ev.start - nowMs) / 60_000)
      if (diffMin <= 15 && diffMin >= -5) {
        const shortName = summary.length > 14 ? `${summary.slice(0, 13)}…` : summary
        tray.setTitle(diffMin <= 0 ? ` ${shortName}` : ` ${diffMin}m · ${shortName}`)
      } else {
        tray.setTitle('')
      }
    }
  } else if (process.platform === 'darwin') {
    tray.setTitle('')
  }

  items.push(
    { label: t('Open Kito'), click: showWindow },
    { label: t('New message'), click: () => (showWindow(), send('command', 'compose')) },
    { label: t('Calendar'), click: () => (showWindow(), send('command', 'calendar')) },
    { label: t('Sync now'), click: () => void backend.call('syncNow', []).catch(() => undefined) },
    { type: 'separator' },
    { label: t('Quit'), click: () => ((quitting = true), app.quit()) },
  )

  tray.setContextMenu(Menu.buildFromTemplate(items))
}

// ---------- language ----------

/** Language the tray menu and window title were last built in. */
let labelsLang: Lang | null = null

/** OS display language (e.g. "pl-PL"), which the app follows when settings.language is "auto". */
function osLocale(): string {
  return app.getPreferredSystemLanguages()[0] ?? app.getLocale()
}

/** Apply settings.language (or the OS language for "auto") to this process; relabel what main has built. */
function applyLanguage(): void {
  let setting: LangSetting = 'auto'
  try {
    setting = backend.settings().language
  } catch {
    /* database not available yet: follow the OS */
  }
  initLang(setting, osLocale())
  if (getLang() === labelsLang) return
  labelsLang = getLang()
  if (tray) {
    buildTrayMenu()
    void updateBadge() // tooltip
  }
  if (isolatedProfile && win && !win.isDestroyed()) win.setTitle(demoTitle())
}

/** Restart into the other mode after pairing with / leaving a home server. */
function relaunch(): void {
  quitting = true
  app.relaunch()
  app.quit()
}

async function clearStaleCachesAfterUpdate(): Promise<void> {
  try {
    const marker = path.join(app.getPath('userData'), 'last-app-version.txt')
    const prev = fs.existsSync(marker) ? fs.readFileSync(marker, 'utf8').trim() : ''
    if (prev !== APP_VERSION) {
      await session.defaultSession.clearCache()
      await session.defaultSession.clearCodeCaches({})
      fs.mkdirSync(path.dirname(marker), { recursive: true })
      fs.writeFileSync(marker, APP_VERSION, 'utf8')
      log('main', `cleared renderer cache after version change (${prev || 'fresh'} -> ${APP_VERSION})`)
    }
  } catch (e) {
    log('main', 'cache clear skipped', (e as Error).message)
  }
}

app.whenReady().then(async () => {
  await clearStaleCachesAfterUpdate()
  registerIpc()
  registerCidProtocol()
  backend.onEvent(forwardEvent)
  backend.onSettingsChanged(applyLanguage)
  try {
    await backend.start()
  } catch (e) {
    log('main', 'engine start failed', (e as Error).message)
  }
  applyLanguage()
  setAppMenu()
  createTray()
  // started with the OS (--hidden): stay in the tray until the user opens the window
  createWindow(!process.argv.includes('--hidden'))
  const link = pendingDeepLink || process.argv.find((a) => a.startsWith(`${PROTOCOL}://`))
  pendingDeepLink = null
  if (link) win?.webContents.once('did-finish-load', () => openDeepLink(link))
  void updateBadge()
})

app.on('before-quit', () => {
  quitting = true
})

app.on('will-quit', (e) => {
  if ((app as unknown as { _octoStopped?: boolean })._octoStopped) return
  e.preventDefault()
  ;(app as unknown as { _octoStopped?: boolean })._octoStopped = true
  void backend.stop().finally(() => app.quit())
})

app.on('activate', () => {
  showWindow()
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin' && !backend.settings().minimizeToTray) app.quit()
})
