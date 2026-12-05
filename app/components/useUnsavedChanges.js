import { useCallback, useEffect, useRef, useState } from 'react'
import { useBlocker } from 'react-router'

/**
 * Prévient si on quitte une page avec un formulaire modifié mais pas enregistré.
 * Usage : const { formRef } = useUnsavedChanges() puis <Form ref={formRef} …>
 */
export function useUnsavedChanges() {
  const formRef = useRef(/** @type {HTMLFormElement | null} */ (null))
  const [dirty, setDirty] = useState(false)
  const markDirty = useCallback(() => setDirty(true), [])
  const markClean = useCallback(() => setDirty(false), [])

  // Le formulaire devient « modifié » dès qu'on tape ou change une valeur.
  useEffect(() => {
    const form = formRef.current
    if (!form) return
    form.addEventListener('input', markDirty)
    form.addEventListener('change', markDirty)
    form.addEventListener('submit', markClean)
    return () => {
      form.removeEventListener('input', markDirty)
      form.removeEventListener('change', markDirty)
      form.removeEventListener('submit', markClean)
    }
  }, [markDirty, markClean])

  // Fermeture de l'onglet / rechargement.
  useEffect(() => {
    if (!dirty) return
    const onBeforeUnload = (e) => { e.preventDefault(); e.returnValue = '' }
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [dirty])

  // Navigation dans l'admin (clic sur un lien du menu…).
  const blocker = useBlocker(({ currentLocation, nextLocation }) =>
    dirty && currentLocation.pathname !== nextLocation.pathname)

  useEffect(() => {
    if (blocker.state !== 'blocked') return
    if (window.confirm('Vous avez des modifications non enregistrées. Quitter quand même cette page ?')) blocker.proceed()
    else blocker.reset()
  }, [blocker])

  return { formRef, dirty, markDirty, markClean }
}
