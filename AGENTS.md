# AGENTS.md

## Operational Commands

Package manager: **bun** only (`bun.lock` present) — do not use npm/yarn/pnpm.

```bash
bun install          # install dependencies
bun run dev          # API server (3002) + Vite (5173) concurrently
bun run server       # API server only (bun --watch)
bun run build        # tsc -b && vite build
bun run lint         # eslint .
bun run test         # vitest run (single pass) — run before finishing any task
bun run test:watch  # vitest watch mode
bunx vitest run <path>              # single test file
bunx vitest run -t "<test name>"   # single test by name
```

## Golden Rules

Immutable:
- Never commit `.env` or print its contents. `ANTHROPIC_API_KEY` / `GOOGLE_API_KEY` stay server-side (`process.env`) or client-supplied at request time — never hardcoded.
- Never break the `/api/generate` normalization chain (`stripCodeFences` -> `ensureRenderCall` in `server/generator.ts`) without keeping their unit tests green — if `ensureRenderCall` regresses, the live preview fails silently because `react-live`'s `noInline` mode requires a `render()` call.

Do's:
- Keep `server/generator.ts` and `server/fallback.ts` pure (no side effects) so they stay unit-testable without mocking `Bun.serve`.
- When editing `SYSTEM_PROMPT` in `server/index.ts`, preserve its constraints (no imports, no TypeScript syntax, inline styles only, must end in `render(<Component />)`) — these are functional requirements for `react-live`, not style preferences.
- Run `bun run lint` and `bun run test` before considering a change complete.

Don'ts:
- Don't add a bundler/transpile step for AI-generated code — it runs as raw JS through `react-live`, not through Vite/tsc.
- Don't introduce a state management library in `src/` — generated-component list state is intentionally owned by `useComponentGenerator`.

## Project Context

AI 프롬프트로 React 컴포넌트를 생성하고 실시간 미리보기와 코드를 제공하는 도구.

Tech stack: React 19, TypeScript, Vite, Bun, react-live, Vitest, ESLint (flat config), Anthropic Claude API, Google Gemini API.

## Standards & References

- Architecture and conventions: see `CLAUDE.md` and `README.md` — don't duplicate them here.
- Commit messages: use this repo's `commit` skill/slash command instead of guessing a format.
- Maintenance: if a rule in this file drifts from the actual code, propose an update to this file rather than silently ignoring the mismatch.

## Context Map

- **[API/서버 로직 수정](./server/AGENTS.md)** — `server/`의 provider 호출, 코드 정규화, 모델 폴백 로직을 다룰 때.
