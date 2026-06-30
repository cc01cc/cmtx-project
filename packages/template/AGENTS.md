# Package: @cmtx/template

Template rendering library — variable placeholder substitution with flexible options.

## Tech Stack

- **TypeScript** — standard tsdown build
- **Vitest** — unit testing

## Commands

### File-Scoped (Preferred)

- TypeScript typecheck: `tsc --noEmit -p tsconfig.json`
- Single test file: `vitest run tests/<file>.test.ts`

### Full Suite

- `pnpm build` — tsdown
- `pnpm test` — vitest run
- `pnpm typecheck` — tsc --noEmit

## Project Structure

```
src/
  core/
    index.ts          # Core template engine
    template-engine.ts # Template rendering implementation
    types.ts          # Template context and options types
  index.ts            # Public API exports
```

## Key Conventions

- Single-purpose package: only `renderTemplate` + its parameter types
- `renderTemplate(template, context, options?)` — renders a template string with variable context
- All built-in variables, context management, and template validation are `@internal`
- No file I/O — pure text transformation

## Notable Internal APIs

以下函数已标记 `@internal`。实施新功能前请搜索是否有已有实现：

- `validateTemplate()` — 模板字符串校验
- `BuiltinVariables` — 内置模板变量注册表
- `ContextManager` — 模板上下文管理
- `BaseTemplateBuilder` — 模板构建器基类
