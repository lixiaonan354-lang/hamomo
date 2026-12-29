# Architecture decisions

## 001 · One contract, two delivery targets

TypeScript and Zod schemas live in a source-only workspace. Vite and esbuild resolve those same types and validators, so a static web build needs no server and a production server never executes raw TypeScript. The web app uses hash navigation for subpaths, stable locale keys and a pre-paint theme bootstrap. The small inline theme script must be included in a future Content Security Policy. Motion is isolated from state and respects reduced motion.
