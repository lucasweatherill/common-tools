# Small and self-hosted language models

**Status:** patterns proven in a compliance product (meeting summaries, support query preparation, manual review) and a planning product (local extraction benchmark). Review date: set when adopted.

## Preferred options (by data sensitivity)
1. **Confidential or personal data: self-run model**, OpenAI-compatible endpoint (llama.cpp server, vLLM or Ollama). Reference sizes: Qwen2.5-7B-Instruct or Qwen3-8B (non-thinking for slot-filling), Q4_K_M quantisation.
2. **Non-sensitive text only: hosted OpenAI-compatible provider** that states no storage or training on inputs (pinned dated snapshot, never a floating alias). Needs sub-processor assessment, https and an explicit opt-in.
3. **Never free-tier hosted models for real data** (free tiers are often subsidised by training on prompts). Free tiers are fine for synthetic test data only.

## How to integrate
- **One port:** an `ILanguageModel`-style interface in the application layer (`IsConfigured`, `Model`, `CompleteAsync`); one adapter speaks `chat/completions`. Everything else depends on the interface, so switching provider is configuration.
- **Settings:** URL, model, key from environment only (never committed or logged). Refuse non-https unless the address is local or private; warn at startup if content goes off-machine.
- **Constrain output:** use schema-constrained decoding (Ollama `format`, llama.cpp GBNF, or JSON mode) and parse strictly. A 7B model with forced JSON is reliable for extraction; free-form JSON is not.
- **Ground it:** every point must cite the input lines it rests on; drop any point that cites none. Treat input text as data, give the model no tools and no documents.
- **Fail honestly:** unconfigured, timeout, cut-off or invalid output means "could not check" or human handles it, never a passing or empty result.
- **Bound it:** per-call timeout (20 s for small tasks), output token cap, daily call budget stored in the database, one retry on transient errors only, chunk long inputs and merge.
- **Record:** model id, prompt version and token counts with every result; keep a small evaluation set and re-run it when the model or prompt changes.
- **Minimise:** send only what the task needs; remove identifiers locally first and fail closed with a regex safety net where a hosted model is allowed. Never put prompts, output or provider error text into audit metadata or user-facing errors.
- **Human decides:** model output is a draft; approval is a separate person (and step-up auth for records).

## Measured guidance (local CPU, 8B model, Q4)
- Roughly 4-6 tokens/second, 76-131 s for a whole multi-topic transcript; a few seconds to ~30 s per short call. Fine for "processing..." steps, not for live chat.
- Extraction (slot-filling, thinking off) works well after schema fixes. Gap-finding and reasoning ("what is still unanswered or double-counted") is much weaker: even with thinking on and a sharpened prompt, a specific double-counting case was missed. Do not rely on small models for subtle cross-field reasoning; back them with deterministic checks.
- Keep extraction and gap-finding as separate calls.

## Gaps
- No shared model evaluation harness yet; each project keeps its own samples (never copy real data between projects).
- Hosted default model and price should be rechecked at each review.
- Summary accuracy sampling is planned but not done.

## ISO 27001 notes
Supplier assessment for any hosted endpoint (A.5.19-5.23); data minimisation and masking before external calls (A.8.11); secrets in environment only (A.8.24); logs carry ids and counts, not content (A.8.15).
