# Lapstream website

The website for [Lapstream](https://github.com/lapstream/lapstream), built with
[Astro](https://astro.build/) as static files.

You need the Node version in `.nvmrc` (`fnm use`).

```sh
npm install
npm run dev      # http://localhost:4321, reloads as you edit
npm run check    # types and template errors
npm run build    # the finished site, into dist/
npm run links    # checks the links in dist/
npm run preview  # serves dist/
```

[AGENTS.md](AGENTS.md) has the rules for changing the site, and [NOTICE.md](NOTICE.md) the copyright.
Open work on the site is in the app's
[TODO.md](https://github.com/lapstream/lapstream/blob/master/TODO.md), with the rest of Lapstream's.

## The user guide

The guide's source is `guide/` in the Lapstream repository, where it also ships inside the app. The
site never holds an edited copy: `scripts/guide.ts` fetches it from the release pinned in
`src/data/guide.ts` into `.guide/` (not in git) before each dev, check and build, and turns its
VitePress Markdown into what Starlight reads. That needs git, and an internet connection the first
time.

When Lapstream has a new release:

1. Change the tag and commit in `src/data/guide.ts`.
2. Run `npm run build`. It stops if the guide has gained or lost a page: add it to the menu in the
   same file, with a description, or take it out.
3. Run `npm run links`, which checks every link and anchor in the built site.
4. Check the home page's claims against the new README's status table.

## The page for a shared track

`/track/` draws the track inside the link that opened it, for pilots to learn it on their phones. The page itself is the
app's (`frontend/viewer/` in the Lapstream repository), fetched from the same release as the guide and never copied
here. The track is after a `?` in the address, so GitHub Pages is sent it, but the site keeps nothing. Links shared from
0.5.0 have it after a `#`, and still open.

When it starts to use another folder of the app, add that to `VIEWER_PARTS` in `scripts/guide.ts`. The `three` package
here should be the version the app has.

## Publishing

The site is on GitHub Pages at [lapstream.org](https://lapstream.org). `.github/workflows/site.yml`
checks and builds every push and pull request, and publishes what lands on `master`. A failed check,
build or link test stops it, and the site stays as it was.

The domain is set in the repository's Pages settings: a `CNAME` file does nothing when a workflow
publishes the site.
