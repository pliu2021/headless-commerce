import { MedusaError } from '@medusajs/framework/utils'

export const PAYPAL_PROVIDER_ID = 'pp_paypal_sandbox'
export type PayPalMode = 'mock' | 'sandbox'
export type PayPalOptions = {
  mode: PayPalMode
  storefrontOrigin: string
  brands: string[]
  stateSecret: string
  mockPort?: number
  mockToken?: string
  clientId?: string
  clientSecret?: string
  webhookId?: string
}
export function invalid(message: string): never {
  throw new MedusaError(MedusaError.Types.INVALID_DATA, message)
}
export function unavailable(message = 'PayPal test service is unavailable. Try again.'): never {
  throw new MedusaError(MedusaError.Types.UNEXPECTED_STATE, message)
}
export function modeFromEnv(): PayPalMode | 'off' {
  const mode = process.env.PAYPAL_SANDBOX_MODE || 'off'
  if (mode !== 'off' && mode !== 'mock' && mode !== 'sandbox') invalid('PAYPAL_SANDBOX_MODE must be off, mock, or sandbox. Live PayPal is forbidden.')
  // Reject legacy/live configuration even if the caller accidentally supplies it.
  if (process.env.PAYPAL_ENVIRONMENT && process.env.PAYPAL_ENVIRONMENT !== 'sandbox') invalid('Live PayPal is forbidden in this project.')
  return mode as PayPalMode | 'off'
}
export function paypalOptions(): PayPalOptions | undefined {
  const mode = modeFromEnv()
  if (mode === 'off') return undefined
  const options = {
    mode, storefrontOrigin: process.env.PAYPAL_STOREFRONT_ORIGIN || 'http://127.0.0.1:3000',
    brands: (process.env.PAYPAL_ALLOWED_BRANDS || 'orvel,veyrun,liserelle').split(',').map(s=>s.trim()),
    stateSecret: process.env.PAYPAL_STATE_SECRET || '',
    mockPort: Number(process.env.PAYPAL_MOCK_PORT || '9100'),
    mockToken: process.env.PAYPAL_MOCK_TOKEN,
    clientId: process.env.PAYPAL_SANDBOX_CLIENT_ID, clientSecret: process.env.PAYPAL_SANDBOX_CLIENT_SECRET,
    webhookId: process.env.PAYPAL_SANDBOX_WEBHOOK_ID,
  }
  validateOptions(options)
  return options
}
export function validateOptions(o: PayPalOptions) {
  if (o.mode !== 'mock' && o.mode !== 'sandbox') invalid('PayPal provider only permits test modes.')
  if (!o.stateSecret || o.stateSecret.length < 32 || /demo_replace_me/.test(o.stateSecret)) invalid('A random PAYPAL_STATE_SECRET (32+ characters) is required.')
  let origin: URL
  try { origin = new URL(o.storefrontOrigin) } catch { return invalid('Invalid PayPal test storefront origin.') }
  const loopback = origin.hostname === '127.0.0.1' || origin.hostname === 'localhost'
  if (origin.origin !== o.storefrontOrigin || origin.username || origin.password || origin.search || origin.hash || (!loopback && origin.protocol !== 'https:') || (loopback && !['http:', 'https:'].includes(origin.protocol))) invalid('PayPal return origin must be a fixed local or HTTPS test origin.')
  if (o.mode === 'mock' && (!loopback || !Number.isInteger(o.mockPort) || o.mockPort! < 1024 || o.mockPort! > 65535 || !o.mockToken || o.mockToken.length < 32)) invalid('Mock PayPal requires loopback and an independent random token.')
  if (!o.brands.length || o.brands.some(b=> !/^[a-z][a-z0-9-]{0,40}$/.test(b))) invalid('Invalid test brand allow list.')
  if (o.mode === 'sandbox' && (!o.clientId || !o.clientSecret)) invalid('Set PayPal Developer SANDBOX client ID and secret in private environment only.')
  // Mock transport never accepts external credentials and sandbox never uses the mock.
  if (o.mode === 'mock' && (o.clientId || o.clientSecret || o.webhookId)) invalid('Mock mode must not receive PayPal credentials.')
}
