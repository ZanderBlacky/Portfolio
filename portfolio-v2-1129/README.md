# Portfolio V2 — IMG_5458 video test

## Running
Extract this folder, start `python -m http.server 8000` within it, and browse `http://localhost:8000`. The site is not connected to a production deployment.

## What changed
- Desktop character video replaced with `IMG_5458.MOV`. Original byte-for-byte unchanged at `assets/character/original-IMG_5458.MOV`.
- Source resolution: 1920×1080, 30fps, 5.07 seconds, HEVC 8-bit Rec.709.
- 152 lossless PNG frames for desktop cursor interaction, each with the original pixels in a 1024×1080 frame cropped solely from the black left/right margins (448px each); no subject resize, recolouring, sharpening or resynthesis.
- The previous renderer retains decoded frames and draws the last available pose while loading to avoid disappearing frames. Large images require more memory; rapid cursor performance needs real-browser testing.
- Mobile and touch devices retain the supplied static portrait without fetching desktop frames.
- The uploaded footage includes a blink / near-closed eyes around the centre; the script's default pose is frame 65, where the eyes are more open. This does not eliminate the blink during cursor scrubbing.

## Build constraints
- Name PNG unchanged (referenced by site).
- Main portfolio remains single-page, HackMe remains a separate page.
- Original live repository has not been changed. GitHub push not attempted.
- Testing: JS syntax and file counts checked. Visual/browser responsiveness not yet verified.


## 1129.mp4 update (29 Nov 2026)

- **Source:** `assets/1129-original.mp4` — copied byte-for-byte from the supplied upload; 1920×1080 HEVC 10-bit, 30 fps, 5.085 s.
- **Desktop cursor frames:** 152 PNG files in `assets/character/`, indexed `frame-000.png` through `frame-151.png`. Lossless PNG encoding with no scaling. Only uniform black side margins were cropped (1024×1080 crop starting at x=448). The original full-size video is retained.
- **Mobile:** Existing portrait `assets/character-mobile.webp` is unchanged and mobile devices do not load the desktop frames.
- **Visual fidelity:** No red/skin/face/hair colour alteration or AI enhancement was applied. Source HEVC is 10-bit, while browser PNG frames are 8-bit RGB for broad compatibility.
- **Known limitation:** The source includes a brief eyelid closure during the centre of the turn. This was not cosmetically changed.
- **GitHub:** This is a local review package, not a deployment or repository commit.


## Navigation / Hire Me refinement (29 Nov 2026)
- The hero contains **Download CV** and **Hire Me**; Hire Me scrolls to the contact footer.
- Desktop header has an independent **HackMe Lab ↗** link on the right. Five centred section links remain unchanged.
- Under 1081px the standalone HackMe button is hidden; HackMe Lab appears in the existing full-screen mobile menu.
- The full HackMe announcement and `hackme.html` remain available.
- Video and character assets are unchanged. This build is for review, not production deployment.

## Pull-cord theme interaction
The top-right icon was replaced with the provided VEYVIK v3 rope physics, adapted to the portfolio. Drag the ring downward at least 38 px to toggle light/dark mode, or focus the ring and press Enter/Space. The rope swings on cursor proximity and scroll, with accessibility support and reduced-motion behaviour. Theme preference stays in the existing `portfolio-theme` localStorage key. Mobile MENU and desktop HackMe remain separate.
