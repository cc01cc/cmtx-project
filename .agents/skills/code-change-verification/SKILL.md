---
name: code-change-verification
description: "[cmtx] Verify code changes meet all quality gates. Use when implementing features, fixing bugs, refactoring code, or preparing PRs to ensure build, test, lint, and typecheck all pass without exception. [Scope: CMTX]"
keywords:
    - 代码验证
    - verification
    - build测试
    - 质量检查
    - quality gates
    - build verification
license: MIT
---

## Purpose

This skill ensures code quality across all verification stages in the CMTX monorepo.
Every code change must pass four mandatory checks before being considered complete:

1. **Build**: Compile TypeScript and bundle assets successfully
2. **Test**: All unit tests pass with no failures or skips
3. **Lint**: Code style and quality rules are satisfied
4. **TypeCheck**: Static type analysis finds no errors

## When To Use

Activate this skill when:

- Implementing new features or requirements
- Fixing bugs or addressing pull request comments
- Refactoring existing code
- Adding or modifying tests
- Before submitting code for review or merging

Use phrases like:

- "Verify these changes"
- "Validate PR changes"
- "Check build, test, lint, and typecheck"
- "Complete refactoring validation"
- "Ensure all quality gates pass"

## Required Inputs

Provide:

1. **Modified file(s) or package(s)**: Which files or packages have been changed
2. **Expected behavior**: What the changes should accomplish
3. **Context**: Is this a feature, bug fix, or refactoring?

If no package is specified, the skill will verify all packages.

## Quick Verification Workflow

### Phase 1: Build Verification

```bash
# Build all packages (or affected packages)
pnpm build
# Or for a specific package (example with cmtx/core):
pnpm --filter @cmtx/core build
```

**Pass Criteria**: All TypeScript compiles, no build errors or warnings

### Phase 2: Test Verification

```bash
# Run all tests
pnpm test
# Or for a specific package (example with cmtx/core):
pnpm --filter @cmtx/core test
```

**Pass Criteria**: All tests pass, no failures or skipped tests

### Phase 3: Lint Verification

```bash
# Lint all files (auto-fix enabled)
pnpm lint
```

**Pass Criteria**: No lint errors remain after auto-fix

### Phase 4: TypeCheck Verification

```bash
# Type checking is included in build, but explicit check:
pnpm --filter @cmtx/core exec tsc --noEmit
```

**Pass Criteria**: No type errors reported

## Execution Order

Run checks in this order (can execute build/test/lint in parallel for monorepo):

1. **Build** -> compiles code, detects syntax errors
2. **Test** -> validates behavior
3. **Lint** -> enforces style (auto-fix first)
4. **TypeCheck** -> catches type issues

All four must pass. If any fails:

1. Review error messages
2. Fix the root cause
3. Re-run all four checks
4. Repeat until all pass

## Common Scenarios

### Scenario: Feature Implementation

```bash
# After implementing feature:
pnpm build              # Compile
pnpm test               # Unit tests pass
pnpm lint               # Style check with auto-fix
# TypeCheck included in build
```

### Scenario: Bug Fix

```bash
# Add test that reproduces bug first
pnpm test -- --watch    # Verify test fails, then passes after fix
pnpm build              # Verify no side effects
pnpm lint               # Code quality maintained
```

### Scenario: Refactoring

```bash
# Refactor while tests run:
pnpm test -- --watch    # Tests should pass throughout
pnpm build              # Verify output matches original
pnpm lint               # Improved code style
```

### Scenario: Specific Package Changes (cmtx example)

```bash
# If only @cmtx/core changed:
pnpm --filter @cmtx/core build
pnpm --filter @cmtx/core test
pnpm --filter @cmtx/core exec tsc --noEmit
pnpm lint -- packages/core/src/**/*.ts
```

## Validation & Troubleshooting

### Build Fails

- Check TypeScript errors: `pnpm build 2>&1 | head -20`
- Verify tsconfig.json in affected package
- Check for missing dependencies: `pnpm install`

### Tests Fail

- Run single test: `pnpm --filter @cmtx/core test -- --reporter=verbose`
- Check test file permissions and imports
- Verify all mocks are properly configured

### Lint Fails

- Auto-fix first: `pnpm lint` (includes --fix)
- Review unfixed violations with `pnpm lint -- --format=stylish`
- Check for controversial rules in eslint.config.mts

### TypeCheck Fails

- Run explicit check: `pnpm --filter @cmtx/core exec tsc --noEmit`
- Check for `any` types that should be typed
- Verify type imports use `import type` syntax

## Success Criteria

- All verification steps complete with exit code 0
- No build errors or warnings
- All tests pass (0 failed, 0 skipped)
- No lint violations after auto-fix
- No type errors from TypeScript

## Package-Specific Notes (cmtx examples)

### For @cmtx/core

```bash
pnpm --filter @cmtx/core build
pnpm --filter @cmtx/core test
pnpm --filter @cmtx/core exec tsc -p tsconfig.build.json --noEmit
```

### For @cmtx/vscode-extension

Dependencies (@cmtx/core, @cmtx/asset, @cmtx/publish) must build first:

```bash
pnpm --filter @cmtx/core build
pnpm --filter @cmtx/asset build
pnpm --filter @cmtx/publish build
pnpm --filter @cmtx/vscode-extension build
```

Or use pre-configured task: `rebuild-vscode-extension-with-deps`

## Exit Checklist

Before marking code as "ready":

- [ ] `pnpm build` passes (no errors)
- [ ] `pnpm test` passes (all tests green)
- [ ] `pnpm lint` passes (or auto-fixed)
- [ ] No type errors from TypeScript
- [ ] Code changes align with CMTX design principles
- [ ] README or docs updated if needed

All four gates must show pass.
