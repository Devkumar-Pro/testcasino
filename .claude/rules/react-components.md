---
paths:
  - "src/**/*.jsx"
  - "src/**/*.tsx"
  - "src/**/*.js"
  - "src/**/*.ts"
---

# React component rules

- Inspect neighboring components before creating or modifying one.
- Prefer existing shared components and hooks over duplication.
- Keep presentation separate from API and business orchestration where the project already does so.
- Do not introduce effects for values that can be derived during render.
- Clean up subscriptions, event listeners and timers created by effects.
- Keep controlled inputs, form validation and error states consistent with existing patterns.
- Preserve stable keys in rendered lists.
- Avoid changing component public props unless required; update all call sites when they do change.
