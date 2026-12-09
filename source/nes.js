/*
JSNES2, based on Ben Firshman' JSNES
Copyright (C) 2014 Sławomir Łaptos

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU General Public License as published by
the Free Software Foundation, either version 3 of the License, or
(at your option) any later version.

This program is distributed in the hope that it will be useful,
but WITHOUT ANY WARRANTY; without even the implied warranty of
MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
GNU General Public License for more details.

You should have received a copy of the GNU General Public License
along with this program.  If not, see <http://www.gnu.org/licenses/>.
*/

var JSNES2 = function(opts) {
    this.opts = {
        ui: JSNES2.DummyUI,
        swfPath: 'lib/',

        framefreq: new Array(50, 60),
        preferredFrameRate: 60,
        fpsInterval: 500, // Time between updating FPS in ms
        showDisplay: true,

        emulateSound: false,
        sampleRate: 44100, // Sound sample rate in hz

        CPU_FREQ: new Array(1662607.03125, 1789772.72727)
    };
    if (typeof opts != 'undefined') {
        var key;
        for (key in this.opts) {
            if (typeof opts[key] != 'undefined') {
                this.opts[key] = opts[key];
            }
        }
    }

    this.frameTime = 1000 / this.opts.preferredFrameRate;

    this.keyboard = new JSNES2.Keyboard();
    this.touch = new JSNES2.Touch(this);
    this.ui = new this.opts.ui(this);
    this.cpu = new JSNES2.CPU(this);
    this.ppu = new JSNES2.PPU(this);
    this.papu = new JSNES2.PAPU(this);
    this.mmap = null;
};

JSNES2.VERSION = "<%= version %>";

JSNES2.prototype = {
    isRunning: false,
    fpsFrameCount: 0,
    fpsFrameCount2: 0,
    romData: null,
    rom: null,
    frameInterval: null,
    fpsInterval: null,

    // Resets the system
    reset: function() {
        if (this.mmap !== null) {
            this.mmap.reset();
        }

        this.cpu.reset();
        this.ppu.reset();
        this.papu.reset();

        // ppu.reset() czysci tablice wzorcow (CHR), VRAM i mirroring - mapper musi je zaladowac
        // ponownie, inaczej po resecie gry z CHR-ROM maja pusta grafike
        if (this.mmap !== null && this.rom && this.rom.valid) {
            this.mmap.loadROM();
            this.ppu.setMirroring(this.rom.getMirroringType());
        }
    },

    start: function() {
        var self = this;

        // rom jest null przed pierwszym wczytaniem, a mmap jest null dla nieobslugiwanego mappera
        if (this.rom && this.rom.valid && this.mmap) {
            if (!this.isRunning) {
                this.isRunning = true;

                this.frameInterval = setInterval(function() {
                    self.frame();
                }, this.frameTime);
                this.resetFps();
                this.printFps();
                this.fpsInterval = setInterval(function() {
                    self.printFps();
                }, this.opts.fpsInterval);
            }
        }
        else {
            this.ui.enablefps = 0;
        }
    },

    frame: function() {
        this.ppu.startFrame();
        var cycles = 0;
        var emulateSound = this.opts.emulateSound;
        var cpu = this.cpu;
        var ppu = this.ppu;
        var papu = this.papu;
        while(true) {
            if (cpu.cyclesToHalt <= 0) {
                cycles = cpu.emulate();
            } else {
                if (cpu.cyclesToHalt >= 8) {
                    cycles = 8;
                    cpu.cyclesToHalt -= 8;
                }
                else {
                    cycles = cpu.cyclesToHalt;
                    cpu.cyclesToHalt = 0;
                }
            }
            // Zabezpieczenie: instrukcja bez cykli (0/NaN/undefined) zatrzymalaby PPU
            // i petla while(true) nigdy by sie nie skonczyla (zawieszenie karty)
            if (!(cycles > 0)) {
                cycles = 1;
            }
            for (var i=cycles*3; i > 0; i--) {
                if(ppu.curX == ppu.spr0HitX && ppu.f_spVisibility == 1 && ppu.scanline - 21 == ppu.spr0HitY) {
                    ppu.setStatusFlag(ppu.STATUS_SPRITE0HIT, true);
                }
                if (ppu.requestEndFrame) {
                    ppu.nmiCounter--;
                    if (ppu.nmiCounter == 0) {
                        ppu.requestEndFrame = false;
                        ppu.startVBlank();
                        if (emulateSound) {
                            papu.clockFrameCounter(cycles);
                        }
                        this.fpsFrameCount++;
                        return;
                    }
                }
                switch(ppu.curX){
                    case 1:
                        ppu.endScanline();
                        break;
                    case 260:
                        ppu.scanlineIrq260();
                        break;
                    case 324:
                        ppu.scanlineIrq324();
                        break;
                    case 340:
                        ppu.curX = -1;
                        break;
                    default:
                        break;
                }
                ppu.curX++;
            }
            if (emulateSound) {
                papu.clockFrameCounter(cycles);
            }
        }
    },

    printFps: function() {
        var now = +new Date();
        var s = 'Running';
        if (this.lastFpsTime) {
            s += ': '+(
                this.fpsFrameCount / ((now - this.lastFpsTime) / 1000)
            ).toFixed(2)+' FPS';
        }
        this.fpsFrameCount = 0;
        this.lastFpsTime = now;
    },

    stop: function() {
        clearInterval(this.frameInterval);
        clearInterval(this.fpsInterval);
        this.isRunning = false;
    },

    reloadRom: function() {
        if (this.romData !== null) {
            this.loadRom(this.romData);
        }
    },

    // Loads a ROM file into the CPU and PPU.
    // The ROM file is validated first.
    // Zwraca true, gdy ROM jest poprawny i obslugiwany; w przeciwnym razie false.
    loadRom: function(data) {
        if (this.isRunning) {
            this.stop();
        }
        if (this.rom) {
            delete this.rom;
        }

        // Load ROM file:
        this.rom = new JSNES2.ROM(this);
        if (typeof data === 'string') {
            this.rom.load(data);
        }

        if (this.rom.valid) {
            // Poprzedni mapper jest odrzucany (nie resetujemy go przy reset())
            this.mmap = null;
            this.reset();
            this.mmap = this.rom.createMapper();
            if (!this.mmap) {
                return false;
            }
            this.mmap.loadROM();
            this.ppu.setMirroring(this.rom.getMirroringType());
            this.romData = data;
        }
        else {
            this.ui.enablefps = 0;
        }
        return this.rom.valid;
    },

    resetFps: function() {
        this.lastFpsTime = null;
        this.fpsFrameCount = 0;
    }
};
