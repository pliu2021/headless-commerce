import { loadEnv, defineConfig } from '@medusajs/framework/utils'
import { paypalOptions } from './src/modules/paypal-sandbox/config'

loadEnv(process.env.NODE_ENV || 'development', process.cwd())

const production = process.env.NODE_ENV === 'production'
const required = ['DATABASE_URL', 'STORE_CORS', 'ADMIN_CORS', 'AUTH_CORS', 'JWT_SECRET', 'COOKIE_SECRET'] as const
if (production) {
  for (const name of required) {
    if (!process.env[name] || process.env[name]!.includes('demo_replace_me')) {
      throw new Error(`Missing or unsafe production configuration: ${name}`)
    }
  }
  if ((process.env.JWT_SECRET?.length ?? 0) < 32 || (process.env.COOKIE_SECRET?.length ?? 0) < 32) {
    throw new Error('Production JWT_SECRET and COOKIE_SECRET must be unique random values of at least 32 characters')
  }
  if (process.env.JWT_SECRET === process.env.COOKIE_SECRET) throw new Error('Production secrets must differ')
}

const paypal = paypalOptions()

// Single-process local validation. By design, no external payment, shipping,
// analytics, or notification adapters are configured. Redis remains optional
// until we configure/verify the production server-worker topology explicitly.
module.exports = defineConfig({
  admin: { disable: process.env.ADMIN_DISABLED === "true" },
  ...(paypal ? { modules: [{ resolve: '@medusajs/medusa/payment', options: { providers: [ { resolve: './src/modules/paypal-sandbox', id: 'sandbox', options: paypal } ] } }] } : {}),
  projectConfig: {
    databaseUrl: process.env.DATABASE_URL,
    http: {
      storeCors: process.env.STORE_CORS || 'http://localhost:3000,http://127.0.0.1:3000',
      adminCors: process.env.ADMIN_CORS || 'http://localhost:9000,http://127.0.0.1:9000',
      authCors: process.env.AUTH_CORS || 'http://localhost:9000,http://127.0.0.1:9000',
      jwtSecret: process.env.JWT_SECRET || 'demo_replace_me_jwt_not_for_production',
      cookieSecret: process.env.COOKIE_SECRET || 'demo_replace_me_cookie_not_for_production',
    },
  },
})
