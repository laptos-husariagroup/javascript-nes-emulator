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

JSNES2.Touch = function(nes) {
    // Instancja emulatora (nes.js przekazuje "this"); gdy jej brak, uzywana jest globalna zmienna "nes"
    this.nes = nes || null;
    this.goOnTouch = this.detectTouch();
    this.allowResize = false;
    this.padl = null;
    this.padr = null;
    this.padu = null;
    this.padd = null;
    this.pada = null;
    this.padb = null;
    this.padse = null;
    this.padst = null;
    this.cpad = null;
    this.lastMove = 0;
    this.lastW = null;
    this.lastH = null;
    this.viewportSet = false;
};

// Przyciski ekranowe -> przyciski pada (indeksy w keyboard.btnVal wg keyboard.keys)
JSNES2.Touch.BUTTONS = [
    ['padl',  'KEY_LEFT'],
    ['padr',  'KEY_RIGHT'],
    ['padu',  'KEY_UP'],
    ['padd',  'KEY_DOWN'],
    ['pada',  'KEY_A'],
    ['padb',  'KEY_B'],
    ['padse', 'KEY_SELECT'],
    ['padst', 'KEY_START']
];

JSNES2.Touch.prototype = {

    // Urzadzenie dotykowe: ekran dotykowy + mobilny user agent. iPadOS 13+ podaje sie za Maca
    // ("MacIntel"), ale ma wiele punktow dotyku. Wynik jest zawsze wartoscia logiczna.
    detectTouch: function() {
        var ua = navigator.userAgent || '';
        var ipadOs = (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

        return !!(('ontouchstart' in window) &&
            (/mobile|tablet|ip(ad|hone|od)|android/i.test(ua) || ipadOs));
    },

    getNes: function() {
        return this.nes || window.nes;
    },

    // Czesc calkowita liczby (jak parseInt, ale bez konwersji przez tekst)
    ipart: function(x) {
        return x < 0 ? Math.ceil(x) : Math.floor(x);
    },

    highlightTouch: function(el,val1,val2) {
        var str = "-webkit-tap-highlight-color";
        el.
            css( str, val1 ).
            css( str, val2 );
    },

    highlightOff: function(el) {
        if(this.goOnTouch)
            this.highlightTouch(el,"rgba(0,0,0,0)","transparent");
    },

    padBg: function(el) {
        $('<div style="width:100%;height:100%;position:absolute;bottom:0;left:0;" id="cpad"></div>').appendTo(el);
    },

    makeButton1: function(el,cpad) {
        $('<div class="tbtn btnb bynr" id="'+el+'"></div>').appendTo(cpad);
    },

    makeButton2: function(el,cpad,pos,size,width) {
        var bt = $('<div class="tbtn btns bynr" id="'+el+'"></div>').appendTo(cpad);

        bt.css( "position", "absolute" );
        this.resizeButton2(bt,pos,size,width);
    },

    resizeButton1: function(a,b) {

        $('.btnb').
            css( "width", a+"px" ).
            css( "height", a+"px" );
        $('.bynr').
            css( "border", b+"px solid #bbb" ).
            css( "border-radius", 4*b+"px" );
        this.padl.
            css( "bottom", 2+a+2*b+"px" ).
            css( "left", "2px" );
        this.padu.
            css( "bottom", 2+2*a+4*b+"px" ).
            css( "left", 2+a+2*b+"px" );
        this.padr.
            css( "bottom", 2+a+2*b+"px" ).
            css( "left", 2+2*a+4*b+"px" );
        // wczesniej "2+a+2+b" - przycisk "dol" byl przesuniety wzgledem "gora"
        this.padd.
            css( "bottom", "2px" ).
            css( "left", 2+a+2*b+"px" );
        this.pada.
            css( "bottom", "10px" ).
            css( "right", 2+a+4*b+"px" );
        this.padb.
            css( "bottom", "10px" ).
            css( "right", "2px" );
    },

    resizeButton2: function(el,pos,size,width) {

        el.
            css( "bottom", this.ipart(0.057 * width)+4+ "px" ).
            css( "left", pos+"px" );
        $('.btns').
            css( "width", size+"px" ).
            css( "height", this.ipart(0.35*size)+"px" );
    },

    nesBt: function(size) {
        var a = this.ipart(0.057 * size), b = $( '.nes-controls'), c = $('.nesBt'), d;

        if(this.goOnTouch) {
            c.
                css( "width", a+"px" ).
                css( "height", a+"px" );
            d = this.ipart( size/2 - 2*a);
        }
        else {
            d = this.ipart( size/2 - 64);
        }
        b.
            css( "position", "absolute" ).
            css( "top", "" ).
            css( "bottom", "2px" ).
            css( "left", d+"px" );
    },

    makeControler: function(size) {
        var cpad = $('#cpad'),b = this.ipart(size / 120),a = this.ipart((size - 4)/7 - 2 * b),c = this.ipart(0.036 * size),d = this.ipart(size / 2);

        // Wywolanie po raz drugi tylko zmienia rozmiary (wczesniej tworzylo zdublowane przyciski o tych samych id)
        if (!$('#padl').length) {
            this.makeButton1( "padl", cpad);
            this.makeButton1( "padr", cpad);
            this.makeButton1( "padu", cpad);
            this.makeButton1( "padd", cpad);
            this.makeButton1( "pada", cpad);
            this.makeButton1( "padb", cpad);
            this.makeButton2( "padse", cpad,d-(c+a),a,size);
            this.makeButton2( "padst", cpad,d+c,a,size);
            this.rememberPad();
        }
        else {
            this.rememberPad();
            this.resizeButton2( this.padse,d-(c+a),a,size);
            this.resizeButton2( this.padst,d+c,a,size);
        }
        this.resizeButton1( a,b);
    },

    rememberPad: function() {
        this.padl = $('#padl');
        this.padr = $('#padr');
        this.padu = $('#padu');
        this.padd = $('#padd');
        this.pada = $('#pada');
        this.padb = $('#padb');
        this.padse = $('#padse');
        this.padst = $('#padst');
        this.cpad = $('#cpad');
    },

    resizeScreen: function(wi, he, scr) {
        var w, h;

        if( wi > he) {
            h = he;
            w = this.ipart(256 * he / 240);
        }
        else {
            w = wi;
            h = this.ipart(240 * wi / 256);
        }
        scr.stop(true).animate({width: w,height: h});
    },

    zoomoff: function() {
        if(this.goOnTouch && !this.viewportSet) {
            this.viewportSet = true;
            $('<meta name="viewport" content="width=device-width, minimum-scale=1.0, maximum-scale=1.0, user-scalable=0">').appendTo($('head'));
            $('<meta name="HandheldFriendly" content="True">').appendTo($('head'));
        }
        $('#main').remove();
        this.scriptOffLop();
    },

    // Usuwa elementy zewnetrzne (iframe, skrypty tlumaczenia/statystyk/social) i ponawia co 3 s,
    // dopoki cos zostaje. Wczesniej ponowienie wolalo "this.scriptOffLop" bez kontekstu (this = window).
    scriptOffLop: function() {
        var self = this;

        if(this.scriptOff()) return;
        setTimeout( function() {
            self.scriptOffLop();
        }, 3000);

    },

    scriptOff: function() {
        $('iframe').each(function() { $(this).remove(); });
        $('script[src*="translate"]').each(function() { $(this).remove(); });
        $('script[src*="facebook"]').each(function() { $(this).remove(); });
        $('script[src*="stats"]').each(function() { $(this).remove(); });
        $('script[src*="addthis"]').each(function() { $(this).remove(); });
        $('script[src*="fb_login"]').each(function() { $(this).remove(); });

        if($('iframe').length) return false;
        if($('script[src*="translate"]').length) return false;
        if($('script[src*="facebook"]').length) return false;
        if($('script[src*="stats"]').length) return false;
        if($('script[src*="addthis"]').length) return false;
        if($('script[src*="fb_login"]').length) return false;
        return true;
    },

    // Przeliczanie rozmiarow tylko gdy zmienil sie rozmiar okna (wczesniej co 2 s, z animacja)
    autoRotate: function() {
        if(this.allowResize) {
            var e = $(window).width(),f = $(window).height();

            if (e === this.lastW && f === this.lastH) {
                return;
            }
            this.lastW = e;
            this.lastH = f;

            var b = this.ipart(e / 120),a = this.ipart((e - 4)/7 - 2 * b),c = this.ipart(0.036 * e),d = this.ipart(e / 2);
            this.resizeButton1( a,b);
            this.resizeButton2($('#padse'),d-(c+a),a,e);
            this.resizeButton2($('#padst'),d+c,a,e);
            this.nesBt(e);
            this.resizeScreen(e,f,$('.nes-screen'));
        }
    },

    autoResizeOn: function() {
        if(this.goOnTouch)
            this.allowResize = true;
    },

    // Zdarzenia z przestrzenia nazw ".nestouch" - ponowne wywolanie nie dubluje obslugi.
    // Usunieto stare zdarzenia MozTouch* (nie istnieja od dawna) i dodano touchcancel.
    connectButtons: function() {
        var self = this;

        this.cpad = $('#cpad');
        this.cpad.
            off('.nestouch').
            on('touchstart.nestouch', function(e) { self.touchOn(e); }).
            on('touchend.nestouch', function(e) { self.touchOff(e); }).
            on('touchmove.nestouch', function(e) { self.touchSwitch(e); }).
            on('touchcancel.nestouch', function(e) { self.touchOff(e); });
    },

    // Czy punkt (x, y) (wspolrzedne strony) lezy na przycisku - razem z ramka
    hit: function(x, y, el) {
        var o = (el && el.length) ? el.offset() : null;

        if (!o) {
            return false;
        }
        return x > o.left && x < o.left + el.outerWidth() &&
               y > o.top  && y < o.top  + el.outerHeight();
    },

    // Ustawia stan przyciskow wg wszystkich aktualnie dotykanych punktow:
    // naciska te, na ktorych jest palec, i zwalnia pozostale.
    updateButtons: function(touches) {
        var nes = this.getNes(), kb = nes.keyboard;
        var buttons = JSNES2.Touch.BUTTONS;
        var pressed = [], i, j, x, y;

        for (i = 0; i < buttons.length; ++i) {
            pressed[i] = false;
        }
        for (i = 0; i < touches.length; ++i) {
            x = touches[i].pageX;
            y = touches[i].pageY;
            for (j = 0; j < buttons.length; ++j) {
                if (this.hit(x, y, this[buttons[j][0]])) {
                    pressed[j] = true;
                    break;
                }
            }
        }
        for (j = 0; j < buttons.length; ++j) {
            // kod klawisza przypisanego do tego przycisku pada (wg kolejnosci z keyboard.keys)
            var code = kb.btnVal[kb.keys[buttons[j][1]]];
            if (pressed[j]) {
                kb.buttonPress(code);
            }
            else {
                kb.buttonFree(code);
            }
        }
    },

    handleTouch: function(e) {
        var event = e.originalEvent || e;

        if (event.preventDefault) {
            event.preventDefault();
        }
        if (event.stopImmediatePropagation) {
            event.stopImmediatePropagation();
        }
        // Po touchend/touchcancel lista "touches" zawiera tylko palce, ktore nadal dotykaja ekranu
        this.updateButtons(event.touches || []);
    },

    touchOn: function(e) {
        this.handleTouch(e);
    },

    touchOff: function(e) {
        this.handleTouch(e);
    },

    // touchmove jest ograniczone do jednego przetworzenia na 20 ms
    touchSwitch: function(e) {
        var now = Date.now();

        if (now - this.lastMove < 20) {
            var event = e.originalEvent || e;
            if (event.preventDefault) {
                event.preventDefault();
            }
            return;
        }
        this.lastMove = now;
        this.handleTouch(e);
    }
};
