---
paths:
  - "src/**/*service*"
  - "src/**/*Service*"
  - "src/**/*slice*"
  - "src/**/*Slice*"
  - "src/**/*saga*"
  - "src/**/*Saga*"
  - "src/**/*api*"
  - "src/**/*Api*"
---

# API and Redux rules

- Follow existing Axios instance, interceptors, base URL and authentication handling.
- Keep endpoint definitions and request logic in the established service layer.
- Follow existing Redux Toolkit, saga or thunk conventions; do not mix patterns without a reason.
- Preserve API request/response contracts.
- Handle pending, fulfilled and rejected states consistently.
- Avoid storing values in Redux when they are only needed locally.
- Never log authorization headers, tokens or sensitive response payloads.
