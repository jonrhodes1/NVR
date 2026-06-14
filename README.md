# NVR Daily

NVR Daily is a static browser-based daily non-verbal reasoning game built with plain HTML, CSS, and JavaScript. It is designed to run locally with a simple live server and deploy cleanly to GitHub Pages.

## Local setup

Serve the project root with any static server, for example:

```bash
npx serve .
```

Or use the VS Code Live Server extension and open `index.html`.

## Project structure

The app is split into:

- `src/core/` for deterministic generation, SVG tile building, rules, distractors, validation, and difficulty
- `src/families/` for the six launch puzzle families
- `src/daily/` for date-based seed selection, streak tracking, and share text
- `src/ui/` for layout, rendering, feedback, and timer logic

## GitHub Pages deployment

1. Push the repository to GitHub.
2. In the repository settings, open `Pages`.
3. Set the source to deploy from the main branch root.
4. Save. GitHub Pages will host `index.html` directly as a static site.

## Notes

- Puzzle generation is deterministic by date, so the same date produces the same puzzle.
- Progress, streaks, and the latest solved result are stored in `localStorage`.
- All puzzle tiles render as SVG.
