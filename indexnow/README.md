# Portfolio IndexNow deployment hook

The site is static. The public files live in `portfolio-v2-1129/` inside the repository. On the VPS the checkout is `/opt/portfolio/source/` and the web root is `/opt/portfolio/site/`. The repository does not define the existing VPS deploy command. The hook wraps that command and propagates its failure. No scheduled task, GitHub push trigger, web route, service restart or NGINX setting is required.

## Install after merge and deployment approval

Run as the portfolio deployment user in Bash. The account needs read access to the checkout and published pages, write access to the website for publication, and a private writable state directory. Use the same account for subsequent runs. Python 3.8+ with sqlite3 and a working HTTPS CA store is required. The commands also use Git, curl, cmp and the standard Linux install utility.

```bash
set -euo pipefail
cd /opt/portfolio/source
test "$(git remote get-url origin)" = "https://github.com/ZanderBlacky/Portfolio.git"
test "$(git branch --show-current)" = main
test -z "$(git status --porcelain)"
git fetch origin main
git merge --ff-only FETCH_HEAD
python3 -B -m unittest discover -s indexnow -v
install -d -m 0700 /opt/portfolio/indexnow
key=5bc3539a2694e7c40b953c1f670c6d15
install -m 0644 "portfolio-v2-1129/$key.txt" "/opt/portfolio/site/$key.txt"
curl --fail --silent --show-error "https://lavansivakumar.co.uk/$key.txt" | cmp - "portfolio-v2-1129/$key.txt"
python3 indexnow/notify.py --dry-run
python3 indexnow/notify.py --init
```

This installation publishes only the public ownership file. The checkout and existing website HTML must already match the approved release. If either page differs, use the normal authorised portfolio deployment to publish the approved version before initialisation. An HTTPS or SSH Git remote can identify the same repository. The example checks the verified HTTPS spelling. An administrator can provision the private directory for the deployment user if that user cannot create it.

Initialisation verifies all three pages and records the original homepage and HackMe SHA-256 hashes. It makes no API request and refuses to replace an existing baseline. Dry runs make public verification GETs, log pending URLs and do not create or modify state. The profile remains pending until its first approved submission succeeds. Existing two-page databases upgrade on successful submission without reinitialisation. The existing robots file points to the sitemap, which already lists all three supported canonical URLs.

## Future deployments and notification approval

Update the checkout to the approved revision using the Git checks above. Keep checkout updates, publishing and the hook within the site's existing serial deployment procedure. After deployment and notification approval, wrap the existing production publish command with `sh /opt/portfolio/source/indexnow/after-deploy.sh`, followed by its executable and arguments. The wrapper runs the command first and only invokes the notifier after exit status zero.

For a release whose **only website content change is hackme.html**, the following is an exact example. For releases with additional files, wrap the complete authorised publishing command so dependent files ship together.

```bash
cd /opt/portfolio/source
sh indexnow/after-deploy.sh install -m 0644 \
  /opt/portfolio/source/portfolio-v2-1129/hackme.html \
  /opt/portfolio/site/hackme.html
```

If deploying and approving notifications separately, run these commands after the existing deployment has succeeded. Inspect the dry-run output first. Run the final line only with submission approval.

```bash
cd /opt/portfolio/source
python3 indexnow/notify.py --dry-run
python3 indexnow/notify.py --submit
```

## Verification and state

The hook checks the ownership file and all three pages against the checkout, published disk files and HTTPS responses. It requires HTTP 200, the expected MIME types, exact bytes, one matching canonical per page and no detected noindex/none directive. Redirects, error pages, stale caches and partial HTML releases fail closed. An edge service that rewrites HTML or its line endings will also prevent submission. Serve the public key as text/plain. A production-only check can be performed with the dry-run command above.

The allowlist contains only `https://lavansivakumar.co.uk/`, `https://lavansivakumar.co.uk/hackme` and `https://lavansivakumar.co.uk/about`. Changes to a page's HTML trigger a notification. Asset-only edits, unchanged deployments and key installation alone do not. The persistent SQLite database at `/opt/portfolio/indexnow/state.sqlite3` serialises submitters, tracks the last acknowledged version per URL and must remain outside the web root. Back it up while the hook is idle. Restore it if lost; deliberately initialising a new baseline skips historical changes.

## Delivery and troubleshooting

The hook sends one UTF-8 JSON POST to the global endpoint with host, root key location, key and changed URLs. HTTP 200 records receipt. HTTP 202 records receipt with key validation pending. Neither establishes indexing. The public key contains 32 hexadecimal characters and its filename and UTF-8 file contents agree. [Official protocol](https://www.indexnow.org/documentation) · [Global endpoint and guidance](https://www.indexnow.org/faq)

Logs go to stderr with timestamps, URLs, HTTP statuses and attempt counts. Capture stderr in the existing deployment log. The process exits nonzero on failure. A notification failure after publication leaves the website deployed. Fix the reported problem and rerun the approved hook; redeploying is unnecessary when production already matches.

Each request allows up to three attempts with a ten-second socket timeout. Transient HTTP 429/500/502/503/504 responses use bounded backoff, honouring Retry-After up to 30 seconds. Longer waits are reported for a later run. Correct 400/403/422 errors before retrying. A transport failure during POST leaves the batch pending for operator review because receipt is uncertain. There is no distributed transaction between the API and SQLite; a crash after remote acceptance and before local commit can cause a duplicate on retry. No unattended resubmission job is installed.
