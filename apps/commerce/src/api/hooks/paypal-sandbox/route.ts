import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http'
import { paypalOptions } from '../../../modules/paypal-sandbox/config'
import { PayPalApi } from '../../../modules/paypal-sandbox/api'

// Verify synchronously before acknowledging. The standard Medusa hook enqueues
// before verification; this sandbox intentionally does not auto-reconcile.
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const options = paypalOptions()
  if (!options) { res.status(404).json({error:'PayPal test provider disabled.'}); return }
  if (options.mode !== 'sandbox' || !options.webhookId) { res.status(403).json({error:'Signature validation unavailable in local mock or unconfigured sandbox.'}); return }
  if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) { res.status(400).json({error:'Invalid event.'}); return }
  try {
    await new PayPalApi(options).verifyWebhook(req.body as Record<string,unknown>,req.headers as Record<string,unknown>)
    res.status(200).json({verified:true,action:'acknowledged_only'})
  } catch { res.status(400).json({error:'Sandbox webhook not verified.'}) }
}
