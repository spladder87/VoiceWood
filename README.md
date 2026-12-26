# VoiceWood 0.4.0

Independent rewrite. The original 0.3.0 sources and test vectors were unavailable. VW1, VW1N and WG2 are not supported. Keep original readers and recordings. This experimental release makes no 30-year durability claim.

[Laser samples](https://spladder87.github.io/VoiceWood/samples/) · [Format specification](FORMAT.md)

Open-source tools for turning short recordings into physical, laser-ready codes. The Swedish and English web interface reads images and decodes speech on the device. Both formats carry the compressed recording itself. No audio backend, accounts, API keys, analytics or runtime CDN required.

[Open VoiceWood](https://spladder87.github.io/VoiceWood/) · [QR editor](https://spladder87.github.io/VoiceWood/q/maker.html) · [Grid reader](https://spladder87.github.io/VoiceWood/grid/)

## Prova med mobilen

1. Välj **Prova med en testton** för QR eller Grid. Börja med låg volym. Du kan också välja en kort egen ljudfil.
2. Spara PNG eller SVG på datorn. Testa först från en annan skärm eller på papper. För laser, använd en jämn ljus spillbit och gravera svarta ytor med fyllning. Kontrollera måtten inklusive marginaler. Ändra inte proportioner och undvik dithering.
3. **QR** är för korta hälsningar. Börja med 75 × 75 mm och behåll den tomma kanten. Rikta kameran mot symbolen och tryck på länken. Om telefonen inte öppnar en lång länk kan du välja bilden i QR-verktyget.
4. **Grid** rymmer längre klipp. Börja med 180 × 60 mm, 0,250 mm och 8 kbit/s. Fotografera med Grid-läsaren. Alla 21 markörer bör synas. Prova vänster, mitten och höger som separata närbilder om något saknas. Läsaren kombinerar fälten och behöver 11 av 12.
5. Behåll originalinspelningen. Lyssna på det färdiga klippet och skanna varje fysisk gravyr innan du litar på den.

## Formats

| Format | How to open | Data |
| --- | --- | --- |
| QR VW2 and VW2N | Camera and browser, or QR editor with a photo | Opus in the URL fragment. Typical target 1–2 seconds. Numeric mode is experimental and may exceed camera limits. |
| Grid WG3 | Photograph with the Grid reader | 8,888 to 28,116 bytes per 180 × 60 mm panel with error correction. At 12 kbit/s that is roughly 5.9–18.7 seconds. |

## Privacy, reliability and offline use

Anyone with the code or full link can recover the audio. The code is not encrypted. Do not publish personal recordings, URLs containing audio or customer images in this project. The browser does not send the fragment as part of the HTTP request. Browser history, device backups, link sharing and photo sync can still retain personal data. A hosting provider can log normal page visits. Trust the reader you use.

A fresh phone needs to load the relevant page once. Open each tool you need over HTTPS, allow it to cache, then test in airplane mode. The browser can evict cached data. Keep an independent copy of the files in docs. The QR editor and Grid reader can also decode photographs locally on a desktop. Generated QR codes always point to https://spladder87.github.io/VoiceWood/q/ with a fragment. A future offline reader can extract the fragment from an image without visiting that host.

This is an experimental reader. Synthetic image and browser tests do not establish physical durability, compatibility with all cameras or voice quality. Finer grids can fail with blur and lens distortion. Physical tests on iOS, Android and laser-marked wood are needed.

## Build and publish

The prebuilt static site is in docs. Configure GitHub Pages to deploy from the main branch and /docs. The paths are relative to the project root. Retain the q/ route for all previously engraved QR codes. Use a dedicated origin if hosting your own instance. Never inject analytics or third-party scripts into the reader.

To rebuild with Node.js 22+ and npm, run the following from the repository root.

    npm ci
    npm test
    npm run build
    python3 -m http.server 3000 --directory docs --bind 127.0.0.1

Open http://localhost:3000/ and test both readers. Commit generated docs together with src. The service worker caches static application files only. Close existing tabs to activate updates. The samples contain a generated sweep, no customer content. Use HTTPS for camera and microphone outside localhost.

## License

MIT for original code. See [LICENSE](LICENSE) and [third-party notices](docs/licenses.txt).

## Verification

Run the server above, install Playwright, Pillow and zxing-cpp with Python 3.12, then run:

    python -m playwright install chromium
    python browser_test.py http://localhost:3000/

The browser test verifies synthetic PNG and SVG round trips, independently checks QR payload URLs, decodes WAV, combines cropped images with one tile missing, tests a perspective transform and checks HTTP requests. It uses Chromium's offline switch. The GitHub Actions workflow runs separately from GitHub Pages. Pages publishes committed docs on pushes to main regardless of test status.

See [engineering notes and physical test protocol](RESEARCH.md).
