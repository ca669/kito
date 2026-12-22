import test from 'node:test'
import assert from 'node:assert/strict'
import * as openpgp from 'openpgp'

test('OpenPGP Curve25519 generate, encrypt+sign, decrypt+verify roundtrip', async () => {
  const alice = await openpgp.generateKey({
    type: 'ecc',
    curve: 'curve25519Legacy',
    userIDs: [{ name: 'Alice', email: 'alice@example.com' }],
    format: 'armored',
  })
  const bob = await openpgp.generateKey({
    type: 'ecc',
    curve: 'curve25519Legacy',
    userIDs: [{ name: 'Bob', email: 'bob@example.com' }],
    format: 'armored',
  })

  const alicePriv = await openpgp.readPrivateKey({ armoredKey: alice.privateKey })
  const alicePub = await openpgp.readKey({ armoredKey: alice.publicKey })
  const bobPriv = await openpgp.readPrivateKey({ armoredKey: bob.privateKey })
  const bobPub = await openpgp.readKey({ armoredKey: bob.publicKey })

  const secret = 'Hello Bob — confidential invoice details!'
  const armored = await openpgp.encrypt({
    message: await openpgp.createMessage({ text: secret }),
    encryptionKeys: [bobPub, alicePub],
    signingKeys: alicePriv,
  })
  assert.match(String(armored), /-----BEGIN PGP MESSAGE-----/)

  const decrypted = await openpgp.decrypt({
    message: await openpgp.readMessage({ armoredMessage: String(armored) }),
    decryptionKeys: bobPriv,
    verificationKeys: alicePub,
  })
  assert.equal(String(decrypted.data), secret)
  assert.equal(decrypted.signatures.length, 1)
  await decrypted.signatures[0].verified
})
