// Local OpenPGP key management, signing, encryption, decryption, and verification via openpgp.js.
// Public keys & metadata live in SQLite KV (`pgp.keys`); private keys and passphrases live in the OS secret store.
import * as openpgp from 'openpgp'
import { t } from '../shared/i18n'
import { deleteSecret, getSecret, setSecret } from './secrets'
import { getKV, setKV } from './settings'

export interface PgpKeyRecord {
  fingerprint: string
  keyId: string
  name: string
  emails: string[]
  hasPrivate: boolean
  publicKey: string
  createdAt: number
}

export interface PgpRecipientStatus {
  canSign: boolean
  canEncrypt: boolean
  missingRecipients: string[]
}

export interface PgpInspectResult {
  kind: 'none' | 'encrypted' | 'signed'
  decryptedText?: string
  signature: 'valid' | 'invalid' | 'unknown-key' | 'unsigned'
  signer?: string
  error?: string
}

const KV_KEY = 'pgp.keys'

function privSecretKey(fp: string): string {
  return `pgp:priv:${fp}`
}

function passSecretKey(fp: string): string {
  return `pgp:pass:${fp}`
}

function loadKeys(): PgpKeyRecord[] {
  return getKV<PgpKeyRecord[]>(KV_KEY, [])
}

function saveKeys(keys: PgpKeyRecord[]): void {
  setKV(KV_KEY, keys)
}

function extractEmails(key: openpgp.Key): { name: string; emails: string[] } {
  const emails: string[] = []
  let name = ''
  for (const uid of key.users) {
    const info = uid.userID
    if (!info) continue
    if (!name && info.name) name = info.name
    if (info.email) {
      const lower = info.email.trim().toLowerCase()
      if (lower && !emails.includes(lower)) emails.push(lower)
    }
  }
  return { name: name || emails[0] || key.getKeyID().toHex().toUpperCase(), emails }
}

export function listPgpKeys(): PgpKeyRecord[] {
  return loadKeys().sort((a, b) => Number(b.hasPrivate) - Number(a.hasPrivate) || b.createdAt - a.createdAt)
}

export async function generatePgpKey(input: { name: string; email: string; passphrase?: string }): Promise<PgpKeyRecord> {
  const email = input.email.trim().toLowerCase()
  const name = input.name.trim() || email.split('@')[0]
  if (!email || !email.includes('@')) {
    throw new Error(t('Please enter a valid email address.'))
  }
  const passphrase = input.passphrase?.trim() || undefined
  const { privateKey, publicKey } = await openpgp.generateKey({
    type: 'ecc',
    curve: 'curve25519Legacy',
    userIDs: [{ name, email }],
    passphrase,
    format: 'armored',
  })
  const parsed = await openpgp.readKey({ armoredKey: publicKey })
  const fingerprint = parsed.getFingerprint().toUpperCase()
  const keyId = parsed.getKeyID().toHex().toUpperCase()
  const rec: PgpKeyRecord = {
    fingerprint,
    keyId,
    name,
    emails: [email],
    hasPrivate: true,
    publicKey,
    createdAt: Date.now(),
  }
  setSecret(privSecretKey(fingerprint), privateKey)
  if (passphrase) {
    setSecret(passSecretKey(fingerprint), passphrase)
  } else {
    deleteSecret(passSecretKey(fingerprint))
  }
  const keys = loadKeys().filter((k) => k.fingerprint !== fingerprint)
  keys.push(rec)
  saveKeys(keys)
  return rec
}

export async function importPgpKey(armored: string, passphrase?: string): Promise<PgpKeyRecord> {
  const trimmed = armored.trim()
  if (!trimmed.includes('BEGIN PGP')) {
    throw new Error(t('Paste a valid ASCII-armored PGP public or private key block.'))
  }
  const isPrivate = trimmed.includes('BEGIN PGP PRIVATE KEY BLOCK')
  let parsed: openpgp.Key
  let publicKeyArmored: string
  if (isPrivate) {
    let priv = await openpgp.readPrivateKey({ armoredKey: trimmed })
    const pass = passphrase?.trim() || undefined
    if (!priv.isDecrypted()) {
      if (!pass) {
        throw new Error(t('This private key is protected by a passphrase. Enter the passphrase to import it.'))
      }
      priv = await openpgp.decryptKey({ privateKey: priv, passphrase: pass })
    }
    parsed = priv
    publicKeyArmored = priv.toPublic().armor()
    const fp = parsed.getFingerprint().toUpperCase()
    setSecret(privSecretKey(fp), trimmed)
    if (pass) {
      setSecret(passSecretKey(fp), pass)
    } else {
      deleteSecret(passSecretKey(fp))
    }
  } else {
    parsed = await openpgp.readKey({ armoredKey: trimmed })
    publicKeyArmored = parsed.armor()
  }
  const fingerprint = parsed.getFingerprint().toUpperCase()
  const keyId = parsed.getKeyID().toHex().toUpperCase()
  const { name, emails } = extractEmails(parsed)
  const existing = loadKeys().find((k) => k.fingerprint === fingerprint)
  const rec: PgpKeyRecord = {
    fingerprint,
    keyId,
    name,
    emails,
    hasPrivate: isPrivate || Boolean(existing?.hasPrivate),
    publicKey: publicKeyArmored,
    createdAt: existing?.createdAt ?? Date.now(),
  }
  const next = loadKeys().filter((k) => k.fingerprint !== fingerprint)
  next.push(rec)
  saveKeys(next)
  return rec
}

export function deletePgpKey(fingerprint: string): void {
  const fp = fingerprint.toUpperCase()
  deleteSecret(privSecretKey(fp))
  deleteSecret(passSecretKey(fp))
  saveKeys(loadKeys().filter((k) => k.fingerprint !== fp))
}

function findKeyForEmail(email: string, requirePrivate = false): PgpKeyRecord | undefined {
  const lower = email.trim().toLowerCase()
  const keys = loadKeys()
  return keys.find((k) => (!requirePrivate || k.hasPrivate) && k.emails.includes(lower))
}

async function unlockPrivateKey(rec: PgpKeyRecord): Promise<openpgp.PrivateKey> {
  const armored = getSecret(privSecretKey(rec.fingerprint))
  if (!armored) {
    throw new Error(t('Private key for {email} is missing from the secret store.', { email: rec.emails[0] || rec.keyId }))
  }
  const priv = await openpgp.readPrivateKey({ armoredKey: armored })
  if (priv.isDecrypted()) return priv
  const pass = getSecret(passSecretKey(rec.fingerprint))
  if (!pass) {
    throw new Error(t('Passphrase for private key {id} is missing.', { id: rec.keyId }))
  }
  return openpgp.decryptKey({ privateKey: priv, passphrase: pass })
}

export function pgpStatusForRecipients(fromEmail: string, recipientEmails: string[]): PgpRecipientStatus {
  const canSign = Boolean(fromEmail && findKeyForEmail(fromEmail, true))
  const unique = [...new Set(recipientEmails.map((e) => e.trim().toLowerCase()).filter(Boolean))]
  const missingRecipients = unique.filter((email) => !findKeyForEmail(email, false))
  return {
    canSign,
    canEncrypt: unique.length > 0 && missingRecipients.length === 0,
    missingRecipients,
  }
}

export async function signPgpText(text: string, fromEmail: string): Promise<string> {
  const rec = findKeyForEmail(fromEmail, true)
  if (!rec) {
    throw new Error(t('No OpenPGP private key found for {email}. Create or import one in Settings → OpenPGP.', { email: fromEmail }))
  }
  const signingKey = await unlockPrivateKey(rec)
  const message = await openpgp.createCleartextMessage({ text })
  const signed = await openpgp.sign({ message, signingKeys: signingKey })
  return String(signed)
}

export async function encryptPgpText(
  text: string,
  fromEmail: string,
  recipientEmails: string[],
  sign = true,
): Promise<string> {
  const unique = [...new Set(recipientEmails.map((e) => e.trim().toLowerCase()).filter(Boolean))]
  if (!unique.length) {
    throw new Error(t('Add at least one recipient to encrypt this message.'))
  }
  const pubRecords: PgpKeyRecord[] = []
  const missing: string[] = []
  for (const email of unique) {
    const rec = findKeyForEmail(email, false)
    if (!rec) missing.push(email)
    else if (!pubRecords.some((r) => r.fingerprint === rec.fingerprint)) pubRecords.push(rec)
  }
  if (missing.length) {
    throw new Error(t('Missing OpenPGP public keys for: {emails}', { emails: missing.join(', ') }))
  }
  // Also encrypt to sender's own key if available so sent messages remain readable.
  const own = findKeyForEmail(fromEmail, true)
  if (own && !pubRecords.some((r) => r.fingerprint === own.fingerprint)) {
    pubRecords.push(own)
  }
  const encryptionKeys = await Promise.all(pubRecords.map((r) => openpgp.readKey({ armoredKey: r.publicKey })))
  const signingKeys = sign && own ? await unlockPrivateKey(own) : undefined
  const message = await openpgp.createMessage({ text })
  const encrypted = await openpgp.encrypt({
    message,
    encryptionKeys,
    signingKeys,
  })
  return String(encrypted)
}

function extractArmoredBlock(source: string, kind: 'MESSAGE' | 'SIGNED MESSAGE'): string | null {
  const rx = kind === 'MESSAGE'
    ? /-----BEGIN PGP MESSAGE-----[\s\S]+?-----END PGP MESSAGE-----/
    : /-----BEGIN PGP SIGNED MESSAGE-----[\s\S]+?-----END PGP SIGNATURE-----/
  const m = source.match(rx)
  return m ? m[0] : null
}

async function verifySignatures(
  signatures: { keyID: { toHex(): string }; verified: Promise<true> }[],
  allRecords: PgpKeyRecord[],
): Promise<{ status: PgpInspectResult['signature']; signer?: string }> {
  if (!signatures.length) {
    return { status: 'unsigned' }
  }
  for (const sig of signatures) {
    try {
      await sig.verified
      const id = sig.keyID.toHex().toUpperCase()
      const rec = allRecords.find((k) => k.keyId === id || k.fingerprint.endsWith(id))
      return { status: 'valid', signer: rec ? (rec.emails[0] ? `${rec.name} <${rec.emails[0]}>` : rec.name) : id }
    } catch (e) {
      const msg = String((e as Error)?.message || '')
      if (/Could not find signing key/i.test(msg)) {
        return { status: 'unknown-key', signer: sig.keyID.toHex().toUpperCase() }
      }
      return { status: 'invalid', signer: sig.keyID.toHex().toUpperCase() }
    }
  }
  return { status: 'unsigned' }
}

export async function inspectAndDecryptPgp(input: { text?: string | null; html?: string | null }): Promise<PgpInspectResult> {
  const raw = input.text || (input.html ? input.html.replace(/<[^>]+>/g, '\n') : '')
  if (!raw.includes('-----BEGIN PGP')) {
    return { kind: 'none', signature: 'unsigned' }
  }
  const allRecords = loadKeys()
  const verificationKeys = await Promise.all(
    allRecords.map((r) => openpgp.readKey({ armoredKey: r.publicKey }).catch(() => null)),
  ).then((list) => list.filter((k): k is openpgp.Key => k !== null))

  const encBlock = extractArmoredBlock(raw, 'MESSAGE')
  if (encBlock) {
    const privRecords = allRecords.filter((r) => r.hasPrivate)
    if (!privRecords.length) {
      return {
        kind: 'encrypted',
        signature: 'unsigned',
        error: t('Encrypted with OpenPGP — import your private key in Settings → OpenPGP to read it.'),
      }
    }
    const decryptionKeys: openpgp.PrivateKey[] = []
    for (const r of privRecords) {
      try {
        decryptionKeys.push(await unlockPrivateKey(r))
      } catch {
        /* try remaining keys */
      }
    }
    if (!decryptionKeys.length) {
      return {
        kind: 'encrypted',
        signature: 'unsigned',
        error: t('Could not unlock your OpenPGP private key.'),
      }
    }
    try {
      const message = await openpgp.readMessage({ armoredMessage: encBlock })
      const res = await openpgp.decrypt({
        message,
        decryptionKeys,
        verificationKeys,
      })
      const sig = await verifySignatures(res.signatures, allRecords)
      return {
        kind: 'encrypted',
        decryptedText: String(res.data),
        signature: sig.status,
        signer: sig.signer,
      }
    } catch (e) {
      return {
        kind: 'encrypted',
        signature: 'unsigned',
        error: (e as Error)?.message || t('Decryption failed.'),
      }
    }
  }

  const signedBlock = extractArmoredBlock(raw, 'SIGNED MESSAGE')
  if (signedBlock) {
    try {
      const message = await openpgp.readCleartextMessage({ cleartextMessage: signedBlock })
      const res = await openpgp.verify({ message, verificationKeys })
      const sig = await verifySignatures(res.signatures, allRecords)
      return {
        kind: 'signed',
        decryptedText: String(res.data),
        signature: sig.status,
        signer: sig.signer,
      }
    } catch (e) {
      return {
        kind: 'signed',
        signature: 'invalid',
        error: (e as Error)?.message || t('Signature verification failed.'),
      }
    }
  }

  return { kind: 'none', signature: 'unsigned' }
}
