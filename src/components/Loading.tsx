export function Spinner() {
  return <span className="atlas-spinner" aria-hidden="true" />
}
export function Loading({
  title = 'Abrindo o Atlas…',
  detail = '',
}: {
  title?: string
  detail?: string
}) {
  return (
    <div className="atlas-loading" role="status" aria-atomic="true">
      <Spinner />
      <span>
        {title}
        {detail && <small>{detail}</small>}
      </span>
    </div>
  )
}
