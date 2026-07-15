# AGENTS.md (server/)

## Module Context

Bun 기반 API 프록시 서버. 브라우저가 직접 호출할 수 없는 Anthropic/Google API 키를 감추고, AI 응답을 `react-live`가 실행 가능한 코드로 정규화한다. `src/`와는 별도의 런타임(Bun, DOM 없음)에서 동작한다.

## Tech Stack & Constraints

- Bun 전역 API(`Bun.serve`, `fetch`)만 사용한다 — Express 등 별도 서버 프레임워크를 추가하지 않는다.
- `.env`는 Bun이 자동 로드하므로 `process.env`로 바로 읽는다 (dotenv 불필요).
- CORS는 `CORS_HEADERS` 상수를 응답마다 수동 첨부하는 방식이다 — cors 미들웨어 라이브러리 없음.

## Implementation Patterns

- 부수효과 없는 변환 로직(`generator.ts`, `fallback.ts`)과 부수효과가 있는 라우팅(`index.ts`)의 분리를 유지한다. 새 정규화 규칙은 `generator.ts`에 순수 함수로 추가한다.
- 새 AI provider를 추가할 때는 `callAnthropic`/`callGoogle`과 동일한 패턴으로 `call<Provider>` 함수를 만들고, `ENV_KEYS`, `resolveApiKey`, 그리고 프론트엔드 `src/App.tsx`의 `PROVIDER_CONFIG`도 함께 갱신한다.
- 여러 모델을 순서대로 시도해야 하면 `withModelFallback`을 재사용한다 (예: `GOOGLE_MODELS` 순서 변경/추가).

## Testing Strategy

- `bunx vitest run server/*.test.ts`
- `generator.ts`/`fallback.ts`처럼 부수효과 없는 함수만 단위 테스트 대상으로 삼는다. `Bun.serve` 핸들러 자체를 직접 테스트하려 하지 마라 (통합 테스트 인프라 없음).

## Local Golden Rules

- `SYSTEM_PROMPT`를 수정하면 반드시 `generator.test.ts`를 다시 실행해 `stripCodeFences`/`ensureRenderCall`이 실제 AI 출력 형태와 여전히 맞는지 확인한다.
- 에러 메시지를 `err.message` 그대로 클라이언트에 반환하는 기존 패턴을 따르되, API 키나 요청 원문이 에러 문자열에 섞여 나가지 않도록 주의한다.
