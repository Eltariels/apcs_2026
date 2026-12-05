import { describe, expect, it } from 'vitest'
import { docToText, isDocEmpty, safeHref, sanitizeDoc, truncate } from '../app/content/richtext.js'
import { checkPasswordStrength, hashPassword, needsRehash, verifyPassword } from '../app/lib/password.server.js'
import { fromBase64Url, randomToken, sha256, timingSafeEqual, toBase64Url } from '../app/lib/crypto.server.js'
import { sniffImage } from '../app/lib/media.server.js'
import { can } from '../app/lib/permissions.js'

describe('texte riche : rien de dangereux ne passe', () => {
  it('retire les éléments inconnus et les liens javascript:', () => {
    const doc = sanitizeDoc({
      type: 'doc',
      content: [
        { type: 'paragraph', content: [
          { type: 'text', text: 'clic', marks: [{ type: 'link', attrs: { href: 'javascript:alert(1)' } }] },
          { type: 'text', text: 'ok', marks: [{ type: 'link', attrs: { href: 'https://apcs.fr' } }, { type: 'bold' }, { type: 'evil' }] },
        ] },
        { type: 'script', content: [{ type: 'text', text: 'alert(1)' }] },
        { type: 'heading', attrs: { level: 1, onclick: 'x' }, content: [{ type: 'text', text: 'Titre' }] },
      ],
    })
    expect(doc.content).toHaveLength(2)
    expect(doc.content[0].content[0].marks).toBeUndefined()
    expect(doc.content[0].content[1].marks).toEqual([{ type: 'link', attrs: { href: 'https://apcs.fr' } }, { type: 'bold' }])
    expect(doc.content[1].attrs).toEqual({ level: 2 })
  })

  it('n’accepte que les liens sûrs', () => {
    expect(safeHref('https://x.fr')).toBe('https://x.fr')
    expect(safeHref('tel:0680248654')).toBe('tel:0680248654')
    expect(safeHref('/actualites')).toBe('/actualites')
    expect(safeHref('//evil.com')).toBeNull()
    expect(safeHref('javascript:alert(1)')).toBeNull()
    expect(safeHref('data:text/html,x')).toBeNull()
  })

  it('extrait le texte brut et coupe proprement', () => {
    const doc = { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Bonjour à tous' }] }] }
    expect(docToText(doc).trim()).toBe('Bonjour à tous')
    expect(isDocEmpty({ type: 'doc', content: [{ type: 'paragraph' }] })).toBe(true)
    expect(truncate('un deux trois quatre', 10)).toBe('un deux…')
  })
})

describe('mots de passe', () => {
  it('hache et vérifie', async () => {
    const h = await hashPassword('motdepasse123')
    expect(h).toMatch(/^pbkdf2\$10000\$/)
    expect(await verifyPassword('motdepasse123', h)).toBe(true)
    expect(await verifyPassword('mauvais', h)).toBe(false)
    expect(needsRehash(h)).toBe(false)
    expect(needsRehash(h.replace('$10000$', '$5000$'))).toBe(true)
  })
  it('impose 10 caractères minimum', () => {
    expect(checkPasswordStrength('court')).toBeTruthy()
    expect(checkPasswordStrength('assez long !')).toBeNull()
  })
})

describe('outils de cryptographie', () => {
  it('base64url aller-retour, jetons, empreintes', async () => {
    const b = new Uint8Array([0, 250, 251, 252, 253, 254, 255])
    expect(fromBase64Url(toBase64Url(b))).toEqual(b)
    expect(randomToken()).toMatch(/^[A-Za-z0-9_-]{43}$/)
    expect(await sha256('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad')
    expect(timingSafeEqual(new Uint8Array([1, 2]), new Uint8Array([1, 2]))).toBe(true)
    expect(timingSafeEqual(new Uint8Array([1, 2]), new Uint8Array([1, 3]))).toBe(false)
  })
})

describe('vérification du vrai format des images', () => {
  it('reconnaît WebP et JPEG, refuse le reste', () => {
    const webp = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50, 0])
    expect(sniffImage(webp)).toBe('image/webp')
    expect(sniffImage(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe('image/jpeg')
    expect(sniffImage(new TextEncoder().encode('<html>pas une image</html>'))).toBeNull()
  })
})

describe('permissions', () => {
  it('l’administrateur peut tout, les autres selon leur rôle', () => {
    expect(can({ roleId: 'administrateur', permissions: [] }, 'users.manage')).toBe(true)
    expect(can({ roleId: 'editeur', permissions: ['content.publish'] }, 'content.publish')).toBe(true)
    expect(can({ roleId: 'editeur', permissions: ['content.publish'] }, 'users.manage')).toBe(false)
    expect(can(null, 'content.create')).toBe(false)
  })
})
