# Repository Guidelines

## Project Structure & Module Organization
The Vite + React app lives under `src/`. `App.jsx` renders the Three.js globe, `main.jsx` mounts React, and shared styling is defined in `styles.css`. Travel metadata is stored in `src/data/visitedCountries.js`; each entry includes display `name`, optional `atlasName` (matching the topojson dataset), ISO `code` for flag rendering, and `lat`/`lng` coordinates for labels. Flag textures stream from https://flagcdn.com at runtime, so keep the ISO codes accurate. `index.html` bootstraps the Vite build, while tooling sits in `package.json` and `vite.config.js`.

## Build, Test, and Development Commands
Install dependencies with `npm install`. Run `npm run dev` to launch the hot-reloading dev server on `http://localhost:5173`. Produce an optimized build via `npm run build`, and validate it locally with `npm run preview`. No automated tests ship yet, so perform manual smoke tests after UI changes (desktop + mobile viewport).

## Coding Style & Naming Conventions
Use modern ES modules with React functional components. Keep files lowercase with hyphen separators when needed. Follow 2-space indentation in JSX/JS files, favor concise arrow functions, and prefer destructuring for clarity. Styling relies on vanilla CSS; reuse the existing design tokens in `:root` and update components to lean on utility classes rather than inline styles.

## Testing Guidelines
Manual testing should confirm: highlighted countries retain visible borders, labels show the correct flag + name, auto-rotation pauses while dragging, and the mobile overlay remains readable. When introducing automated tests (e.g., Vitest + @testing-library/react), place them alongside components (`Component.test.jsx`) and cover rendering logic for data-driven labels.

## Commit & Pull Request Guidelines
Adopt conventional commit prefixes (`feat:`, `fix:`, `chore:`) seen in history. Keep PRs focused, link related issues, and include desktop + mobile screenshots or a short screen recording showcasing the globe interaction. Document any updates to `visitedCountries.js`, especially new ISO codes or atlas name mappings, and list the browsers/devices used for validation.
