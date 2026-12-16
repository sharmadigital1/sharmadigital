# Sharma Digital

Static website for **Sharma Digital** (https://sharmaganesh12.com.np), a Nepal-based digital service provider.

## Pages

| File | URL |
| --- | --- |
| `index.html` | `/` |
| `blog.html` | `/blog` (8 long-form guides with a Quick Guide Directory) |
| `tools.html` | `/tools` (image/audio converter, background remover, text remover + guides and FAQ) |
| `videos.html` | `/videos` (topic-based video library) |
| `about.html`, `contact.html` | `/about`, `/contact` |
| `privacy-policy.html`, `terms.html` | `/privacy-policy`, `/terms` |

## Notes

- Plain HTML, CSS and JavaScript. No build step; deploy by pushing to GitHub Pages.
- Clean URLs (no `.html`) are used for all internal links and canonical tags.
- Google AdSense Auto Ads: one `<script>` in the `<head>` of every page. No manual ad units.
- Edit `videos.js` to choose which YouTube videos appear in each topic on `/videos`.
- Keep `sitemap.xml` `<lastmod>` dates current when you change a page.
