# VoiceWood 0.4 engineering notes

## Duration and recognition

The capacity budget counts compressed audio plus its 12-byte envelope. It excludes optical parity, tile metadata and padding. At rate k kbit/s, take floor((capacity − 12)/(7.5k)) Opus packets, multiply by 60 ms and subtract 6.5 ms. Rounded down to tenths of a second:

|Pitch (mm)|Payload (bytes)|6 kbit/s|8 kbit/s|
|---|---:|---:|---:|
|0.250|8,888|11.8 s|8.8 s|
|0.200|14,080|18.7 s|14.0 s|
|0.167|20,636|27.4 s|20.5 s|
|0.143|28,116|37.4 s|28.0 s|

30 s at 6 kbit/s is available now on the finest profile. 60 s needs less than 3.75 kbit/s there. The application uses [Opus](https://opus-codec.org/) at 6–16 kbit/s. Test identity and intelligibility separately. Have listeners who know the speaker identify them blindly among similar voices and transcribe unfamiliar Swedish phrases. Compare clean, noisy and elderly voices, using consented recordings on the device only.

* [Codec 2](https://github.com/drowe67/codec2) is an 8 kHz speech candidate. With FFmpeg libcodec2, a 60-second synthetic speech and silence fixture encoded and decoded locally at modes 3200, 2400 and 1300. File sizes including seven header bytes were 24,007, 18,007 and 10,507 bytes respectively. Mode 1300 pads frames to bytes. These fit successively coarser profiles starting with 0.143 mm. Check LGPL obligations for browser distribution. Vocoder speech may lose speaker identity. No recognition results yet.
* [Lyra](https://github.com/google/lyra) starts at 3.2 kbit/s and [EnCodec](https://github.com/facebookresearch/encodec) offers a 24 kHz model at 3 kbit/s. Both warrant listening tests. Check model redistribution and commercial rights separately from code licenses, benchmark mobile memory and decode time, and archive exact weights with a portable decoder before adopting either. Neither model is bundled. Use a new version for new codecs. Preserve frozen readers and fixtures.
* Increasing pitch density from 7 to 8 cells/mm at similar overhead would yield roughly 36.7 kB by area scaling, still short of 45 kB for 60 s at 6 kbit/s. Smaller dots also reduce blur tolerance. Prioritize a verified coarse profile before increasing density.

## Laser and mobile trials

1. Use a clean, flat scrap of the intended material. Use manufacturer settings for that material and confirm fill mode, focus and scale. Do not dither. Test both grain orientations and record parameters. Use the full 180 × 60 mm canvas. If software crops whitespace, the outside edges of the Grid markers span 177 × 57 mm. For QR preserve at least four clear modules on all sides. For the supplied VW2 and VW2N samples the black extents are respectively 125/133 and 113/121 of 75 mm.
2. Start with the 0.250 mm sample. Compare PNG and SVG at identical dimensions. Under diffuse illumination take repeated scans with Safari on a physical iPhone and Chrome on Android. Record model, distance, time to recover, valid tile count and whether the known audio plays. Repeat under side light, mild glare, shadow, oblique angle and after handling. Only progress to finer cells after reliable reads.
3. On sacrificial samples compare scratches, finish and wear. Verify payload integrity after each cycle. For a preservation product keep an unexposed control and repeat on a documented schedule. No accelerated test alone certifies 30 years.
4. The reader currently thresholds the full frame with Otsu, rectifies each field and merges independently checked fields across frames. For grain and specular reflections, compare local contrast normalization, glare rejection, sharp-frame selection and subpixel alignment before combining confidence values. Keep the existing CRC gate.
5. For decorative waveforms, place the waveform outside the protected panel with a clear band. A sample-dependent silhouette inside data areas would erase information. For a future decorative version test a separate carrier mask, repeated fiducials and a documented bit map. Retain the plain export for archival use.

## Privacy and preservation

No remote codec or account is required. The player URL fragment stays in the browser during HTTP navigation. Third-party scanners, clipboard services, synced history, browser extensions and operating-system backups can still copy links or images. Keep sensitive data off shared devices. GitHub serves the static application and can log ordinary requests. Save the source, static files and fixtures independently. Serve docs on localhost or another trusted HTTPS origin and import a saved photo to recover a QR even if the embedded site disappears.
