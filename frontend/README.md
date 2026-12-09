# Website (Next.js)

The AI Doctor website: symptom picker, results, history, account pages, in English and Arabic.
Start, test and setup: see the main [README](../README.md).

```powershell
npm install; copy .env.example .env.local   # NEXT_PUBLIC_API_URL = the backend
npm run dev                                  # http://localhost:3000
npx eslint . ; npx tsc --noEmit              # lint and type check
```

| Where | What |
|---|---|
| `src/app/symptoms`, `analyzing`, `result`, `history` | The symptom check, from picking symptoms to the saved result |
| `src/app/login`, `register`, `verify-email`, `forgot-password`, `reset-password`, `profile` | Account pages |
| `src/app/page.tsx` → `src/components/LandingPage.tsx` | Landing page (`/home` shows the same page, for old links) |
| `src/components` | Shared header with the EN/ع switch (`AppHeader`), account-page layout and fields (`AuthLayout`), landing page, page fade-in (`AnimatedPage`) |
| `src/lib` | `api.ts` (calls the backend with the login token), `auth.ts` (keeps the login token), `types.ts` (answer shapes), `symptoms.ts` (search) |
| `src/app/i18n` | All texts: `en.json`, `ar.json`. Language and right-to-left are set in `src/app/providers.tsx` |

Read `AGENTS.md` before changing Next.js code: this is Next.js 16.
