import { config } from 'zod'

// Configure validation before any schemas are defined, including in the
// material worker. Strict CSP blocks even Zod's caught capability probe.
config({ jitless: true })
