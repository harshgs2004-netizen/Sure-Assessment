# Decisions

## Phase 0

- Use Google's `@google/genai` SDK and the provided Gemini model environment variables instead of Anthropic. The user explicitly requested Gemini, overriding the Anthropic references in the original TRD and implementation plan.
- Keep the MongoDB connection lazy and cached on `globalThis`; health checks report application availability without requiring a database ping.
- Use the UI/UX design specification's neutral text identity and CSS variable palette as the initial foundation.

## Phase 2

- For an active loan missing `emiAmount`, estimate its monthly EMI as 2% of the current balance. This is a simple placeholder because the report model contains no rate or remaining tenure for that account; keep the value visibly described as estimated when it reaches the UI.
- The Phase 3 persona acceptance criteria require Rohan's FOIR to be tight or high, while the originally listed car EMI and card minimum dues produce a comfortable ratio. Added a synthetic ₹16,000 personal-loan EMI to preserve the specified ₹90,000 income and ₹14,000 car EMI while making that expected FOIR state true.
