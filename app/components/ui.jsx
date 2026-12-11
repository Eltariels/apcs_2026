// Composants d'interface du back-office.

const btn = {
  principal: 'bg-bleu text-white hover:bg-marine',
  secondaire: 'bg-white text-marine border-2 border-marine hover:bg-ciel',
  danger: 'bg-danger text-white hover:brightness-90',
  discret: 'bg-transparent text-bleu underline underline-offset-4 hover:text-marine px-0',
}

export function Button({ variant = 'principal', className = '', ...props }) {
  return (
    <button
      className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-6 py-2.5 font-bold transition-colors disabled:opacity-60 ${btn[variant]} ${className}`}
      {...props}
    />
  )
}

export function Field({ label, name, error, hint, className = '', ...props }) {
  const id = props.id ?? name
  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <label htmlFor={id} className="font-bold">{label}</label>
      <input
        id={id}
        name={name}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-erreur` : hint ? `${id}-aide` : undefined}
        className={`min-h-12 rounded-xl border-2 bg-white px-4 text-lg ${error ? 'border-danger' : 'border-bordure'} focus:border-bleu`}
        {...props}
      />
      {hint && !error && <p id={`${id}-aide`} className="text-sm text-discret">{hint}</p>}
      {error && <p id={`${id}-erreur`} className="font-semibold text-danger">{error}</p>}
    </div>
  )
}

export function Select({ label, name, options, className = '', ...props }) {
  const id = props.id ?? name
  return (
    <div className={`flex min-w-0 flex-col gap-1.5 ${className}`}>
      {label && <label htmlFor={id} className="font-bold">{label}</label>}
      {/* w-full + min-w-0 : une option très longue ne doit pas élargir la page sur téléphone. */}
      <select id={id} name={name} className="min-h-12 w-full min-w-0 rounded-xl border-2 border-bordure bg-white px-3 text-lg focus:border-bleu" {...props}>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </div>
  )
}

const alertStyles = {
  erreur: 'bg-danger-fond text-danger border-danger/30',
  succes: 'bg-succes-fond text-succes border-succes/30',
  info: 'bg-ciel text-marine border-bleu/20',
  alerte: 'bg-alerte-fond text-alerte border-alerte/30',
}

export function Alert({ type = 'info', children }) {
  return <div role={type === 'erreur' ? 'alert' : 'status'} className={`rounded-xl border px-5 py-4 font-semibold ${alertStyles[type]}`}>{children}</div>
}

export function PageHeader({ title, description, children }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-3xl font-extrabold text-marine">{title}</h1>
        {description && <p className="mt-1 text-discret">{description}</p>}
      </div>
      {children}
    </div>
  )
}

export function Card({ className = '', ...props }) {
  return <div className={`rounded-2xl border border-bordure bg-white p-6 ${className}`} {...props} />
}

const badgeStyles = {
  active: 'bg-succes-fond text-succes',
  pending: 'bg-alerte-fond text-alerte',
  disabled: 'bg-fond text-discret',
}

export function StatusBadge({ status, label }) {
  return <span className={`inline-block rounded-full px-3 py-1 text-sm font-bold ${badgeStyles[status] ?? 'bg-ciel text-marine'}`}>{label}</span>
}

/** Formate une date (ms) en français. @param {number | null | undefined} ms */
export function formatDate(ms, withTime = true) {
  if (!ms) return '—'
  return new Intl.DateTimeFormat('fr-FR', {
    dateStyle: 'medium',
    ...(withTime ? { timeStyle: 'short' } : {}),
    timeZone: 'Europe/Paris',
  }).format(new Date(ms))
}
