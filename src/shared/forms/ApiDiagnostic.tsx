import { ApiError, type ApiErrorCategory } from '../../services/admin-api'

const labels: Record<ApiErrorCategory, string> = {
  validation: 'Validación',
  authentication: 'Autenticación',
  session: 'Sesión expirada',
  permission: 'Permiso insuficiente',
  communication: 'Comunicación',
  server: 'Error del servidor',
  request: 'Solicitud rechazada',
}

export function ApiDiagnostic({ cause }: { cause: unknown }) {
  if (!(cause instanceof ApiError)) return null
  return <> <small>{labels[cause.category]}{cause.requestId && <> · Referencia <code>{cause.requestId}</code></>}</small></>
}
