# JSNES2 — JavaScript NES Emulator

A browser-based Nintendo Entertainment System (NES) emulator written in JavaScript.

This repository accompanies a LinkedIn article and provides the source code and a runnable version of the emulator discussed there.

**Live demo:** https://laptos-husariagroup.github.io/javascript-nes-emulator/

## What it includes

- JavaScript implementation of the main NES emulation components: CPU, PPU, audio processing and memory mappers.
- HTML5 Canvas-based display.
- Keyboard input, with touch-related handling for supported devices.
- Basic emulator controls: pause/resume, reset, sound toggle and display zoom.
- A bundled ROM configured to load when the page starts.

The emulator is based on [JSNES by Ben Firshman](https://github.com/bfirsh/jsnes). The source files identify the JSNES2 work as Copyright (C) 2014 Sławomir Łaptos. See the notices in the source files for attribution and licensing details.

## Run locally

The page loads the ROM through an HTTP request, so opening `index.html` directly as a `file://` URL may not work in every browser. Run the repository through a local HTTP server instead.

For example, with Python installed:

```bash
python -m http.server 8000
```

Then open:

```text
http://localhost:8000/
```

The default ROM is configured in `index.html` as `roms/rom.nes`.

## Keyboard controls

| NES button | Player 1 key | Player 2 key |
|---|---|---|
| Up | Arrow Up | Numpad 8 |
| Down | Arrow Down | Numpad 2 |
| Left | Arrow Left | Numpad 4 |
| Right | Arrow Right | Numpad 6 |
| A | X | Numpad 7 |
| B | Z or Y | Numpad 9 |
| Start | Enter | Numpad 1 |
| Select | Ctrl | Numpad 3 |

## Repository layout

```text
.
├── index.html
├── img/                 # Emulator control icons
├── lib/                 # Supporting browser libraries
├── roms/                # Bundled ROM files and accompanying documentation
└── source/
    ├── cpu.js
    ├── nes.js
    ├── rom.js
    ├── ppu.js
    ├── papu.js
    ├── mappers.js
    ├── keyboard.js
    ├── touch.js
    ├── ui.js
    └── utils.js
```

## Notes on ROMs and licensing

The emulator source is distributed under the GNU General Public License, version 3 or (at your option) any later version; see [LICENSE](LICENSE) and the notices in individual source files.

ROMs and bundled third-party libraries may be subject to separate copyright and license terms. Their accompanying documentation and license notices take precedence for those files. In particular, see the documentation under `roms/` before redistributing ROM files.

## Author

Sławomir Łaptos
