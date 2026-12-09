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

// Keyboard events are bound in the UI
JSNES2.Keyboard = function() {
    var self = this;
    var i;

    this.keys = {
        KEY_A: 0,
        KEY_B: 1,
        KEY_SELECT: 2,
        KEY_START: 3,
        KEY_UP: 4,
        KEY_DOWN: 5,
        KEY_LEFT: 6,
        KEY_RIGHT: 7
    };

    // Pad 1: X, Z, Ctrl, Enter, strzalki; Pad 2: klawiatura numeryczna 7, 9, 3, 1, 8, 2, 4, 6
    this.btnVal = new Array(88,90,17,13,38,40,37,39,103,105,99,97,104,98,100,102);
    this.state1 = new Array(8);
    this.state2 = new Array(8);

    // Czy ostatni keydown dotyczyl klawisza gry (decyduje o blokowaniu keypress)
    this.handledDown = false;

    // Ustawienia klawiszy zapisane przez gamepad.php
    this.loadPad("gamepad", 0);   // Pad1
    this.loadPad("gamepad2", 8);  // Pad2

    this.releaseAll();

    // Utrata fokusu w trakcie trzymania klawisza nie daje keyup - bez tego przycisk "zawisa"
    if (typeof window !== 'undefined' && window.addEventListener) {
        window.addEventListener('blur', function() {
            self.releaseAll();
        });
        if (typeof document !== 'undefined') {
            document.addEventListener('visibilitychange', function() {
                if (document.hidden) {
                    self.releaseAll();
                }
            });
        }
    }
};

JSNES2.Keyboard.prototype = {

    // Wczytuje 8 kodow klawiszy z cookie "name" ("k1,k2,...,k8") do btnVal od indeksu offset.
    // Zapis jest przyjmowany tylko w calosci i tylko gdy wszystkie kody sa liczbami 1-255;
    // w przeciwnym razie zostaja klawisze domyslne (wczesniej NaN robilo z przycisku martwy klawisz).
    loadPad: function(name, offset) {
        var cookie, items, i, v;
        var parsed = [];

        try {
            cookie = $.cookie(name);
        } catch (e) {
            return;
        }
        if (!cookie) {
            return;
        }
        items = String(cookie).split(/,/);
        if (items.length < 8) {
            return;
        }
        for (i = 0; i < 8; ++i) {
            v = parseInt(items[i], 10);
            if (!(v >= 1 && v <= 255)) {
                return;
            }
            parsed.push(v);
        }
        for (i = 0; i < 8; ++i) {
            this.btnVal[offset + i] = parsed[i];
        }
    },

    // Zwalnia wszystkie przyciski obu padow
    releaseAll: function() {
        var i;
        for (i = 0; i < this.state1.length; i++) {
            this.state1[i] = 0x40;
        }
        for (i = 0; i < this.state2.length; i++) {
            this.state2[i] = 0x40;
        }
    },

    buttonPress: function(a) {
        this.setKey( a, 0x41);
    },

    buttonFree: function(a) {
        this.setKey( a, 0x40);
    },

    tuchedButton: function(x,y,id) {
        var o = id.offset();

        if (!o) {
            return false; // pusty zestaw jQuery
        }
        if (( x>o.left ) && ( x<o.left+id.width())) {
            if (( y>o.top ) && ( y<o.top+id.height())) {
                return true;
            }
        }
        return false;
    },

    // Czy zdarzenie pochodzi z pola do wpisywania tekstu (wtedy klawisze nie sa przechwytywane,
    // zeby nie blokowac pisania w polach formularzy na stronie)
    isTyping: function(evt) {
        var t = evt && evt.target;
        var tag;

        if (!t || !t.tagName) {
            return false;
        }
        tag = String(t.tagName).toUpperCase();
        if (tag === 'TEXTAREA' || t.isContentEditable === true) {
            return true;
        }
        if (tag === 'INPUT') {
            return !/^(button|checkbox|radio|submit|reset|range|image|file|color)$/i.test(t.type || 'text');
        }
        return false;
    },

    // Zwraca false, gdy klawisz zostal obsluzony (jest przypisany do przycisku), true w przeciwnym razie
    setKey: function(key, value) {
        switch (key) {
            case this.btnVal[0]: this.state1[this.keys.KEY_A] = value; break;      // X
            case this.btnVal[1]: this.state1[this.keys.KEY_B] = value; break;      // Z
            case this.btnVal[2]: this.state1[this.keys.KEY_SELECT] = value; break; // Ctrl
            case this.btnVal[3]: this.state1[this.keys.KEY_START] = value; break;  // Enter
            case this.btnVal[4]: this.state1[this.keys.KEY_UP] = value; break;     // Up
            case this.btnVal[5]: this.state1[this.keys.KEY_DOWN] = value; break;   // Down
            case this.btnVal[6]: this.state1[this.keys.KEY_LEFT] = value; break;   // Left
            case this.btnVal[7]: this.state1[this.keys.KEY_RIGHT] = value; break;  // Right
            case this.btnVal[8]: this.state2[this.keys.KEY_A] = value; break;       // Num-7
            case this.btnVal[9]: this.state2[this.keys.KEY_B] = value; break;      // Num-9
            case this.btnVal[10]: this.state2[this.keys.KEY_SELECT] = value; break; // Num-3
            case this.btnVal[11]: this.state2[this.keys.KEY_START] = value; break;  // Num-1
            case this.btnVal[12]: this.state2[this.keys.KEY_UP] = value; break;     // Num-8
            case this.btnVal[13]: this.state2[this.keys.KEY_DOWN] = value; break;   // Num-2
            case this.btnVal[14]: this.state2[this.keys.KEY_LEFT] = value; break;   // Num-4
            case this.btnVal[15]: this.state2[this.keys.KEY_RIGHT] = value; break;  // Num-6
            default: return true;
        }
        return false;
    },

    keyDown: function(evt) {
        var handled;

        if (this.isTyping(evt)) {
            this.handledDown = false;
            return;
        }
        handled = !this.setKey(evt.keyCode, 0x41);
        this.handledDown = handled;
        if (handled && evt.preventDefault) {
            evt.preventDefault();
        }
    },

    keyUp: function(evt) {
        // Zwolnienie przycisku zawsze (rowniez z pola tekstowego), zeby nic nie zostalo wcisniete
        var handled = !this.setKey(evt.keyCode, 0x40);

        if (handled && !this.isTyping(evt) && evt.preventDefault) {
            evt.preventDefault();
        }
    },

    // keypress blokujemy tylko dla klawiszy gry (dawniej dla wszystkich, co uniemozliwialo pisanie w polach)
    keyPress: function(evt) {
        if (this.handledDown && !this.isTyping(evt) && evt.preventDefault) {
            evt.preventDefault();
        }
    },

    keySetting: function() {
        var n = window.nes;

        if ((n && n.touch && n.touch.goOnTouch) || /TV/i.test(navigator.userAgent)) {
            return;
        }
        window.location = '/gamepad.php';
    }
};
