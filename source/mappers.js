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

JSNES2.Mappers = {};

JSNES2.Mappers[0] = function(nes) {
    this.nes = nes;
    this.openbus = 0;
    this.ramMirroring = 1;
};

JSNES2.Mappers[0].prototype = {
    // Wartosci domyslne (mappery nadpisujace reset() nie musza ich juz inicjowac)
    joy1StrobeState: 0,
    joy2StrobeState: 0,
    joypadLastWrite: 0,
    mousePressed: false,
    mouseX: null,
    mouseY: null,

    reset: function() {
        this.joy1StrobeState = 0;
        this.joy2StrobeState = 0;
        this.joypadLastWrite = 0;

        this.mousePressed = false;
        this.mouseX = null;
        this.mouseY = null;
    },

    write: function(address, value) {
        switch (address & 0xF000) {
            case 0x0000:
            case 0x1000:
            case 0x2000:
            case 0x3000:
            case 0x4000:
                this.writelow(address, value);
                return;
            case 0x6000:
            case 0x7000:
                if (this.nes.rom.batteryRam && this.nes.rom.batteryRamWritable) {
                    this.nes.cpu.mem[address] = value;
                    this.nes.rom.writeBatteryRam(address,value);
                }
                return;
            default:
                return;
        }
    },

    writelow: function(address, value) {
        if(this.subwrite(address, value) == 0) {
            this.nes.cpu.mem[address] = value;
        }
    },

    subwrite: function(address, value) {
        switch (address & 0xF000) {
            case 0x0000:
            case 0x1000:
                if(this.ramMirroring){
                    address&=0x7FF;
                    this.nes.cpu.mem[address+0x0000]=value;
                    this.nes.cpu.mem[address+0x0800]=value;
                    this.nes.cpu.mem[address+0x1000]=value;
                    this.nes.cpu.mem[address+0x1800]=value;
                }else{
                    this.nes.cpu.mem[address]=value;
                }
                return 1;
            case 0x2000:
            case 0x3000:
                address = 0x2000 + (address & 0x7);
                this.regWrite(address, value);
                return 1;
            case 0x4000:
                if (address <= 0x4017) {
                    this.regWrite(address, value);
                    return 1;
                }
                return 0;
            default: return 0;
        }
    },

    load: function(address) {
        address &= 0xFFFF;
        switch (address & 0xF000) {
            case 0x0000:
            case 0x1000:
                if(this.ramMirroring){
                    address&=0x7FF;
                }
                return this.nes.cpu.mem[address];
            case 0x2000:
            case 0x3000:
                return this.regLoad(address);
            case 0x4000:
                if (address <= 0x4017) {
                    return this.regLoad(address);
                }
                // 0x4018 - 0x4FFF: open bus
                this.openbus=address>>8;
                return this.openbus;
            case 0x5000:
                this.openbus=address>>8;
                return this.openbus;
            case 0x6000:
            case 0x7000:
                if (!this.nes.rom.batteryRam) {
                    this.openbus=address>>8;
                    return this.openbus;
                }
                return this.nes.cpu.mem[address];
            default:
                return this.nes.cpu.mem[address];
        }
    },

    regLoad: function(address) {
        switch (address & 0xF000) {
            case 0x2000:
            case 0x3000:
                // PPU Registers
                switch (address & 0x7) {
                    case 0x0:
                        this.nes.ppu.openbus = this.nes.cpu.mem[0x2000];
                        break;
                    case 0x2:
                        this.nes.ppu.readStatusRegister();
                        break;
                    case 0x4:
                        this.nes.ppu.sramLoad();
                        break;
                    case 0x7:
                        this.nes.ppu.vramLoad();
                        break;
                    default: break;
                }
                return this.nes.ppu.openbus;
            case 0x4000:
                switch (address) {
                    case 0x4015:
                        return this.nes.papu.readReg(address);
                    case 0x4016:
                        return this.joy1Read() | 0x40;
                    case 0x4017:
                        return this.joy2Read() | 0x40;
                    default: break;
                }
                break;
            default: break;
        }
        this.openbus=address>>8;
        return this.openbus;
    },

    regWrite: function(address, value) {
        switch (address) {
            case 0x2000:
                // PPU Control register 1
                this.nes.cpu.mem[address] = value;
                this.nes.ppu.updateControlReg1(value);
                this.nes.ppu.openbus = value;
                return;
            case 0x2001:
                // PPU Control register 2
                this.nes.ppu.updateControlReg2(value);
                this.nes.ppu.openbus = value;
                return;
            case 0x2002:
                this.nes.ppu.openbus = value;
                return;
            case 0x2003:
                // Set Sprite RAM address:
                this.nes.ppu.writeSRAMAddress(value);
                this.nes.ppu.openbus = value;
                return;
            case 0x2004:
                // Write to Sprite RAM:
                this.nes.ppu.sramWrite(value);
                this.nes.ppu.openbus = value;
                return;
            case 0x2005:
                // Screen Scroll offsets:
                this.nes.ppu.scrollWrite(value);
                this.nes.ppu.openbus = value;
                return;
            case 0x2006:
                // Set VRAM address:
                this.nes.ppu.writeVRAMAddress(value);
                this.nes.ppu.openbus = value;
                return;
            case 0x2007:
                // Write to VRAM:
                this.nes.ppu.vramWrite(value);
                this.nes.ppu.openbus = value;
                return;
            case 0x4014:
                // Sprite Memory DMA Access
                this.nes.ppu.sramDMA(value);
                return;
            case 0x4015:
                // Sound Channel Switch, DMC Status
                this.nes.papu.writeReg(address, value);
                return;
            case 0x4016:
                // Joystick 1 + Strobe
                if ((value&1) == 0 && (this.joypadLastWrite&1) == 1) {
                    this.joy1StrobeState = 0;
                    this.joy2StrobeState = 0;
                }
                this.joypadLastWrite = value;
                return;
            case 0x4017:
                // Sound channel frame sequencer:
                this.nes.papu.writeReg(address, value);
                return;
            default:
                // Sound registers
                if (address >= 0x4000 && address <= 0x4017) {
                    this.nes.papu.writeReg(address,value);
                }
                return;
        }
    },

    joy1Read: function() {
        var ret;

        switch (this.joy1StrobeState) {
            case 0:
            case 1:
            case 2:
            case 3:
            case 4:
            case 5:
            case 6:
            case 7:
                ret = this.nes.keyboard.state1[this.joy1StrobeState];
                break;
            case 8:
            case 9:
            case 10:
            case 11:
            case 12:
            case 13:
            case 14:
            case 15:
            case 16:
            case 17:
            case 18:
                ret = 0;
                break;
            case 19:
                ret = 1;
                break;
            default:
                ret = 0;
        }

        this.joy1StrobeState++;
        if (this.joy1StrobeState == 24) {
            this.joy1StrobeState = 0;
        }

        return ret;
    },

    joy2Read: function() {
        var ret;

        switch (this.joy2StrobeState) {
            case 0:
            case 1:
            case 2:
            case 3:
            case 4:
            case 5:
            case 6:
            case 7:
                ret = this.nes.keyboard.state2[this.joy2StrobeState];
                break;
            case 8:
            case 9:
            case 10:
            case 11:
            case 12:
            case 13:
            case 14:
            case 15:
            case 16:
            case 17:
            case 18:
                ret = 0;
                break;
            case 19:
                ret = 1;
                break;
            default:
                ret = 0;
        }

        this.joy2StrobeState++;
        if (this.joy2StrobeState == 24) {
            this.joy2StrobeState = 0;
        }

        return ret;
    },

    MapperValid: function() {
        return this.MapperValid0(0);
    },

    MapperValid0: function(i) {
        if (!this.nes.rom.valid || i) {
            alert(this.nes.rom.mapperName[this.nes.rom.mapperType]+": Invalid ROM! Unable to load.");
            return 1;
        }
        return 0;
    },

    loadROM: function() {
        if (this.MapperValid0(this.nes.rom.romCount < 1)) return;
        this.loadPRGROM();
        this.loadCHRROM();
        this.nes.rom.loadBatteryRam();
        this.nes.cpu.requestIrq(this.nes.cpu.IRQ_RESET);
    },

    loadPRGROM: function() {
        if (this.nes.rom.romCount > 1) {
            // Load the two first banks into memory.
            this.loadRomBank(0, 0x8000);
            this.loadRomBank(1, 0xC000);
        }
        else {
            // Load the one bank into both memory locations:
            this.loadRomBank(0, 0x8000);
            this.loadRomBank(0, 0xC000);
        }
    },

    loadCHRROM: function() {
        if (this.nes.rom.vromCount > 0) {
            if (this.nes.rom.vromCount == 1) {
                this.loadVromBank(0,0x0000);
                this.loadVromBank(0,0x1000);
            }
            else {
                this.loadVromBank(0,0x0000);
                this.loadVromBank(1,0x1000);
            }
        }
    },

    loadRomBank: function(bank, address) {
        // Loads a ROM bank into the specified address.
        bank %= this.nes.rom.romCount;
        JSNES2.Utils.copyArrayElements(this.nes.rom.rom[bank], 0, this.nes.cpu.mem, address, 16384);
    },

    loadVromBank: function(bank, address) {
        if (this.nes.rom.vromCount == 0) {
            return;
        }
        this.nes.ppu.triggerRendering();

        JSNES2.Utils.copyArrayElements(this.nes.rom.vrom[bank % this.nes.rom.vromCount],
            0, this.nes.ppu.vramMem, address, 4096);

        var vromTile = this.nes.rom.vromTile[bank % this.nes.rom.vromCount];
        JSNES2.Utils.copyArrayElements(vromTile, 0, this.nes.ppu.ptTile,address >> 4, 256);
    },

    load32kRomBank: function(bank, address) {
        this.loadRomBank((bank*2) % this.nes.rom.romCount, address);
        this.loadRomBank((bank*2+1) % this.nes.rom.romCount, address+16384);
    },

    // bank4kStart - numer banku 4KB, ladowane sa dwa kolejne banki 4KB (8KB)
    load8kVromBank: function(bank4kStart, address) {
        if (this.nes.rom.vromCount == 0) {
            return;
        }
        this.nes.ppu.triggerRendering();
        this.loadVromBank((bank4kStart) % this.nes.rom.vromCount, address);
        this.loadVromBank((bank4kStart + 1) % this.nes.rom.vromCount,address + 4096);
    },

    load1kVromBank: function(bank1k, address) {
        if (this.nes.rom.vromCount == 0) {
            return;
        }
        this.nes.ppu.triggerRendering();

        var bank4k = (bank1k >> 2) % this.nes.rom.vromCount;
        var bankoffset = (bank1k % 4) << 10;
        JSNES2.Utils.copyArrayElements(this.nes.rom.vrom[bank4k], bankoffset, this.nes.ppu.vramMem, address, 1024);

        // Update tiles:
        var vromTile = this.nes.rom.vromTile[bank4k];
        var baseIndex = address >> 4;
        for (var i = 0; i < 64; i++) {
            this.nes.ppu.ptTile[baseIndex+i] = vromTile[((bank1k%4) << 6) + i];
        }
    },

    load2kVromBank: function(bank2k, address) {
        if (this.nes.rom.vromCount == 0) {
            return;
        }
        this.nes.ppu.triggerRendering();

        var bank4k = (bank2k >> 1) % this.nes.rom.vromCount;
        var bankoffset = (bank2k % 2) << 11;
        JSNES2.Utils.copyArrayElements(this.nes.rom.vrom[bank4k], bankoffset,this.nes.ppu.vramMem, address, 2048);

        // Update tiles:
        var vromTile = this.nes.rom.vromTile[bank4k];
        var baseIndex = address >> 4;
        for (var i = 0; i < 128; i++) {
            this.nes.ppu.ptTile[baseIndex+i] = vromTile[((bank2k%2) << 7) + i];
        }
    },

    load8kRomBank: function(bank8k, address) {
        var bank16k = (bank8k >> 1) % this.nes.rom.romCount;
        var offset = (bank8k % 2) << 13;
        JSNES2.Utils.copyArrayElements(this.nes.rom.rom[bank16k], offset,this.nes.cpu.mem, address, 8192);
    },

    clockIrqCounter: function() {
        // background visibe and sprite visibe
        // prerender + visible scanlines
    },

    latchAccess: function(address) {
        // ppu address
        return 1;
    },

    syncV: function(scanline) {
       //all scanlines
    }
};


JSNES2.Mappers[1] = function(nes) {
    this.nes = nes;
    this.regBuffer = null;
    this.regBufferCounter = null;
    this.mirroring = null;
    this.oneScreenMirroring = null;
    this.prgSwitchingArea = null;
    this.prgSwitchingSize = null;
    this.vromSwitchingSize = null;
    this.romSelectionReg0 = null;
    this.romSelectionReg1 = null;
    this.romBankSelect = null;
    this.reset();
};

JSNES2.Mappers[1].prototype = new JSNES2.Mappers[0]();

JSNES2.Mappers[1].prototype.reset = function() {
    JSNES2.Mappers[0].prototype.reset.apply(this);
    this.regBuffer = 0;
    this.regBufferCounter = 0;
    // -1: pierwszy zapis rejestru sterujacego zawsze ustawia mirroring w PPU
    this.mirroring = -1;
    this.oneScreenMirroring = 0;
    this.prgSwitchingArea = 1;
    this.prgSwitchingSize = 1;
    this.vromSwitchingSize = 0;
    this.romSelectionReg0 = 0;
    this.romSelectionReg1 = 0;
    this.romBankSelect = 0;
};

JSNES2.Mappers[1].prototype.write = function(address, value) {
    if(address<0x8000){
        JSNES2.Mappers[0].prototype.write.apply(this, arguments);
        return;
    }
    if ((value & 128) != 0) {
        // Reset: zapis z ustawionym bitem 7 (pod dowolny adres) ustawia tryb PRG 16KB/staly ostatni bank
        this.regBufferCounter = 0;
        this.regBuffer = 0;
        this.prgSwitchingArea = 1;
        this.prgSwitchingSize = 1;
    } else {
        this.regBuffer = (this.regBuffer & (0xFF - (1 << this.regBufferCounter))) | ((value & 1) << this.regBufferCounter);
        this.regBufferCounter++;
        if (this.regBufferCounter == 5) {
            this.setReg(this.getRegNumber(address), this.regBuffer);
            this.regBuffer = 0;
            this.regBufferCounter = 0;
        }
    }
};

JSNES2.Mappers[1].prototype.setReg = function(reg, value) {
    var tmp;
    switch (reg) {
        case 0:
            // Control
            tmp = value & 3;
            if (tmp != this.mirroring) {
                this.mirroring = tmp;
                switch (this.mirroring&3) {
                    case 0:
                        this.oneScreenMirroring = 1;
                        this.nes.ppu.setMirroring( this.nes.rom.SINGLESCREEN_MIRRORING);
                        break;
                    case 1:
                        this.oneScreenMirroring = 1;
                        this.nes.ppu.setMirroring( this.nes.rom.SINGLESCREEN_MIRRORING2);
                        break;
                    case 2:
                        this.nes.ppu.setMirroring(this.nes.rom.VERTICAL_MIRRORING);
                        break;
                    case 3:
                        this.nes.ppu.setMirroring(this.nes.rom.HORIZONTAL_MIRRORING);
                        break;
                    default: break;
                }
            }
            this.prgSwitchingArea = (value >> 2) & 1;
            this.prgSwitchingSize = (value >> 3) & 1;
            this.vromSwitchingSize = (value >> 4) & 1;
            return;
        case 1:
            // CHR bank 0
            this.romSelectionReg0 = (value >> 4) & 1;
            if (this.nes.rom.vromCount > 0) {
                if (this.vromSwitchingSize == 0) {
                    // tryb 8KB: bit 0 ignorowany
                    this.loadVromBank(value & 0x1E, 0x0000);
                    this.loadVromBank((value & 0x1E) | 1, 0x1000);
                } else {
                    // tryb 4KB
                    this.loadVromBank(value & 0x1F, 0x0000);
                }
            }
            return;
        case 2:
            // CHR bank 1 (tylko w trybie 4KB)
            this.romSelectionReg1 = (value >> 4) & 1;
            if (this.nes.rom.vromCount > 0) {
                if (this.vromSwitchingSize == 1) {
                    this.loadVromBank(value & 0x1F, 0x1000);
                }
            }
            return;
        default:
            // PRG bank
            this.nes.rom.batteryRam = ((~value) >> 4) & 1;
            var bank = value & 0xF;
            var baseBank = 0;
            if (this.nes.rom.romCount >= 32) {
                if (this.vromSwitchingSize == 0) {
                    baseBank = this.romSelectionReg0 << 4;
                }else{
                    baseBank = (this.romSelectionReg0 | (this.romSelectionReg1 << 1)) << 4;
                }
            }
            else if (this.nes.rom.romCount >= 16) {
                baseBank = this.romSelectionReg0 << 4;
            }
            if (this.prgSwitchingSize == 0) {
                this.load32kRomBank((baseBank|bank)>>1, 0x8000);
            }else{
                if (this.prgSwitchingArea == 0) {
                    this.loadRomBank(baseBank|bank,0xC000);
                    this.loadRomBank(0|baseBank,0x8000);
                }else{
                    this.loadRomBank(baseBank|bank,0x8000);
                    this.loadRomBank(baseBank|0xF,0xC000);
                }
            }
            return;
    }
};

JSNES2.Mappers[1].prototype.getRegNumber = function(address) {
    switch (address & 0xF000) {
        case 0x8000:
        case 0x9000:
            return 0;
        case 0xA000:
        case 0xB000:
            return 1;
        case 0xC000:
        case 0xD000:
            return 2;
        default:
            return 3;
    }
};

JSNES2.Mappers[1].prototype.loadROM = function() {
    if (this.MapperValid()) return;
    this.load8kRomBank(0, 0x8000);
    this.load8kRomBank(1, 0xA000);
    if((this.nes.rom.romCount<<4)<512){
        this.load8kRomBank((this.nes.rom.romCount<<1)- 2, 0xC000);
        this.load8kRomBank((this.nes.rom.romCount<<1)- 1, 0xE000);
    }else{
        this.load8kRomBank(30, 0xC000);
        this.load8kRomBank(31, 0xE000);
    }
    this.loadCHRROM();
    this.nes.rom.loadBatteryRam();
    this.nes.cpu.requestIrq(this.nes.cpu.IRQ_RESET);
};

JSNES2.Mappers[2] = function(nes) {
    this.nes = nes;
};

JSNES2.Mappers[2].prototype = new JSNES2.Mappers[0]();

JSNES2.Mappers[2].prototype.write = function(address, value) {
    switch(address&0xF000){
        case 0x0000:
        case 0x1000:
        case 0x2000:
        case 0x3000:
        case 0x4000:
        case 0x5000:
        case 0x6000:
        case 0x7000:
            JSNES2.Mappers[0].prototype.write.apply(this, arguments);
            return;
        default:
            this.loadRomBank(value, 0x8000);
            return;
    }
};

JSNES2.Mappers[2].prototype.loadROM = function() {
    if (this.MapperValid()) return;
    this.loadRomBank(0, 0x8000);
    this.loadRomBank(this.nes.rom.romCount - 1, 0xC000);
    this.loadCHRROM();
    this.nes.rom.loadBatteryRam();
    this.nes.cpu.requestIrq(this.nes.cpu.IRQ_RESET);
};

JSNES2.Mappers[3] = function(nes) {
    this.nes = nes;
};

JSNES2.Mappers[3].prototype = new JSNES2.Mappers[0]();

JSNES2.Mappers[3].prototype.write = function(address, value) {
    if (address < 0x8000) {
        JSNES2.Mappers[0].prototype.write.apply(this, arguments);
        return;
    }
    this.load8kVromBank(value<<1, 0x0000);
};

JSNES2.Mappers[4] = function(nes) {
    this.nes = nes;
    this.num_8k_banks = this.nes.rom.romCount << 1;

    this.CMD_SEL_2_1K_VROM_0000 = 0;
    this.CMD_SEL_2_1K_VROM_0800 = 1;
    this.CMD_SEL_1K_VROM_1000 = 2;
    this.CMD_SEL_1K_VROM_1400 = 3;
    this.CMD_SEL_1K_VROM_1800 = 4;
    this.CMD_SEL_1K_VROM_1C00 = 5;
    this.CMD_SEL_ROM_PAGE1 = 6;
    this.CMD_SEL_ROM_PAGE2 = 7;

    this.command = null;
    this.prgAddressSelect = null;
    this.chrAddressSelect = null;
    this.prgAddressChanged = null;
    this.irqCounter = null;
    this.irqCounterNew = null;
    this.irqEnable = null;
    this.patch = null;
    this.patch2 = null;
    this.m12 = null;
    this.dbzL0 = null;
    this.dbzL1 = null;
    this.reset();
};

JSNES2.Mappers[4].prototype = new JSNES2.Mappers[0]();

JSNES2.Mappers[4].prototype.load = function(address) {
    address &= 0xFFFF;
    switch (address & 0xF000) {
        case 0x0000:
        case 0x1000:
            if(this.ramMirroring){
                address&=0x7FF;
            }
            return this.nes.cpu.mem[address];
        case 0x2000:
        case 0x3000:
            return this.regLoad(address);
        case 0x4000:
            if (address <= 0x4017) {
                 return this.regLoad(address);
            }
            this.openbus=address>>8;
            return this.openbus;
        case 0x5000:
            return this.nes.cpu.mem[address];
        case 0x6000:
        case 0x7000:
            if (!this.nes.rom.batteryRam) {
                this.openbus=address>>8;
                return this.openbus;
            }
            return this.nes.cpu.mem[address];
        default:
            return this.nes.cpu.mem[address];
    }
};

JSNES2.Mappers[4].prototype.write = function(address, value) {
    if((this.m12==1)&&(address>=0x4100)&&(address<0x6000)){
        this.dbzL0 = (value&0x01)<<8;
        this.dbzL1 = (value&0x10)<<4;
        return;
    }
    if((address>=0x5000)&&(address<0x6000)){
        this.nes.cpu.mem[address]=value;
        return;
    }
    if (address < 0x8000) {
        JSNES2.Mappers[0].prototype.write.apply(this, arguments);
        return;
    }
    switch (address & 0xE001) {
        case 0x8000:
            this.command = value & 7;
            var tmp = (value & 0x40)<<8;
            if (tmp != this.prgAddressSelect) {
                this.prgAddressSelect = tmp;
                this.prgAddressChanged = 1;
            }
            this.chrAddressSelect = (value >> 7) & 1;
            return;
        case 0x8001:
            this.executeCommand(this.command, value);
            return;
        case 0xA000:
            if(this.nes.rom.getMirroringType()==this.nes.rom.FOURSCREEN_MIRRORING) return;
            if((value&1)==0){
                this.nes.ppu.setMirroring(this.nes.rom.VERTICAL_MIRRORING);
            }else{
                this.nes.ppu.setMirroring(this.nes.rom.HORIZONTAL_MIRRORING);
            }
            return;
        case 0xA001:
            this.nes.rom.batteryRam=(value>>7)&1;
            this.nes.rom.batteryRamWritable=((~value)>>6)&1;
            return;
        case 0xC000:
            switch(this.patch){
                default:
                case 0:
                    this.irqCounter=value;
                    return;
                case 1:
                    this.irqCounterNew=value;
                    // celowy "przepadek" do case 3 (zachowanie z oryginalu)
                case 3:
                    this.irqCounterNew=(value&7)+7;
                    return;
            }
        case 0xC001:
            if(this.patch==0){
                this.irqCounterNew=value;
                return;
            }
            this.irqCounter = 0;
            return;
        case 0xE000:
            this.irqEnable = 0;
            return;
        case 0xE001:
            this.irqEnable = 1;
            return;
        default:
            this.nes.stop();
            this.nes.reloadRom();
            this.nes.start();
            return;
    }
};

JSNES2.Mappers[4].prototype.clockIrqCounter = function() {
    switch(this.irqCounter) {
        case 0:
            if (this.irqEnable == 1){
                if(this.patch2!=1) this.irqCounter = this.irqCounterNew;
                if (this.irqCounter == 0){
                    this.nes.cpu.requestIrq(this.nes.cpu.IRQ_NORMAL);
                }
            }
            return;
        case 1:
            --this.irqCounter;
            if (this.irqEnable == 1){
                this.nes.cpu.requestIrq(this.nes.cpu.IRQ_NORMAL);
            }
            return;
        default:
            --this.irqCounter;
            return;
    }
};

JSNES2.Mappers[4].prototype.executeCommand = function(cmd, arg) {
    var i,a,b;

    i=this.chrAddressSelect;
    a=i?this.dbzL1:this.dbzL0;
    b=i?this.dbzL0:this.dbzL1;
    switch (cmd) {
        case this.CMD_SEL_2_1K_VROM_0000:
            this.load1kVromBank((arg&0xFE)|a, 0x0000^(i*0x1000));
            this.load1kVromBank(arg|1|a, 0x0400^(i*0x1000));
            return;
        case this.CMD_SEL_2_1K_VROM_0800:
            this.load1kVromBank((arg&0xFE)|a, 0x0800^(i*0x1000));
            this.load1kVromBank(arg|1|a, 0x0C00^(i*0x1000));
            return;
        case this.CMD_SEL_1K_VROM_1000:
            this.load1kVromBank(arg|b, 0x1000^(i*0x1000));
            return;
        case this.CMD_SEL_1K_VROM_1400:
            this.load1kVromBank(arg|b, 0x1400^(i*0x1000));
            return;
        case this.CMD_SEL_1K_VROM_1800:
            this.load1kVromBank(arg|b, 0x1800^(i*0x1000));
            return;
        case this.CMD_SEL_1K_VROM_1C00:
            this.load1kVromBank(arg|b, 0x1C00^(i*0x1000));
            return;
        case this.CMD_SEL_ROM_PAGE1:
            if (this.prgAddressChanged) {
                this.load8kRomBank(this.num_8k_banks-2,0xC000&(~this.prgAddressSelect));
                this.prgAddressChanged = 0;
            }
            this.load8kRomBank(arg,0x8000|this.prgAddressSelect);
            return;
        case this.CMD_SEL_ROM_PAGE2:
            this.load8kRomBank(arg, 0xA000);
            return;
        default: return;
    }
};

JSNES2.Mappers[4].prototype.loadROM = function() {
    if (this.MapperValid()) return;
    this.load8kRomBank(0, 0x8000);
    this.load8kRomBank(1, 0xA000);
    this.load8kRomBank(this.num_8k_banks - 2, 0xC000);
    this.load8kRomBank(this.num_8k_banks - 1, 0xE000);
    this.load8kVromBank(0, 0x0000);
    this.nes.rom.loadBatteryRam();
    switch(this.nes.rom.crc32){
        case 0xE4B3A43B:
            this.m12=1;         //only mapper 12
        case 0x1EDBDD2A:
        case 0xF1233D1E:
        case 0xEF69ECE3:
            this.patch = 1;
            break;
        case 0xE5F61927:
            this.patch = 2;
            break;
        case 0x0EBDE143:
            this.patch2 = 1;
            break;
        default:
            this.patch = 0;
            break;
    }
    this.nes.cpu.requestIrq(this.nes.cpu.IRQ_RESET);
};

JSNES2.Mappers[4].prototype.reset = function() {
    JSNES2.Mappers[0].prototype.reset.apply(this);
    this.command = 0;
    this.prgAddressSelect = 0;
    this.chrAddressSelect = 0;
    this.prgAddressChanged = 0;
    this.irqCounter = 0;
    this.irqCounterNew = 0;
    this.irqEnable = 0;
    this.patch = 0;
    this.patch2 = 0;
    this.m12 = 0;
    this.dbzL0 = 0;
    this.dbzL1 = 0;
};

JSNES2.Mappers[7] = function(nes) {
    this.nes = nes;
};

JSNES2.Mappers[7].prototype = new JSNES2.Mappers[0]();

JSNES2.Mappers[7].prototype.write = function(address, value) {
    if (address < 0x8000) {
        JSNES2.Mappers[0].prototype.write.apply(this, arguments);
        return;
    }
    var i=(value&0x7)<<1;
    this.loadRomBank(i,0x8000);
    this.loadRomBank(i|1,0xC000);
    if ((value & 0x10) == 0) {
        this.nes.ppu.setMirroring(this.nes.rom.SINGLESCREEN_MIRRORING);
    }else{
        this.nes.ppu.setMirroring(this.nes.rom.SINGLESCREEN_MIRRORING2);
    }
};

JSNES2.Mappers[7].prototype.loadROM=function(){
    if (this.MapperValid()) return;
    this.loadRomBank(0,0x8000);
    this.loadRomBank(1,0xC000);
    this.loadVromBank(0,0x0000);
    this.loadVromBank(1,0x1000);
    this.nes.cpu.requestIrq(this.nes.cpu.IRQ_RESET);
};

JSNES2.Mappers[8] = function(nes) {
    this.nes = nes;
};

JSNES2.Mappers[8].prototype = new JSNES2.Mappers[0]();

JSNES2.Mappers[8].prototype.loadROM = function() {
    if (this.MapperValid()) return;
    this.loadRomBank(0,0x8000);
    this.loadRomBank(1, 0xC000);
    this.loadVromBank(0,0x0000);
    this.loadVromBank(1,0x1000);
    this.nes.cpu.requestIrq(this.nes.cpu.IRQ_RESET);
};

JSNES2.Mappers[8].prototype.write = function(address, value) {
    if (address < 0x8000) {
        JSNES2.Mappers[0].prototype.write.apply(this, arguments);
        return;
    }
    this.loadRomBank((value & 0xf8) >> 3, 0x8000);
    var i=(value&7)<<1;
    this.loadVromBank(i,0x0000);
    this.loadVromBank(i|1,0x1000);
};

JSNES2.Mappers[9] = function(nes) {
    this.nes = nes;
    this.latchLo = 0xFE;
    this.latchHi = 0xFE;
    this.latchLoVal1 = 0;
    this.latchLoVal2 = 4;
    this.latchHiVal1 = 0;
    this.latchHiVal2 = 0;
};

JSNES2.Mappers[9].prototype = new JSNES2.Mappers[0]();

JSNES2.Mappers[9].prototype.write = function(address, value) {
    if (address < 0x8000) {
        JSNES2.Mappers[0].prototype.write.apply(this, arguments);
    } else {
        value &= 0xFF;
        switch (address & 0xF000) {
            case 0xA000:
                this.load8kRomBank(value, 0x8000);
                return;
            case 0xB000:
                this.latchLoVal1 = value;
                if (this.latchLo == 0xFD) {
                    this.loadVromBank(value, 0x0000);
                }
                return;
            case 0xC000:
                this.latchLoVal2 = value;
                if (this.latchLo == 0xFE) {
                    this.loadVromBank(value, 0x0000);
                }
                return;
            case 0xD000:
                this.latchHiVal1 = value;
                if (this.latchHi == 0xFD) {
                    this.loadVromBank(value, 0x1000);
                }
                return;
            case 0xE000:
                this.latchHiVal2 = value;
                if (this.latchHi == 0xFE) {
                    this.loadVromBank(value, 0x1000);
                }
                return;
            case 0xF000:
                if ((value & 0x1) == 0) {
                    this.nes.ppu.setMirroring(this.nes.rom.VERTICAL_MIRRORING);
                }else{
                    this.nes.ppu.setMirroring(this.nes.rom.HORIZONTAL_MIRRORING);
                }
                return;
            default: break;
        }
    }
};

JSNES2.Mappers[9].prototype.loadROM = function() {
    if (this.MapperValid()) return;
    var num_8k_banks = this.nes.rom.romCount << 1;
    this.load8kRomBank(0, 0x8000);
    this.load8kRomBank(num_8k_banks - 3, 0xA000);
    this.load8kRomBank(num_8k_banks - 2, 0xC000);
    this.load8kRomBank(num_8k_banks - 1, 0xE000);
    this.loadCHRROM();
    this.nes.rom.loadBatteryRam();
    this.nes.cpu.requestIrq(this.nes.cpu.IRQ_RESET);
};

JSNES2.Mappers[9].prototype.latchAccess = function(address) {
    if ((address & 0x1FF0) == 0x0FD0 && this.latchLo != 0xFD) {
        this.loadVromBank(this.latchLoVal1, 0x0000);
        this.latchLo = 0xFD;
    } else if ((address & 0x1FF0) == 0x0FE0 && this.latchLo != 0xFE) {
        this.loadVromBank(this.latchLoVal2, 0x0000);
        this.latchLo = 0xFE;
    } else if ((address & 0x1FF0) == 0x1FD0 && this.latchHi != 0xFD) {
        this.loadVromBank(this.latchHiVal1, 0x1000);
        this.latchHi = 0xFD;
    } else if ((address & 0x1FF0) == 0x1FE0 && this.latchHi != 0xFE) {
        this.loadVromBank(this.latchHiVal2, 0x1000);
        this.latchHi = 0xFE;
    }
    return 1;
};

JSNES2.Mappers[9].prototype.reset = function() {
    JSNES2.Mappers[0].prototype.reset.apply(this);
    this.latchLo = 0xFE;
    this.latchHi = 0xFE;
    this.latchLoVal1 = 0;
    this.latchLoVal2 = 4;
    this.latchHiVal1 = 0;
    this.latchHiVal2 = 0;
};

JSNES2.Mappers[10] = function(nes) {
    this.nes = nes;
    this.latchLo = 0xFE;
    this.latchHi = 0xFE;
    this.latchLoVal1 = 0;
    this.latchLoVal2 = 4;
    this.latchHiVal1 = 0;
    this.latchHiVal2 = 0;
};

JSNES2.Mappers[10].prototype = new JSNES2.Mappers[0]();

JSNES2.Mappers[10].prototype.write = function(address, value) {
        value &= 0xFF;
        switch (address & 0xF000) {
            case 0xA000:
                this.loadRomBank(value, 0x8000);
                return;
            case 0xB000:
                this.latchLoVal1 = value;
                if (this.latchLo == 0xFD) {
                    this.loadVromBank(value, 0x0000);
                }
                return;
            case 0xC000:
                this.latchLoVal2 = value;
                if (this.latchLo == 0xFE) {
                    this.loadVromBank(value, 0x0000);
                }
                return;
            case 0xD000:
                this.latchHiVal1 = value;
                if (this.latchHi == 0xFD) {
                    this.loadVromBank(value, 0x1000);
                }
                return;
            case 0xE000:
                this.latchHiVal2 = value;
                if (this.latchHi == 0xFE) {
                    this.loadVromBank(value, 0x1000);
                }
                return;
            case 0xF000:
                if ((value & 0x1) == 0) {
                    this.nes.ppu.setMirroring(this.nes.rom.VERTICAL_MIRRORING);
                }else{
                    this.nes.ppu.setMirroring(this.nes.rom.HORIZONTAL_MIRRORING);
                }
                return;
            default:
                JSNES2.Mappers[0].prototype.write.apply(this, arguments);
                return;
        }
};

JSNES2.Mappers[10].prototype.loadROM = function() {
    if (this.MapperValid()) return;
    this.loadRomBank(0, 0x8000);
    this.loadRomBank(this.nes.rom.romCount - 1, 0xC000);
    this.loadCHRROM();
    this.nes.rom.loadBatteryRam();
    this.nes.cpu.requestIrq(this.nes.cpu.IRQ_RESET);
};

JSNES2.Mappers[10].prototype.latchAccess = function(address) {
    var hi = address & 0x1000;   // 0 = lewa tablica wzorcow, 0x1000 = prawa
    address &= 0x0FF0;
    if (!hi) {
        if (address == 0xFD0) {
            this.latchLo = 0xFD;
            this.loadVromBank(this.latchLoVal1, 0x0000);
        } else if (address == 0xFE0) {
            this.latchLo = 0xFE;
            this.loadVromBank(this.latchLoVal2, 0x0000);
        }
    } else {
        if (address == 0xFD0) {
            this.latchHi = 0xFD;
            this.loadVromBank(this.latchHiVal1, 0x1000);
        } else if (address == 0xFE0) {
            this.latchHi = 0xFE;
            this.loadVromBank(this.latchHiVal2, 0x1000);
        }
    }
    return 1;
};

JSNES2.Mappers[10].prototype.reset = function() {
    JSNES2.Mappers[0].prototype.reset.apply(this);
    this.latchLo = 0xFE;
    this.latchHi = 0xFE;
    this.latchLoVal1 = 0;
    this.latchLoVal2 = 4;
    this.latchHiVal1 = 0;
    this.latchHiVal2 = 0;
};

JSNES2.Mappers[11] = function(nes) {
    this.nes = nes;
};

JSNES2.Mappers[11].prototype = new JSNES2.Mappers[0]();

JSNES2.Mappers[11].prototype.loadROM = function() {
    if (this.MapperValid()) return;
    this.loadRomBank(0,0x8000);
    this.loadRomBank(1,0xC000);
    this.loadVromBank(0,0x0000);
    this.loadVromBank(1,0x1000);
    this.nes.cpu.requestIrq(this.nes.cpu.IRQ_RESET);
};

JSNES2.Mappers[11].prototype.write = function(address, value) {
    if (address < 0x8000) {
        JSNES2.Mappers[0].prototype.write.apply(this, arguments);
        return;
    }
    var i=(value&0x3)<<1;
    this.loadRomBank(i,0x8000);
    this.loadRomBank(i|1,0xC000);
    i=(value&0xF0)>>3;
    this.loadVromBank(i,0x0000);
    this.loadVromBank(i|1,0x1000);
};

JSNES2.Mappers[12] = function(nes) {
    JSNES2.Mappers[4].apply(this, arguments);
};

JSNES2.Mappers[12].prototype = new JSNES2.Mappers[0]();

JSNES2.Mappers[12].prototype.load = function(address) {
    return JSNES2.Mappers[4].prototype.load.apply(this, arguments);
};

JSNES2.Mappers[12].prototype.write = function(address, value) {
    JSNES2.Mappers[4].prototype.write.apply(this, arguments);
};

JSNES2.Mappers[12].prototype.clockIrqCounter = function() {
    JSNES2.Mappers[4].prototype.clockIrqCounter.apply(this, arguments);
};

JSNES2.Mappers[12].prototype.executeCommand = function(cmd, arg) {
    JSNES2.Mappers[4].prototype.executeCommand.apply(this, arguments);
};

JSNES2.Mappers[12].prototype.loadROM = function() {
    JSNES2.Mappers[4].prototype.loadROM.apply(this, arguments);
};

JSNES2.Mappers[12].prototype.reset = function() {
    JSNES2.Mappers[4].prototype.reset.apply(this, arguments);
};

JSNES2.Mappers[13] = function(nes) {
    this.nes = nes;
};

JSNES2.Mappers[13].prototype = new JSNES2.Mappers[0]();

JSNES2.Mappers[13].prototype.write = function(address, value) {
    if (address < 0x8000) {
        JSNES2.Mappers[0].prototype.write.apply(this, arguments);
        return;
    }
    this.loadVromBank(value&3,0x1000);
};

JSNES2.Mappers[13].prototype.loadROM = function() {
    if (this.MapperValid()) return;
    this.loadRomBank(0,0x8000);
    this.loadRomBank(1,0xC000);
    this.loadVromBank(0,0x0000);
    this.loadVromBank(1,0x1000);
    this.nes.cpu.requestIrq(this.nes.cpu.IRQ_RESET);
};

JSNES2.Mappers[15] = function(nes) {
    this.nes=nes;
};

JSNES2.Mappers[15].prototype = new JSNES2.Mappers[0]();

JSNES2.Mappers[15].prototype.write = function(address, value) {
    if (address < 0x8000) {
        JSNES2.Mappers[0].prototype.write.apply(this, arguments);
        return;
    }
    var i=value>>7,k=(value&0x3F)<<1;
    switch(address&0x8003) {
        case 0x8000:
            this.load8kRomBank(k|i,0x8000);
            this.load8kRomBank(k|(1^i),0xA000);
            this.load8kRomBank(k+(2|i),0xC000);
            this.load8kRomBank(k+(2|(1^i)),0xE000);
            this.nes.ppu.setMirroring(value&0x40?this.nes.rom.HORIZONTAL_MIRRORING:this.nes.rom.VERTICAL_MIRRORING);
            return;
        case 0x8001:
            var vrom=(this.nes.rom.romCount-1)<<1;
            this.load8kRomBank(k|i,0x8000);
            this.load8kRomBank(k|(1^i),0xA000);
            this.load8kRomBank(vrom,0xC000);
            this.load8kRomBank(vrom|1,0xE000);
            this.nes.ppu.setMirroring(value&0x40?this.nes.rom.HORIZONTAL_MIRRORING:this.nes.rom.VERTICAL_MIRRORING);
            return;
        case 0x8002:
            this.load8kRomBank(k|i,0x8000);
            this.load8kRomBank(k|i,0xA000);
            this.load8kRomBank(k|i,0xC000);
            this.load8kRomBank(k|i,0xE000);
            return;
        case 0x8003:
            this.load8kRomBank(k|i,0x8000);
            this.load8kRomBank(k|(1^i),0xA000);
            this.load8kRomBank(k|i,0xC000);
            this.load8kRomBank(k|(1^i),0xE000);
            this.nes.ppu.setMirroring(value&0x40?this.nes.rom.HORIZONTAL_MIRRORING:this.nes.rom.VERTICAL_MIRRORING);
            return;
        default: return;
    }
};

JSNES2.Mappers[15].prototype.loadROM = function() {
    if (this.MapperValid()) return;
    this.load8kRomBank(0,0x8000);
    this.load8kRomBank(1,0xA000);
    this.load8kRomBank(2,0xC000);
    this.load8kRomBank(3,0xE000);
    this.loadCHRROM();
    this.nes.rom.loadBatteryRam();
    this.nes.cpu.requestIrq(this.nes.cpu.IRQ_RESET);
};

JSNES2.Mappers[18] = function(nes) {
    this.nes = nes;
    this.irq_counter = 0;
    this.irq_latch = 0;
    this.irq_enabled = false;
    this.num_8k_banks = this.nes.rom.romCount << 1;
    this.regs = new Array(0,1,this.num_8k_banks-2,this.num_8k_banks-1,0,0,0,0,0,0,0);
};

JSNES2.Mappers[18].prototype = new JSNES2.Mappers[0]();

JSNES2.Mappers[18].prototype.write = function(address, value) {
    if (address < 0x8000) {
        JSNES2.Mappers[0].prototype.write.apply(this, arguments);
    } else {
            switch (address) {
                case 0x8000:
                        this.regs[0] = (this.regs[0] & 0xF0) | (value & 0x0F);
                        this.load8kRomBank(this.regs[0], 0x8000);
                    return;
                case 0x8001:
                        this.regs[0] = (this.regs[0] & 0x0F) | ((value & 0x0F) << 4);
                        this.load8kRomBank(this.regs[0], 0x8000);
                    return;
                case 0x8002:
                        this.regs[1] = (this.regs[1] & 0xF0) | (value & 0x0F);
                        this.load8kRomBank(this.regs[1], 0xA000);
                    return;
                case 0x8003:
                        this.regs[1] = (this.regs[1] & 0x0F) | ((value & 0x0F) << 4);
                        this.load8kRomBank(this.regs[1], 0xA000);
                    return;
                case 0x9000:
                        this.regs[2] = (this.regs[2] & 0xF0) | (value & 0x0F);
                        this.load8kRomBank(this.regs[2], 0xC000);
                    return;
                case 0x9001:
                        this.regs[2] = (this.regs[2] & 0x0F) | ((value & 0x0F) << 4);
                        this.load8kRomBank(this.regs[2], 0xC000);
                    return;
                case 0xA000:
                        this.regs[3] = (this.regs[3] & 0xF0) | (value & 0x0F);
                        this.load1kVromBank(this.regs[3], 0x0000);
                    return;
                case 0xA001:
                        this.regs[3] = (this.regs[3] & 0x0F) | ((value & 0x0F) << 4);
                        this.load1kVromBank(this.regs[3], 0x0000);
                    return;
                case 0xA002:
                        this.regs[4] = (this.regs[4] & 0xF0) | (value & 0x0F);
                        this.load1kVromBank(this.regs[4], 0x0400);
                    return;
                case 0xA003:
                        this.regs[4] = (this.regs[4] & 0x0F) | ((value & 0x0F) << 4);
                        this.load1kVromBank(this.regs[4], 0x0400);
                    return;
                case 0xB000:
                        this.regs[5] = (this.regs[5] & 0xF0) | (value & 0x0F);
                        this.load1kVromBank(this.regs[5], 0x0800);
                    return;
                case 0xB001:
                        this.regs[5] = (this.regs[5] & 0x0F) | ((value & 0x0F) << 4);
                        this.load1kVromBank(this.regs[5], 0x0800);
                    return;
                case 0xB002:
                        this.regs[6] = (this.regs[6] & 0xF0) | (value & 0x0F);
                        this.load1kVromBank(this.regs[6], 0x0C00);
                    return;
                case 0xB003:
                        this.regs[6] = (this.regs[6] & 0x0F) | ((value & 0x0F) << 4);
                        this.load1kVromBank(this.regs[6], 0x0C00);
                    return;
                case 0xC000:
                        this.regs[7] = (this.regs[7] & 0xF0) | (value & 0x0F);
                        this.load1kVromBank(this.regs[7], 0x1000);
                    return;
                case 0xC001:
                        this.regs[7] = (this.regs[7] & 0x0F) | ((value & 0x0F) << 4);
                        this.load1kVromBank(this.regs[7], 0x1000);
                    return;
                case 0xC002:
                        this.regs[8] = (this.regs[8] & 0xF0) | (value & 0x0F);
                        this.load1kVromBank(this.regs[8], 0x1400);
                    return;
                case 0xC003:
                        this.regs[8] = (this.regs[8] & 0x0F) | ((value & 0x0F) << 4);
                        this.load1kVromBank(this.regs[8], 0x1400);
                    return;
                case 0xD000:
                        this.regs[9] = (this.regs[9] & 0xF0) | (value & 0x0F);
                        this.load1kVromBank(this.regs[9], 0x1800);
                    return;
                case 0xD001:
                        this.regs[9] = (this.regs[9] & 0x0F) | ((value & 0x0F) << 4);
                        this.load1kVromBank(this.regs[9], 0x1800);
                    return;
                case 0xD002:
                        this.regs[10] = (this.regs[10] & 0xF0) | (value & 0x0F);
                        this.load1kVromBank(this.regs[10], 0x1C00);
                    return;
                case 0xD003:
                        this.regs[10] = (this.regs[10] & 0x0F) | ((value & 0x0F) << 4);
                        this.load1kVromBank(this.regs[10], 0x1C00);
                    return;
                case 0xE000:
                        this.irq_latch = (this.irq_latch & 0xFFF0) | (value & 0x0F);
                    return;
                case 0xE001:
                        this.irq_latch = (this.irq_latch & 0xFF0F) | ((value & 0x0F) << 4);
                    return;
                case 0xE002:
                    this.irq_latch = (this.irq_latch & 0xF0FF) | ((value & 0x0F) << 8);
                    return;
                case 0xE003:
                    this.irq_latch = (this.irq_latch & 0x0FFF) | ((value & 0x0F) << 12);
                    return;
                case 0xF000:
                    this.irq_counter = this.irq_latch;
                    this.nes.cpu.requestIrq(this.nes.cpu.IRQ_NORMAL);
                    return;
                case 0xF001:
                    this.irq_enabled = (value & 0x01) != 0;
                    return;
                case 0xF002:
                    value &= 0x03;
                    if (value == 0) {
                        this.nes.ppu.setMirroring(this.nes.rom.HORIZONTAL_MIRRORING);
                    } else if (value == 1) {
                        this.nes.ppu.setMirroring(this.nes.rom.VERTICAL_MIRRORING);
                    } else {
                        this.nes.ppu.setMirroring(this.nes.rom.SINGLESCREEN_MIRRORING);
                    }
                    return;
                default: return;
            }

        }
};

JSNES2.Mappers[18].prototype.loadROM = function() {
    if (this.MapperValid()) return;
    this.num_8k_banks = this.nes.rom.romCount << 1;
    this.load8kRomBank(0, 0x8000);
    this.load8kRomBank(1, 0xA000);
    this.load8kRomBank(this.num_8k_banks - 2, 0xC000);
    this.load8kRomBank(this.num_8k_banks - 1, 0xE000);
    this.loadCHRROM();
    this.nes.rom.loadBatteryRam();
    this.nes.cpu.requestIrq(this.nes.cpu.IRQ_RESET);
};

JSNES2.Mappers[18].prototype.clockIrqCounter = function() {
        if (this.irq_enabled) {
            if (this.irq_counter <= 113) {
                this.irq_counter = 0;
                this.irq_enabled = false;
                this.nes.cpu.requestIrq(this.nes.cpu.IRQ_NORMAL);
                return 3;
            } else {
                this.irq_counter -= 113;
            }
        }

        return 0;
};

JSNES2.Mappers[18].prototype.reset = function() {
    JSNES2.Mappers[0].prototype.reset.apply(this);
    this.regs[0] = 0;
    this.regs[1] = 1;
    this.regs[2] = this.num_8k_banks - 2;
    this.regs[3] = this.num_8k_banks - 1;
    this.regs[4] = 0;
    this.regs[5] = 0;
    this.regs[6] = 0;
    this.regs[7] = 0;
    this.regs[8] = 0;
    this.regs[9] = 0;
    this.regs[10] = 0;

    this.irq_enabled = false;
    this.irq_latch = 0;
    this.irq_counter = 0;
};

JSNES2.Mappers[22] = function(nes) {
    this.nes = nes;
};

JSNES2.Mappers[22].prototype = new JSNES2.Mappers[0]();

JSNES2.Mappers[22].prototype.write = function(address, value) {
    if (address < 0x8000) {
        JSNES2.Mappers[0].prototype.write.apply(this, arguments);
        return;
    }
    switch(address){
        case 0x8000:
        case 0x8001:
        case 0x8002:
        case 0x8003:
            this.load8kRomBank(value&0xF, 0x8000);
            return;
        case 0x9000:
        case 0x9001:
        case 0x9002:
        case 0x9003:
            switch(value&3){
                case 0:
                    this.nes.ppu.setMirroring(this.nes.rom.VERTICAL_MIRRORING);
                    return;
                case 1:
                    this.nes.ppu.setMirroring(this.nes.rom.HORIZONTAL_MIRRORING);
                    return;
                case 2:
                    this.nes.ppu.setMirroring(this.nes.rom.SINGLESCREEN_MIRRORING);
                    return;
                case 3:
                    this.nes.ppu.setMirroring(this.nes.rom.SINGLESCREEN_MIRRORING2);
                    return;
                default: return;
            }
        case 0xA000:
        case 0xA001:
        case 0xA002:
        case 0xA003:
            this.load8kRomBank(value&0xF, 0xA000);
            return;
        case 0xB000: this.load1kVromBank(value >> 1, 0x0000); return;
        case 0xB001: this.load1kVromBank(value >> 1, 0x0400); return;
        case 0xC000: this.load1kVromBank(value >> 1, 0x0800); return;
        case 0xC001: this.load1kVromBank(value >> 1, 0x0C00); return;
        case 0xD000: this.load1kVromBank(value >> 1, 0x1000); return;
        case 0xD001: this.load1kVromBank(value >> 1, 0x1400); return;
        case 0xE000: this.load1kVromBank(value >> 1, 0x1800); return;
        case 0xE001: this.load1kVromBank(value >> 1, 0x1C00); return;
        default: return;
    }
};

JSNES2.Mappers[22].prototype.loadROM = function() {
    if (this.MapperValid()) return;
    var num_8k_banks = this.nes.rom.romCount << 1;

    this.load8kRomBank(0, 0x8000);
    this.load8kRomBank(1, 0xA000);
    this.load8kRomBank(num_8k_banks - 2, 0xC000);
    this.load8kRomBank(num_8k_banks - 1, 0xE000);
    this.loadCHRROM();
    this.nes.cpu.requestIrq(this.nes.cpu.IRQ_RESET);
};

JSNES2.Mappers[23] = function(nes) {
    this.nes = nes;
    this.irq_counter = 0;
    this.irq_latch = 0;
    this.irq_enabled = 0;
    this.regs = new Array(0,1,2,3,4,5,6,7,0);
};

JSNES2.Mappers[23].prototype = new JSNES2.Mappers[0]();

JSNES2.Mappers[23].prototype.write = function(address, value) {
    if (address < 0x8000) {
        JSNES2.Mappers[0].prototype.write.apply(this, arguments);
    } else {
            switch (address) {
                case 0x8000:
                case 0x8004:
                case 0x8008:
                case 0x800C:
                    if ((this.regs[8]) != 0) {
                        this.load8kRomBank(value, 0xC000);
                    } else {
                        this.load8kRomBank(value, 0x8000);
                    }
                    return;
                case 0x9000:
                    if (value != 0xFF) {
                        value &= 0x03;
                        switch(value){
                            case 0:
                                this.nes.ppu.setMirroring(this.nes.rom.VERTICAL_MIRRORING);
                                return;
                            case 1:
                                this.nes.ppu.setMirroring(this.nes.rom.HORIZONTAL_MIRRORING);
                                return;
                            case 2:
                                this.nes.ppu.setMirroring(this.nes.rom.SINGLESCREEN_MIRRORING);
                                return;
                            case 3:
                                this.nes.ppu.setMirroring(this.nes.rom.SINGLESCREEN_MIRRORING2);
                                return;
                            default: return;
                        }
                    }
                    return;
                case 0x9008:
                    this.regs[8] = value & 0x02;
                    return;
                case 0xA000:
                case 0xA004:
                case 0xA008:
                case 0xA00C:
                    this.load8kRomBank(value, 0xA000);
                    return;
                case 0xB000:
                    this.regs[0] = (this.regs[0] & 0xF0) | (value & 0x0F);
                    this.load1kVromBank(this.regs[0], 0x0000);
                    return;
                case 0xB001:
                case 0xB004:
                    this.regs[0] = (this.regs[0] & 0x0F) | ((value & 0x0F) << 4);
                    this.load1kVromBank(this.regs[0], 0x0000);
                    return;
                case 0xB002:
                case 0xB008:
                    this.regs[1] = (this.regs[1] & 0xF0) | (value & 0x0F);
                    this.load1kVromBank(this.regs[1], 0x0400);
                    return;
                case 0xB003:
                case 0xB00C:
                    this.regs[1] = (this.regs[1] & 0x0F) | ((value & 0x0F) << 4);
                    this.load1kVromBank(this.regs[1], 0x0400);
                    return;
                case 0xC000:
                    this.regs[2] = (this.regs[2] & 0xF0) | (value & 0x0F);
                    this.load1kVromBank(this.regs[2], 0x0800);
                    return;
                case 0xC001:
                case 0xC004:
                    this.regs[2] = (this.regs[2] & 0x0F) | ((value & 0x0F) << 4);
                    this.load1kVromBank(this.regs[2], 0x0800);
                    return;
                case 0xC002:
                case 0xC008:
                    this.regs[3] = (this.regs[3] & 0xF0) | (value & 0x0F);
                    this.load1kVromBank(this.regs[3], 0x0C00);
                    return;
                case 0xC003:
                case 0xC00C:
                    this.regs[3] = (this.regs[3] & 0x0F) | ((value & 0x0F) << 4);
                    this.load1kVromBank(this.regs[3], 0x0C00);
                    return;
                case 0xD000:
                    this.regs[4] = (this.regs[4] & 0xF0) | (value & 0x0F);
                    this.load1kVromBank(this.regs[4], 0x1000);
                    return;
                case 0xD001:
                case 0xD004:
                    this.regs[4] = (this.regs[4] & 0x0F) | ((value & 0x0F) << 4);
                    this.load1kVromBank(this.regs[4], 0x1000);
                    return;
                case 0xD002:
                case 0xD008:
                    this.regs[5] = (this.regs[5] & 0xF0) | (value & 0x0F);
                    this.load1kVromBank(this.regs[5], 0x1400);
                    return;
                case 0xD003:
                case 0xD00C:
                    this.regs[5] = (this.regs[5] & 0x0F) | ((value & 0x0F) << 4);
                    this.load1kVromBank(this.regs[5], 0x1400);
                    return;
                case 0xE000:
                    this.regs[6] = (this.regs[6] & 0xF0) | (value & 0x0F);
                    this.load1kVromBank(this.regs[6], 0x1800);
                    return;
                case 0xE001:
                case 0xE004:
                    this.regs[6] = (this.regs[6] & 0x0F) | ((value & 0x0F) << 4);
                    this.load1kVromBank(this.regs[6], 0x1800);
                    return;
                case 0xE002:
                case 0xE008:
                    this.regs[7] = (this.regs[7] & 0xF0) | (value & 0x0F);
                    this.load1kVromBank(this.regs[7], 0x1C00);
                    return;
                case 0xE003:
                case 0xE00C:
                    this.regs[7] = (this.regs[7] & 0x0F) | ((value & 0x0F) << 4);
                    this.load1kVromBank(this.regs[7], 0x1C00);
                    return;
                case 0xF000:
                    this.irq_latch = (this.irq_latch & 0xF0) | (value & 0x0F);
                    return;
                case 0xF004:
                    this.irq_latch = (this.irq_latch & 0x0F) | ((value & 0x0F) << 4);
                    return;
                case 0xF008:
                    this.irq_enabled = value & 0x03;
                    if ((this.irq_enabled & 0x02) != 0) {
                        this.irq_counter = this.irq_latch;
                        this.nes.cpu.requestIrq(this.nes.cpu.IRQ_NORMAL);
                    }
                    return;
                case 0xF00C:
                    this.irq_enabled = (this.irq_enabled & 0x01) * 3;
                    return;
                default: return;
            }
        }
};

JSNES2.Mappers[23].prototype.loadROM = function() {
    if (this.MapperValid()) return;
    var num_8k_banks = this.nes.rom.romCount << 1;
    this.load8kRomBank(0, 0x8000);
    this.load8kRomBank(1, 0xA000);
    this.load8kRomBank(num_8k_banks - 2, 0xC000);
    this.load8kRomBank(num_8k_banks - 1, 0xE000);
    this.loadCHRROM();
    this.nes.cpu.requestIrq(this.nes.cpu.IRQ_RESET);
};

JSNES2.Mappers[23].prototype.clockIrqCounter = function() {
        if ((this.irq_enabled & 0x02) != 0) {
            if (this.irq_counter == 0xFF) {
                this.irq_counter = this.irq_latch;
                this.irq_enabled = (this.irq_enabled & 0x01) * 3;
                this.nes.cpu.requestIrq(this.nes.cpu.IRQ_NORMAL);
            } else {
                this.irq_counter++;
            }
        }
};

JSNES2.Mappers[23].prototype.reset = function() {
    JSNES2.Mappers[0].prototype.reset.apply(this);
    this.regs[0] = 0;
    this.regs[1] = 1;
    this.regs[2] = 2;
    this.regs[3] = 3;
    this.regs[4] = 4;
    this.regs[5] = 5;
    this.regs[6] = 6;
    this.regs[7] = 7;
    this.regs[8] = 0;
    this.irq_counter = 0;
    this.irq_latch = 0;
    this.irq_enabled = 0;
};

JSNES2.Mappers[33] = function(nes) {
    this.nes = nes;
    this.irqCounterNew = null;
    this.irqCounter = null;
    this.irqEnable = null;
    this.patch = null;
    this.reset();
};

JSNES2.Mappers[33].prototype = new JSNES2.Mappers[0]();

JSNES2.Mappers[33].prototype.reset = function() {
    JSNES2.Mappers[0].prototype.reset.apply(this);
    this.irqCounterNew = 0;
    this.irqCounter = 0;
    this.irqEnable = 0;
    this.patch = 0;
};

JSNES2.Mappers[33].prototype.write = function(address, value) {
    if (address < 0x8000) {
        JSNES2.Mappers[0].prototype.write.apply(this, arguments);
    } else {
        switch (address & 0xE003) {
            case 0x8000:
                if(this.patch && (this.nes.rom.mapperType==33)){
                    if ((value & 0x40) != 0) {
                        this.nes.ppu.setMirroring(this.nes.rom.HORIZONTAL_MIRRORING);
                    } else {
                        this.nes.ppu.setMirroring(this.nes.rom.VERTICAL_MIRRORING);
                    }
                    this.load8kRomBank(value & 0x1F, 0x8000);
                }else{
                    this.load8kRomBank(value, 0x8000);
                }
                return;
            case 0x8001:
                if(this.patch){
                    this.load8kRomBank(value & 0x1F, 0xA000);
                }else{
                    this.load8kRomBank(value, 0xA000);
                }
                return;
            case 0x8002:
                this.load2kVromBank(value, 0x0000);
                return;
            case 0x8003:
                this.load2kVromBank(value, 0x0800);
                return;
            case 0xA000:
                this.load1kVromBank(value, 0x1000);
                return;
            case 0xA001:
                this.load1kVromBank(value, 0x1400);
                return;
            case 0xA002:
                this.load1kVromBank(value, 0x1800);
                return;
            case 0xA003:
                this.load1kVromBank(value, 0x1C00);
                return;
            case 0xC000:
                this.irqCounterNew=value;
                return;
            case 0xC001:
                this.irqCounter=255-value;
                return;
            case 0xC003:
                this.irqEnable = 0;
                return;
            case 0xC002:
                this.irqEnable = 1;
                return;
            case 0xE000:
                if ((value & 0x40) != 0) {
                    this.nes.ppu.setMirroring(this.nes.rom.HORIZONTAL_MIRRORING);
                } else {
                    this.nes.ppu.setMirroring(this.nes.rom.VERTICAL_MIRRORING);
                }
                return;
            default: return;
        }
    }
};

JSNES2.Mappers[33].prototype.loadROM = function() {
    if (this.MapperValid()) return;
    var num_8k_banks = this.nes.rom.romCount << 1;
    this.load8kRomBank(0, 0x8000);
    this.load8kRomBank(1, 0xA000);
    this.load8kRomBank(num_8k_banks - 2, 0xC000);
    this.load8kRomBank(num_8k_banks - 1, 0xE000);
    this.loadCHRROM();
    if(this.nes.rom.mapperType==33){
        switch(this.nes.rom.crc32){
            case 0xF0572AA0:
            case 0xE022ACAB:
                this.patch = 1;
                break;
            default:
                this.patch = 0;
                break;
        }
    }
    this.nes.cpu.requestIrq(this.nes.cpu.IRQ_RESET);
};

JSNES2.Mappers[33].prototype.clockIrqCounter = function() {
    switch(this.irqCounter) {
        case 0:
            if (this.irqEnable == 1){
                this.irqCounter = this.irqCounterNew;
                if (this.irqCounter == 0){
                    this.nes.cpu.requestIrq(this.nes.cpu.IRQ_NORMAL);
                }
            }
            return;
        case 1:
            --this.irqCounter;
            if (this.irqEnable == 1){
                this.nes.cpu.requestIrq(this.nes.cpu.IRQ_NORMAL);
            }
            return;
        default:
            --this.irqCounter;
            return;
    }
};

JSNES2.Mappers[34] = function(nes) {
    this.nes = nes;
};

JSNES2.Mappers[34].prototype = new JSNES2.Mappers[0]();

JSNES2.Mappers[34].prototype.write = function(address, value) {
    if (address < 0x8000) {
        JSNES2.Mappers[0].prototype.write.apply(this, arguments);
    } else {
        this.load32kRomBank(value, 0x8000);
    }
};

JSNES2.Mappers[46]=function(nes){
    this.nes=nes;
    this.chr=null;
    this.prg=null;
    this.chr0=null;
    this.prg0=null;
    this.reset();
};

JSNES2.Mappers[46].prototype=new JSNES2.Mappers[0]();

JSNES2.Mappers[46].prototype.write=function(address,value){
    switch (address & 0xF000) {
        case 0x0000:
        case 0x1000:
        case 0x2000:
        case 0x3000:
        case 0x4000:
        case 0x5000:
            JSNES2.Mappers[0].prototype.write.apply(this,arguments);
            return;
        case 0x6000:
        case 0x7000:
            this.prg=((value&0xF)<<2)|(this.prg&2);
            this.chr=(value&0xF0)|(this.chr&0xE);
            break;
        default:
            this.prg=((value&1)<<1)|(this.prg&0xFC);
            this.chr=((value&0x70)>>3)|(this.chr&0xF0);
            break;
    }
    if(this.prg!=this.prg0){
        this.prg0=this.prg;
        this.loadRomBank(this.prg,0x8000);
        this.loadRomBank(this.prg|1,0xC000);
    }
    if(this.chr!=this.chr0){
        this.chr0=this.chr;
        this.loadVromBank(this.chr,0x0000);
        this.loadVromBank(this.chr|1,0x1000);
    }
};

JSNES2.Mappers[46].prototype.loadROM = function(){
    if (this.MapperValid()) return;
    this.loadRomBank(0,0x8000);
    this.loadRomBank(1,0xC000);
    this.loadVromBank(0,0x0000);
    this.loadVromBank(1,0x1000);
    this.nes.cpu.requestIrq(this.nes.cpu.IRQ_RESET);
};

JSNES2.Mappers[46].prototype.reset = function() {
    JSNES2.Mappers[0].prototype.reset.apply(this);
    this.chr=0;
    this.prg=0;
    this.chr0=-1;
    this.prg0=-1;
};

JSNES2.Mappers[48] = function(nes) {
    this.nes = nes;
    this.reset();
};

JSNES2.Mappers[48].prototype = new JSNES2.Mappers[0]();

JSNES2.Mappers[48].prototype.write = function(address, value) {
    if (address < 0x8000) {
        JSNES2.Mappers[0].prototype.write.apply(this, arguments);
    } else {
        switch (address&0xE003) {
            case 0x8000:
                this.load8kRomBank(value, 0x8000);
                return;
            case 0x8001:
                this.load8kRomBank(value, 0xA000);
                return;
            case 0x8002:
                this.load2kVromBank(value, 0x0000);
                return;
            case 0x8003:
                this.load2kVromBank(value, 0x0800);
                return;
            case 0xA000:
                this.load1kVromBank(value, 0x1000);
                return;
            case 0xA001:
                this.load1kVromBank(value, 0x1400);
                return;
            case 0xA002:
                this.load1kVromBank(value, 0x1800);
                return;
            case 0xA003:
                this.load1kVromBank(value, 0x1C00);
                return;
            case 0xC000:
                this.irqCounterNew=0xFF-value;
                return;
            case 0xC001:
                this.irqCounter = 0;
                return;
            case 0xC003:
                this.irqEnable = 0;
                return;
            case 0xC002:
                this.irqEnable = 1;
                return;
            case 0xE000:
                if ((value & 0x40) != 0) {
                    this.nes.ppu.setMirroring(this.nes.rom.HORIZONTAL_MIRRORING);
                } else {
                    this.nes.ppu.setMirroring(this.nes.rom.VERTICAL_MIRRORING);
                }
                return;
            default: return;
        }
    }
};

JSNES2.Mappers[48].prototype.clockIrqCounter = function() {
    JSNES2.Mappers[33].prototype.clockIrqCounter.apply(this, arguments);
};

JSNES2.Mappers[48].prototype.reset = function() {
    JSNES2.Mappers[33].prototype.reset.apply(this, arguments);
};

JSNES2.Mappers[48].prototype.loadROM = function() {
    JSNES2.Mappers[33].prototype.loadROM.apply(this, arguments);
};

JSNES2.Mappers[57] = function(nes) {
    this.nes = nes;
    this.reg1 = 0;
    this.reg0 = 0;
};

JSNES2.Mappers[57].prototype = new JSNES2.Mappers[0]();

JSNES2.Mappers[57].prototype.write = function(address, value) {
    switch(address){
        case 0x8000:
        case 0x8001:
        case 0x8002:
        case 0x8003:
            this.reg0 = (value&7) | ((value&0x40)>>3);
            this.load8kVromBank((this.reg0 | this.reg1)<<1, 0x0000);
            return;
        case 0x8800:
            this.reg1 = value&7;
            var prg = (value&0xE0)>>5;
            if (value & 0x10) {
                this.load32kRomBank(prg>>1,0x8000);
            } else {
                this.loadRomBank(prg,0x8000);
                this.loadRomBank(prg,0xC000);
            }
            this.load8kVromBank((this.reg0 | this.reg1)<<1,0x0000);
            if(value&0x8){
                this.nes.ppu.setMirroring(this.nes.rom.HORIZONTAL_MIRRORING);
            }else{
                this.nes.ppu.setMirroring(this.nes.rom.VERTICAL_MIRRORING);
            }
            return;
        default:
            JSNES2.Mappers[0].prototype.write.apply(this, arguments);
            return;
    }
};

JSNES2.Mappers[57].prototype.loadROM = function() {
    if (this.MapperValid()) return;
    this.load32kRomBank(0,0x8000);
    this.load8kVromBank(0,0x0000);
    this.nes.cpu.requestIrq(this.nes.cpu.IRQ_RESET);
};

JSNES2.Mappers[57].prototype.reset = function() {
    JSNES2.Mappers[0].prototype.reset.apply(this);
    this.reg1 = 0;
    this.reg0 = 0;
};

JSNES2.Mappers[58] = function(nes) {
    this.nes=nes;
};

JSNES2.Mappers[58].prototype = new JSNES2.Mappers[0]();

JSNES2.Mappers[58].prototype.write = function(address,value) {
    if (address<0x8000) {
        JSNES2.Mappers[0].prototype.write.apply(this,arguments);
        return;
    }
    if(address&0x40){
        this.loadRomBank(address&0x7,0x8000);
        this.loadRomBank(address&0x7,0xC000);
    }else{
        this.load32kRomBank((address&0x7)>>1,0x8000);
    }
    if(this.nes.rom.vromCount){
        this.load8kVromBank((address&0x38)>>2,0x0000);
    }
    if(address&0x80){
        this.nes.ppu.setMirroring(this.nes.rom.HORIZONTAL_MIRRORING);
    }else{
        this.nes.ppu.setMirroring(this.nes.rom.VERTICAL_MIRRORING);
    }
};

JSNES2.Mappers[60] = function(nes) {
    this.nes = nes;
};

JSNES2.Mappers[60].prototype = new JSNES2.Mappers[0]();

JSNES2.Mappers[60].prototype.write = function(address, value) {
    if (address < 0x8000) {
        JSNES2.Mappers[0].prototype.write.apply(this, arguments);
        return;
    }
    var bank =  (address & 0x70) >> 4;
    if(address & 0x80) {
        this.loadRomBank(bank, 0x8000);
        this.loadRomBank(bank, 0xC000);
    } else {
        this.load32kRomBank(bank>>1, 0x8000);
    }
    this.load8kVromBank((address&7)<<1,0x0000);
    if(address & 0x08) {
        this.nes.ppu.setMirroring(this.nes.rom.HORIZONTAL_MIRRORING);
    } else {
        this.nes.ppu.setMirroring(this.nes.rom.VERTICAL_MIRRORING);
    }
};

JSNES2.Mappers[60].prototype.loadROM = function() {
    if (this.MapperValid()) return;
    this.load32kRomBank(0,0x8000);
    this.load8kVromBank(0,0x0000);
    this.nes.cpu.requestIrq(this.nes.cpu.IRQ_RESET);
};

JSNES2.Mappers[61] = function(nes) {
    this.nes = nes;
};

JSNES2.Mappers[61].prototype = new JSNES2.Mappers[0]();

JSNES2.Mappers[61].prototype.write = function(address, value) {
    if (address < 0x8000) {
        JSNES2.Mappers[0].prototype.write.apply(this, arguments);
    } else {
        if(address & 0x10) {
            var bank =  ((address & 0xF) << 1) | ((address & 0x20) >> 5);
            this.loadRomBank(bank, 0x8000);
            this.loadRomBank(bank, 0xC000);
        } else {
            this.load32kRomBank(address & 0xF, 0x8000);
        }
        if(address & 0x80) {
            this.nes.ppu.setMirroring(this.nes.rom.HORIZONTAL_MIRRORING);
        } else {
            this.nes.ppu.setMirroring(this.nes.rom.VERTICAL_MIRRORING);
        }
    }
};

JSNES2.Mappers[62] = function(nes) {
    this.nes=nes;
    this.chr = -1;
    this.prg = -1;
};

JSNES2.Mappers[62].prototype = new JSNES2.Mappers[0]();

JSNES2.Mappers[62].prototype.write = function(address,value) {
    if (address<0x8000) {
        JSNES2.Mappers[0].prototype.write.apply(this,arguments);
        return;
    }
    var prg=(address&0x40)|((address>>8)&0x3F);
    this.load8kVromBank((((address&0x1F)<<2)|(value&0x03))<<1,0x0000);
    if (address&0x20) {
        this.loadRomBank(prg,0x8000);
        this.loadRomBank(prg,0xC000);
    } else {
        this.load32kRomBank(prg>>1,0x8000);
    }
    if(address&0x80){
        this.nes.ppu.setMirroring(this.nes.rom.VERTICAL_MIRRORING);
    }else{
        this.nes.ppu.setMirroring(this.nes.rom.HORIZONTAL_MIRRORING);
    }
};

JSNES2.Mappers[64] = function(nes) {  // Fix
    this.nes = nes;
    this.irq_latch = 0;
    this.irq_counter = 0;
    this.irq_mode = 0;
    this.irq_enabled = 0;
    this.regs = new Array(0,0,0,0);
};

JSNES2.Mappers[64].prototype = new JSNES2.Mappers[0]();

JSNES2.Mappers[64].prototype.write = function(address, value) {
    if (address < 0x8000) {
        JSNES2.Mappers[0].prototype.write.apply(this, arguments);
        return;
    }
    switch (address & 0xF003) {
        case 0x8000:
            this.regs[0] = value & 0x0F;
            this.regs[1] = value & 0x40;
            this.regs[2] = value & 0x80;
            this.regs[3] = value & 0x20;
            return;
        case 0x8001:
            switch (this.regs[0]) {
                case 0x00:
                    if(this.regs[3]!=0) {
                        if (this.regs[2] != 0) {
                            this.load1kVromBank(value, 0x1000);
                        } else {
                            this.load1kVromBank(value, 0x0000);
                        }
                    } else {
                        if (this.regs[2] != 0) {
                            this.load2kVromBank(value >> 1, 0x1000);
                        } else {
                            this.load2kVromBank(value >> 1, 0x0000);
                        }
                    }
                    return;
                case 0x01:
                    if(this.regs[3]!=0) {
                        if (this.regs[2] != 0) {
                            this.load1kVromBank(value, 0x1800);
                        } else {
                            this.load1kVromBank(value, 0x0800);
                        }
                    } else {
                        if (this.regs[2] != 0) {
                            this.load2kVromBank(value >> 1, 0x1800);
                        } else {
                            this.load2kVromBank(value >> 1, 0x0800);
                        }
                    }
                    return;
                case 0x02:
                    if (this.regs[2] != 0) {
                        this.load1kVromBank(value, 0x0000);
                    } else {
                        this.load1kVromBank(value, 0x1000);
                    }
                    return;
                case 0x03:
                    if (this.regs[2] != 0) {
                        this.load1kVromBank(value, 0x0400);
                    } else {
                        this.load1kVromBank(value, 0x1400);
                    }
                    return;
                case 0x04:
                    if (this.regs[2] != 0) {
                        this.load1kVromBank(value, 0x0800);
                    } else {
                        this.load1kVromBank(value, 0x1800);
                    }
                    return;
                case 0x05:
                    if (this.regs[2] != 0) {
                        this.load1kVromBank(value, 0x0C00);
                    } else {
                        this.load1kVromBank(value, 0x1C00);
                    }
                    return;
                case 0x06:
                    if (this.regs[1] != 0) {
                        this.load8kRomBank(value, 0xA000);
                    } else {
                        this.load8kRomBank(value, 0x8000);
                    }
                    return;
                case 0x07:
                    if (this.regs[1] != 0) {
                        this.load8kRomBank(value, 0xC000);
                    } else {
                        this.load8kRomBank(value, 0xA000);
                    }
                    return;
                case 0x08:
                    if(this.regs[3]!=0) {
                        this.load1kVromBank(value, 0x0400);
                    }else{
                        this.load1kVromBank(value, 0x1400);
                    }
                    return;
                case 0x09:
                    if(this.regs[3]!=0) {
                        this.load1kVromBank(value, 0x0C00);
                    }else{
                        this.load1kVromBank(value, 0x1C00);
                    }
                    return;
                case 0x0F:
                    if (this.regs[1] != 0) {
                        this.load8kRomBank(value, 0x8000);
                    } else {
                        this.load8kRomBank(value, 0xC000);
                    }
                    return;
                default:return;
            }
        case 0xA000:
            if ((value & 0x01) == 0) {
                this.nes.ppu.setMirroring(this.nes.rom.VERTICAL_MIRRORING);
            } else {
                this.nes.ppu.setMirroring(this.nes.rom.HORIZONTAL_MIRRORING);
            }
            return;
        case 0xC000:
            this.irq_latch = value;
            this.irq_counter = value;
            return;
        case 0xC001:
            this.irq_counter = this.irq_latch;
            this.irq_latch = value;
            this.irq_mode = value & 1;
            return;
        case 0xE000:
            this.irq_enabled = 0;
            this.irq_counter = this.irq_latch;
            return;
        case 0xE001:
            this.irq_enabled = 1;
            this.irq_counter = this.irq_latch;
            return;
        default:break;
    }
};

JSNES2.Mappers[64].prototype.loadROM = function() {
    if (this.MapperValid()) return;
    var num_8k_banks = this.nes.rom.romCount << 1;
    this.load8kRomBank(0, 0x8000);
    this.load8kRomBank(1, 0xA000);
    this.load8kRomBank(num_8k_banks - 2, 0xC000);
    this.load8kRomBank(num_8k_banks - 1, 0xE000);
    this.load8kVromBank(0, 0x0000);
    this.nes.cpu.requestIrq(this.nes.cpu.IRQ_RESET);
};

JSNES2.Mappers[64].prototype.reset = function() {
    JSNES2.Mappers[0].prototype.reset.apply(this);
    this.irq_latch = 0;
    this.irq_mode = 0;
    this.irq_counter = 0;
    this.irq_enabled = 0;
    this.regs[0] = 0;
    this.regs[1] = 0;
    this.regs[2] = 0;
    this.regs[3] = 0;
};

JSNES2.Mappers[64].prototype.clockIrqCounter = function(scanline) {
    if (this.irq_enabled==1){
        if ((scanline & 0x18) != 0) {
            --this.irq_counter;
            if (this.irq_counter <= 0) {
                this.irq_counter = this.irq_latch;
                this.nes.cpu.requestIrq(this.nes.cpu.IRQ_NORMAL);
            }
        }
    }
};

JSNES2.Mappers[66] = function(nes) {
    this.nes = nes;
};

JSNES2.Mappers[66].prototype = new JSNES2.Mappers[0]();

JSNES2.Mappers[66].prototype.write = function(address, value) {
    if (address < 0x8000) {
        JSNES2.Mappers[0].prototype.write.apply(this, arguments);
        return;
    }
    this.load32kRomBank((value >> 4) & 3, 0x8000);
    this.load8kVromBank((value & 3) << 1, 0x0000);
};

JSNES2.Mappers[66].prototype.writelow = function(address, value) {
    if (address < 0x6000) {
        JSNES2.Mappers[0].prototype.writelow.apply(this, arguments);
        return;
    }
    this.load32kRomBank((value >> 4) & 3, 0x8000);
    this.load8kVromBank((value & 3) << 1, 0x0000);
};

JSNES2.Mappers[66].prototype.loadROM = function() {
    if (this.MapperValid()) return;
    this.load32kRomBank(0, 0x8000);
    this.load8kVromBank(0, 0x0000);
    this.nes.rom.loadBatteryRam();
    this.nes.cpu.requestIrq(this.nes.cpu.IRQ_RESET);
};

JSNES2.Mappers[68] = function(nes) {
    this.nes = nes;
    this.r1 = this.r2 = this.r3 = this.r4 = 0;
};

JSNES2.Mappers[68].prototype = new JSNES2.Mappers[0]();

JSNES2.Mappers[68].prototype.write = function(address, value) {
    if (address < 0x8000) {
        JSNES2.Mappers[0].prototype.write.apply(this, arguments);
        return;
    }
    switch ((address >> 12) - 0x8) {
        case 0:
            this.load2kVromBank(value, 0x0000);
            return;
        case 1:
            this.load2kVromBank(value, 0x0800);
            return;
        case 2:
            this.load2kVromBank(value, 0x1000);
            return;
        case 3:
            this.load2kVromBank(value, 0x1800);
            return;
        case 4:
            this.r3 = value;
            this.setMirroring();
            return;
        case 5:
            this.r4 = value;
            this.setMirroring();
            return;
        case 6:
            this.r1 = (value >> 4) & 0x1;
            this.r2 = value & 0x3;
            this.setMirroring();
            return;
        case 7:
            this.loadRomBank(value, 0x8000);
            return;
        default: return;
    }
};

JSNES2.Mappers[68].prototype.setMirroring = function() {
    if (this.r1 == 0) {
        switch (this.r2) {
            case 0:
                this.nes.ppu.setMirroring(this.nes.rom.HORIZONTAL_MIRRORING);
                return;
            case 1:
                this.nes.ppu.setMirroring(this.nes.rom.VERTICAL_MIRRORING);
                return;
            case 2:
                this.nes.ppu.setMirroring(this.nes.rom.SINGLESCREEN_MIRRORING);
                return;
            case 3:
                this.nes.ppu.setMirroring(this.nes.rom.SINGLESCREEN_MIRRORING2);
                return;
            default:
                return;
        }
    }
    // r1 == 1: nametable z CHR ROM - niezaimplementowane
};

JSNES2.Mappers[68].prototype.loadROM = function() {
    if (this.MapperValid()) return;
    this.loadRomBank(0, 0x8000);
    this.loadRomBank(this.nes.rom.romCount - 1, 0xC000);
    this.loadCHRROM();
    this.nes.rom.loadBatteryRam();
    this.nes.cpu.requestIrq(this.nes.cpu.IRQ_RESET);
};

JSNES2.Mappers[68].prototype.reset = function() {
    JSNES2.Mappers[0].prototype.reset.apply(this);
    this.r1 = this.r2 = this.r3 = this.r4 = 0;
};

JSNES2.Mappers[71] = function(nes) {
    this.nes = nes;
    this.curBank = -1;
};

JSNES2.Mappers[71].prototype = new JSNES2.Mappers[0]();

JSNES2.Mappers[71].prototype.write = function(address, value) {
    if (address < 0x8000) {
        JSNES2.Mappers[0].prototype.write.apply(this, arguments);
        return;
    }
    switch (address & 0xF000) {
        case 0xF000:
        case 0xE000:
        case 0xD000:
        case 0xC000:
            if (value != this.curBank) {
                this.curBank = value;
                this.loadRomBank(value, 0x8000);
            }
            return;
        case 0xB000:
        case 0xA000:
        case 0x9000:
            if ((value & 0x10) != 0) {
                this.nes.ppu.setMirroring(this.nes.rom.SINGLESCREEN_MIRRORING2);
            } else {
                this.nes.ppu.setMirroring(this.nes.rom.SINGLESCREEN_MIRRORING);
            }
            return;
        default: return;
    }
};

JSNES2.Mappers[71].prototype.loadROM = function() {
    if (this.MapperValid()) return;
    this.loadRomBank(0, 0x8000);
    this.loadRomBank(this.nes.rom.romCount - 1, 0xC000);
    this.loadCHRROM();
    this.nes.rom.loadBatteryRam();
    this.nes.cpu.requestIrq(this.nes.cpu.IRQ_RESET);
};

JSNES2.Mappers[71].prototype.reset = function() {
    JSNES2.Mappers[0].prototype.reset.apply(this);
    this.curBank = -1;
};

JSNES2.Mappers[72] = function(nes) {
    this.nes = nes;
    this.chrbit = 0;
    this.prgbit = 0;
};

JSNES2.Mappers[72].prototype = new JSNES2.Mappers[0]();

JSNES2.Mappers[72].prototype.write = function(address, value) {
    if (address < 0x8000) {
        JSNES2.Mappers[0].prototype.write.apply(this, arguments);
    } else {
        if((value&0x80) && (this.prgbit==0)) {
            this.loadRomBank((value&7), 0x8000);
        }
        this.prgbit = (value&0x80)>0 ? 1 : 0;

        if((value&0x40) && (this.chrbit==0)) {
            this.load8kVromBank((value&0xF)<<1, 0x0000);
        }
        this.chrbit = (value&0x40)>0 ? 1 : 0;
    }
};

JSNES2.Mappers[72].prototype.loadROM = function() {
    if (this.MapperValid()) return;
    this.loadRomBank(0, 0x8000);
    this.loadRomBank(this.nes.rom.romCount - 1, 0xC000);
    this.loadCHRROM();
    this.nes.rom.loadBatteryRam();
    this.nes.cpu.requestIrq(this.nes.cpu.IRQ_RESET);
};

JSNES2.Mappers[72].prototype.reset = function() {
    JSNES2.Mappers[0].prototype.reset.apply(this);
    this.chrbit = 0;
    this.prgbit = 0;
};

JSNES2.Mappers[75] = function(nes) {
    this.nes = nes;
    this.regs = new Array(0,1);
};

JSNES2.Mappers[75].prototype = new JSNES2.Mappers[0]();

JSNES2.Mappers[75].prototype.write = function(address, value) {
    if (address < 0x8000) {
        JSNES2.Mappers[0].prototype.write.apply(this, arguments);
        return;
    } else {
        switch (address & 0xF000) {
            case 0x8000:
                this.load8kRomBank(value, 0x8000);
                return;
            case 0x9000:
                if ((value&1)!=0) {
                    this.nes.ppu.setMirroring(this.nes.rom.HORIZONTAL_MIRRORING);
                } else {
                    this.nes.ppu.setMirroring(this.nes.rom.VERTICAL_MIRRORING);
                }
                this.regs[0] = (this.regs[0] & 0x0F) | ((value & 0x02) << 3);
                this.loadVromBank(this.regs[0], 0x0000);
                this.regs[1] = (this.regs[1] & 0x0F) | ((value & 0x04) << 2);
                this.loadVromBank(this.regs[1], 0x1000);
                return;
            case 0xA000:
                this.load8kRomBank(value, 0xA000);
                return;
            case 0xC000:
                this.load8kRomBank(value, 0xC000);
                return;
            case 0xE000:
                this.regs[0] = (this.regs[0] & 0x10) | (value & 0x0F);
                this.loadVromBank(this.regs[0], 0x0000);
                return;
            case 0xF000:
                this.regs[1] = (this.regs[1] & 0x10) | (value & 0x0F);
                this.loadVromBank(this.regs[1], 0x1000);
                return;
            default: return;
        }
    }
};

JSNES2.Mappers[75].prototype.loadROM = function() {
    if (this.MapperValid()) return;
    var num_8k_banks = this.nes.rom.romCount << 1;

    this.load8kRomBank(0, 0x8000);
    this.load8kRomBank(1, 0xA000);
    this.load8kRomBank(num_8k_banks - 2, 0xC000);
    this.load8kRomBank(num_8k_banks - 1, 0xE000);
    this.loadCHRROM();
    this.nes.cpu.requestIrq(this.nes.cpu.IRQ_RESET);
};

JSNES2.Mappers[75].prototype.reset = function() {
    JSNES2.Mappers[0].prototype.reset.apply(this);
    this.regs[0] = 0;
    this.regs[1] = 1;
};

JSNES2.Mappers[78] = function(nes) {
    this.nes = nes;
};

JSNES2.Mappers[78].prototype = new JSNES2.Mappers[0]();

JSNES2.Mappers[78].prototype.write = function(address, value) {
    var prg_bank = value & 0x0F;
    var chr_bank = (value & 0xF0) >> 4;
    if (address < 0x8000) {
        JSNES2.Mappers[0].prototype.write.apply(this, arguments);
    }
    else {
        this.loadRomBank(prg_bank, 0x8000);
        this.load8kVromBank(chr_bank << 1, 0x0000);
        if ((address & 0xFE00) != 0xFE00) {
            if ((value & 0x08) != 0) {
                this.nes.ppu.setMirroring(this.nes.rom.SINGLESCREEN_MIRRORING2);
            } else {
                this.nes.ppu.setMirroring(this.nes.rom.SINGLESCREEN_MIRRORING);
            }
        }
    }
};

JSNES2.Mappers[78].prototype.loadROM = function() {
    if (this.MapperValid()) return;
    this.loadRomBank(0, 0x8000);
    this.loadRomBank(this.nes.rom.romCount - 1, 0xC000);
    this.loadCHRROM();
    this.nes.cpu.requestIrq(this.nes.cpu.IRQ_RESET);
};

JSNES2.Mappers[79] = function(nes) {
    this.nes = nes;
};

JSNES2.Mappers[79].prototype = new JSNES2.Mappers[0]();

JSNES2.Mappers[79].prototype.write = function(address, value) {
    // Rejestr NINA-03/06: $4100-$5FFF, adres z ustawionym bitem 8
    if (address >= 0x4100 && address < 0x6000) {
        if (address & 0x100) {
            var prg_bank = (value >> 3) & 7;
            var chr_bank = (value & 7) | ((value >> 3) & 8);
            this.load32kRomBank(prg_bank, 0x8000);
            this.load8kVromBank(chr_bank << 1, 0x0000);
        }
        return;
    }
    JSNES2.Mappers[0].prototype.write.apply(this, arguments);
};

JSNES2.Mappers[79].prototype.loadROM = function() {
    if (this.MapperValid()) return;
    this.load32kRomBank(0, 0x8000);
    this.load8kVromBank(0, 0x0000);
    this.nes.cpu.requestIrq(this.nes.cpu.IRQ_RESET);
};

JSNES2.Mappers[87] = function(nes) {      // Partial
    this.nes = nes;
};

JSNES2.Mappers[87].prototype = new JSNES2.Mappers[0]();

JSNES2.Mappers[87].prototype.write = function(address, value) {
    // Rejestr CHR: $6000-$7FFF (wczesniej w writelow, ktore nigdy nie dostawalo tych adresow)
    if (address >= 0x6000 && address < 0x8000) {
        var chr_bank = ((value&1)<<1) | ((value&2)>>1);
        this.load8kVromBank(chr_bank << 1, 0x0000);
        return;
    }
    JSNES2.Mappers[0].prototype.write.apply(this, arguments);
};

JSNES2.Mappers[87].prototype.loadROM = function() {
    if (this.MapperValid()) return;
    this.loadRomBank(0, 0x8000);
    this.loadRomBank(this.nes.rom.romCount - 1, 0xC000);
    this.load8kVromBank(0, 0x0000);
    this.nes.cpu.requestIrq(this.nes.cpu.IRQ_RESET);
};

JSNES2.Mappers[94] = function(nes) {
    this.nes = nes;
};

JSNES2.Mappers[94].prototype = new JSNES2.Mappers[0]();

JSNES2.Mappers[94].prototype.write = function(address, value) {
    if (address < 0x8000) {
        JSNES2.Mappers[0].prototype.write.apply(this, arguments);
        return;
    } else {
        if ((address & 0xFFF0) == 0xFF00) {
            var bank = (value & 0x1C) >> 2;
            this.loadRomBank(bank, 0x8000);
        }
    }
};

JSNES2.Mappers[94].prototype.loadROM = function() {
    if (this.MapperValid()) return;
    this.loadRomBank(0, 0x8000);
    this.loadRomBank(this.nes.rom.romCount - 1, 0xC000);
    this.loadCHRROM();
    this.nes.cpu.requestIrq(this.nes.cpu.IRQ_RESET);
};

JSNES2.Mappers[140] = function(nes) {
    this.nes = nes;
};

JSNES2.Mappers[140].prototype = new JSNES2.Mappers[0]();

JSNES2.Mappers[140].prototype.write = function(address, value) {
    if (address < 0x6000) {
        JSNES2.Mappers[0].prototype.write.apply(this, arguments);
        return;
    }
    if (address >= 0x6000 && address < 0x8000) {
        this.load32kRomBank((value >> 4) & 3, 0x8000);
        this.load8kVromBank((value & 0xF) << 1, 0x0000);
    }
};

JSNES2.Mappers[169] = function(nes) {
    this.nes = nes;
};

JSNES2.Mappers[169].prototype = new JSNES2.Mappers[0]();

JSNES2.Mappers[169].prototype.write = function(address, value) {
    JSNES2.Mappers[15].prototype.write.apply(this, arguments);
};

JSNES2.Mappers[169].prototype.loadROM = function() {
    if (this.MapperValid()) return;
    JSNES2.Mappers[15].prototype.loadROM.apply(this, arguments);
};

JSNES2.Mappers[232] = function(nes) {
    this.nes = nes;
    this.curBank = new Array(0x0C,0);
};

JSNES2.Mappers[232].prototype = new JSNES2.Mappers[0]();

JSNES2.Mappers[232].prototype.write = function(address, value) {
    switch (address & 0xF000) {
        case 0x0000:
        case 0x1000:
        case 0x2000:
        case 0x3000:
        case 0x4000:
        case 0x5000:
            JSNES2.Mappers[0].prototype.write.apply(this, arguments);
            return;
        case 0x6000:
        case 0x7000:
        case 0x8000:
        case 0x9000:
            this.curBank[0] = (value & 0x18) >> 1;
            this.loadRomBank((this.curBank[0] | this.curBank[1]), 0x8000);
            this.loadRomBank((this.curBank[0] | 0x03), 0xC000);
            return;
        case 0xA000:
        case 0xB000:
        case 0xC000:
        case 0xD000:
        case 0xE000:
        case 0xF000:
            this.curBank[1] = value & 0x03;
            this.loadRomBank((this.curBank[0] | this.curBank[1]), 0x8000);
            this.loadRomBank((this.curBank[0] | 0x03), 0xC000);
            return;
        default:
            return;
    }
};

JSNES2.Mappers[232].prototype.loadROM = function() {
    if (this.MapperValid()) return;
    this.loadRomBank((this.curBank[0] | this.curBank[1]), 0x8000);
    this.loadRomBank((this.curBank[0] | 0x03), 0xC000);
    this.loadCHRROM();
    this.nes.rom.loadBatteryRam();
    this.nes.cpu.requestIrq(this.nes.cpu.IRQ_RESET);
};

JSNES2.Mappers[232].prototype.reset = function() {
    JSNES2.Mappers[0].prototype.reset.apply(this);
    this.curBank[0] = 0x0C;
    this.curBank[1] = 0;
};

JSNES2.Mappers[241] = function(nes) {  // Fix
    this.nes = nes;
};

JSNES2.Mappers[241].prototype = new JSNES2.Mappers[0]();

JSNES2.Mappers[241].prototype.write = function(address, value) {
    if (address<0x8000) {
        JSNES2.Mappers[0].prototype.write.apply(this, arguments);
        return;
    }
    this.load32kRomBank(value, 0x8000);
};

JSNES2.Mappers[242] = function(nes) {
    this.nes = nes;
};

JSNES2.Mappers[242].prototype = new JSNES2.Mappers[0]();

JSNES2.Mappers[242].prototype.write = function(address, value) {
    if (address < 0x8000) {
        JSNES2.Mappers[0].prototype.write.apply(this, arguments);
        return;
    }
    if(address&1){
        this.load32kRomBank((address & 0xf8) >> 3, 0x8000);
    }
};

JSNES2.Mappers[244] = function(nes) {
    this.nes = nes;
};

JSNES2.Mappers[244].prototype = new JSNES2.Mappers[0]();

JSNES2.Mappers[244].prototype.write = function(address,value) {
    if(address<0x8000){
        JSNES2.Mappers[0].prototype.write.apply(this,arguments);
        return;
    }
    if(address>=0x8065&&address<=0x80A4){
        this.load32kRomBank((address-0x8065)&0x3,0x8000);
    }else if(address>=0x80A5&&address<=0x80E4) {
        this.load8kVromBank(((address-0x80A5)&0x7)<<1,0x0000);
    }
};
