# VoiceWood 0.4 · VW2, VW2N and WG3

Integers are unsigned big endian. CRC is CRC-32/ISO-HDLC (reflected 0xedb88320, initial and final XOR 0xffffffff). Physical test vectors in docs/samples represent a synthetic one-second sweep.

## Audio container

Bytes 0–2 are 56 57 02 hex. Byte 3 is k in {6,8,12,16} kbit/s. Bytes 4–7 contain the original sample count S, mono at 16 kHz. Starting at byte 8 store ceil((S+104)/960) consecutive raw Opus CBR packets of 60 ms each, 7.5k bytes per packet. Encode VOIP speech with zero padding to fill the last packet including delay compensation. Decode sequentially with one decoder, discard the first 104 samples and retain S. Append four bytes of CRC over all preceding bytes. Validate sizes and CRC before playback. The reference reader limits S to 960000.

## QR

QR Model 2, ECC L, 4 modules quiet zone. ASCII byte segment starts with https://spladder87.github.io/VoiceWood/q/ and includes the # fragment marker. For VW2 append #VW2. and unpadded RFC 4648 Base64url of the audio container within that segment. For VW2N append #VW2N. then a separate QR numeric segment containing each successive 16-bit pair as five decimal digits with leading zeros. A final odd byte uses three digits. Only the fragment matters to decoding.

## Grid

180 × 60 mm, origin top left, x right, y down. Black means engraved. Center 21 registration targets at (3+29i, 3+27j) mm for i=0…6 and j=0…2. Each is a black 3 mm square with centered white 7/3 mm and black 1 mm squares. For tile index t=0…11 in row-major order place a 24 mm square of data starting at (5.5+29(t mod 6), 4.5+27 floor(t/6)) mm. Map the four surrounding marker centers to the corners of a 29 × 27 mm rectangle by projective transform and sample cell centers. Try orientations and pitches until both header and checksum validate.

|Cells/mm|Cells per side|Payload bytes per tile B|Total encoded bytes per tile T|Maximum audio container|
|---|---|---|---|---|
|4|96|808|1152|8888|
|5|120|1280|1800|14080|
|6|144|1876|2592|20636|
|7|168|2556|3528|28116|

Split the audio container into 11 consecutive B-byte blocks padded with zeros. Tile 11 is the bytewise XOR of tiles 0…10. Each uncoded tile is D=B+12 bytes:

* 0…2 hex 57 47 03, 3 tile index.
* 4…7 CRC of complete unpadded audio container including its own CRC, 8…9 unpadded container byte length.
* 10…B+9 block bytes. Final two bytes are the low 16 bits of the CRC of all preceding tile bytes.

Set N=ceil(T/255). For each i=0…N−1, take uncoded bytes at indices i+jN for j starting at zero while index < D. Append systematic shortened Reed–Solomon parity until the word contains ceil((T−i)/N) symbols. GF(256), primitive polynomial 0x11d, generator roots 2^0 through 2^(parity count−1), highest coefficient first. Place symbols back at indices i+jN. Write bits most significant first, row-major, XOR each with (column+row) mod 2 using zero-based coordinates. Engrave ones.

Reverse the steps to read. Combine only matching CRC, length and pitch. With exactly one missing data tile XOR all other blocks including parity to reconstruct it. Concatenate data blocks, truncate, check container CRC against tile ID, then validate the audio container. CRC detects accidental errors and provides no authentication or secrecy.

Future incompatible changes require new version identifiers. Preserve the current samples, decoder source and bundled static application alongside archival copies.
