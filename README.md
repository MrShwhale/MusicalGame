# Lyrics Disclaimer
I do not own the rights to any of the lyrics involved in this project.

# Lyrics notes
Some lyrics have been changed for better consistency
## Hamilton
- Various lines changed to have more consistent spelling where needed.
## Hazbin Hotel Season 2
- Removed "Clean It Up!" since it would be too easy to guess most of the time.
## Helluva Boss
MANY changes were made to which songs were added for mostly length / visibility reasons.

# Adding/updating Albums
1. Add the lyrics file to the "albums" folder. Song names should be on lines starting with `?== ` followed by the name.
Character names should be on lines formatted as such`[<name>]`.
2. Add the user-facing title and lyrics filename to `albumSources` in `public/script/albums.js`.
3. The site fetches and parses the lyric files in the browser when it is opened.
4. Add the musical header to `public/assets`. It should be named as it appears in `albumSources`, with any non-word characters (\W) being removed.
5. Run `./matugen_css <image file>`. Make any adjustments you feel you need to.

# Musical theme variables
Theme variables for each currently displayed banner are available globally with the musical name prefixed, for example `var(--hamilton-primary-light)` or `var(--the-mad-ones-background-light)`. The original Material variable names (such as `--primary-light`) are also scoped to that banner image, so they can be used in `#musical-banner img` styling without collisions.

# GitHub Pages
The site is deployed automatically by `.github/workflows/pages.yml` whenever changes are pushed to `main`.

In the repository's GitHub settings, open **Pages** and set **Source** to **GitHub Actions**. The workflow publishes `public/` together with `albums/`, so the browser can load the lyric files at runtime.

# Improvements
1. Restyle (colors should adapt depending on the musical which is chosen)
2. Timed mode
3. API-based generation
4. Sound-based mode
5. Character mode
6. Automatic word replacement ("'bout" to "about", etc.) 
7. Streaks
8. Better song addition
9. Vim-like navigation

## Improvements you dropped
"Word ladders"
Marking songs as "probably" or "probably not"

# Improvements for style
- Change inc/dec icons to google material ones
- Change background color of empty musical number selectors
- Remove checkboxes
- Add dark mode (in top right)
- Single stats/settings reveal in top right
- Sticky header? If you add setting stuff to it
- Fix buttons not having any proper coloring
- Fix contrast on buttons/ text
