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

/*
TODO PAL system
*/
JSNES2.PPU = function(nes) {
    this.nes = nes;

    // Keep Chrome happy
    this.vramMem = null;
    this.spriteMem = null;
    this.vramAddress = null;
    this.vramTmpAddress = null;
    this.vramBufferedReadValue = null;
    this.firstWrite = null;
    this.sramAddress = null;
    this.currentMirroring = null;
    this.requestEndFrame = null;
    this.nmiOk = null;
    this.dummyCycleToggle = null;
    this.validTileData = null;
    this.nmiCounter = null;
    this.scanlineAlreadyRendered = null;
    this.f_nmiOnVblank = null;
    this.f_spriteSize = null;
    this.f_bgPatternTable = null;
    this.f_spPatternTable = null;
    this.f_addrInc = null;
    this.f_nTblAddress = null;
    this.f_color = null;
    this.f_spVisibility = null;
    this.f_bgVisibility = null;
    this.f_spClipping = null;
    this.f_bgClipping = null;
    this.f_dispType = null;
    this.cntFV = null;
    this.cntV = null;
    this.cntH = null;
    this.cntVT = null;
    this.cntHT = null;
    this.regFV = null;
    this.regV = null;
    this.regH = null;
    this.regVT = null;
    this.regHT = null;
    this.regFH = null;
    this.regS = null;
    this.curNt = null;
    this.attrib = null;
    this.buffer = null;
    this.prevBuffer = null;
    this.bgbuffer = null;
    this.pixrendered = null;

    this.validTileData = null;
    this.scantile = null;
    this.scanline = null;
    this.lastRenderedScanline = null;
    this.curX = null;
    this.sprX = null;
    this.sprY = null;
    this.sprTile = null;
    this.sprCol = null;
    this.vertFlip = null;
    this.horiFlip = null;
    this.bgPriority = null;
    this.spr0HitX = null;
    this.spr0HitY = null;
    this.hitSpr0 = null;
    this.sprPalette = null;
    this.imgPalette = null;
    this.ptTile = null;
    this.ntable1 = null;
    this.currentMirroring = null;
    this.nameTable = null;
    this.vramMirrorTable = null;
    this.palTable = null;

    // zmienne pomocnicze renderowania sprite'ow 8x8
    this.srcy1 = 0;
    this.srcy2 = 0;

    // Rendering Options:
    this.showSpr0Hit = false;
    this.clipToTvSize = true;

    this.openbus = null;

    this.subreset();
};

JSNES2.PPU.prototype = {
    // Status flags:
    STATUS_VRAMWRITE: 4,
    STATUS_SPRITEOVERFLOW: 5,
    STATUS_SPRITE0HIT: 6,
    STATUS_VBLANK: 7,

    reset: function() {
        this.subreset();
    },

    subreset: function() {
        var i;

        // Memory
        this.vramMem = JSNES2.Utils.newClearArray(0x8000);
        this.spriteMem = JSNES2.Utils.newClearArray(0x100);

        // VRAM I/O:
        this.vramAddress = 0;
        this.vramTmpAddress = 0;
        this.vramBufferedReadValue = 0;
        this.firstWrite = true;       // VRAM/Scroll Hi/Lo latch

        // SPR-RAM I/O:
        this.sramAddress = 0; // 8-bit only.

        this.currentMirroring = -1;
        this.requestEndFrame = false;
        this.nmiOk = false;
        this.dummyCycleToggle = false;
        this.validTileData = false;
        this.nmiCounter = 0;
        this.scanlineAlreadyRendered = null;

        // Control Flags Register 1:
        this.f_nmiOnVblank = 0;    // NMI on VBlank. 0=disable, 1=enable
        this.f_spriteSize = 0;     // Sprite size. 0=8x8, 1=8x16
        this.f_bgPatternTable = 0; // Background Pattern Table address. 0=0x0000,1=0x1000
        this.f_spPatternTable = 0; // Sprite Pattern Table address. 0=0x0000,1=0x1000
        this.f_addrInc = 0;        // PPU Address Increment. 0=1,1=32
        this.f_nTblAddress = 0;    // Name Table Address. 0=0x2000,1=0x2400,2=0x2800,3=0x2C00

        // Control Flags Register 2:
        this.f_color = 0;         // Color emphasis (bit0 = red, bit1 = green, bit2 = blue)
        this.f_spVisibility = 0;   // Sprite visibility. 0=not displayed,1=displayed
        this.f_bgVisibility = 0;   // Background visibility. 0=Not Displayed,1=displayed
        this.f_spClipping = 0;     // Sprite clipping. 0=Sprites invisible in left 8-pixel column,1=No clipping
        this.f_bgClipping = 0;     // Background clipping. 0=BG invisible in left 8-pixel column, 1=No clipping
        this.f_dispType = 0;       // Display type. 0=color, 1=monochrome

        // Counters:
        this.cntFV = 0;
        this.cntV = 0;
        this.cntH = 0;
        this.cntVT = 0;
        this.cntHT = 0;

        // Registers:
        this.regFV = 0;
        this.regV = 0;
        this.regH = 0;
        this.regVT = 0;
        this.regHT = 0;
        this.regFH = 0;
        this.regS = 0;

        // These are temporary variables used in rendering and sound procedures.
        // Their states outside of those procedures can be ignored.
        this.curNt = null;

        // Variables used when rendering:
        this.attrib = JSNES2.Utils.newClearArray(32);
        this.buffer = JSNES2.Utils.newClearArray(61440);
        this.prevBuffer = JSNES2.Utils.newClearArray(61440);
        this.bgbuffer = JSNES2.Utils.newClearArray(61440);
        this.pixrendered = JSNES2.Utils.newClearArray(61440);

        this.validTileData = null;

        this.scantile = new Array(32);

        // Initialize misc vars:
        this.scanline = 0;
        this.lastRenderedScanline = -1;
        this.curX = 0;

        // Sprite data:
        this.sprX = JSNES2.Utils.newClearArray(64); // X coordinate
        this.sprY = JSNES2.Utils.newClearArray(64); // Y coordinate
        this.sprTile = JSNES2.Utils.newClearArray(64); // Tile Index (into pattern table)
        this.sprCol = JSNES2.Utils.newClearArray(64); // Upper two bits of color
        this.vertFlip = JSNES2.Utils.newClearArray(64); // Vertical Flip
        this.horiFlip = JSNES2.Utils.newClearArray(64); // Horizontal Flip
        this.bgPriority = JSNES2.Utils.newClearArray(64); // Background priority
        this.spr0HitX = 0; // Sprite #0 hit X coordinate
        this.spr0HitY = 0; // Sprite #0 hit Y coordinate
        this.hitSpr0 = false;

        // Palette data:
        this.sprPalette = JSNES2.Utils.newClearArray(16);
        this.imgPalette = JSNES2.Utils.newClearArray(16);

        // Create pattern table tile buffers:
        this.ptTile = new Array(512);
        for (i=0; i<512; i++) {
            this.ptTile[i] = new JSNES2.PPU.Tile();
        }

        // Create nametable buffers:
        // Name table data:
        this.ntable1 = JSNES2.Utils.newClearArray(4);
        this.currentMirroring = -1;
        this.nameTable = new Array(4);
        for (i=0; i<4; i++) {
            this.nameTable[i] = new JSNES2.PPU.NameTable(32, 32, "Nt"+i);
        }

        // Initialize mirroring lookup table:
        this.vramMirrorTable = new Array(0x8000);
        for (i=0; i<0x8000; i++) {
            this.vramMirrorTable[i] = i;
        }

        this.palTable = new JSNES2.PPU.PaletteTable();
        this.palTable.loadNTSCPalette();

        this.updateControlReg1(0);
        this.updateControlReg2(0);

        this.openbus = 0;
    },

    // Sets Nametable mirroring.
    setMirroring: function(mirroring){
        var i;

        if (mirroring == this.currentMirroring) {
            return;
        }

        this.currentMirroring = mirroring;
        this.triggerRendering();

        // Remove mirroring:
        if (this.vramMirrorTable === null) {
            this.vramMirrorTable = new Array(0x8000);
        }
        for (i=0; i<0x8000; i++) {
            this.vramMirrorTable[i] = i;
        }

        // Palette mirroring ($3f20-$3fff -> $3f00-$3f1f):
        for (i=0x3f20; i<0x4000; i++) {
            this.vramMirrorTable[i] = 0x3f00 + (i & 0x1f);
        }

        switch(mirroring){
            case this.nes.rom.HORIZONTAL_MIRRORING:
                // Horizontal mirroring.

                this.ntable1[0] = 0;
                this.ntable1[1] = 0;
                this.ntable1[2] = 1;
                this.ntable1[3] = 1;

                this.defineMirrorRegion(0x2400,0x2000,0x400);
                this.defineMirrorRegion(0x2c00,0x2800,0x400);
                break;
            case this.nes.rom.VERTICAL_MIRRORING:
                // Vertical mirroring.

                this.ntable1[0] = 0;
                this.ntable1[1] = 1;
                this.ntable1[2] = 0;
                this.ntable1[3] = 1;

                this.defineMirrorRegion(0x2800,0x2000,0x400);
                this.defineMirrorRegion(0x2c00,0x2400,0x400);
                break;
            case this.nes.rom.SINGLESCREEN_MIRRORING:
                // Single Screen mirroring

                this.ntable1[0] = 0;
                this.ntable1[1] = 0;
                this.ntable1[2] = 0;
                this.ntable1[3] = 0;

                this.defineMirrorRegion(0x2400,0x2000,0x400);
                this.defineMirrorRegion(0x2800,0x2000,0x400);
                this.defineMirrorRegion(0x2c00,0x2000,0x400);
                break;
            case this.nes.rom.SINGLESCREEN_MIRRORING2:

                this.ntable1[0] = 1;
                this.ntable1[1] = 1;
                this.ntable1[2] = 1;
                this.ntable1[3] = 1;

                this.defineMirrorRegion(0x2000,0x2400,0x400);
                this.defineMirrorRegion(0x2800,0x2400,0x400);
                this.defineMirrorRegion(0x2c00,0x2400,0x400);
                break;
            default:
                // Assume Four-screen mirroring.

                this.ntable1[0] = 0;
                this.ntable1[1] = 1;
                this.ntable1[2] = 2;
                this.ntable1[3] = 3;
                break;
        }

        // $3000-$3eff odbija $2000-$2eff (z uwzglednieniem powyzszego mirroringu):
        for (i=0; i<0xf00; i++) {
            this.vramMirrorTable[0x3000+i] = this.vramMirrorTable[0x2000+i];
        }
        // $4000-$7fff odbija $0000-$3fff:
        for (i=0x4000; i<0x8000; i++) {
            this.vramMirrorTable[i] = this.vramMirrorTable[i-0x4000];
        }
    },

    // Define a mirrored area in the address lookup table.
    // Assumes the regions don't overlap.
    // The 'to' region is the region that is physically in memory.
    defineMirrorRegion: function(fromStart, toStart, size){
        for (var i=0;i<size;i++) {
            this.vramMirrorTable[fromStart+i] = toStart+i;
        }
    },

    startVBlank: function(){
        // Do NMI:
        this.nes.cpu.requestIrq(this.nes.cpu.IRQ_NMI);

        // Make sure everything is rendered:
        if (this.lastRenderedScanline < 239) {
            this.renderFramePartially(
                this.lastRenderedScanline+1,240-this.lastRenderedScanline
            );
        }

        // End frame:
        this.endFrame();

        // Reset scanline counter:
        this.lastRenderedScanline = -1;
    },

    endScanline: function(){
       switch (this.scanline) {
            case 19:
                // Dummy scanline.
                // May be variable length:
                if (this.dummyCycleToggle) {

                    // Remove dead cycle at end of scanline,
                    // for next scanline:
                    this.curX = 1;
                    this.dummyCycleToggle = !this.dummyCycleToggle;

                }
                break;

            case 20:
                // Clear VBlank flag:
                this.setStatusFlag(this.STATUS_VBLANK,false);

                // Clear Sprite overflow flag:
                this.setStatusFlag(this.STATUS_SPRITEOVERFLOW,false);

                // Clear Sprite #0 hit flag:
                this.setStatusFlag(this.STATUS_SPRITE0HIT,false);
                this.hitSpr0 = false;
                this.spr0HitX = -1;
                this.spr0HitY = -1;


                if (this.f_bgVisibility == 1 || this.f_spVisibility==1) {

                    // Update counters:
                    this.cntFV = this.regFV;
                    this.cntV = this.regV;
                    this.cntH = this.regH;
                    this.cntVT = this.regVT;
                    this.cntHT = this.regHT;

                    if (this.f_bgVisibility==1) {
                        // Render dummy scanline:
                        this.renderBgScanline(false,0);
                    }
                    // Check sprite 0 hit for first scanline:
                    this.checkSprite0(0);
                }
                break;
            case 261:
                // Dead scanline, no rendering.
                // Set VINT:
                this.setStatusFlag(this.STATUS_VBLANK,true);
                this.requestEndFrame = true;
                this.nmiCounter = 9;

                // Wrap around:
                this.scanline = -1; // will be incremented to 0

                break;
            default:
                if (this.scanline >= 21 && this.scanline <= 260) {
                    // Render normally:
                    if (this.f_bgVisibility == 1) {
                        if (!this.scanlineAlreadyRendered) {
                            // update scroll:
                            this.cntHT = this.regHT;
                            this.cntH = this.regH;
                            this.renderBgScanline(true,this.scanline-20);
                        }
                        this.scanlineAlreadyRendered=false;


                        // Check for sprite 0 (next scanline):
                        if (!this.hitSpr0 && this.f_spVisibility == 1) {
                            if (this.sprX[0] >= -7 && this.sprX[0] < 256 &&
                                    this.sprY[0] + 1 <= (this.scanline - 20) &&
                                    (this.sprY[0] + 1 + (
                                        this.f_spriteSize == 0 ? 8 : 16
                                    )) >= (this.scanline - 20)) {
                                if (this.checkSprite0(this.scanline - 20)) {
                                    this.hitSpr0 = true;
                                }
                            }
                        }
                    }
                }
                break;
        }
        this.scanline++;
        this.nes.mmap.syncV(this.scanline-21);
        this.regsToAddress();
        this.cntsToAddress();
    },

    scanlineIrq260: function(){
        if (this.scanline >= 20 && this.scanline <= 260) {
            if (this.f_bgVisibility==1 || this.f_spVisibility==1) {
                if ((this.f_bgPatternTable==0 && this.f_spPatternTable==1 && this.f_spriteSize==1)
                || (this.f_bgPatternTable==0 && this.f_spPatternTable==1 && this.f_spriteSize==0)) {
                    this.nes.mmap.clockIrqCounter();
                }
            }
        }
    },

    scanlineIrq324: function(){
        if (this.scanline >= 20 && this.scanline <= 260) {
            if (this.f_bgVisibility==1 || this.f_spVisibility==1) {
                if (this.f_bgPatternTable==1 && this.f_spPatternTable==0 && this.f_spriteSize==0) {
                    this.nes.mmap.clockIrqCounter();
                }
            }
        }
    },

    startFrame: function(){
        // Set background color:
        var bgColor=0;

        if (this.f_dispType == 0) {
            // Color display.
            // f_color determines color emphasis.
            // Use first entry of image palette as BG color.
            bgColor = this.imgPalette[0];
        }
        else {
            // Monochrome display.
            // f_color determines the bg color.
            switch (this.f_color) {
                case 0:
                    // Black
                    bgColor = 0x00000;
                    break;
                case 1:
                    // Green
                    bgColor = 0x00FF00;
                    break;
                case 2:
                    // Blue
                    bgColor = 0xFF0000;
                    break;
                case 3:
                    // Invalid. Use black.
                    bgColor = 0x000000;
                    break;
                case 4:
                    // Red
                    bgColor = 0x0000FF;
                    break;
                default:
                    // Invalid. Use black.
                    bgColor = 0x0;
            }
        }

        var buffer = this.buffer;
        var i;
        for (i=0; i<61440; i++) {
            buffer[i] = bgColor;
        }
        var pixrendered = this.pixrendered;
        for (i=0; i<pixrendered.length; i++) {
            pixrendered[i]=65;
        }
    },

    endFrame: function(){
        var i, x, y;
        var buffer = this.buffer;

        // Draw spr#0 hit coordinates:
        if (this.showSpr0Hit) {
            // Spr 0 position:
            if (this.sprX[0] >= 0 && this.sprX[0] < 256 &&
                    this.sprY[0] >= 0 && this.sprY[0] < 240) {
                for (i=0; i<256; i++) {
                    buffer[(this.sprY[0]<<8)|i] = 0xFF5555;
                }
                for (i=0; i<240; i++) {
                    buffer[(i<<8)|this.sprX[0]] = 0xFF5555;
                }
            }
            // Hit position:
            if (this.spr0HitX >= 0 && this.spr0HitX < 256 &&
                    this.spr0HitY >= 0 && this.spr0HitY < 240) {
                for (i=0; i<256; i++) {
                    buffer[(this.spr0HitY<<8)|i] = 0x55FF55;
                }
                for (i=0; i<240; i++) {
                    buffer[(i<<8)|this.spr0HitX] = 0x55FF55;
                }
            }
        }

        // This is a bit lazy..
        // if either the sprites or the background should be clipped,
        // both are clipped after rendering is finished.
        if (this.f_bgClipping == 0 || this.f_spClipping == 0) {
            // Clip left 8-pixels column:
            for (y=0;y<240;y++) {
                for (x=0;x<8;x++) {
                    buffer[(y<<8)|x] = 0;
                }
            }
        }

        if (this.clipToTvSize) {
            // Clip right 8-pixels column too:
            for (i=0; i<8; i++) {
                for (y=0; y<240; y++) {
                    buffer[(y<<8)|(0xFF^i)] = 0;
                    // Clip left 8-pixels column:
                    buffer[(y<<8)|i] = 0;
                }
                // Clip top and bottom 8 pixels:
                for (x=0; x<256; x++) {
                    buffer[(i<<8)|x] = 0;
                    buffer[((239-i)<<8)|x] = 0;
                }
            }
        }
        if (this.nes.opts.showDisplay) {
            this.nes.ui.writeFrame(buffer, this.prevBuffer);
        }
    },

    updateControlReg1: function(value){

        this.triggerRendering();

        this.f_nmiOnVblank =    (value>>7)&1;
        this.f_spriteSize =     (value>>5)&1;
        this.f_bgPatternTable = (value>>4)&1;
        this.f_spPatternTable = (value>>3)&1;
        this.f_addrInc =        (value>>2)&1;
        this.f_nTblAddress =     value&3;

        this.regV = (value>>1)&1;
        this.regH = value&1;
        this.regS = (value>>4)&1;
    },

    updateControlReg2: function(value){

        this.triggerRendering();

        this.f_color =       (value>>5)&7;
        this.f_spVisibility = (value>>4)&1;
        this.f_bgVisibility = (value>>3)&1;
        this.f_spClipping =   (value>>2)&1;
        this.f_bgClipping =   (value>>1)&1;
        this.f_dispType =      value&1;

        if (this.f_dispType == 0) {
            this.palTable.setEmphasis(this.f_color);
        }
        this.updatePalettes();
    },

    // Rejestr $2002 jest czytany przez mapper (adresy lustrzane $200A, $2012... sa dekodowane
    // tam przez address & 7), wiec wystarczy aktualizowac jedna komorke.
    setStatusFlag: function(flag, value){
        var n = 1<<flag;
        this.nes.cpu.mem[0x2002] = ((this.nes.cpu.mem[0x2002] & (255-n)) | (value?n:0));
    },

    // CPU Register $2002:
    // Read the Status Register.
    readStatusRegister: function(){
        this.openbus &= 0x1F;
        this.openbus |= (this.nes.cpu.mem[0x2002] & 0xE0);
        this.firstWrite = true;
        this.setStatusFlag(this.STATUS_VBLANK,false);
        return this.openbus;

    },

    // CPU Register $2003:
    // Write the SPR-RAM address that is used for sramWrite (Register 0x2004 in CPU memory map)
    writeSRAMAddress: function(address) {
        this.sramAddress = address;
        this.openbus = address;
    },

    // CPU Register $2004 (R):
    // Read from SPR-RAM (Sprite RAM).
    // The address should be set first.
    sramLoad: function() {
        this.openbus = this.spriteMem[this.sramAddress];
        return this.openbus;
    },

    // CPU Register $2004 (W):
    // Write to SPR-RAM (Sprite RAM).
    // The address should be set first.
    sramWrite: function(value){
        this.spriteMem[this.sramAddress] = value;
        this.spriteRamWriteUpdate(this.sramAddress,value);
        this.sramAddress++; // Increment address
        this.sramAddress %= 0x100;
    },

    // CPU Register $2005:
    // Write to scroll registers.
    // The first write is the vertical offset, the second is the
    // horizontal offset:
    scrollWrite: function(value){
        this.triggerRendering();

        if (this.firstWrite) {
            // First write, horizontal scroll:
            this.regHT = (value>>3)&31;
            this.regFH = value&7;

        }else {

            // Second write, vertical scroll:
            this.regFV = value&7;
            this.regVT = (value>>3)&31;

        }
        this.firstWrite = !this.firstWrite;
    },

    // CPU Register $2006:
    // Sets the adress used when reading/writing from/to VRAM.
    // The first write sets the high byte, the second the low byte.
    writeVRAMAddress: function(address){

        if (this.firstWrite) {
            this.regFV = (address>>4)&3;
            this.regV = (address>>3)&1;
            this.regH = (address>>2)&1;
            this.regVT = (this.regVT&7) | ((address&3)<<3);

        }else {
            this.triggerRendering();

            this.regVT = (this.regVT&24) | ((address>>5)&7);
            this.regHT = address&31;

            this.cntFV = this.regFV;
            this.cntV = this.regV;
            this.cntH = this.regH;
            this.cntVT = this.regVT;
            this.cntHT = this.regHT;

            this.checkSprite0(this.scanline-20);

        }

        this.firstWrite = !this.firstWrite;
        // Invoke mapper latch:
        this.cntsToAddress();
        if (this.vramAddress < 0x2000) {
            this.nes.mmap.latchAccess(this.vramAddress);
        }
    },

    // CPU Register $2007(R):
    // Read from PPU memory. The address should be set first.
    vramLoad: function(){
        var tmp;

        this.cntsToAddress();
        this.regsToAddress();

        // If address is in range 0x0000-0x3EFF, return buffered values:
        if (this.vramAddress <= 0x3EFF) {
            tmp = this.vramBufferedReadValue;

            // Update buffered value:
            if (this.vramAddress < 0x2000) {
                if(this.nes.mmap.latchAccess(this.vramAddress)) {
                    this.vramBufferedReadValue = this.vramMem[this.vramAddress];
                }
            } else {
                this.vramBufferedReadValue = this.mirroredLoad(this.vramAddress);
            }

            // Increment by either 1 or 32, depending on d2 of Control Register 1:
            this.vramAddress += (this.f_addrInc == 1 ? 32 : 1);
            this.cntsFromAddress();
            this.regsFromAddress();
            this.openbus = tmp;
            return tmp; // Return the previous buffered value.
        }

        // No buffering in this mem range. Read normally.
        tmp = this.mirroredLoad(this.vramAddress);

        // Increment by either 1 or 32, depending on d2 of Control Register 1:
        this.vramAddress += (this.f_addrInc == 1 ? 32 : 1);
        this.cntsFromAddress();
        this.regsFromAddress();
        this.openbus = tmp;
        return tmp;
    },

    // CPU Register $2007(W):
    // Write to PPU memory. The address should be set first.
    vramWrite: function(value){

        this.triggerRendering();
        this.cntsToAddress();
        this.regsToAddress();

        if (this.vramAddress >= 0x2000) {
            // Mirroring is used.
            this.mirroredWrite(this.vramAddress,value);
        }else {

            // Invoke mapper latch:
            if(this.nes.mmap.latchAccess(this.vramAddress)){
                // Write normally.
                this.writeMem(this.vramAddress,value);
            }

        }

        // Increment by either 1 or 32, depending on d2 of Control Register 1:
        this.vramAddress += (this.f_addrInc==1?32:1);
        this.regsFromAddress();
        this.cntsFromAddress();
    },

    // CPU Register $4014:
    // Write 256 bytes of main memory
    // into Sprite RAM (zaczynajac od biezacego adresu $2003, z zawinieciem).
    sramDMA: function(value){

        var baseAddress = value << 8;
        var data, dst;
        for (var i=0; i < 256; i++) {
            data = this.nes.cpu.mem[baseAddress|i];
            dst = (this.sramAddress + i) & 0xFF;
            this.spriteMem[dst] = data;
            this.spriteRamWriteUpdate(dst, data);
        }
        this.nes.cpu.haltCycles(513);
    },

    // Updates the scroll registers from a new VRAM address.
    regsFromAddress: function(){

        var address = (this.vramTmpAddress>>8)&0xFF;
        this.regFV = (address>>4)&7;
        this.regV = (address>>3)&1;
        this.regH = (address>>2)&1;
        this.regVT = (this.regVT&7) | ((address&3)<<3);

        address = this.vramTmpAddress&0xFF;
        this.regVT = (this.regVT&24) | ((address>>5)&7);
        this.regHT = address&31;
    },

    // Updates the scroll registers from a new VRAM address.
    cntsFromAddress: function(){

        var address = (this.vramAddress>>8)&0xFF;
        this.cntFV = (address>>4)&3;
        this.cntV = (address>>3)&1;
        this.cntH = (address>>2)&1;
        this.cntVT = (this.cntVT&7) | ((address&3)<<3);

        address = this.vramAddress&0xFF;
        this.cntVT = (this.cntVT&24) | ((address>>5)&7);
        this.cntHT = address&31;

    },

    regsToAddress: function(){
        var b1  = (this.regFV&7)<<4;
        b1 |= (this.regV&1)<<3;
        b1 |= (this.regH&1)<<2;
        b1 |= (this.regVT>>3)&3;

        var b2  = (this.regVT&7)<<5;
        b2 |= this.regHT&31;

        this.vramTmpAddress = ((b1<<8) | b2)&0x7FFF;
    },

    cntsToAddress: function(){
        var b1  = (this.cntFV&7)<<4;
        b1 |= (this.cntV&1)<<3;
        b1 |= (this.cntH&1)<<2;
        b1 |= (this.cntVT>>3)&3;

        var b2  = (this.cntVT&7)<<5;
        b2 |= this.cntHT&31;

        this.vramAddress = ((b1<<8) | b2)&0x7FFF;
    },

    incTileCounter: function(count) {
        for (var i=count; i!=0; i--) {
            this.cntHT++;
            if (this.cntHT == 32) {
                this.cntHT = 0;
                this.cntVT++;
                if (this.cntVT >= 30) {
                    this.cntH++;
                    if(this.cntH == 2) {
                        this.cntH = 0;
                        this.cntV++;
                        if (this.cntV == 2) {
                            this.cntV = 0;
                            this.cntFV++;
                            this.cntFV &= 0x7;
                        }
                    }
                }
            }
        }
    },

    // Reads from memory, taking into account
    // mirroring/mapping of address ranges.
    mirroredLoad: function(address) {
        return this.vramMem[this.vramMirrorTable[address]];
    },

    // Writes to memory, taking into account
    // mirroring/mapping of address ranges.
    mirroredWrite: function(address, value){
        address &= 0x3FFF;
        if (address>=0x3f00) {
            // Paleta: $3f00-$3fff odbija $3f00-$3f1f, a wpisy 0/4/8/C ($3f10/14/18/1C) odbijaja tlo
            var p = address & 0x1F;
            switch(p & 0xF) {
                case 0x0:
                    this.writeMem(0x3F00,value);
                    this.writeMem(0x3F10,value);
                    return;
                case 0x4:
                    this.writeMem(0x3F04,value);
                    this.writeMem(0x3F14,value);
                    return;
                case 0x8:
                    this.writeMem(0x3F08,value);
                    this.writeMem(0x3F18,value);
                    return;
                case 0xC:
                    this.writeMem(0x3F0C,value);
                    this.writeMem(0x3F1C,value);
                    return;
                default:
                    this.writeMem(0x3F00|p,value);
                    return;
            }
        }else {
            // Use lookup table for mirrored address:
            this.writeMem(this.vramMirrorTable[address],value);
        }
    },

    triggerRendering: function(){
        if (this.scanline >= 21 && this.scanline <= 260) {
            // Render sprites, and combine:
            this.renderFramePartially(this.lastRenderedScanline+1, this.scanline-21-this.lastRenderedScanline);

            // Set last rendered scanline:
            this.lastRenderedScanline = this.scanline-21;
        }
    },

    // Ustawia flage przepelnienia sprite'ow (wiecej niz 8 na linii) dla podanego zakresu linii
    checkSpriteOverflow: function(startscan, scancount){
        var h = (this.f_spriteSize == 0 ? 8 : 16);
        var end = startscan + scancount;
        var s, i, n, y0;
        if (end > 240) {
            end = 240;
        }
        for (s=(startscan<0?0:startscan); s<end; s++) {
            n = 0;
            for (i=0; i<64; i++) {
                y0 = this.sprY[i] + 1;
                if (y0 <= s && s < y0 + h) {
                    if (++n > 8) {
                        this.setStatusFlag(this.STATUS_SPRITEOVERFLOW,true);
                        return;
                    }
                }
            }
        }
    },

    renderFramePartially: function(startScan, scanCount){
        if (this.f_spVisibility == 1) {
            this.checkSpriteOverflow(startScan, scanCount);
            this.renderSpritesPartially(startScan,scanCount,true);
        }

        if(this.f_bgVisibility == 1) {
            var si = startScan<<8;
            var ei = (startScan+scanCount)<<8;
            if (ei > 0xF000) {
                ei = 0xF000;
            }
            var buffer = this.buffer;
            var bgbuffer = this.bgbuffer;
            var pixrendered = this.pixrendered;
            for (var destIndex=si; destIndex<ei; destIndex++) {
                if (pixrendered[destIndex] > 0xFF) {
                    buffer[destIndex] = bgbuffer[destIndex];
                }
            }
        }
        if (this.f_spVisibility == 1) {
            this.renderSpritesPartially(startScan, scanCount, false);
        }
        this.validTileData = false;
    },

    renderBgScanline: function(bgbuffer, scan) {
        var baseTile = (this.regS == 0 ? 0 : 256);
        var destIndex = (scan<<8)-this.regFH;

        this.curNt = this.ntable1[this.cntV+this.cntV+this.cntH];

        this.cntHT = this.regHT;
        this.cntH = this.regH;
        this.curNt = this.ntable1[this.cntV+this.cntV+this.cntH];
        if (scan<240 && (scan-this.cntFV)>=0){

            var tscanoffset = this.cntFV<<3;
            var scantile = this.scantile;
            var attrib = this.attrib;
            var ptTile = this.ptTile;
            var nameTable = this.nameTable;
            var imgPalette = this.imgPalette;
            var pixrendered = this.pixrendered;
            var targetBuffer = bgbuffer ? this.bgbuffer : this.buffer;

            var t, tpix, att, col;

            for (var tile=0;tile<32;tile++) {
                if (scan>=0) {
                    // Fetch tile & attrib data:
                    if (this.validTileData) {
                        // Get data from array:
                        t = scantile[tile];
                        tpix = t.pix;
                        att = attrib[tile];
                    }else {
                        // Fetch data:
                        t = ptTile[baseTile+nameTable[this.curNt].getTileIndex(this.cntHT,this.cntVT)];
                        tpix = t.pix;

                        att = nameTable[this.curNt].getAttrib(this.cntHT,this.cntVT);

                        scantile[tile] = t;
                        attrib[tile] = att;
                    }
                    // Render tile scanline:
                    var sx = 0;
                    var x = (tile<<3)-this.regFH;

                    if (x>-8) {
                        if (x<0) {
                            destIndex-=x;
                            sx = -x;
                        }
                        if (t.opaque[this.cntFV]) {
                            for (;sx<8;sx++) {
                                targetBuffer[destIndex] = imgPalette[
                                    tpix[tscanoffset+sx]+att
                                ];
                                pixrendered[destIndex] |= 256;
                                destIndex++;
                            }
                        }else {
                            for (;sx<8;sx++) {
                                col = tpix[tscanoffset+sx];
                                if(col != 0) {
                                    targetBuffer[destIndex] = imgPalette[
                                        col+att
                                    ];
                                    pixrendered[destIndex] |= 256;
                                }
                                destIndex++;
                            }
                        }
                    }

                }
                // Increase Horizontal Tile Counter:
                if (++this.cntHT==32) {
                    this.cntHT=0;
                    this.cntH++;
                    this.cntH%=2;
                    this.curNt = this.ntable1[(this.cntV<<1)+this.cntH];
                }


            }

            // Tile data for one row should now have been fetched,
            // so the data in the array is valid.
            this.validTileData = true;

        }
        // update vertical scroll:
        this.cntFV++;
        if (this.cntFV==8) {
            this.cntFV = 0;
            this.cntVT++;
            if (this.cntVT==30) {
                this.cntVT = 0;
                this.cntV++;
                this.cntV%=2;
                this.curNt = this.ntable1[(this.cntV<<1)+this.cntH];
            }else if (this.cntVT==32) {
                this.cntVT = 0;
            }

            // Invalidate fetched data:
            this.validTileData = false;

        }
    },

    renderSpritesPartially: function(startscan, scancount, bgPri){
        if (this.f_spVisibility == 1) {
            var spriteHeight = (this.f_spriteSize == 0 ? 8 : 16);
            for (var i=0;i<64;i++) {
                if (this.bgPriority[i]==bgPri && this.sprX[i]>=0 &&
                        this.sprX[i]<256 && this.sprY[i]+spriteHeight>=startscan &&
                        this.sprY[i]<startscan+scancount) {
                    // Show sprite.
                    if (this.f_spriteSize == 0) {
                        // 8x8 sprites

                        this.srcy1 = 0;
                        this.srcy2 = 8;

                        if (this.sprY[i]<startscan) {
                            this.srcy1 = startscan - this.sprY[i]-1;
                        }

                        if (this.sprY[i]+8 > startscan+scancount) {
                            this.srcy2 = startscan+scancount-this.sprY[i]+1;
                        }

                        if (this.f_spPatternTable==0) {
                            this.ptTile[this.sprTile[i]].render(this.buffer,
                                0, this.srcy1, 8, this.srcy2, this.sprX[i],
                                this.sprY[i]+1, this.sprCol[i], this.sprPalette,
                                this.horiFlip[i], this.vertFlip[i], i,
                                this.pixrendered
                            );
                        }else {
                            this.ptTile[this.sprTile[i]+256].render(this.buffer, 0, this.srcy1, 8, this.srcy2, this.sprX[i], this.sprY[i]+1, this.sprCol[i], this.sprPalette, this.horiFlip[i], this.vertFlip[i], i, this.pixrendered);
                        }
                    }else {
                        // 8x16 sprites
                        var top = this.sprTile[i];
                        if ((top&1)!=0) {
                            top = this.sprTile[i]-1+256;
                        }

                        var srcy1 = 0;
                        var srcy2 = 8;

                        if (this.sprY[i]<startscan) {
                            srcy1 = startscan - this.sprY[i]-1;
                        }

                        if (this.sprY[i]+8 > startscan+scancount) {
                            srcy2 = startscan+scancount-this.sprY[i];
                        }

                        this.ptTile[top+(this.vertFlip[i]?1:0)].render(
                            this.buffer,
                            0,
                            srcy1,
                            8,
                            srcy2,
                            this.sprX[i],
                            this.sprY[i]+1,
                            this.sprCol[i],
                            this.sprPalette,
                            this.horiFlip[i],
                            this.vertFlip[i],
                            i,
                            this.pixrendered
                        );

                        srcy1 = 0;
                        srcy2 = 8;

                        if (this.sprY[i]+8<startscan) {
                            srcy1 = startscan - (this.sprY[i]+8+1);
                        }

                        if (this.sprY[i]+16 > startscan+scancount) {
                            srcy2 = startscan+scancount-(this.sprY[i]+8);
                        }

                        this.ptTile[top+(this.vertFlip[i]?0:1)].render(
                            this.buffer,
                            0,
                            srcy1,
                            8,
                            srcy2,
                            this.sprX[i],
                            this.sprY[i]+1+8,
                            this.sprCol[i],
                            this.sprPalette,
                            this.horiFlip[i],
                            this.vertFlip[i],
                            i,
                            this.pixrendered
                        );

                    }
                }
            }
        }
    },

    checkSprite0: function(scan){

        this.spr0HitX = -1;
        this.spr0HitY = -1;

        var toffset;
        var tIndexAdd = (this.f_spPatternTable == 0?0:256);
        var x, y, t, i;
        var bufferIndex;
        var col;
        var bgPri;

        x = this.sprX[0];
        y = this.sprY[0]+1;

        if (this.f_spriteSize == 0) {
            // 8x8 sprites.

            // Check range:
            if (y <= scan && y + 8 > scan && x >= -7 && x < 256) {

                // Sprite is in range.
                // Draw scanline:
                t = this.ptTile[this.sprTile[0] + tIndexAdd];
                col = this.sprCol[0];
                bgPri = this.bgPriority[0];

                if (this.vertFlip[0]) {
                    toffset = 7 - (scan -y);
                }
                else {
                    toffset = scan - y;
                }
                toffset *= 8;

                bufferIndex = scan * 256 + x;
                if (this.horiFlip[0]) {
                    for (i = 7; i >= 0; i--) {
                        if (x >= 0 && x < 256) {
                            if (bufferIndex>=0 && bufferIndex<61440 &&
                                    this.pixrendered[bufferIndex] !=0 ) {
                                if (t.pix[toffset+i] != 0) {
                                    this.spr0HitX = bufferIndex % 256;
                                    this.spr0HitY = scan;
                                    return true;
                                }
                            }
                        }
                        x++;
                        bufferIndex++;
                    }
                }
                else {
                    for (i = 0; i < 8; i++) {
                        if (x >= 0 && x < 256) {
                            if (bufferIndex >= 0 && bufferIndex < 61440 &&
                                    this.pixrendered[bufferIndex] !=0 ) {
                                if (t.pix[toffset+i] != 0) {
                                    this.spr0HitX = bufferIndex % 256;
                                    this.spr0HitY = scan;
                                    return true;
                                }
                            }
                        }
                        x++;
                        bufferIndex++;
                    }
                }
            }
        }
        else {
            // 8x16 sprites:

            // Check range:
            if (y <= scan && y + 16 > scan && x >= -7 && x < 256) {
                // Sprite is in range.
                // Draw scanline:

                if (this.vertFlip[0]) {
                    toffset = 15-(scan-y);
                }else {
                    toffset = scan-y;
                }

                if (toffset<8) {
                    // first half of sprite.
                    t = this.ptTile[this.sprTile[0]+(this.vertFlip[0]?1:0)+((this.sprTile[0]&1)!=0?255:0)];
                }else {
                    // second half of sprite.
                    t = this.ptTile[this.sprTile[0]+(this.vertFlip[0]?0:1)+((this.sprTile[0]&1)!=0?255:0)];
                    if (this.vertFlip[0]) {
                        toffset = 15-toffset;
                    }
                    else {
                        toffset -= 8;
                    }
                }
                toffset*=8;
                col = this.sprCol[0];
                bgPri = this.bgPriority[0];

                bufferIndex = scan*256+x;
                if (this.horiFlip[0]) {
                    for (i=7;i>=0;i--) {
                        if (x>=0 && x<256) {
                            if (bufferIndex>=0 && bufferIndex<61440 && this.pixrendered[bufferIndex]!=0) {
                                if (t.pix[toffset+i] != 0) {
                                    this.spr0HitX = bufferIndex%256;
                                    this.spr0HitY = scan;
                                    return true;
                                }
                            }
                        }
                        x++;
                        bufferIndex++;
                    }

                }
                else {

                    for (i=0;i<8;i++) {
                        if (x>=0 && x<256) {
                            if (bufferIndex>=0 && bufferIndex<61440 && this.pixrendered[bufferIndex]!=0) {
                                if (t.pix[toffset+i] != 0) {
                                    this.spr0HitX = bufferIndex%256;
                                    this.spr0HitY = scan;
                                    return true;
                                }
                            }
                        }
                        x++;
                        bufferIndex++;
                    }

                }

            }

        }

        return false;
    },

    // This will write to PPU memory, and
    // update internally buffered data
    // appropriately.

    writeMem: function(address, value){
        // Update internally buffered data:
        if ((address >=0x2000 && address <0x2F00) || (address >=0x3000 && address <0x3F00))
        {
            address&=0x2FFF;
            this.vramMem[address] = value;
            this.vramMem[address|0x1000] = value;
        } else {
            this.vramMem[address] = value;
        }
        if (address < 0x2000) {
            this.patternWrite(address,value);
            return;
        }
        if (address >=0x2000 && address <0x23c0) {
            this.nameTableWrite(this.ntable1[0], address - 0x2000, value);
            return;
        }
        if (address >=0x23c0 && address <0x2400) {
            this.attribTableWrite(this.ntable1[0],address-0x23c0,value);
            return;
        }
        if (address >=0x2400 && address <0x27c0) {
            this.nameTableWrite(this.ntable1[1],address-0x2400,value);

            return;
        }
        if (address >=0x27c0 && address <0x2800) {
            this.attribTableWrite(this.ntable1[1],address-0x27c0,value);
            return;
        }
        if (address >=0x2800 && address <0x2bc0) {
            this.nameTableWrite(this.ntable1[2],address-0x2800,value);
            return;
        }
        if (address >=0x2bc0 && address <0x2c00) {
            this.attribTableWrite(this.ntable1[2],address-0x2bc0,value);
            return;
        }
        if (address >=0x2c00 && address <0x2fc0) {
            this.nameTableWrite(this.ntable1[3],address-0x2c00,value);
            return;
        }
        if (address >=0x2fc0 && address <0x3000) {
            this.attribTableWrite(this.ntable1[3],address-0x2fc0,value);
            return;
        }

        if (address >=0x3f00 && address < 0x4000) {
            var i,addr=(address-0x3f00)%0x20;
            for(i=0;0x3f00+addr+i*0x20<0x4000;++i){
                this.vramMem[0x3f00+addr+i*0x20] = value;
            }
            this.updatePalettes();
            return;
        }
    },

    // Reads data from $3f00 to $f20
    // into the two buffered palettes.
    updatePalettes: function(){
        // tryb monochromatyczny: maska 0x30, normalnie 0x3F
        var i,j=63-this.f_dispType*15;
        for (i = 0; i < 16; i++) {
            this.imgPalette[i] = this.palTable.getEntry(this.vramMem[0x3f00+i]&j);
            this.sprPalette[i] = this.palTable.getEntry(this.vramMem[0x3f10+i]&j);
        }
    },

    // Updates the internal pattern
    // table buffers with this new byte.
    // In vNES, there is a version of this with 4 arguments which isn't used.
    patternWrite: function(address, value){
        var tileIndex = address >> 4;
        var leftOver = address%16;
        if (leftOver<8) {
            this.ptTile[tileIndex].setScanline(leftOver,value,this.vramMem[address+8]);
            return;
        }else{
            this.ptTile[tileIndex].setScanline(leftOver-8,this.vramMem[address-8],value);
            return;
        }
    },

    // Updates the internal name table buffers
    // with this new byte.
    nameTableWrite: function(index, address, value){
        this.nameTable[index].tile[address] = value;

        // Update Sprite #0 hit:
        this.checkSprite0(this.scanline-20);
    },

    // Updates the internal pattern
    // table buffers with this new attribute
    // table byte.
    attribTableWrite: function(index, address, value){
        this.nameTable[index].writeAttrib(address,value);
    },

    // Updates the internally buffered sprite
    // data with this new byte of info.
    spriteRamWriteUpdate: function(address, value) {
        var tIndex = address >> 2;

        if (tIndex == 0) {
            this.checkSprite0(this.scanline - 20);
        }
        switch(address%4){
            case 0:
                this.sprY[tIndex] = value;
                return;
            case 1:
                this.sprTile[tIndex] = value;
                return;
            case 2:
                this.vertFlip[tIndex] = ((value & 0x80) != 0);
                this.horiFlip[tIndex] = ((value & 0x40) !=0 );
                this.bgPriority[tIndex] = ((value & 0x20) != 0);
                this.sprCol[tIndex] = (value & 3) << 2;
                return;
            case 3:
                this.sprX[tIndex] = value;
                return;
            default:return;
        }
    }
};

JSNES2.PPU.NameTable = function(width, height, name) {
    this.width = width;
    this.height = height;
    this.name = name;
    var j=width*height;
    this.tile = JSNES2.Utils.newClearArray(j);
    this.attrib = JSNES2.Utils.newClearArray(j);
};

JSNES2.PPU.NameTable.prototype = {
    getTileIndex: function(x, y){
        return this.tile[y*this.width+x];
    },

    getAttrib: function(x, y){
        return this.attrib[y*this.width+x];
    },

    writeAttrib: function(index, value){
        var basex = (index % 8) << 2;
        var basey = (index >> 3) << 2;
        var add;
        var tx, ty;

        for (var sqy=0;sqy<2;sqy++) {
            for (var sqx=0;sqx<2;sqx++) {
                add = (value>>((sqy<<2)+(sqx<<1)))&3;
                for (var y=0;y<2;y++) {
                    for (var x=0;x<2;x++) {
                        tx = basex+(sqx<<1)+x;
                        ty = basey+(sqy<<1)+y;
                        this.attrib[ty*this.width+tx] = (add<<2)&12;
                    }
                }
            }
        }
    }
};


JSNES2.PPU.PaletteTable = function() {
    this.curTable = JSNES2.Utils.newClearArray(64);
    this.emphTable = JSNES2.Utils.newClearArray(8);
    this.currentEmph = -1;
};

JSNES2.PPU.PaletteTable.prototype = {
    NTSC_TABLE: [0x525252, 0xB40000, 0xA00000, 0xB1003D, 0x740069, 0x00005B, 0x00005F, 0x001840, 0x002F10, 0x084A08, 0x006700, 0x124200, 0x6D2800, 0x000000, 0x000000, 0x000000, 0xC4D5E7, 0xFF4000, 0xDC0E22, 0xFF476B, 0xD7009F, 0x680AD7, 0x0019BC, 0x0054B1, 0x006A5B, 0x008C03, 0x00AB00, 0x2C8800, 0xA47200, 0x000000, 0x000000, 0x000000, 0xF8F8F8, 0xFFAB3C, 0xFF7981, 0xFF5BC5, 0xFF48F2, 0xDF49FF, 0x476DFF, 0x00B4F7, 0x00E0FF, 0x00E375, 0x03F42B, 0x78B82E, 0xE5E218, 0x787878, 0x000000, 0x000000, 0xFFFFFF, 0xFFF2BE, 0xF8B8B8, 0xF8B8D8, 0xFFB6FF, 0xFFC3FF, 0xC7D1FF, 0x9ADAFF, 0x88EDF8, 0x83FFDD, 0xB8F8B8, 0xF5F8AC, 0xFFFFB0, 0xF8D8F8, 0x000000, 0x000000],

    reset: function() {
        this.setEmphasis(0);
    },

    loadNTSCPalette: function() {
        this.curTable = this.NTSC_TABLE.slice();
        this.makeTables();
        this.setEmphasis(0);
    },

    // PAL: na razie ta sama tablica co NTSC (TODO)
    loadPALPalette: function() {
        this.curTable = this.NTSC_TABLE.slice();
        this.makeTables();
        this.setEmphasis(0);
    },

    makeTables: function(){
        var r, g, b, col, i, redF, greenF, blueF;

        // Tablica kolorow ma format 0xBBGGRR (tak czyta ja ui.writeFrame), wiec getRed() zwraca
        // kanal NIEBIESKI, a getBlue() kanal CZERWONY. Ponizej czynniki sa nazwane wg prawdziwych kanalow.

        // Calculate a table for each possible emphasis setting:
        for (var emph = 0; emph < 8; emph++) {
            // Bit 0 = emphasize red, bit 1 = green, bit 2 = blue ($2001 bits 5-7, NTSC):
            // emfazowany kanal zostaje, pozostale dwa sa przyciemniane.
            redF = 1.0;
            greenF = 1.0;
            blueF = 1.0;
            if (emph & 1) {
                greenF *= 0.75;
                blueF *= 0.75;
            }
            if (emph & 2) {
                redF *= 0.75;
                blueF *= 0.75;
            }
            if (emph & 4) {
                redF *= 0.75;
                greenF *= 0.75;
            }
            this.emphTable[emph] = JSNES2.Utils.newClearArray(64);

            // Calculate table:
            for (i = 0; i < 64; i++) {
                col = this.curTable[i];
                r = Math.floor(this.getRed(col) * blueF);    // getRed() = kanal niebieski
                g = Math.floor(this.getGreen(col) * greenF);
                b = Math.floor(this.getBlue(col) * redF);    // getBlue() = kanal czerwony
                this.emphTable[emph][i] = this.getRgb(r, g, b);
            }
        }
    },

    setEmphasis: function(emph){
        if (emph != this.currentEmph) {
            this.currentEmph = emph;
            for (var i = 0; i < 64; i++) {
                this.curTable[i] = this.emphTable[emph][i];
            }
        }
    },

    getEntry: function(yiq){
        return this.curTable[yiq];
    },

    getRed: function(rgb){
        return (rgb>>16)&0xFF;
    },

    getGreen: function(rgb){
        return (rgb>>8)&0xFF;
    },

    getBlue: function(rgb){
        return rgb&0xFF;
    },

    getRgb: function(r, g, b){
        return ((r<<16)|(g<<8)|(b));
    },

    loadDefaultPalette: function(){
        var rgb = [
            [117,117,117],[ 39, 27,143],[  0,  0,171],[ 71,  0,159],
            [143,  0,119],[171,  0, 19],[167,  0,  0],[127, 11,  0],
            [ 67, 47,  0],[  0, 71,  0],[  0, 81,  0],[  0, 63, 23],
            [ 27, 63, 95],[  0,  0,  0],[  0,  0,  0],[  0,  0,  0],
            [188,188,188],[  0,115,239],[ 35, 59,239],[131,  0,243],
            [191,  0,191],[231,  0, 91],[219, 43,  0],[203, 79, 15],
            [139,115,  0],[  0,151,  0],[  0,171,  0],[  0,147, 59],
            [  0,131,139],[  0,  0,  0],[  0,  0,  0],[  0,  0,  0],
            [255,255,255],[ 63,191,255],[ 95,151,255],[167,139,253],
            [247,123,255],[255,119,183],[255,119, 99],[255,155, 59],
            [243,191, 63],[131,211, 19],[ 79,223, 75],[ 88,248,152],
            [  0,235,219],[  0,  0,  0],[  0,  0,  0],[  0,  0,  0],
            [255,255,255],[171,231,255],[199,215,255],[215,203,255],
            [255,199,255],[255,199,219],[255,191,179],[255,219,171],
            [255,231,163],[227,255,163],[171,243,191],[179,255,207],
            [159,255,243],[  0,  0,  0],[  0,  0,  0],[  0,  0,  0]
        ];
        for (var i = 0; i < 64; i++) {
            this.curTable[i] = this.getRgb(rgb[i][0], rgb[i][1], rgb[i][2]);
        }

        this.makeTables();
        this.setEmphasis(0);
    }
};

JSNES2.PPU.Tile = function() {
    // Tile data:
    this.pix = JSNES2.Utils.newClearArray(64);

    this.fbIndex = null;
    this.tIndex = null;
    this.x = null;
    this.y = null;
    this.w = null;
    this.h = null;
    this.incX = null;
    this.incY = null;
    this.palIndex = null;
    this.tpri = null;
    this.c = null;
    this.initialized = false;
    this.opaque = JSNES2.Utils.newClearArray(8);
};

JSNES2.PPU.Tile.prototype = {
    setBuffer: function(scanline){
        for (this.y=0;this.y<8;this.y++) {
            this.setScanline(this.y,scanline[this.y],scanline[this.y+8]);
        }
    },

    // opaque[sline] = true tylko gdy zaden piksel w linii nie jest przezroczysty (kolor 0);
    // pozwala to rysowac cala linie kafla bez sprawdzania pikseli.
    setScanline: function(sline, b1, b2){
        this.initialized = true;
        var base = sline << 3;
        var opaque = true;
        var px;
        for (var x = 0; x < 8; x++) {
            px = ((b1 >> (7 - x)) & 1) + (((b2 >> (7 - x)) & 1) << 1);
            this.pix[base + x] = px;
            if (px == 0) {
                opaque = false;
            }
        }
        this.opaque[sline] = opaque;
    },

    render: function(buffer, srcx1, srcy1, srcx2, srcy2, dx, dy, palAdd, palette, flipHorizontal, flipVertical, pri, priTable) {

        if (dx<-7 || dx>=256 || dy<-7 || dy>=240) {
            return;
        }

        this.w=srcx2-srcx1;
        this.h=srcy2-srcy1;

        if (dx<0) {
            srcx1-=dx;
        }
        if (dx+srcx2>=256) {
            srcx2=256-dx;
        }

        if (dy<0) {
            srcy1-=dy;
        }
        if (dy+srcy2>=240) {
            srcy2=240-dy;
        }
        switch((flipHorizontal<<1)|flipVertical){
            case 0:
                this.fbIndex = (dy<<8)|dx;
                this.tIndex = 0;
                for (this.y=0;this.y<8;this.y++) {
                    for (this.x=0;this.x<8;this.x++) {
                        if (this.x>=srcx1 && this.x<srcx2 && this.y>=srcy1 && this.y<srcy2) {
                            this.palIndex = this.pix[this.tIndex];
                            this.tpri = priTable[this.fbIndex];
                            if (this.palIndex!=0 && pri<=(this.tpri&0xFF)) {
                                buffer[this.fbIndex] = palette[this.palIndex+palAdd];
                                this.tpri = (this.tpri&0xF00)|pri;
                                priTable[this.fbIndex] =this.tpri;
                            }
                        }
                        this.fbIndex++;
                        this.tIndex++;
                    }
                    this.fbIndex-=8;
                    this.fbIndex+=256;
                }
                return;
            case 2:
                this.fbIndex = (dy<<8)|dx;
                this.tIndex = 7;
                for (this.y=0;this.y<8;this.y++) {
                    for (this.x=0;this.x<8;this.x++) {
                        if (this.x>=srcx1 && this.x<srcx2 && this.y>=srcy1 && this.y<srcy2) {
                            this.palIndex = this.pix[this.tIndex];
                            this.tpri = priTable[this.fbIndex];
                            if (this.palIndex!=0 && pri<=(this.tpri&0xFF)) {
                                buffer[this.fbIndex] = palette[this.palIndex+palAdd];
                                this.tpri = (this.tpri&0xF00)|pri;
                                priTable[this.fbIndex] =this.tpri;
                            }
                        }
                        this.fbIndex++;
                        this.tIndex--;
                    }
                    this.fbIndex-=8;
                    this.fbIndex+=256;
                    this.tIndex+=16;
                }
                return;
            case 1:
                this.fbIndex = (dy<<8)|dx;
                this.tIndex = 56;
                for (this.y=0;this.y<8;this.y++) {
                    for (this.x=0;this.x<8;this.x++) {
                        if (this.x>=srcx1 && this.x<srcx2 && this.y>=srcy1 && this.y<srcy2) {
                            this.palIndex = this.pix[this.tIndex];
                            this.tpri = priTable[this.fbIndex];
                            if (this.palIndex!=0 && pri<=(this.tpri&0xFF)) {
                                buffer[this.fbIndex] = palette[this.palIndex+palAdd];
                                this.tpri = (this.tpri&0xF00)|pri;
                                priTable[this.fbIndex] =this.tpri;
                            }
                        }
                        this.fbIndex++;
                        this.tIndex++;
                    }
                    this.fbIndex-=8;
                    this.fbIndex+=256;
                    this.tIndex-=16;
                }
                return;
            default:
                this.fbIndex = (dy<<8)|dx;
                this.tIndex = 63;
                for (this.y=0;this.y<8;this.y++) {
                    for (this.x=0;this.x<8;this.x++) {
                        if (this.x>=srcx1 && this.x<srcx2 && this.y>=srcy1 && this.y<srcy2) {
                            this.palIndex = this.pix[this.tIndex];
                            this.tpri = priTable[this.fbIndex];
                            if (this.palIndex!=0 && pri<=(this.tpri&0xFF)) {
                                buffer[this.fbIndex] = palette[this.palIndex+palAdd];
                                this.tpri = (this.tpri&0xF00)|pri;
                                priTable[this.fbIndex] =this.tpri;
                            }
                        }
                        this.fbIndex++;
                        this.tIndex--;
                    }
                    this.fbIndex-=8;
                    this.fbIndex+=256; 
                }
                return;
        }

    }
};
