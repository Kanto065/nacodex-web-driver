# Hardware test plan

Run this on a real mouse before trusting a model as supported. Note the model, the model ID from the left panel,
the firmware version and the connection for each run.

## Before you start

- Quit the official NACODEX app, including the tray icon.
- Note your current settings (or take screenshots in the official app), so you can put them back.
- Open the browser's DevTools console to catch errors.

## 0. Automated

- `node protocol.test.mjs` prints `protocol ok`.

**Pass:** no assertion fails.

## 1. Connect over the USB cable

1. Click **Connect mouse** and pick the mouse.
2. Check the left panel: model name, "USB cable", firmware version, model ID.
3. Reload the page.

**Pass:** the right model is named (not "Unknown model"); the firmware isn't `0.0.0`; after the reload the app
reconnects without the browser list.

## 2. Read back

Compare with the official app's values:

- DPI stage count, every stage value, the stage in use.
- Every button's action.
- Polling rate, angle snapping, scroll direction, sleep timer, wake-up, lighting effect.

**Pass:** every value matches.

## 3. DPI

1. Change stage 2 to 1,250 DPI. Move the mouse.
2. Set the stage count to 3.
3. Press the DPI button on the mouse three times.
4. Click stage 1 in the app.

**Pass:** pointer speed changes; the DPI button now cycles 3 stages; the readout on the left follows each press;
clicking stage 1 switches the mouse to it.

## 4. Buttons

1. Set **Forward** to *Volume up*. Press it.
2. Set **Back** to *Key or shortcut…* and press Ctrl+C. Select text, press the button, paste somewhere.
3. On a 6-button model, set the DPI button to *Middle click*.
4. Try to set **Left button** to *Right click*: the app must ask first. Cancel.
5. **Reset all buttons.**

**Pass:** each action works; the left-click warning appears; reset restores the defaults.

## 5. Settings

- Polling rate 500 → check with a polling-rate tester website.
- Scroll direction *Reversed* → wheel scrolls the other way.
- Angle snapping on → slow diagonal lines straighten.
- Lighting (NJ08 family): each effect shows on the mouse; *Off* turns it off.
- *While moving: lights turn off* → lights go off while moving.

**Pass:** each setting changes the mouse's behaviour and survives unplugging and replugging.

## 6. Macros (cable)

1. New macro, record `Ctrl` `V` with real timing, play mode *a set number of times*, 3.
2. **Save macros to mouse**, assign to **Forward**, press it in a text field.
3. Change the mode to *Repeat while held*, save, hold the button.
4. Delete the macro.

**Pass:** pastes 3 times; repeats while held; after deleting, Forward is back to *Forward*.

## 7. 2.4G receiver

1. Connect through the receiver.
2. Check the battery shows (it also shows over the cable) and matches the official app.
3. Let the mouse sleep (set sleep to 1 min), wait, check the *asleep* notice appears; move the mouse, check it
   goes away.
4. Repeat steps 3 and 4 above over the receiver.

**Pass:** battery shown; the asleep notice follows the mouse; settings save while the mouse is awake.

## 8. Factory reset

**Settings → Restore factory settings.**

**Pass:** DPI, buttons, polling, sleep and lighting match the model's defaults (PROTOCOL.md, Model detection);
macros remain in the list.

## 9. Browser and layout

- Chrome, Edge and Opera on Windows; one of them on macOS or Linux.
- Window widths 1440, 1024, 768 and 390 px: nothing overlaps or runs off the screen.
- Keyboard only: Tab reaches every control, arrow keys switch tabs, focus rings show.
- Firefox: the connect screen explains that the browser isn't supported.

## Reporting a result

Open an issue with the model, model ID, firmware, connection, the step numbers that failed, and anything red in the
console.
