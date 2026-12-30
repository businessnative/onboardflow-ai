# Notes for AI agents

This is a demo project for a fictional business. All names, prices, contacts and data are sample data.

- Read `README.md` first. The site language is Hungarian; keep it unless the user asks otherwise.
- Before changing anything, ask the user one question at a time about their own business (`content/brand.ts`, `lib/domain/seed.ts`, `lib/domain/role-templates.ts`, `lib/domain/knowledge.ts` hold the content).
- Replace every sample name, address, price and contact. Never invent testimonials, results or numbers.
- Keep secrets in `.env.local`, never in the repository.
- Local address: http://localhost:3000
- Run after every change:

```bash
npm test
npm run build
```
