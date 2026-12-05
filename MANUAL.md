# User manual

NACODEX Mouse Web Driver sets up a NACODEX mouse from a web page: how fast the pointer moves (DPI), what each button does,
how often the mouse reports (polling rate), when it sleeps, its lighting, and macros. Every change is stored in
the mouse, so it keeps working on any computer, with or without this page.

## What you need

- A NACODEX NJ or M series mouse (list in the [README](README.md#supported-models)).
- **Chrome, Edge or Opera** on Windows, macOS, Linux or ChromeOS. Firefox and Safari can't talk to USB devices,
  and phones can't either.
- The USB cable or the 2.4G receiver that came with the mouse. Bluetooth won't work for setup.
- The official NACODEX app closed, including its tray icon. Two programs can't talk to the mouse at once.

## Connect your mouse

### With the USB cable (recommended)

1. Plug the mouse into the computer with its cable.
2. Open the app and click **Connect mouse**.
3. The browser shows a list. Pick the NACODEX entry and click **Connect**.

The left panel now shows your model, "USB cable", the firmware version and the DPI in use.

### With the 2.4G receiver

Same steps, with the receiver plugged in and the mouse switched to 2.4G. The panel also shows the battery.

If the panel says **The mouse is asleep**, move it or click once. The receiver is connected but can't pass
changes to a sleeping mouse.

### Next time

The browser remembers that you allowed the mouse. Open the page and it connects on its own; no list, no click.

## Everyday tasks

### Change the DPI

1. Open the **DPI** tab.
2. Pick how many stages the DPI button should cycle through (1 to 6).
3. Drag a stage's slider or type a number. Values snap to steps of 50 inside your model's range.
4. Click a stage's name to switch to it now.
5. **Reset DPI** puts the stages back to how the mouse shipped (it asks first).

The big number on the left follows the mouse: press the DPI button on the mouse and it changes too. The coloured
dot is the colour the mouse's DPI light shows for that stage.

### Change what a button does

1. Open the **Buttons** tab, or click a button on the mouse drawing.
2. Pick a new action from the list:
   - **Mouse:** clicks, back, forward, scroll, or *Disabled*.
   - **DPI:** DPI cycle, DPI up, DPI down.
   - **Media:** play/pause, tracks, volume, mute.
   - **System:** screen brightness, browser keys, calculator, mail.
   - **Editing, Navigation, Windows, Apps:** ready-made shortcuts, for example *Copy (Ctrl + C)*,
     *Show desktop (Win + D)* or *Switch apps (Alt + Tab)*.
   - **Keyboard → Key or shortcut…:** then press the key or combination, for example Ctrl+Shift+T. Esc cancels.
   - **Macros:** any macro you made (see below).

It's saved straight away. If a change would leave no button doing a left click, the app asks first. **Reset all
buttons** puts every button back to what it did out of the box.

### Polling rate and scroll direction

On the **Settings** tab, each setting has its own card:

- **Polling rate:** how many times a second the mouse reports. 1000 Hz is smoothest; lower rates save battery.
  You can only choose it on the 2.4G receiver; on the USB cable it is always 1000 Hz.
- **Scroll direction:** *Reversed* swaps wheel up and wheel down.

### Sleep and wake-up

On the **Settings** tab. These only matter on the 2.4G receiver.

- **Sleep after:** drag the slider to any time from 1 to 100 minutes, or click 1, 5, 10, 30 or 100 under it.
  *Never* keeps the mouse awake (the battery runs down faster); click it again, or move the slider, to turn the timer back on.
- **Wake up by:** *Moving or clicking*, or *Clicking only*.

### Lighting

On the **Settings** tab, under *Light effect*, on models with lights (NJ08 family). Pick an effect, or *Off*. The
mouse drawing shows roughly how it looks at the back of the mouse; it can't follow the real light colour by colour.

### Make a macro (one button plays many keys)

1. Open the **Macros** tab and click **New macro**.
2. Give it a name.
3. Click **Record keys**, type the sequence, then click **Stop recording**. The gaps between keys become delays.
4. Change any delay in the table, remove steps, or add a mouse click from *Add a mouse click…*.
5. Choose **When pressed**:
   - *Play a set number of times* (1 to 255)
   - *Repeat while held*
   - *Repeat until another button* is pressed
   - *Repeat until pressed again* (firmware 2.0 or newer)
6. Click **Save macros to mouse**.
7. On the **Buttons** tab, pick the macro for a button.

All macros share 2,048 bytes; the meter shows how much is used (each step takes 4 bytes). The mouse holds up to
32 macros.

Macro names and steps are kept in this browser so you can edit them later. On another computer the macros still
play, but to edit them there, make them again.

### Back to factory settings

**Settings → Restore factory settings** puts DPI, buttons, polling rate, sleep and lighting back to your
model's defaults. Macros stay.

## Good to know

- Changes save as you make them. The header shows *Saving…* and then *Saved to mouse*.
- The page never sends anything over the internet. It talks to the mouse and nothing else.
- Unplugging the mouse returns you to the connect screen; plug it back in and it reconnects.
- If the app says **Unknown model**, your mouse reported a model ID the app doesn't know yet. It uses safe limits
  (5 buttons, up to 12,800 DPI, no lighting). Please report the ID shown in the left panel.

## Troubleshooting

| Problem | Try this |
|---|---|
| **Connect mouse** is greyed out | The browser has no WebHID. Use Chrome, Edge or Opera on a computer. |
| The mouse isn't in the browser's list | Replug the cable or receiver. Check that the mouse is on and set to 2.4G when using the receiver. |
| "Couldn't open the mouse" | Quit the NACODEX app, including from the tray, then try again. |
| Changes don't stick on 2.4G | The mouse was asleep. Move it, wait for the notice to go, and change the setting again. |
| The page works on Windows but not Linux | Add the udev rule from the README, then replug. |
| The page is blank when opened from a file | Serve it over `http://localhost` or HTTPS (README, Development). |

## Frequently asked questions

**Do I still need the official app?** No. Everything it sets, this sets. Keep it only for firmware updates.

**Will this break my mouse?** It sends the same packets as the official driver. If a setting goes wrong, restore
factory settings.

**Does it work on a Mac?** Yes, in Chrome, Edge or Opera.

**Can I use it on my phone?** No. Mobile browsers don't offer WebHID.
