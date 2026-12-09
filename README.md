# JavaScript NES Emulator

A Nintendo Entertainment System (NES) emulator written in JavaScript.

This project provides a browser-based NES emulation environment, implemented using JavaScript and HTML.

## Features

- NES emulation in JavaScript.
- Browser-based user interface.
- CPU and PPU emulation.
- Memory mapping and cartridge support.
- Keyboard controls.
- Audio support.
- Touch input support.

## Project Structure

```text
.
├── index.html
├── source/
│   ├── cpu.js
│   ├── nes.js
│   ├── rom.js
│   ├── ppu.js
│   ├── papu.js
│   ├── mappers.js
│   ├── keyboard.js
│   ├── touch.js
│   ├── ui.js
│   └── utils.js
├── lib/
└── roms/
```

## Running

1. Clone or download this repository.
2. Open `index.html` in a web browser.
3. Load a compatible NES ROM.
4. Use the keyboard controls to play.

Depending on browser security restrictions, running the project through a local HTTP server may be required.

## Technologies

- JavaScript
- HTML
- Browser APIs

## License

See the [LICENSE](LICENSE) file for licensing terms.

ROM files included in the repository may have separate licensing terms. Refer to the documentation accompanying each ROM.

## Author

Sławomir Łaptos
