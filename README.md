# NACODEX Mouse Web Driver

A browser-based configuration app for **NACODEX NJ and M series mice** (NJ07, NJ08, NJ09, NJ11, M9, M10, M11 and
their MC, PRO, V2, SE and Ultra versions). It does what the official Windows "NACODEX" driver does, in Chrome,
Edge or Opera on Windows, macOS, Linux and ChromeOS. There's nothing to install.

**New here?** Read the [user manual](MANUAL.md).

> Unofficial and not affiliated with NACODEX. The protocol was reverse-engineered from the official driver
> (see [PROTOCOL.md](PROTOCOL.md)). Settings are written to the mouse's memory, the same bytes the official
> driver writes.

---

## Quick start

1. Plug in the USB cable or the 2.4G receiver. Quit the official NACODEX app (also from the tray), because only one
   program can talk to the mouse at a time.
2. Open the app and click **Connect mouse**. Pick your mouse in the browser's list.
3. The app reads the model ID from the mouse, loads that model's limits and defaults, and shows the settings that
   are on the mouse now.
4. Change what you like. Every change is saved to the mouse as you make it; the header says **Saved to mouse**.

Next time, the app reconnects on its own as soon as the page opens. Clicking **Disconnect** stops that: the browser
forgets the mouse, and you pick it again with **Connect mouse** next time.

---

## Features

### Model detection
- Reads the model ID string from the mouse (command `F0 52`) and matches it against the official driver's
  table, so models that share a USB product ID (`0x2255`) still get the right button count, DPI range and
  factory settings.
- Older firmware that sends no ID is matched by its USB product ID.
- An unknown ID falls back to the most cautious limits (5 buttons, 50–12,800 DPI, no lighting) and says so.

### DPI
- 1 to 6 stages; the DPI button on the mouse steps through them.
- Per-stage value with a slider and a number field, in steps of 50, inside the model's range
  (50–12,800, 50–24,000, 50–42,000, or 800–8,000 on the NJ09).
- Click a stage to make it the one in use now.
- Live readout: press the DPI button on the mouse and the app follows, with the stage's LED colour.

### Buttons
- Remap 5 buttons, or 6 on the NJ07, NJ07 MC and NJ09 (which have a remappable DPI button).
- Mouse actions (left, right, middle, back, forward, scroll up/down, disabled), DPI cycle, DPI up and DPI down,
  media keys, browser and system keys.
- Ready-made shortcuts, as in the official app's *Instruction* tab: editing (copy, paste, undo, save, zoom…),
  back/forward, Windows shortcuts (show desktop, lock screen, File Explorer…) and app switching (Alt+Tab, Task Manager…).
- **Any key or shortcut:** choose *Key or shortcut…* and press it (for example Ctrl+Shift+T).
- **Macros** from the Macros tab.
- Click a button on the mouse drawing to jump to its row.
- The drawing is the connected model's own shape, traced from the official driver's renders: NJ08 (NJ08, NJ08 MC, NJ08 V2,
  NJ08P SE), NJ08 MC PRO, NJ07 MC PRO, and NJ07 for every other model, as the official app does. Black or white shell.
- A confirmation before a change that would leave no button doing a left click.

### Settings
- One card per setting, each saying what it does, with every option named.
- Polling rate 125, 250, 500 or 1000 Hz on the 2.4G receiver; the USB cable always runs at 1000 Hz, so there the
  choice is hidden, as in the official app.
- Scroll direction standard or reversed.
- Sleep after any time from 1 to 100 minutes, or never (2.4G and Bluetooth): a slider with quick picks for 1, 5, 10, 30 and 100.
- Wake up by moving or clicking, or by clicking only.
- **Lighting** on the models whose official app has it (NJ08, NJ08 MC, NJ08 MC PRO, NJ08 V2, NJ08P SE,
  NJ08P V2 SE): Wave, Neon, Touring flash, Yo-yo ball, One-way flash, Circular breathing, Off. The mouse drawing previews the effect at the back,
  where the light strip is; the mouse can't report its light, so the preview is an imitation, not a live mirror.
- Restore factory settings (the model's own defaults; macros stay).

### Macros
- Record from the keyboard with real timing, add mouse clicks, edit each delay (1–65,535 ms), remove steps.
- Four play modes: a set number of times (1–255), repeat while held, repeat until another button is pressed,
  repeat until pressed again (firmware 2.0 or newer).
- Up to 32 macros in 2,048 bytes of macro memory, with a capacity meter.
- Macros are kept in this browser for editing and written to the mouse with **Save macros to mouse**.

### Device panel
- Model, connection (USB cable or 2.4G receiver), firmware version, model ID.
- Battery level and charging state, over the cable and the receiver; the bar turns red at 15 %.
- A notice when the receiver is connected but the mouse is asleep, which explains a change that didn't save.

---

## Supported models

From the official driver 2.0.8. **Lighting** means the official app shows lighting settings for it.

| Model | Model ID reported by the mouse | USB product ID | Buttons | DPI | Lighting |
|---|---|---|---|---|---|
| NJ07 | `20251225102600-NJ07-S203`, `20260414201800-NJ07-S203` | `0x2157` | 6 | 50–12,800 | |
| NJ07 MC | `20251225102600-NJ07-3311` | `0x2167` | 6 | 50–24,000 | |
| NJ07 MC PRO | `20260112173700-ARJ2-3311` | `0x2177` | 5 | 50–24,000 | |
| NJ07 V2 | `20260519181800-ARJ2-3311` | `0x2255` | 5 | 50–24,000 | |
| NJ07 Ultra | `20260509113206-ARJ7-3950` | `0x2255` | 5 | 50–42,000 | |
| NJ08 | `20251225190900-NJ08-S203` | `0x2158` | 5 | 50–12,800 | ✅ |
| NJ08 MC | `20251225102600-NJ08-3311` | `0x2168` | 5 | 50–24,000 | ✅ |
| NJ08 MC PRO | `20260112173700-ARJ3-3311` | `0x2178` | 5 | 50–24,000 | ✅ |
| NJ08 V2 | `20260519103100-ARJ3-3311` | `0x2255` | 5 | 50–24,000 | ✅ |
| NJ08 Ultra | `20260422100932-ARJ8-3950` | `0x2255` | 5 | 50–42,000 | |
| NJ08P SE | `20260805000000-NJ08-S203`, `20260722000000-NJ08-S203` | not listed | 5 | 50–12,800 | ✅ |
| NJ08P V2 SE | `2026080500-NJ08OLED-S203`, `2026072200-NJ08OLED-S203` | not listed | 5 | 50–12,800 | ✅ |
| NJ09 | `20260303100500-HS35-S202` | `0x2255` | 6 | 800–8,000 | |
| NJ11 | `20260319162100-349-S203` | `0x2255` | 5 | 50–12,800 | |
| NJ11 MC | `20260319162100-349-3311` | `0x2255` | 5 | 50–24,000 | |
| NJ11 Ultra | `202607061450000-349-3950` | not listed | 5 | 50–42,000 | |
| M9 | `20260525154800-M9-S203` | `0x2255` | 5 | 50–12,800 | |
| M9 MC | `20260525135000-M9-3311` | `0x2255` | 5 | 50–24,000 | |
| M10 MC | `20260602154700-M10-3311` | `0x2255` | 5 | 50–24,000 | |
| M11 | `20260529140800-M11-3311` | `0x2255` | 5 | 50–24,000 | |

"Not listed" models carry no product ID in the official table; the app asks the browser for every NACODEX
product ID (`0x2157 0x2158 0x2167 0x2168 0x2177 0x2178 0x2255 0x2216`), so they still show up and are named by
their model ID.

**Tested on hardware:** NJ08 MC over the USB cable (model ID, firmware 3.1.6, DPI stages, polling rate and battery
read back; nothing written yet). Every other model is supported from the official driver's code and data and still waits for a real
mouse. Reports are welcome; see [TESTING.md](TESTING.md).

## Connection support

| Feature | USB cable | 2.4G receiver |
|---|---|---|
| Model detection, firmware version | ✅ | ✅ |
| DPI, scroll direction | ✅ | ✅ (the mouse must be awake) |
| Polling rate | fixed at 1000 Hz | ✅ (the mouse must be awake) |
| Buttons and macros | ✅ | ✅ (the mouse must be awake) |
| Sleep timer, wake-up | ✅ (applies on wireless) | ✅ |
| Lighting | ✅ | ✅ |
| Battery level | ✅ | ✅ |
| Mouse asleep notice | – | ✅ |

Bluetooth isn't supported: the official driver only configures over the cable and the receiver.

## What's stored where

| On the mouse (survives closing the tab, unplugging, other computers) | In this browser only |
|---|---|
| DPI stages, active stage, buttons, polling rate, scroll direction, sleep, wake-up, lighting, macros | Macro names and editable steps |

## Not supported

- **Firmware updates:** too risky from a browser; use the official driver.
- **Reading macros back from the mouse:** the mouse stores only the compiled bytes, with no names. Macros are edited
  from the copy in this browser.
- **Fire key / rapid click:** in the official key table; to do.
- **Profiles:** the official app's profiles are only a list in its own storage; the mouse holds one setup.
- **Lift-off distance, debounce, "high speed mode":** fields in the config block with unconfirmed meanings;
  the app keeps whatever value the mouse has.

---

## Development

No build step. Plain ES modules, served as static files.

```bash
npx serve .              # or: python -m http.server 8000
node protocol.test.mjs   # packet layouts and model table, against the official driver's code
```

WebHID needs a secure context: `localhost` or HTTPS. Opening `index.html` from disk doesn't work, because
browsers don't load ES modules from `file://`.

**Deploy:** upload the folder to any static HTTPS host (GitHub Pages, Netlify, Vercel, Cloudflare Pages). There is
no backend.

### Linux permissions

```bash
for v in a8a4 a8a5 a8a7 a8a9; do
  echo "KERNEL==\"hidraw*\", ATTRS{idVendor}==\"$v\", MODE=\"0660\", TAG+=\"uaccess\""
done | sudo tee /etc/udev/rules.d/70-nacodex.rules
sudo udevadm control --reload-rules && sudo udevadm trigger
```

`a8a4` is the cable and `a8a5` the receiver (`a8a7` / `a8a9` for product `0x2216`). Replug the mouse or receiver
afterwards.

### Project layout

```
index.html          markup and styles
assets/motion/      hover, press, tab and entrance motion (from taste-skill, MIT)
assets/icons/       browser logos (gilbarbara/logos, CC0; credits in icons-credits.json)
app.js              UI: connection, tabs, DPI, buttons, settings, macro recorder
protocol.js         HID packets: encode/decode, the Mouse class (send queue, replies, pushed reports)
models.js           model table: model IDs, USB IDs, buttons, DPI range, lighting, factory settings
protocol.test.mjs   self-check for protocol.js and models.js (no dependencies)
```

## Testing

- `node protocol.test.mjs` checks every packet layout and the model table.
- [TESTING.md](TESTING.md) is the hands-on test plan for a real mouse, with pass criteria.

## How it was made

The official driver is an Electron app (`resources/app.asar`) whose window is a Next.js page that already talks
to the mouse over WebHID. The installers are Inno Setup 6.7 packages; `app.asar` was carved out of each by
LZMA-decompressing the installer's data chunk, without running it. Three builds were compared: 2.0.1 (the
installed NJ08 MC driver), 2.0.1 with the NJ09 / Ultra / NJ11 tables, and 2.0.8 (the newest, used as the
reference). The protocol module, model table and key tables were then rewritten from scratch for this app.
Details in [PROTOCOL.md](PROTOCOL.md).

## Credits

- Motion layer: [taste-skill](https://github.com/Leonxlnx/taste-skill) (MIT).
- Browser logos: [gilbarbara/logos](https://github.com/gilbarbara/logos) (CC0). Product names and logos are trademarks of their owners.

## Safety notes

- The app writes the same packets, in the same order, as the official driver, and keeps config bytes it
  doesn't edit (read-modify-write of the 64-byte config block).
- Inferred details are labelled in the code and in PROTOCOL.md.
- If something goes wrong: **Settings → Restore factory settings**, or reset with the official driver.

## License

[Apache License 2.0](LICENSE). Copyright 2026 Kanto065.

NACODEX is a trademark of its owner. This project is unofficial and not affiliated with NACODEX.
