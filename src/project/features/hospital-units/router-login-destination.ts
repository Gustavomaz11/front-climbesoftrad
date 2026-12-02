export function routerLoginDestination(state: unknown) {
  const from = state && typeof state === 'object' && 'from' in state ? state.from : null
  return import.meta.env.VITE_PORTAL_KIND === 'configuracoes' && typeof from === 'string' &&
    /^\/router\/unidades\/[a-f\d]{8}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{12}$/i.test(from) ? from : '/dashboard'
}
