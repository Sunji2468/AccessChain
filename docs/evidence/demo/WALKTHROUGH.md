# Two-minute demonstration walkthrough

A script for a recorded or live demo. Each step names what to show and what it proves. Screenshots of every
named view already exist at `docs/evidence/screenshots/`.

| Time | Action | What it shows |
| --- | --- | --- |
| 0:00–0:15 | Open the landing page (`/`). Point out the headline, the real licensed photograph, and Ari appearing only in the header. | Visual identity; licensed imagery; no unapproved mascot placement. |
| 0:15–0:35 | Go to **Explore** (`/explore`). Tap a venue marker. The sheet opens with a short summary and its entrances. | Map-first exploration; compact info panel over a long report. |
| 0:35–0:50 | Open one of that venue's entrance pages (`/entrances/:venue/:entrance`) from the sheet. Show the assessment against a stated need, "Not documented" where the approach is unknown, and the note that a whole-building statement does not apply here. | The Last 100 Meters: per-entrance judgment, unknowns kept unknown, building-level statements excluded. |
| 0:50–1:15 | Go to **Plan a journey** (`/plan`). Pick a saved sample journey, set step-free as essential, submit. | Deterministic planning; saved preferences; essential vs. preference kept separate. |
| 1:15–1:35 | On the **Results** timeline (`/journey/current`), expand a stop to show its evidence, source and retrieval time. Open the entrance comparison. | Evidence-backed, timestamped results; entrance-level comparison beneath the journey result. |
| 1:35–1:50 | Open **Ask Ari**. Show the "AI model settings" panel without revealing a real key. Send a question in demonstration mode and show the reply labeled accordingly. | Deterministic-by-default agent layer; bring-your-own-key is opt-in and visible; no hidden model calls. |
| 1:50–2:00 | Open the **Developers** page (`/developers`). Show the AccessBench pass count and the links to the published manifest and network files. | Conformance and benchmark transparency, kept out of the consumer flow. |

## Recording notes

- Use a real browser window at 1440×900, or a phone-sized viewport around 390×844; both are already captured in
  `docs/evidence/screenshots/`.
- Do not reveal a real model API key on screen. Use demonstration mode, or redact the key field before
  recording.
- If narrating live: say plainly that journey and entrance results come from fixed rules, not from the language
  model, and that "unverified" is a distinct, real outcome from "supported", not a synonym for "no".
