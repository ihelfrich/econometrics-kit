# Econometrics Kit visual system

The interface uses a warm neutral field to keep tables, equations, and plots legible during long sessions. Marine blue carries navigation, links, selected controls, and model provenance. Copper marks a smaller number of important moments, including the logo's observed points. These hues sit on opposite sides of a muted blue–orange relationship: they distinguish actions from emphasis without making every card a colored surface.

| Role | Token | Color | Use |
| --- | --- | --- | --- |
| Main text | `--ink` | `#202b3a` | Headings, body, result labels |
| Secondary text | `--muted` | `#526173` | Descriptions, metadata |
| Page | `--paper` | `#f7f5f0` | Shared page background |
| Primary action | `--accent` | `#284f7b` | Links, selected states, principal buttons |
| Strong action | `--accent-dark` | `#1d3c60` | Hover and filled controls |
| Quiet action | `--accent-soft` | `#eaf0f6` | Selected rows and restrained panels |
| Emphasis | `--accent-2` | `#ad552d` | Editorial emphasis and one contrasting series |
| Boundary | `--line` | `#d6dde4` | Dividers and input borders |
| Warning | `--warning` | `#80520b` | Actual cautions, not decorative emphasis |
| Error | `--red` | `#a32927` | Failed operations and invalid input |

At normal text size, ink on paper has a contrast ratio of 13.1:1, muted text 5.8:1, blue links 7.7:1, and copper text 4.7:1. Night Results uses `#152437` behind `#e5edf6` text, with light blue commands and amber numeric emphasis. Color must never be the only cue for a sample exclusion, model warning, or selected state; retain text, shape, and accessible labels.

Working cards and the header use white against the warm paper, which gives dense tables and controls a clear edge. Model charts retain categorical series colors and legends so their data remain distinguishable. Reserve green for a true success state, never a primary action or product surface. Keep existing saved `classic` Results preferences readable as Night Results; persist new selections as `night`.
