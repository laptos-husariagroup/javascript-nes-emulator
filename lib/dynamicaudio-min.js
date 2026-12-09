/**
 * JSNES2, based on Ben Firshman' JSNES
 * Copyright (C) 2014 Sławomir Łaptos
 *
 * Redistribution and use in source and binary forms, with or without
 * modification, are permitted provided that the following conditions are met:
 *
 *  * Redistributions of source code must retain the above copyright notice, this
 *    list of conditions and the following disclaimer.
 *  * Redistributions in binary form must reproduce the above copyright notice,
 *    this list of conditions and the following disclaimer in the documentation
 *    and/or other materials provided with the distribution.
 *  * The names of its contributors may not be used to endorse or promote products
 *    derived from this software without specific prior written permission.
 *
 * THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS" AND
 * ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE IMPLIED
 * WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE
 * DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT OWNER OR CONTRIBUTORS BE LIABLE FOR
 * ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES
 * (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES;
 * LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON
 * ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT
 * (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE OF THIS
 * SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
 */

/*
 * Wyjscie dzwieku przez Web Audio API.
 * Dane wejsciowe: przeplatane probki stereo [L, R, L, R, ...].
 *   write(floats)   - probki zmiennoprzecinkowe -1..1
 *   writeInt(ints)  - probki calkowite 16-bit (-32768..32767), dzielone przez 32768
 *
 * Opcje konstruktora (wszystkie opcjonalne):
 *   sampleRate  - czestotliwosc probek podawanych do write*() (domyslnie: czestotliwosc AudioContext;
 *                 ustaw taka sama jak nes.opts.sampleRate, jesli sie roznia - przegladarka przesampluje)
 *   latency     - zapas (w sekundach) przy starcie i po przerwie w dostawie probek, domyslnie 0.08
 *   maxLatency  - maksymalna kolejka (w sekundach); starsze nadmiarowe porcje sa pomijane, domyslnie 0.6
 */
window.AudioContext = window.AudioContext || window.webkitAudioContext;

function DynamicAudio(options) {
    if (!(this instanceof DynamicAudio)) {
        return new DynamicAudio(options);
    }
    this.init(options);
}

DynamicAudio.VERSION = "0.3";
DynamicAudio.nextId = 1;

DynamicAudio.prototype = {
    audioContext: null,
    sampleRate: null,
    latency: 0.08,
    maxLatency: 0.6,
    nextTime: 0,
    id: null,

    init: function(options) {
        var self = this;
        var events = ['click', 'keydown', 'touchstart'];
        var i;

        self.id = DynamicAudio.nextId++;
        self.nextTime = 0;
        if (options) {
            if (typeof options.sampleRate === 'number') {
                self.sampleRate = options.sampleRate;
            }
            if (typeof options.latency === 'number') {
                self.latency = options.latency;
            }
            if (typeof options.maxLatency === 'number') {
                self.maxLatency = options.maxLatency;
            }
        }

        try {
            self.audioContext = new AudioContext();
        } catch (e) {
            // Brak Web Audio (Flash nie jest juz wspierany) - write*() nic nie zrobi
            if (window.console) {
                console.log('Couldn\'t create AudioContext: ' + e);
            }
            self.audioContext = null;
            return;
        }

        // Polityka autoplay: kontekst startuje jako "suspended" i wymaga gestu uzytkownika
        var unlock = function() {
            self.resume();
        };
        var removeUnlock = function() {
            for (i = 0; i < events.length; i++) {
                document.removeEventListener(events[i], unlock, true);
            }
        };
        if (self.audioContext.state === 'suspended') {
            for (i = 0; i < events.length; i++) {
                document.addEventListener(events[i], unlock, true);
            }
            self.audioContext.onstatechange = function() {
                if (self.audioContext.state === 'running') {
                    removeUnlock();
                }
            };
        }
    },

    // Wznawia zawieszony AudioContext (dziala po interakcji uzytkownika ze strona)
    resume: function() {
        var ctx = this.audioContext, p;
        if (ctx !== null && ctx.state === 'suspended' && typeof ctx.resume === 'function') {
            p = ctx.resume();
            if (p && typeof p.catch === 'function') {
                p.catch(function() {});
            }
        }
    },

    write: function(samples) {
        if (this.audioContext !== null) {
            this.webAudioWrite(samples);
        }
    },

    writeInt: function(samples) {
        if (this.audioContext !== null) {
            this.webAudioWrite(samples, this.intToFloatSample);
        }
    },

    webAudioWrite: function(samples, convert) {
        var ctx = this.audioContext;
        var frames = samples.length >> 1;
        var i, j, left, right, now, buffer, source;

        if (frames === 0) {
            return;
        }
        if (ctx.state === 'suspended') {
            this.resume();
        }

        now = ctx.currentTime;
        if (this.nextTime > now + this.maxLatency) {
            // Emulator produkuje szybciej niz dzwiek jest odtwarzany - nie zwiekszamy opoznienia
            return;
        }

        // Bufor ma dokladnie tyle ramek, ile jest probek na kanal (wczesniej byl 2x dluzszy - z cisza na koncu)
        buffer = ctx.createBuffer(2, frames, this.sampleRate || ctx.sampleRate);
        left = buffer.getChannelData(0);
        right = buffer.getChannelData(1);
        if (convert) {
            for (i = 0, j = 0; i < frames; i++, j += 2) {
                left[i] = convert(samples[j]);
                right[i] = convert(samples[j + 1]);
            }
        } else {
            for (i = 0, j = 0; i < frames; i++, j += 2) {
                left[i] = samples[j] || 0;
                right[i] = samples[j + 1] || 0;
            }
        }

        source = ctx.createBufferSource();
        source.buffer = buffer;
        source.connect(ctx.destination);

        // Porcje sa ustawiane jedna po drugiej (bez luk i nakladania); po przerwie zaczynamy z zapasem
        if (this.nextTime < now + 0.005) {
            this.nextTime = now + this.latency;
        }
        if (typeof source.start === 'function') {
            source.start(this.nextTime);
        } else {
            source.noteOn(this.nextTime);
        }
        this.nextTime += buffer.duration;
    },

    // NaN/undefined -> 0, zeby pojedyncza zla probka nie psula calego bufora
    intToFloatSample: function(sample) {
        return (sample / 32768) || 0;
    },

    floatToIntSample: function(sample) {
        return Math.floor(sample * 32768);
    }
};
