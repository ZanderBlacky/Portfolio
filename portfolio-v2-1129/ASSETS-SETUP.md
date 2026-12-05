# Animation source and asset handling

Desktop animation generated from `assets/1129-original.mp4`, unchanged original. The desktop animation consumes frame-000.webp through frame-151.webp from `assets/character/`. The images were decoded from the source without scaling, then cropped only to remove unused black margins. Mobile uses `assets/character-mobile.webp`. Do not replace the source with a recompressed copy unless explicitly requested.

The homepage initially requests the centre pose on animation-capable desktops. Moving the pointer over the hero starts loading the full sequence. Touch and reduced-motion layouts use the static portrait. The homepage wordmark uses a lossless WebP derived from the production original, retained at assets/name-logo.png.
