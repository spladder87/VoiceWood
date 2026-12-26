# VoiceWood

Open-source tools for turning short recordings into physical, laser-ready codes. The Swedish web interface reads images and decodes speech on the device. Both formats carry the compressed recording itself. No audio backend, accounts, API keys, analytics or runtime CDN required.

[Open VoiceWood](https://spladder87.github.io/VoiceWood/) · [QR editor](https://spladder87.github.io/VoiceWood/q/maker.html) · [Grid reader](https://spladder87.github.io/VoiceWood/grid/)

## Prova med mobilen

1. Välj **Prova med en testton** för QR eller Grid. Börja med låg volym. Du kan också välja en kort egen ljudfil.
2. Spara PNG eller SVG på datorn. Testa först från en annan skärm eller på papper. För laser, använd en jämn ljus spillbit och gravera svarta ytor med fyllning. Kontrollera måtten inklusive marginaler. Ändra inte proportioner och undvik dithering.
3. **QR** är för korta hälsningar. Börja med 75 × 75 mm och behåll den tomma kanten. Rikta kameran mot symbolen och tryck på länken. Om telefonen inte öppnar en lång länk kan du välja bilden i QR-verktyget.
4. **Grid** rymmer längre klipp. Börja med 180 × 60 mm, 0,250 mm och 12 kbit/s. Fotografera med Grid-läsaren. Alla 21 markörer bör synas. Prova vänster, mitten och höger som separata närbilder om något saknas. Läsaren kombinerar fälten och behöver 11 av 12.
5. Behåll originalinspelningen. Lyssna på det färdiga klippet och skanna varje fysisk gravyr innan du litar på den.

## Formats

| Format | How to open | Data |
| --- | --- | --- |
| [QR VW1 and VW1N](qr/FORMAT.md) | Camera and browser, or QR editor with a photo | Opus in the URL fragment. Typical target 1–2 seconds. Numeric mode is experimental and may exceed camera limits. |
| [Grid WG2](grid/FORMAT.md) | Photograph with the Grid reader | 8,888 to 28,116 bytes per 180 × 60 mm panel with error correction. At 12 kbit/s that is roughly 5.9–18.7 seconds. |

## Privacy, reliability and offline use

Anyone with the code or full link can recover the audio. The code is not encrypted. Do not publish personal recordings, URLs containing audio or customer images in this project. The browser does not send the fragment as part of the HTTP request. Browser history, device backups, link sharing and photo sync can still retain personal data. A hosting provider can log normal page visits. Trust the reader you use.

A fresh phone needs to load the relevant page once. Open each tool you need over HTTPS, allow it to cache, then test in airplane mode. The browser can evict cached data. Keep an independent copy of the files in docs. The QR editor and Grid reader can also decode photographs locally on a desktop. Always use a working public HTTPS player URL when engraving a camera link. A blank editor URL on a local file generates a placeholder for tests only.

This is an experimental reader. Synthetic image and browser tests do not establish physical durability, compatibility with all cameras or voice quality. Finer grids can fail with blur and lens distortion. Physical tests on iOS, Android and laser-marked wood are needed.

## Build and publish

The prebuilt static site is in docs. Configure GitHub Pages to deploy from the main branch and /docs. The paths are relative to the project root. Retain the q/ route for all previously engraved QR codes. Use a dedicated origin if hosting your own instance. Never inject analytics or third-party scripts into the reader.

To rebuild with Node.js 22+ and npm, run the following from the repository root.

    npm ci --prefix qr
    npm ci --prefix grid
    node build.mjs

After changing a cached asset, bump the relevant service worker cache version in site/sw.js, qr/sw.js or grid/src/sw.js. Commit the regenerated docs directory alongside the source.

## Tests

    npm test --prefix grid
    python3 -m pip install playwright
    python3 -m playwright install chromium
    python3 qr/tests/test.py
    python3 grid/test/browser.py
    python3 tests/pages.py

Use the CHROME environment variable to select an installed Chromium executable. The last test uses OpenSSL and a temporary loopback HTTPS site. It checks project paths, the QR fragment, Grid and offline startup. The test samples are synthetic. The stress cases log incomplete decodes for the finer profiles.

## License

MIT for original code. Bundled libraries retain their own licenses. See LICENSE, qr/code-notices.txt, grid/apache.txt and the audio notices in both directories.
