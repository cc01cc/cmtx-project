---
name: cmtx-monorepo-architect
description: Review monorepo package boundaries, responsibility separation, and dependency direction for the CMTX project. Use for package splitting, shared layer extraction, and circular dependency checks. [Scope: CMTX]
license: Complete terms in LICENSE.txt
---

Conduct architecture reviews of one or more packages in a monorepo, producing executable architectural conclusions and migration paths.

## When to Use This Skill

Use this skill in the following scenarios:

- You want to split one package into two or more packages
- You want to extract shared logic into a new shared/core/common package
- You question whether a package has excessive responsibilities or unclear boundaries
- You need to evaluate code reuse across CLI, MCP, VS Code Extension, and SDK
- You're concerned about circular dependencies, cross-layer dependencies, API surface pollution, or breaking changes

Do not use this skill for pure code implementation details, single-function refactoring, or routine bug fixes.

## Required Inputs

Before starting, try to clarify these inputs:

1. Which packages or directories are involved.
2. The core problem you want to solve: excessive responsibilities, difficult reuse, dependency confusion, or unclear publishing boundaries?
3. Are breaking changes allowed?
4. Which entry points or downstream callers cannot be broken?
5. Do you need a formal migration plan as output?

If inputs are incomplete, prioritize supplementing facts based on code structure and import relationships before identifying risks.

## Review Workflow

### 1. Clarify Current Responsibilities and Boundaries

First, identify what each candidate package currently does:

- Does it contain domain logic, infrastructure, UI, adapter, config, logging, or other mixed responsibilities?
- Does it both define abstractions and hold concrete implementations?
- Does it expose logic needed by only one entry point to multiple callers?

Output using a responsibility matrix:

| Package | Current Responsibilities | Should Not Continue to Bear | Recommended Home |
| ------- | ------------------------ | --------------------------- | ---------------- |

### 2. Check Dependency Direction

Verify that dependencies follow hierarchical flow:

- Application layer → Business layer → Infrastructure layer
- Upper layers can depend on lower layers
- Lower layers should not reverse-depend on upper layers
- Shared packages should not depend on concrete entry-point packages

Mark these risks explicitly:

- Possible circular dependencies
- "Common packages" depending on business implementations
- One package serving as both SDK and application container
- Introducing entire-package dependencies for minimal utility functions

### 3. Judge Whether Splitting Is Worthwhile

If any two of these conditions are met, splitting usually makes sense:

- One package handles two or more stable reasons for change
- Multiple entry points need part of its capabilities but not the whole package
- Testing, building, publishing, or peer dependencies are already affected by the structure
- Documentation, naming, and exports can no longer naturally explain the current structure
- New features keep piling up in "temporary shared" directories

If splitting benefit is unclear, explicitly state why not to split—don't abstract for abstraction's sake.

### 4. Design Target Structure

When designing target structure, prioritize answering:

- What is the single responsibility of the new package?
- What is the dependency direction between new and old packages?
- Which types, interfaces, adapters, and utility functions need to migrate?
- Which exports should be retained, and which should be pruned?

Recommended output format:

```text
Application Layer
├── package-a
└── package-b

Business Layer
├── package-c
└── package-d

Infrastructure Layer
├── package-e
└── package-f
```

### 5. Evaluate Breaking Changes

Judge compatibility in this order:

1. Does the export path change?
2. Do type names, function signatures, or default behaviors change?
3. Do peer dependencies or installation methods change?
4. Must downstream callers update their imports?

For conservative migration, consider:

- Copy old exports first, then gradually migrate callers
- Keep compatibility re-exports in the old package
- Extract internal implementation first, then migrate public API
- If breaking changes are allowed, clearly state the benefit and cost

### 6. Produce Phased Migration Plan

Default to three phases:

1. **Structure Preparation**: Create new packages, migrate types, establish minimal build chain.
2. **Logic Migration**: Migrate implementations by module, adjust dependencies, add tests.
3. **Closure & Cleanup**: Remove old implementations, prune exports, update docs and examples.

Each phase must include:

- Scope of changes
- Risk points
- Verification methods

## Review Heuristics

Prioritize these principles:

- Single responsibility over "looking neat" directory rearrangement
- Clear dependency direction over few import line changes in the short term
- Solving duplicate change reasons before worrying about how nice the naming looks
- Don't randomly put logging, config, monitoring into business packages
- Common packages must serve multiple entry points, not be created for the sake of extraction

Common failure patterns and avoidance strategies are maintained in the reference documentation.

## Example Prompts

- Review whether `packages/asset` and `packages/storage` should continue to be split.
- Help me design a shared package migration plan that doesn't introduce circular dependencies.
- I want to extract reusable logic from the VS Code Extension into the monorepo common layer; do an architecture review.
