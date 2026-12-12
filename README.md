# Suil Hwang's personal website

Use the Ruby version in `.ruby-version`. Run `bundle install` and then
`bundle exec jekyll serve` to preview the site.

## Check a production build

With `JEKYLL_ENV` set to `production`, run these commands from the repository root.

```sh
bundle exec jekyll doctor
bundle exec jekyll build --strict_front_matter --destination _site/production
bundle exec ruby _scripts/check_site.rb _site/production
```

The Pages workflow runs these checks before uploading the site. Use a full build
to verify CSS and JavaScript versions. Incremental previews skip fingerprinting.

## Update publications

Edit `main` in `_data/publications.yml`. Give each paper a stable `id` and list
each author's `name`, optional `url` and optional `highlight`. The card and JSON-LD
share that list. The acceptance item in `index.md` uses `news_publication` to
look up the paper by ID.

For an interactive figure, set `figure_data` to the filename in `_data/figures/`
without the JSON extension. Include a static `image` and descriptive `image_alt`.
The image stays visible until the browser successfully draws the canvas.
