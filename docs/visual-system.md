# Econometrics Kit visual system

The interface uses a high-contrast grayscale foundation with a limited color
overlay. The design takes a cue from [Stamen Toner's black-and-white map](https://stamen.com/work/maps-stamen-com/)
structure, where a color overlay becomes easy to see. It does not use Stamen
tiles, artwork, or branding. Dark navigation, clear rules, and restrained
surfaces organize dense empirical work. Vermilion identifies actions and
selected evidence; yellow marks one short phrase or active navigation state.
Color should carry a specific change in meaning, never merely fill a card.

The shared UI tokens live in `assets/css/design-tokens.css`, imported by the
tool stylesheet (`learn.css`) and content-library stylesheet (`site.css`).

| Role                 | Token           | Color     | Use                                         |
| -------------------- | --------------- | --------- | ------------------------------------------- |
| Main text and chrome | `--ink`         | `#202124` | Results, headings, navigation               |
| Secondary text       | `--muted`       | `#4f555d` | Descriptions and metadata                   |
| Work surface         | `--paper`       | `#f2f3f4` | Shared page background                      |
| Primary action       | `--accent`      | `#b43e1c` | Links, selected controls, principal buttons |
| Strong action        | `--accent-dark` | `#8e2f16` | Hover and pressed controls                  |
| Quiet action         | `--accent-soft` | `#fff0e8` | Selected rows and restrained emphasis       |
| Brief highlight      | `--flash`       | `#ffca4b` | Active navigation and the home headline     |
| Boundary             | `--line`        | `#c9cdd1` | Dividers and input borders                  |
| Warning              | `--warning`     | `#80520b` | Actual cautions                             |
| Error                | `--red`         | `#a32927` | Failed operations and invalid input         |

At normal text size, ink on paper has a contrast ratio of 14.49:1, muted text
6.78:1, and vermilion links 5.18:1. White on a vermilion button is 5.76:1;
yellow on the dark header is 10.58:1. The black-and-white base makes a small
amount of color more salient through simultaneous contrast. Keep all selection,
exclusion, warning, and comparison states identifiable with text, shape, or
position as well. The Night Results choice retains its own dark scheme, and a
saved `classic` Results preference still opens as Night Results.

## Data graphics and observation inspection

Categorical statistical charts retain six distinct series colors: marine blue
(`#284f7b`), copper (`#ad552d`), violet (`#6f58a3`), ochre (`#8a5a1e`), slate
(`#526173`), and rose (`#8b4b70`). They are separate from the shell's action
color because a six-group graph cannot use one interface accent. The runtime
palette in `src/runtime/graph-palette.js` matches the `--series-*` tokens.
Explicit graph color names and options retain their established meanings.
Series require labels, legends, or accessible descriptions; hue alone cannot
carry statistical meaning.

The landing scatterplot intentionally uses dark marks and a vermilion selected
mark, like a color overlay on a monochrome base. A reader can select a
fictional observation by pointer, Enter, or Space. One Tab stop enters the
plot, and arrow keys move between observations. A live text line reports the
selected values. Transparent hit areas support touch; when areas overlap, the
pointer selects the nearest visible mark.

Graphics in the Console keep honest scales, uncertainty, legends, and exported
colors. A later chart pass should evaluate line styles, symbol shapes, and
accessible descriptions for analyses with many groups. The visual shell alone
does not establish that every chart is distinguishable for every viewer.
