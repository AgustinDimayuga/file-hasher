# SecureShare

**Live Vercel Prototype: https://file-hasher-indol.vercel.app**

### Dependencies
- Node.js 24 (Node 22 or newer works for the unit tests)
- pnpm
- Supabase CLI\
*(a flake.nix dev shell provides all of them)*

### Runtime packages
- next 16.5
- react 19.3
- @supabase/supabase-js
- bcryptjs
- jsonwebtoken
- lucide-react

### Development packages
- TypeScript
- Tailwind CSS
- ESLint

## Setup
`$ pnpm install`\
`$ supabase start # local PostgreSQL database + Storage bucket`\
`$ supabase db reset # runs the 20 migrations, seeds two test users`\
`# create a private Storage bucket named "secure-files"`\
`# .env.local: SUPABASE_URL, SUPABASE_SECRET_KEY, JWT_SECRET`\
`$ pnpm dev # http://localhost:3000`
