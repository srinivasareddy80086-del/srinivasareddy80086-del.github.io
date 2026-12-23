# Srinivasa Reddy Gurram: portfolio

A real-time 3D solar system you can fly through, with a plain Quick View for fast reading.

## Run

```sh
npm install
npm run dev            # local development
npm run content:check  # list filled and empty content slots, check media paths
npm run build          # type check and production build into dist/
npm run preview        # serve the production build
```

All text, links and media paths live in `src/content/portfolio.ts`.

Pushing to `main` deploys to GitHub Pages through `.github/workflows/deploy.yml`. Set the repository's Pages source to "GitHub Actions" first.

Credits and licenses for fonts, sounds, photos, the face detection model and code libraries are in `CREDITS.md`.
