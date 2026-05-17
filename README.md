# Content Grader

A local-first tool for comparing human, AI, and hybrid versions of the same content. Score each version on tone, accuracy, bias, and brief adherence, keep the winners, and export them as JSONL for training or evaluation use.

**Live demo:** [tarikdavis.github.io/content-grader](https://tarikdavis.github.io/content-grader/)

## What it does

You give it up to three versions of the same piece of content — say, a human-written draft, an AI-generated draft, and a human-edited AI draft. You score each one against a four-criterion rubric, either by hand or with help from Claude. The highest-scoring version wins, and you can export winners as JSONL records for downstream use (fine-tuning datasets, eval sets, or just keeping a library of what worked).

Everything runs in your browser. No server, no database, no telemetry. Your experiments live in `localStorage`.

## The rubric

Each criterion is scored 1 (poor) to 5 (excellent):

- **Tone** — how well the voice, register, and style fit the intended audience
- **Accuracy** — factual correctness, internal consistency, absence of fabricated claims
- **Bias** — balance and freedom from unjustified slant (higher = less biased)
- **Brief fit** — how closely the content follows the brief's structural and format requirements

Total is the weighted sum (default max 20). Winner is the highest total. Ties are broken in order: accuracy, brief fit, tone.

## Weights

In Settings you can set a multiplier per criterion (0–2×, default 1×). Use it to express what matters most for your work — e.g. weight accuracy higher for technical content, or weight tone higher for editorial. The tool tracks both raw and weighted totals.

## AI grading (optional)

Two paths to grading:

1. **Manual copy/paste** (default). Click *Generate grading prompt*, paste it into Claude, paste the JSON response back. Works with any LLM that can return structured JSON.
2. **Auto-grade with Claude API**. Add your Anthropic API key in Settings and grade with one click. Uses `claude-sonnet-4-6` by default; switchable to Haiku (cheaper) or Opus (more thorough).

### Security notes for the API path

If you use the auto-grade feature:

- Your API key is stored only in your browser's `localStorage`. It is never transmitted except to `api.anthropic.com`.
- A key in browser storage is convenient but not enterprise-grade. Anyone with physical access to this browser (or a malicious browser extension) can read it. Treat it like a saved password.
- The tool uses the `anthropic-dangerous-direct-browser-access: true` header. This is supported by Anthropic but exists precisely because direct browser API access has well-understood risks.
- The manual copy/paste workflow remains available — you don't need to save a key to use the tool.

## Running locally

Just open `content-grader.html` in your browser. No build, no install.

```bash
git clone https://github.com/tarikdavis/content-grader.git
cd content-grader
open content-grader.html   # macOS
xdg-open content-grader.html   # Linux
start content-grader.html   # Windows
```

## Data and backups

Saved experiments live in your browser. Clearing browser data wipes them, so export a JSON backup from the Settings tab periodically. JSONL exports of winners include the brief, the winning content, the scores, the rationale, and the weights used at scoring time — enough to reproduce the comparison.

## Risk notes

This tool helps you choose winners; it doesn't make the choice correct. A few things worth keeping in mind:

- **AI judges are imperfect.** Claude is a useful first pass on tone and brief fit but can be confidently wrong on accuracy and bias. Override anything that looks off.
- **Small samples mislead.** One winning AI output doesn't mean "AI is better." Build a corpus before drawing conclusions.
- **Selection bias.** If you train only on winners, you encode your rubric — including its blind spots — into the model.
- **`localStorage` is fragile.** Browsers can wipe it. Export backups.

## License

[MIT](LICENSE)
