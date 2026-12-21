# Decisions

## Phase 0

- Use Google's `@google/genai` SDK and the provided Gemini model environment variables instead of Anthropic. The user explicitly requested Gemini, overriding the Anthropic references in the original TRD and implementation plan.
- Keep the MongoDB connection lazy and cached on `globalThis`; health checks report application availability without requiring a database ping.
- Use the UI/UX design specification's neutral text identity and CSS variable palette as the initial foundation.
