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

JSNES2.ROM = function(nes) {
    this.nes = nes;

    this.mapperName = new Array(255);

    for (var i=0;i<255;i++) {
        this.mapperName[i] = "Unknown Mapper";
    }
    this.mapperName[ 0] = "NROM (NoMapper)";
    this.mapperName[ 1] = "Nintendo MMC1";
    this.mapperName[ 2] = "UxROM";
    this.mapperName[ 3] = "CNROM";
    this.mapperName[ 4] = "Nintendo MMC3";
    this.mapperName[ 5] = "Nintendo MMC5";
    this.mapperName[ 6] = "FFE F4xxx";
    this.mapperName[ 7] = "AxROM";
    this.mapperName[ 8] = "FFE F3xxx";
    this.mapperName[ 9] = "Nintendo MMC2";
    this.mapperName[10] = "Nintendo MMC4";
    this.mapperName[11] = "Color Dreams";
    this.mapperName[12] = "FFE F6xxx";
    this.mapperName[13] = "CPROM";
    this.mapperName[15] = "iNES Mapper #015 (100-in-1)";
    this.mapperName[16] = "Bandai";
    this.mapperName[17] = "FFE F8xxx";
    this.mapperName[18] = "Jaleco SS8806";
    this.mapperName[19] = "Namcot 106";
    this.mapperName[20] = "(Hardware) Famicom Disk System";
    this.mapperName[21] = "Konami VRC4a, VRC4c";
    this.mapperName[22] = "Konami VRC2a";
    this.mapperName[23] = "Konami VRC2b, VRC4e, VRC4f";
    this.mapperName[24] = "Konami VRC6a";
    this.mapperName[25] = "Konami VRC4b, VRC4d";
    this.mapperName[26] = "Konami VRC6b";
    this.mapperName[27] = "Konami VRC4";
    this.mapperName[32] = "Irem G-101";
    this.mapperName[33] = "Taito TC0190, TC0350";
    this.mapperName[34] = "BxROM, NINA-001";
    this.mapperName[40] = "(SMB2J)";
    this.mapperName[41] = "Caltron 6-in-1";
    this.mapperName[42] = "(Mario Baby)";
    this.mapperName[43] = "(SMB2J)";
    this.mapperName[44] = "(Super HiK 7-in-1)";
    this.mapperName[45] = "(1000000-in-1)";
    this.mapperName[46] = "Rumblestation 15-in-1";
    this.mapperName[47] = "Nintendo MMC3 Multicart (Super Spike V'Ball + Nintendo World Cup)";
    this.mapperName[48] = "iNES Mapper #048";
    this.mapperName[61] = "iNES Mapper #061";
    this.mapperName[64] = "Tengen RAMBO-1";
    this.mapperName[65] = "Irem H-3001";
    this.mapperName[66] = "GxROM";
    this.mapperName[67] = "Sunsoft 3";
    this.mapperName[68] = "Sunsoft 4";
    this.mapperName[69] = "Sunsoft FME-7";
    this.mapperName[70] = "iNES Mapper #070";
    this.mapperName[71] = "Camerica";
    this.mapperName[72] = "iNES Mapper #072";
    this.mapperName[73] = "Konami VRC3";
    this.mapperName[75] = "Konami VRC1";
    this.mapperName[76] = "iNES Mapper #076 (Digital Devil Monogatari - Megami Tensei)";
    this.mapperName[77] = "iNES Mapper #077 (Napoleon Senki)";
    this.mapperName[78] = "Irem 74HC161/32";
    this.mapperName[79] = "American Game Cartridges";
    this.mapperName[80] = "iNES Mapper #080";
    this.mapperName[82] = "iNES Mapper #082";
    this.mapperName[85] = "Konami VRC7a, VRC7b";
    this.mapperName[86] = "iNES Mapper #086 (Moero!! Pro Yakyuu)";
    this.mapperName[87] = "iNES Mapper #087";
    this.mapperName[88] = "iNES Mapper #088";
    this.mapperName[89] = "iNES Mapper #089 (Mito Koumon)";
    this.mapperName[92] = "iNES Mapper #092";
    this.mapperName[93] = "iNES Mapper #093 (Fantasy Zone)";
    this.mapperName[94] = "iNES Mapper #094 (Senjou no Ookami)";
    this.mapperName[95] = "iNES Mapper #095 (Dragon Buster) [MMC3 Derived]";
    this.mapperName[96] = "(Hardware) Oeka Kids Tablet";
    this.mapperName[97] = "iNES Mapper #097 (Kaiketsu Yanchamaru)";
    this.mapperName[105] = "NES-EVENT [MMC1 Derived]";
    this.mapperName[113] = "iNES Mapper #113";
    this.mapperName[115] = "iNES Mapper #115 (Yuu Yuu Hakusho Final) [MMC3 Derived]";
    this.mapperName[118] = "iNES Mapper #118 [MMC3 Derived]";
    this.mapperName[119] = "TQROM";
    this.mapperName[140] = "iNES Mapper #140 (Bio Senshi Dan)";
    this.mapperName[152] = "iNES Mapper #152";
    this.mapperName[154] = "iNES Mapper #154 (Devil Man)";
    this.mapperName[159] = "Bandai (Alternate of #016)";
    this.mapperName[169] = "iNES Mapper #169 (168-in-1)";
    this.mapperName[180] = "(Hardware) Crazy Climber Controller";
    this.mapperName[182] = "iNES Mapper #182";
    this.mapperName[184] = "iNES Mapper #184";
    this.mapperName[185] = "iNES Mapper #185";
    this.mapperName[207] = "iNES Mapper #207 (Fudou Myouou Den)";
    this.mapperName[228] = "Active Enterprises";
    this.mapperName[232] = "Camerica (Quattro series)";

    this.VirtualBatteryRam = Array(8192);
    for (var i=0;i<8192;i++) {
        this.VirtualBatteryRam[i] = 255;
    }
    this.SaveBatteryInterval = null;
};

JSNES2.ROM.prototype = {
    // Mirroring types:
    VERTICAL_MIRRORING: 0,
    HORIZONTAL_MIRRORING: 1,
    FOURSCREEN_MIRRORING: 2,
    SINGLESCREEN_MIRRORING: 3,
    SINGLESCREEN_MIRRORING2: 4,
    SINGLESCREEN_MIRRORING3: 5,
    SINGLESCREEN_MIRRORING4: 6,
    CHRROM_MIRRORING: 7,

    header: null,
    rom: null,
    vrom: null,
    vromTile: null,

    romCount: null,
    vromCount: null,
    mirroring: null,
    // batteryRam: flaga "pamiec $6000-$7FFF wlaczona" (poczatkowo z naglowka, mappery 1/4 ja zmieniaja)
    batteryRam: null,
    // hasBattery: kaseta ma bateryjna pamiec zapisu (bit 1 naglowka) - tylko wtedy zapisujemy do cookie
    hasBattery: false,
    batteryRamWritable: 1,
    trainer: null,
    fourScreen: null,
    mapperType: null,
    ntsc: 1,
    valid: false,
    crc32: 0,
    foundError: false,

    load: function(data) {
        var i, j, v, bank;

        if (data.substr(0, 4) !== "NES\x1a") {
            return;
        }
        this.header = new Array(16);
        for (i = 0; i < 16; i++) {
            this.header[i] = data.charCodeAt(i) & 0xFF;
        }
        this.romCount = this.header[4];
        this.vromCount = this.header[5]*2;
        this.mirroring = ((this.header[6] & 1) !== 0 ? 1 : 0);
        this.hasBattery = (this.header[6] & 2) !== 0;
        this.batteryRam = this.hasBattery;
        this.trainer = (this.header[6] & 4) !== 0;
        this.fourScreen = (this.header[6] & 8) !== 0;
        this.mapperType = ((this.header[6] >> 4) & 0x0F) | (this.header[7] & 0xF0);
        this.ntsc = !(this.header[9]&1)?1:0;
        if (this.hasBattery) {
            this.loadFromCookie();
            this.loadBatteryRam();
        }
        // Bajty 12-15 powinny byc zerami (np. "DiskDude!" w bajtach 7-15 psuje starsza czesc numeru mappera).
        // Bajty 8-11 sa uzywane przez rozszerzenia naglowka (np. bajt 9 = PAL), wiec ich nie sprawdzamy.
        this.foundError = false;
        for (i=12; i<16; i++) {
            if (this.header[i] != 0) {
                this.foundError = true;
                break;
            }
        }
        if (this.foundError) {
            this.mapperType &= 0xF; // Ignore byte 7
        }

        // Dane zaczynaja sie po naglowku i (opcjonalnym) 512-bajtowym trainerze
        var offset = 16 + (this.trainer ? 512 : 0);
        this.crc32 = this.getCrc32(data, offset, this.romCount*16384+this.vromCount*4096);

        // Load PRG-ROM banks:
        this.rom = new Array(this.romCount);
        for (i=0; i < this.romCount; i++) {
            bank = new Array(16384);
            for (j=0; j < 16384; j++) {
                bank[j] = (offset+j < data.length) ? (data.charCodeAt(offset + j) & 0xFF) : 0;
            }
            this.rom[i] = bank;
            offset += 16384;
        }
        // Load CHR-ROM banks:
        this.vrom = new Array(this.vromCount);
        for (i=0; i < this.vromCount; i++) {
            bank = new Array(4096);
            for (j=0; j < 4096; j++) {
                bank[j] = (offset+j < data.length) ? (data.charCodeAt(offset + j) & 0xFF) : 0;
            }
            this.vrom[i] = bank;
            offset += 4096;
        }
        // Create VROM tiles:
        this.vromTile = new Array(this.vromCount);
        for (i=0; i < this.vromCount; i++) {
            this.vromTile[i] = new Array(256);
            for (j=0; j < 256; j++) {
                this.vromTile[i][j] = new JSNES2.PPU.Tile();
            }
        }

        // Convert CHR-ROM banks to tiles:
        var tileIndex;
        var leftOver;
        for (v=0; v < this.vromCount; v++) {
            for (i=0; i < 4096; i++) {
                tileIndex = i >> 4;
                leftOver = i % 16;
                if (leftOver < 8) {
                    this.vromTile[v][tileIndex].setScanline(
                        leftOver,
                        this.vrom[v][i],
                        this.vrom[v][i+8]
                    );
                }
                else {
                    this.vromTile[v][tileIndex].setScanline(
                        leftOver-8,
                        this.vrom[v][i-8],
                        this.vrom[v][i]
                    );
                }
            }
        }

        this.valid = true;
    },

    getMirroringType: function() {
        if (this.fourScreen) {
            return this.FOURSCREEN_MIRRORING;
        }
        if (this.mirroring === 0) {
            return this.HORIZONTAL_MIRRORING;
        }
        return this.VERTICAL_MIRRORING;
    },

    getMapperName: function() {
        if (this.mapperType >= 0 && this.mapperType < this.mapperName.length) {
            return this.mapperName[this.mapperType];
        }
        return "Unknown Mapper, "+this.mapperType;
    },

    mapperSupported: function() {
        return typeof JSNES2.Mappers[this.mapperType] !== 'undefined';
    },

    createMapper: function() {
        if (this.mapperSupported()) {
            return new JSNES2.Mappers[this.mapperType](this.nes);
        }else{
            this.nes.ui.enablefps = 0;
            return null;
        }
    },

    loadBatteryRam: function() {
        if (this.hasBattery) {
            JSNES2.Utils.copyArrayElements(this.VirtualBatteryRam, 0, this.nes.cpu.mem, 24576, 8192);
        }
    },

    // Zapis pamieci baterii. Kolejnosc odczytu:
    //  1) localStorage - bajty jako znaki, LZString.compressToUTF16 (nowy format, brak limitu 4 KB)
    //  2) cookie "v2:" - bajty jako znaki, LZString.compressToBase64 (nowy format zapasowy)
    //  3) cookie w starym formacie - CSV "0,1,2,..." skompresowany dwukrotnie
    loadFromCookie: function() {
        var i, v, text, stored, cookie, parts;
        var bytes = null;
        var cookieKey = LZString.compressToBase64(JSNES2.Utils.rom);

        for (i=0;i<8192;i++) {
            this.VirtualBatteryRam[i] = 255;
        }

        try {
            stored = window.localStorage.getItem(this.storageKey());
            if (stored) {
                text = LZString.decompressFromUTF16(stored);
                // poprawny zapis ma zawsze dokladnie 8192 znaki (biblioteka nie ma sumy kontrolnej)
                if (text && text.length === 8192) {
                    bytes = this.stringToBytes(text);
                }
            }
        } catch (e) {
            bytes = null;
        }

        if (!bytes) {
            try {
                cookie = $.cookie(cookieKey);
            } catch (e) {
                cookie = null; // np. obce uszkodzone cookie w starszej wersji wtyczki
            }
            if (this.cookieExist(cookie)) {
                try {
                    if (cookie.substr(0, 3) === "v2:") {
                        text = LZString.decompressFromBase64(cookie.substr(3));
                        if (text && text.length === 8192) {
                            bytes = this.stringToBytes(text);
                        }
                    } else {
                        // stary format: compressToBase64(compress("0,1,2,..."))
                        text = LZString.decompress(LZString.decompressFromBase64(cookie));
                        parts = text ? text.split(/,/) : [];
                        bytes = [];
                        for (i=0; i<8192 && i<parts.length; i++) {
                            v = parseInt(parts[i], 10);
                            bytes[i] = isNaN(v) ? 255 : (v & 0xFF);
                        }
                    }
                } catch (e) {
                    bytes = null; // uszkodzony zapis - zostaje pamiec wypelniona 255
                }
            }
        }

        if (bytes) {
            for (i=0; i<8192 && i<bytes.length; i++) {
                this.VirtualBatteryRam[i] = bytes[i];
            }
        }
    },

    storageKey: function() {
        // Bez nazwy ROM-u (JSNES2.Utils.rom == null) kluczem jest CRC32, zeby zapisy roznych gier sie nie mieszaly
        return "jsnes2.save." + (JSNES2.Utils.rom || ("crc" + this.crc32));
    },

    // 8192 bajtow -> lancuch znakow o kodach 0-255 (znacznie mniejszy po kompresji niz tekst CSV)
    bytesToString: function() {
        var parts = [], i, chunk;
        for (i=0; i<8192; i+=1024) {
            chunk = this.VirtualBatteryRam.slice(i, i+1024);
            parts.push(String.fromCharCode.apply(null, chunk.map(function(b) { return b & 0xFF; })));
        }
        return parts.join("");
    },

    stringToBytes: function(text) {
        var bytes = [], i;
        for (i=0; i<8192 && i<text.length; i++) {
            bytes[i] = text.charCodeAt(i) & 0xFF;
        }
        return bytes;
    },

    cookieExist: function(cookie) {
        if(cookie === null || cookie === "" || cookie === "null" || cookie === undefined) {
            return false;
        }
        else {
            return true;
        }
    },

    writeBatteryRam: function(address,value) {
        var self = this;
        if (this.hasBattery && this.batteryRamWritable) {
            clearTimeout(this.SaveBatteryInterval);
            this.VirtualBatteryRam[address-24576] = value;
            this.SaveBatteryInterval = setTimeout(function() {
                self.saveToCookie();
            }, 200);
        }
    },

    // Zapisuje pamiec baterii. Najpierw localStorage (trwaly, pojemny); gdy niedostepny
    // (np. tryb prywatny) - cookie z data waznosci. Cookie ma limit ok. 4 KB, wiec zbyt
    // duzy zapis jest pomijany (przegladarka i tak by go po cichu odrzucila).
    saveToCookie: function() {
        var text, packed;

        clearTimeout(this.SaveBatteryInterval);
        text = this.bytesToString();
        try {
            window.localStorage.setItem(this.storageKey(), LZString.compressToUTF16(text));
            return;
        } catch (e) {
            // localStorage niedostepny lub pelny - zapis do cookie
        }
        packed = "v2:" + LZString.compressToBase64(text);
        if (packed.length > 3800) {
            if (window.console) {
                console.log("Save too large for a cookie (" + packed.length + " bytes) and localStorage is unavailable");
            }
            return;
        }
        $.cookie(LZString.compressToBase64(JSNES2.Utils.rom), packed, { expires: 3650 });
    },

    makeCRCTable: function(){
        var c,n,k;
        var crcTable = new Array(256);

        for(n =0; n < 256; n++){
            c = n;
            for(k =0; k < 8; k++){
                c = ((c&1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1));
            }
            crcTable[n] = c >>> 0;
        }
        return crcTable;
    },

    // CRC32 pamieci PRG+CHR (bez naglowka i trainera), zgodny ze standardowym CRC-32
    getCrc32: function(data, offset, length) {
        var crcTable = this.makeCRCTable();
        var crc = 0xFFFFFFFF;

        for (var i = 0; i < length; i++ ) {
            crc = (crc >>> 8) ^ crcTable[(crc ^ (data.charCodeAt(offset + i) & 0xFF)) & 0xFF];
        }
        return (crc ^ 0xFFFFFFFF) >>> 0;
    }
};
