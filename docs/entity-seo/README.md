# Professional profile release

The new canonical biography is `https://lavansivakumar.co.uk/about`. Its ten questions cover education, security credentials, professional experience, project work and the VEYVIK founder relationship. The Wi-Fi IDS and PCAP analyser are described as implemented projects. The threat-protection architecture and HackMe initiative are described as work in development. The homepage adds a single link within its existing About section.

## Evidence and scope

The existing portfolio supplies the biographical claims. Its GitHub, LinkedIn and WIDS-x links returned HTTP 200. The questions, answers, links and JSON-LD are served as HTML. Both pages identify Lavan with the existing `https://lavansivakumar.co.uk/#person` identifier. The biography references this Person as its main entity, as founder of the organization and as creator of the Wi-Fi project. The two credentials have shared identifiers across both pages.

The degree, certificates and founder role are portfolio-reported. Independent certificate IDs, issuer verification URLs and a company registration number were not supplied. No such details were added. The light and dark biography styles follow the browser colour preference. The existing homepage controls and animations retain their original implementation.

## Validation

| Local mobile Lighthouse | Performance | Accessibility | SEO | LCP |
|---|---:|---:|---:|---:|
| Homepage at 17a670a | 90 | 100 | 100 | 3.596 s |
| Homepage with profile link | 90 | 100 | 100 | 3.591 s |
| New biography | 99 | 100 | 100 | 1.935 s |

These are individual localhost measurements. The small homepage timing difference is within measurement variation. The biography had no previous version. Lighthouse flagged a label/name mismatch as a diagnostic. Automated scores do not establish complete accessibility.

Chromium checks passed at 1366px, 820px and 390px in both light and dark mode, with JavaScript disabled and the portfolio's restrictive CSP applied. Checks covered readable Q&A, expected theme colours, no horizontal overflow, keyboard access to the skip link and entity references. Full-page screenshots: [desktop](desktop.png) and [mobile](mobile.png).

The existing homepage regression suite passed for desktop, mobile, reduced motion and high-density mobile, including desktop activation and mobile controls. All ten IndexNow tests passed without contacting the submission API. Migration tests used a populated legacy SQLite database, previewed the new URL, simulated a rejected submission, retried successfully, suppressed a duplicate, and detected a subsequent profile edit. Existing baselines must **not** be reinitialised. The sitemap parsed with three distinct canonical URLs and ISO modification dates. Search inclusion, AI attribution and a Knowledge Panel remain external outcomes.

## Production route review

Read-only HTTP checks found `/hackme` returned 200, `/hackme.html` redirected, and both `/about` and `/about.html` returned 404 before publication. No NGINX configuration is tracked in the repository. Those results alone cannot establish whether the VPS has a generic extensionless rewrite. Inspect the effective configuration using the site's existing administrative procedure before any release. No VPS changes were performed.

If the existing rule serves extensionless HTML generically, no change is required. If routing is explicit, duplicate the existing exact `/hackme` location in the **portfolio** server block, preserving its inherited and location-specific security directives, and change only the two path literals from `/hackme` and `/hackme.html` to `/about` and `/about.html`. For a static root with security directives inherited from the server, the minimal equivalent location is:

```nginx
location = /about {
    try_files /about.html =404;
}
```

Do not insert a bare location if that would bypass location-specific security headers or access controls. Validate with the existing NGINX configuration test procedure and obtain separate infrastructure approval before applying any change.

## Exact VPS commands after release approval

Run as the portfolio deployment account in Bash under the normal deployment lock, after the approved PR is merged. These commands require the checkout to be on main and refuse unexpected changes in the incoming release. They do not require a clean 404 file. They publish only four specifically named website files and leave the local 404 security fixes in both directories alone. Stop on any check failure.

```bash
set -euo pipefail
cd /opt/portfolio/source
test "$(git branch --show-current)" = main
git fetch origin main
git merge-base --is-ancestor HEAD FETCH_HEAD
incoming=$(git diff --name-only HEAD FETCH_HEAD)
unexpected=$(printf '%s\n' "$incoming" | grep -Ev '^(portfolio-v2-1129/(index\.html|about\.html|about\.css|sitemap\.xml)|indexnow/(README\.md|notify\.py|test_notify\.py)|docs/entity-seo/(README\.md|desktop\.png|mobile\.png))$' || true)
test -z "$unexpected"
test -z "$(git status --porcelain -- portfolio-v2-1129/index.html portfolio-v2-1129/about.html portfolio-v2-1129/about.css portfolio-v2-1129/sitemap.xml indexnow docs/entity-seo)"
git merge --ff-only FETCH_HEAD
python3 -B -m unittest discover -s indexnow -v
src=/opt/portfolio/source/portfolio-v2-1129
site=/opt/portfolio/site
for file in about.css about.html; do
    install -m 0644 "$src/$file" "$site/$file"
done
# Confirm the canonical public route before publishing discovery links.
curl -fsS https://lavansivakumar.co.uk/about | cmp - "$src/about.html"
curl -fsS https://lavansivakumar.co.uk/about.css | cmp - "$src/about.css"
for file in index.html sitemap.xml; do
    install -m 0644 "$src/$file" "$site/$file"
done
curl -fsS https://lavansivakumar.co.uk/ | cmp - "$src/index.html"
curl -fsS https://lavansivakumar.co.uk/sitemap.xml | cmp - "$src/sitemap.xml"
python3 indexnow/notify.py --dry-run
```

A missing route stops publication before the homepage and sitemap updates. Use the routing review above. Do not run the IndexNow deployment wrapper for this preview. The dry run records no receipt and sends no notification. An actual submission requires separate approval.
