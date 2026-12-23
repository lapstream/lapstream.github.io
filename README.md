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

The user guide under `/docs/` is fetched from Lapstream's repository, at the release pinned in
`src/data/guide.ts`, which needs git and an internet connection the first time.

[AGENTS.md](AGENTS.md) has the rules for changing the site, [docs/site-plan.md](docs/site-plan.md)
the pages and what is still to decide, and [NOTICE.md](NOTICE.md) the copyright.
