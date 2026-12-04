# NACODEX NJ / M series protocol (reverse-engineered)

The official "NACODEX" driver is an Electron app. Its window loads a static Next.js export from
`resources/app.asar` (`web/index.html`, `web/detail.html`) and talks to the mouse through **WebHID**, the same API
this app uses. `main.js` only grants device permission (`setDevicePermissionHandler(() => true)`) and runs the
tray icon; all protocol code is in the page's JavaScript.

## Sources

| Installer | App version | Notes |
|---|---|---|
| `NACODEX_NJ08 MC … (989360&989377).exe` (installed as `NACODEX 2.0`) | 2.0.1 | 6 models, `setLightMode` command, 5 keys written on NJ08 |
| NJ07 Ultra, NJ08 Ultra, NJ08 V2, NJ11, NJ11 MC (V2.0.3 zips) | 2.0.1 build B | adds Ultra, NJ09, NJ11 tables and model ID detection |
| NJ09 (V2.0.4 zip) | 2.0.1 build C | same tables as B |
| NJ07 V2, NJ08P SE, NJ08P V2 SE, NJ11 ULTRA (V2.0.3 zips) | **2.0.8** | newest: M9/M10/M11, NJ08P, new version command, light mode inside the config block. **Reference for this app.** |

All installers are Inno Setup 6.7. `app.asar` was carved from each without running it: the installer holds one
`zlb\x1a` chunk, LZMA1-compressed (5-byte props); the decompressed stream contains the asar, found by its
`{"files":{` header. The protocol code lives in chunk `813-*.js` (2.0.1) or `515-*.js` (2.0.8); model data in
`mouse_info_*.json` modules; the settings page in `app/detail/page-*.js`.

## USB

| | Vendor ID | Notes |
|---|---|---|
| USB cable | `0xA8A4` (43172) | `0xA8A7` for product `0x2216` |
| 2.4G receiver | `0xA8A5` (43173) | `0xA8A9` for product `0x2216` |

Product IDs the official driver asks for: `0x2177` (8567), `0x2178` (8568), `0x2167` (8551), `0x2168` (8552),
`0x2157` (8535), `0x2158` (8536), `0x2255` (8789), `0x2216` (8726). Many models share `0x2255`.

Configuration collection: usage page **`0xFF01`**, usage **`0x10`**. The driver requests the device with those
filters and keeps only interfaces that also expose a vendor collection.

When both the cable and the receiver are present, the driver sorts by vendor ID and uses the cable first.

## Framing

```
output report  id 0xF0, 63 data bytes:  F0 <cmd> <args…>  (zero padded to 64 with the id)
input report   63 data bytes:            <echo> …
```

`hid_write` sends `sendReport(packet[0], packet[1..63])`. A command waits for the next input report; the driver
gives up after **500 ms** and resolves with an empty reply. Commands are queued and sent one at a time.

Reply byte 0 echoes the command byte (`0x0E` for a config read, `0x08` for keys, `0x52` for the model ID, and so
on). This app matches replies on that byte so a pushed report (below) is never taken for a reply.

## Commands

| Command | Bytes | Reply | Notes |
|---|---|---|---|
| Model ID | `F0 52 01 00 1A` | `52 … [8..31]` ASCII | 2.0.8. Older builds send `F0 52 A5 0B 1A` and read `F0 52 … [8..21]`. Empty (`[8] = 0`) on old firmware. |
| Firmware version | `F0 04` | `04 …` ASCII, last `x.y.z` | 2.0.8 |
| Firmware version (old) | `F0 03` | ASCII digits at `[22] [23] [24]` | 2.0.1; shown as `d.d.d` |
| Link status | `F0 ED 01` | `[7]` = `2` when the mouse is online | receiver only: anything else means the mouse is asleep or off |
| Battery | `F0 30 A5 0B 2E 01 01 01 00 00` | `30 … [7]` level %, `[8]` charging flag | |
| Read config | `F0 0E A5 0B 2E 01 01 01 00 00` | `0E …` config block (below) | |
| Write config | `F0 0F AE 0A 2F 01 01 01 00 <light> …` | | layout below |
| Read keys | `F0 08 A5 0B 2C 00 00 00 00 00` | `08 …` 6 slots from `[7]` | |
| Write keys | `F0 09 A5 22 2C 00 00 00 …` | | 8 slots × 4 bytes from `[8]` |
| Set light (old) | `F0 21 00 00 03 00 00 00 00 00 <mode>` | | 2.0.1 only; 2.0.8 writes the mode inside the config block instead |
| Write macro page | `F0 0D 00 <sum> <len> <addrLo> <addrHi> 00 <data…>` | | ≤ 56 data bytes |
| Commit macros | `F0 10 A5 22 00 00 00 05` | | after the last page |
| Read macro memory | `06 0C <len> <addrLo> <addrHi>` | data from `[8]` | not used here |
| Clear macro memory | `06 0F 04` | | not used here |

## Pushed reports

The mouse sends these on its own:

| Byte 0 | Meaning |
|---|---|
| `0xFA` | DPI stage or polling rate changed on the mouse: `[8]` = stage + 1 (`0xD0` = ignore), `[9]` = rate index + 1 |
| `0x30` | battery: `[7]` level, `[8]` charging |
| `0xED` | receiver link: `[8]` mouse status (`2` = online) |
| `0x13 0xE2` | pairing ("match") event |

## Config block

The read reply and the write packet hold the same fields; **the write layout is the read layout shifted one byte
to the right**.

| Read offset | Write offset | Field | Values |
|---|---|---|---|
| 8 | 9 | `light_mode` | 0 Wave, 1 Neon, 2 Touring flash, 3 Yo-yo ball, 4 One-way flash, 5 Circular breathing, 6 Off. Written here by 2.0.8; 2.0.1 wrote 0 here and used `F0 21`. |
| 9 | 10 | `report_rate` + 1 | 0 = 125, 1 = 250, 2 = 500, 3 = 1000 Hz |
| 10 | 11 | `dpi_count` | 1–6 stages |
| 11 | 12 | `dpi_index` + 1 | stage in use |
| 12–23 | 13–24 | `dpi1…dpi6` | little-endian u16 each |
| 47 | 48 | `scroll_flag` | 0 normal, 1 reversed |
| 48 | 49 | `lod_value` | lift-off distance? default 1. Not shown by the official app. |
| 49 | 50 | `sensor_flag` | bit 0 = angle snapping ("line correction") |
| 50 | 51 | `key_respond` | debounce? default 8. Not shown by the official app. |
| 51 | 52 | `sleep_light` | sleep timer in minutes, 0 = never (slider 0–100) |
| 52 | 53 | `highspeed_mode` | default 0. Not shown by the official app. |
| 53 | 54 | `wakeup_flag << 4 \| move_light_flag` | wake: 0 click, 1 move or click. Move light: 0 lights stay on, 1 turn off while moving. |

If read bytes 13–15 are all `0x00` or all `0xFF`, the block is blank and the driver uses the model's defaults.

The official driver decodes `move_light_flag` as `[53] >> 4`, the same nibble as the wake flag, although it writes
it to the low nibble. This app reads the low nibble.

## Key slots

Each slot is 4 bytes, `type code1 code2 code3`. Write offset `8 + 4·i`, read offset `7 + 4·i`.

| Slot | Default | |
|---|---|---|
| 0 | `20 01 00 00` left click | |
| 1 | `20 02 00 00` right click | |
| 2 | `20 04 00 00` middle click | |
| 3 | `20 08 00 00` back | |
| 4 | `20 10 00 00` forward | |
| 5 | `21 55 00 00` DPI cycle | remappable on 6-button models |
| 6 | `21 38 01 00` scroll up | always written as is |
| 7 | `21 38 FF 00` scroll down | always written as is |

2.0.1 wrote only 5 user slots on the NJ08 family (slot 5 kept its default); 2.0.8 writes all 6. A read slot of
type `0x00` or `0xFF` means "default".

### Action types

| type | Meaning | code1 | code2 | code3 |
|---|---|---|---|---|
| `0x20` (32) | mouse button | bits: 1 left, 2 right, 4 middle, 8 back, 16 forward; 0 = disabled | | |
| `0x21` (33) | special | `0x38` scroll (code2 `01` up / `FF` down), `0x55` DPI cycle, `0x61` fire key | | |
| `0x10` (16) | keyboard | modifier bits: 1 Ctrl, 2 Shift, 4 Alt, 8 Win (16–128 the right-hand ones) | HID usage | |
| `0x30` (48) | consumer (media) | usage low byte | usage high byte | |
| `0x70` (112) | macro | macro index | repeat count (play mode 0) | play mode |

Consumer usages used by the driver: play/pause `CD`, next `B5`, previous `B6`, stop `B7`, mute `E2`, volume up
`E9`, volume down `EA`, media player `0183`, brightness up `6F`, down `70`, browser home `0223`, back `0224`,
forward `0225`, stop `0226`, refresh `0227`, search `0221`, favourites `022A`, calculator `0192`,
my computer `0194`, mail `018A`.

## Macros

Macro memory is 2,048 bytes per slot (the driver uses slot 0):

```
0x00  32 × u16 LE   offset of macro i, or 0x0040 when empty
0x40  00 00 80 00   separator
0x44  events…       4 bytes each
```

Each event: `delayLo delayHi flags code`.

- `delay` (ms, u16 LE): the wait **after** this event. A recorded delay is added to the event before it; the
  driver writes 2 ms when there is none.
- `flags`: bits 0–1 kind (1 modifier, 2 key, 3 mouse button), bit 6 = press (0 = release), bit 7 = last event of
  this macro.
- `code`: HID usage for a key; for a modifier (`0xE0`–`0xE7`) the bit `1 << (usage & 15)`; for a mouse button the
  button bit (1 left, 2 right, 4 middle, 8 back, 16 forward).

The block is sent in pages of up to 56 bytes: `F0 0D 00 <sum> <len> <addrLo> <addrHi> 00 <data>`, where `addr` is
`2048·slot + 56·page` and `sum` is the low byte of the sum of `len, addrLo, addrHi, 0, data…`. Then
`F0 10 A5 22 00 00 00 05` commits.

A button plays a macro with key type `0x70`: `code1` = index, `code2` = repeat count, `code3` = play mode
(0 a set number of times, 2 while held, 3 until another button, 4 until pressed again). Mode 4 is offered only on
firmware 2.0.0 or newer.

## Model detection (2.0.8)

1. Ask for the model ID (`F0 52`).
2. Look it up in the ID table (README, Supported models). Each ID names a model and its config file.
3. No ID: map legacy product IDs (`0x2157` NJ07, `0x2158` NJ08, `0x2167` NJ07 MC, `0x2168` NJ08 MC, `0x2177`
   NJ07 MC PRO, `0x2178` NJ08 MC PRO).
4. Otherwise the first model with that product ID.

Config files (`mouse_info_*.json`) hold the button layout, the DPI range (`dpiConfig.min/max`), the six default
stage values and colours, the polling rates and the factory profile. Several models share one file:

| File | Models | Buttons | DPI |
|---|---|---|---|
| `nj07` | NJ07 | 6 | 50–12,800 |
| `nj07mc` | NJ07 MC | 6 | 50–24,000 |
| `nj07mcpro` | NJ07 MC PRO, NJ07 V2 | 5 | 50–24,000 |
| `nj07ultra` | NJ07 Ultra | 5 | 50–42,000 |
| `nj08` | NJ08, NJ08P SE, NJ08P V2 SE | 5 | 50–12,800 |
| `nj08mc` | NJ08 MC | 5 | 50–24,000 |
| `nj08mcpro` | NJ08 MC PRO, NJ08 V2 | 5 | 50–24,000 |
| `nj08ultra` | NJ08 Ultra | 5 | 50–42,000 |
| `nj09` | NJ09 | 6 | 800–8,000 |
| `nj11` | NJ11, M9 | 5 | 50–12,800 |
| `nj11mc` | NJ11 MC, M9 MC, M10 MC, M11 | 5 | 50–24,000 |
| `nj11ultar` | NJ11 Ultra | 5 | 50–42,000 |

Factory profile (all but NJ09): 1000 Hz, 6 stages 400 / 800 / 1200 / 1600 / 2400 / 3200 with stage 2 in use,
sleep 5 min, wake on move or click, angle snapping off, lighting Wave. NJ09: 250 Hz, 800 / 1600 / 2400 / 3200 /
4000 / 8000 with stage 3 in use, sleep 20 min.

Stage LED colours: red, green, blue, cyan, yellow, purple.

The settings page shows lighting only for NJ08, NJ08 MC, NJ08 MC PRO, NJ08 V2, NJ08P SE and NJ08P V2 SE.

## Not yet decoded / open questions

- `lod_value`, `key_respond`, `highspeed_mode`: names suggest lift-off distance, debounce and a high-speed mode;
  no UI in the official app, so values are kept as read.
- Every config file lists polling rates 125 / 500 / 1000, while the settings page offers 125 / 250 / 500 / 1000.
  This app follows the settings page.
- The firmware upgrade path (`usbNotConnected` text: "Mouse firmware upgrade requires USB connection") isn't
  ported.
- The fire key (`21 61`) exists in the key table but not in the 2.0.8 UI.
