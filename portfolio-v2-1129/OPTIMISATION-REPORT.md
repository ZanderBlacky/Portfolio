# Portfolio optimisation release report

**READY TO MERGE** following review. The final verification compared the proposed changes with commit `83ad01f`. Production access was read-only.

## HackMe

Production returned HTTP 200 for the canonical page, shared CSS and font stylesheet. Chromium reported that the enforced Content Security Policy blocked the page's inline stylesheet. The shared CSS matched the repository after newline normalisation. The body markup matched exactly. At 1280px the live heading measured 32px, the header was absolutely positioned and the lab wrapper had block layout. The intended heading measured 179.2px with a relatively positioned header and flex layout. [Production HackMe page](https://lavansivakumar.co.uk/hackme)

The fix moves the same page-specific rules into `/hackme.css`. Local tests with the captured production policy measured headings of 180px at 1366px, 114.8px at 820px and 65px at 390px. The footer switched to its column layout on mobile. The canonical route is `/hackme`. The production trailing-slash variant returns 404. Any eventual release must include the HTML and its new stylesheet together.

## Intro and mobile measurements

The intro keeps the mark, counter, easing and exit animation. Once the selected portrait and wordmark decode, the progress animation can finish within 280ms. Slow or failed assets retain the original 1050ms progress deadline. Reduced motion skips the intro.

Three paired mobile localhost runs used fresh Chromium contexts for visible timing and separate mobile Lighthouse sessions. The run order alternated. Visible timing samples the first animation frame in which the portrait is ready and the loader no longer covers a point 65% down the portrait.

| Metric | 83ad01f | Final |
|---|---:|---:|
| Visible portrait, three runs (ms) | 1197 / 1174 / 1326 | 549 / 540 / 543 |
| Median visible portrait | 1197 ms | 543 ms |
| Lighthouse LCP, three runs (s) | 3.561 / 3.607 / 3.562 | 3.542 / 3.530 / 3.624 |
| Median Lighthouse performance | 89 | 90 |
| Lighthouse SEO, every run | 100 | 100 |

Visible time improved by 654ms at the median. The LCP ranges overlap. The laboratory result supports an earlier visible reveal, with field LCP still unmeasured.

## Desktop memory decision

The previous native Chromium dump reported 514.7 MiB in renderer image-cache allocations after all 152 frames decoded, compared with 9.1 MiB at idle. These totals include other page images and vary with browser eviction. Mobile, touch and reduced-motion layouts avoid the sequence.

Two alternatives were assessed with the original assets.

- Across all 152 decoded frames, an exact common crop reduces the rectangle from 1024 × 1080 to 945 × 802, saving 31.5% of raw pixels. Re-encoding six evenly spaced cropped frames as lossless WebP increased each from 76–83 kB to 328–349 kB. This would increase cold transfer and decode work.
- Keeping compressed frames and decoding a missing pose on demand avoids retaining the whole decoded sequence. With all 12,143,210 encoded bytes already available, sequential Chromium bitmap creation took 6.4ms median, 7.5ms p95 and 8.7ms maximum across the 152 frames, before presentation. Revisiting an evicted pose adds that latency to an interactive path. This microbenchmark does not establish equivalent sweep performance across devices.

The release retains the existing desktop frame strategy. Full-resolution quality, warm reversal behaviour and the memory cost are documented. The earlier interaction check found a 31ms maximum interval between distinct warm poses locally, a 103ms cold interval under network throttling, and no sampled blanks after the viewport handoff fix.

## Final review

- Desktop at 1366px, touch tablet at 820px and touch mobile at 390px passed homepage and HackMe checks. Initial desktop requested one frame, and tablet and mobile requested zero. Touch menu, Escape, theme and contact controls passed. There was no horizontal overflow on the homepage.
- Verified canonical and social URLs, page titles in the existing markup, descriptions, a single main heading on each HTML page, 404 noindex, both sitemap entries, robots sitemap discovery, local links and assets. The homepage ProfilePage and Person JSON-LD parsed, and its credentials matched the visible section.
- Reviewed the source and asset changes against main, including the responsive portraits, lossless wordmark and retained original. JavaScript syntax checks passed. No production configuration changes are part of the PR.
