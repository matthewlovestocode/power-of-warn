# The Power of Warn(er)

A satirical cartoon series inspired by the [California Nurses Association](https://www.nationalnursesunited.org/california-nurses-association).
Independent editorial cartoons; not produced or endorsed by the California Nurses Association or Sutter Health.

Built with Next.js as a static export, so it runs on Render's free static hosting.

## Run locally

```bash
npm install
npm run dev
```

## Deploy on Render (free)

1. In the Render dashboard choose **New → Blueprint** and connect this repository.
2. Render reads `render.yaml`, builds with `npm ci && npm run build`, and publishes the `out/` folder as a static site.
3. Every push to `main` redeploys.

## Add a cartoon

1. Add a file in `lib/cartoons/` that exports a function returning the inner markup of an SVG (see `no1.js`).
2. Register it in `lib/cartoons/index.js` with a number, slug, title, caption, alt text and viewBox.
