# figma-make-app

Next.js App Router + React + Tailwind CSS project running inside Figma Make.

## Development Server

A Next.js development server is **already running** on `$PORT` (default 8443). You don't need to start it manually.

- Preview URL: The user can access the running app through the preview panel
- Hot reload: Changes to source files are reflected immediately

## Project Structure

This is the canonical project structure. Start with task-relevant files below. Only follow imports or inspect other files when required, when a documented path is missing, or when the repository contradicts this guide.

- `src/app/layout.tsx` - Root App Router layout; imports `src/index.css`
- `src/app/[[...slug]]/page.tsx` - Catch-all App Router page and route-specific metadata
- `src/app/routes.tsx` - Client application, page components, auth provider, and navigation
- `src/index.css` - Global CSS entrypoint and Tailwind CSS v4 import
- `src/lib/supabase.ts` - Browser Supabase singleton and edge-function API helper
- `package.json` - Project dependencies and Next.js build, development, start, and formatting scripts
- `next.config.mjs` - Next.js configuration
- `postcss.config.mjs` - Tailwind CSS v4 PostCSS configuration
- `.mise.toml` - Toolchain versions for Node.js and pnpm

## Dependencies

- Runtime: React 19 and React DOM 19
- Framework: Next.js App Router
- Styling: Tailwind CSS v4 with the `@tailwindcss/postcss` plugin
- Build tooling: Next.js, TypeScript 5.7, and PostCSS
- Formatting: oxfmt

## Styling

This project uses **Tailwind CSS v4** through the `@tailwindcss/postcss` plugin configured in `postcss.config.mjs`. `src/index.css` imports Tailwind with `@import 'tailwindcss';`. Use Tailwind utility classes directly in JSX and put global CSS or Tailwind v4 theme customization in `src/index.css`. This scaffold does not need a Tailwind config file.

`src/app/layout.tsx` imports `src/index.css`, so global font wiring belongs in `src/index.css`. Keep CSS `@import` statements first, then add any `@font-face` rules and font-family defaults there.

## Code quality

- Use double quotes for strings containing apostrophes (`"We're here to help"`), or escape them in single-quoted strings. An unescaped apostrophe in a single-quoted string breaks the build.
- Ensure JSX tags are closed and braces are balanced.
- Export components as default exports.

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
