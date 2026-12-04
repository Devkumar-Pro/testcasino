---
paths:
  - "src/**/*"
  - "*.env*"
---

# Frontend security rules

- Anything shipped to the browser is public, including Vite environment variables.
- Never add secrets, private keys, database credentials or privileged tokens to frontend code.
- Do not rely on hidden buttons, route guards or client-side checks for authorization.
- Treat URL parameters, form values, local storage and API responses as untrusted.
- Avoid unsafe HTML injection and unsafe URL construction.
- Do not log credentials, tokens, payment data or unnecessary personal information.
- Flag security-sensitive changes for backend enforcement and review.
