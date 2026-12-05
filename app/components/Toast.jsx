import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'

// Petits messages de confirmation (« Enregistré ✓ ») qui disparaissent seuls.

const ToastContext = createContext(/** @type {(message: string, type?: 'succes' | 'erreur') => void} */ (() => {}))

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState(/** @type {{ id: number, message: string, type: string }[]} */ ([]))
  const nextId = useRef(1)

  const show = useCallback((message, type = 'succes') => {
    const id = nextId.current++
    setToasts((t) => [...t, { id, message, type }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4500)
  }, [])

  return (
    <ToastContext.Provider value={show}>
      {children}
      <div aria-live="polite" role="status" className="pointer-events-none fixed right-4 bottom-4 left-4 z-50 flex flex-col items-center gap-2 sm:left-auto sm:items-end">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto flex max-w-md items-center gap-3 rounded-xl px-5 py-4 font-bold text-white shadow-lg ${t.type === 'erreur' ? 'bg-danger' : 'bg-succes'}`}
          >
            <span aria-hidden="true">{t.type === 'erreur' ? '✕' : '✓'}</span>
            {t.message}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast() {
  return useContext(ToastContext)
}

/**
 * Affiche en message éphémère le `ok` renvoyé par une action
 * (les erreurs restent affichées dans la page, elles).
 * @param {any} actionData
 */
export function useActionToast(actionData) {
  const toast = useToast()
  useEffect(() => {
    if (actionData?.ok) toast(actionData.ok)
  }, [actionData, toast])
}
