# Rishabh Kumar · portfolio

Vite + React + TypeScript, animated with Framer Motion and Lenis smooth scrolling.

## Run it

```bash
npm install
npm run dev      # local dev server
npm run build    # type-check and production build into dist/
npm run preview  # serve the production build
```

## Change the content

Every word, link and project lives in `src/content.ts`. Edit that file and the
whole site updates; no component needs touching.

- **Socials:** links with an empty `href` are hidden, so add your LinkedIn, X
  and résumé URLs there when they're ready.
- **Projects:** each project shows a built-in animated visual. Add
  `image: '/work/your-shot.jpg'` (file in `public/work/`) to show a screenshot
  instead.
- **Availability badge:** set `site.availability.open` to `false` to hide it.

## Structure

```
src/
  content.ts        all copy and links
  App.tsx           page shell: smooth scroll, preloader, cursor, sections
  sections/         Hero, About, Work (+ ProjectVisuals), Approach, Toolkit, Notes, Contact
  components/       shared pieces: header and menu, cursor, text reveals, magnetic buttons
  lib/              motion tokens, scroll store, hooks, hero assets
  styles.css        the full design system, in page order
```

Motion respects the visitor's reduced-motion setting: smooth scrolling, the
preloader and every scroll-linked effect switch off and the page shows each
section in its finished state.
