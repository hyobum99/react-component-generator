@AGENTS.md

# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project overview

프롬프트를 입력하면 AI(Anthropic Claude 또는 Google Gemini)가 React 컴포넌트를 생성하고, `react-live`로 실시간 미리보기와 코드를 함께 보여주는 앱. React 19 + TypeScript + Vite 프론트엔드와 Bun 기반 API 프록시 서버(`server/`)로 구성된다.

## Commands

패키지 매니저는 **bun**이다 (`bun.lock` 사용).

```bash
bun install          # 의존성 설치
bun run dev          # API 서버(3002) + Vite(5173) 동시 실행 (concurrently)
bun run server       # API 서버만 실행 (bun --watch)
bun run build        # tsc -b && vite build
bun run lint         # eslint .
bun run preview       # 빌드 결과 미리보기
bun run test         # vitest run (전체 1회 실행)
bun run test:watch  # vitest watch 모드
```

단일 테스트 실행:

```bash
bunx vitest run server/generator.test.ts
bunx vitest run -t "언어 태그가 붙은 코드펜스를 제거한다"
```

`.env`에 `ANTHROPIC_API_KEY` 및/또는 `GOOGLE_API_KEY`를 설정하면 서버가 이를 사용한다. 설정하지 않아도 프론트엔드 UI에서 API 키를 직접 입력해 사용할 수 있다(클라이언트가 보낸 키가 `.env` 값보다 우선).

## Architecture

### 두 개의 런타임: Vite 프론트엔드 + Bun API 서버

- 프론트엔드는 Vite 개발 서버(포트 5173)에서 실행되고, `vite.config.ts`의 프록시 설정으로 `/api/*` 요청을 `http://localhost:3002`(Bun 서버)로 전달한다.
- `server/index.ts`가 `Bun.serve`로 API를 제공한다:
  - `GET /api/config` — 서버에 `ANTHROPIC_API_KEY`/`GOOGLE_API_KEY`가 설정되어 있는지(boolean만) 반환. 프론트엔드는 이를 이용해 "서버 키 사용 중" UI를 표시한다.
  - `POST /api/generate` — `{ prompt, apiKey?, provider }`를 받아 AI 응답을 생성 코드로 변환해 `{ code }`로 반환.
- API 키 해석 순서: 클라이언트가 보낸 `apiKey` > 서버 `.env`의 provider별 키 (`resolveApiKey` in `server/index.ts`).

### 코드 생성 파이프라인

1. `server/index.ts`의 `SYSTEM_PROMPT`가 AI에게 강제하는 규칙: inline style만 사용, import 문 금지(React는 전역으로 이미 사용 가능), TypeScript 문법 금지(순수 JS만), 컴포넌트 정의 후 반드시 `render(<Component />)` 호출로 끝낼 것.
2. Google Gemini 호출은 모델 폴백 리스트(`GOOGLE_MODELS` in `server/index.ts`)를 순서대로 시도한다 — `server/fallback.ts`의 `withModelFallback`이 앞 모델 실패 시 다음 모델로 넘어가고, 전부 실패하면 마지막 에러를 던진다.
3. AI 원본 응답은 `server/generator.ts`의 순수 함수로 정규화된다(부수효과 없음, 단위 테스트 대상):
   - `stripCodeFences` — 마크다운 코드펜스 제거
   - `ensureRenderCall` — `render(...)` 호출이 없으면 첫 컴포넌트 선언을 찾아 자동 주입 (react-live의 `noInline` 모드가 이를 요구함)
4. 프론트엔드 `src/components/LivePreview.tsx`가 `react-live`의 `LiveProvider`(`noInline`)로 이 코드를 그대로 실행해 렌더링한다. 즉 서버가 뱉는 코드의 형식(문법 제약, `render()` 유무)이 미리보기 성공 여부를 좌우한다.

### 프론트엔드 상태 흐름

- `src/hooks/useComponentGenerator.ts` — 생성된 컴포넌트 목록(`components`), 로딩/에러 상태를 관리하고 `POST /api/generate`를 호출하는 유일한 훅. 새 컴포넌트는 배열 앞쪽에 추가된다.
- `src/App.tsx` — provider(`anthropic`/`google`) 및 API 키 입력 상태를 소유하고, `/api/config`를 조회해 어떤 provider가 서버 키를 갖고 있는지 확인한다. Provider를 바꾸면 입력된 API 키를 초기화한다.
- `src/components/ComponentCard.tsx` — 컴포넌트 하나당 미리보기/코드 탭 전환, 재생성(같은 prompt로 재호출), 새로고침(미리보기만 리마운트, `key` 증가로 구현), 삭제를 담당.
- 타입은 `src/types/index.ts`에 `Provider`, `GeneratedComponent`로 정의되어 있다.

### 테스트

- Vitest, jsdom 환경. 설정은 `vite.config.ts`의 `test` 블록과 `src/test/setup.ts`(각 테스트 후 `cleanup()`)에 있다.
- 테스트는 소스와 같은 위치에 co-locate (`*.test.ts`/`*.test.tsx`), 프론트엔드(`src/**`)와 서버(`server/**`) 양쪽 다 포함된다.
- `server/generator.ts`, `server/fallback.ts`처럼 부수효과 없는 순수 함수로 분리된 로직이 테스트 대상이 되고, `Bun.serve` 핸들러 자체는 테스트되지 않는다.
