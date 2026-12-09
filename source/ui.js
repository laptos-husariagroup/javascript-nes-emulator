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

JSNES2.DummyUI = function(nes) {
    this.nes = nes;
    this.enable = function() {};
    this.updateWindow = function() {};
    this.writeAudio = function() {};
    this.writeFrame = function() {};
};

if (typeof jQuery !== 'undefined') {
    (function($) {
        // Kodowanie sciezki ROM-u: kazdy segment osobno (escape() zamienial znaki spoza ASCII
        // na nieprawidlowe w URL-u %uXXXX)
        var encodeRomUrl = function(path) {
            return String(path).split('/').map(encodeURIComponent).join('/');
        };

        $.fn.JSNES2UI = function(roms) {
            var parent = this;
            var UI = function(nes) {
                var self = this;
                var emu = $('#emulator');
                self.nes = nes;

                /*
                 * Create UI
                 */
                self.root = $('<div id="small"></div>');
                emu.empty();
                self.screen = $('<canvas class="nes-screen" width="256" height="240"></canvas>').appendTo(self.root);

                if (!self.screen[0].getContext) {
                    emu.empty();
                    $('<iframe src="browser.php" id="nogame"></iframe>').appendTo(emu);
                    return;
                }

                self.romContainer = $('<div class="nes-roms" style="display:none;"></div>').appendTo(self.root);
                self.romSelect = $('<select></select>').appendTo(self.romContainer);

                self.controls = $('<div class="nes-controls"></div>').appendTo(self.root);
                self.buttons = {
                    pause: $('<input type="image" src="img/pause.png" title="pause" class="nes-bt nesBt" disabled="disabled">').appendTo(self.controls),
                    restart: $('<input type="image" src="img/reset.png" title="restart" class="nes-bt nesBt" disabled="disabled">').appendTo(self.controls),
                    sound: $('<input type="image" src="img/sound.png" title="enable sound" class="nes-bt nesBt">').appendTo(self.controls),
                    zoom: $('<input type="image" src="img/zoomin.png" title="zoom in" class="nes-bt nesBt">').appendTo(self.controls)

                };
                self.root.appendTo(parent);

                /*
                 * ROM loading
                 */
                self.romSelect.change(function() {
                    self.loadROM();
                });

                /*
                 * Zoom screen when click on canvas
                 */
                if(self.nes.touch.goOnTouch) {
                    $('.nes-screen').click(function(){
                        if (!self.zoomed) self.buttons.zoom.click();
                    });
                }

                /*
                 * Buttons
                 */
                $('#save').click(function() {
                    if (self.nes.rom) {
                        self.nes.rom.saveToCookie();
                    }
                });
                $('#load').click(function() {
                    if (self.nes.rom) {
                        // wczytuje zapis do pamieci wirtualnej i od razu kopiuje go do pamieci gry
                        self.nes.rom.loadFromCookie();
                        self.nes.rom.loadBatteryRam();
                    }
                });

                self.buttons.pause.click(function() {
                    if (self.nes.isRunning) {
                        self.nes.stop();
                        self.buttons.pause.attr("title", "resume");
                        self.buttons.pause.attr("src", "img/play.png");
                    }
                    else {
                        self.nes.start();
                        self.buttons.pause.attr("title", "pause");
                        self.buttons.pause.attr("src", "img/pause.png");
                    }
                });

                self.buttons.restart.click(function() {
                    self.nes.reloadRom();
                    self.nes.start();
                    self.enable();
                });


                self.buttons.sound.click(function() {
                    if (self.nes.touch.goOnTouch) return;
                    if (self.nes.opts.emulateSound) {
                        self.nes.opts.emulateSound = false;
                        self.buttons.sound.attr("title", "enable sound");
                        self.buttons.sound.attr("src", "img/sound.png");
                    }
                    else {
                        self.nes.opts.emulateSound = true;
                        self.buttons.sound.attr("title", "disable sound");
                        self.buttons.sound.attr("src", "img/nosound.png");
                    }
                });

                self.zoomed = false;
                self.buttons.zoom.click(function() {
                var ownbody = $('body');
                var nescontrols = $( '.nes-controls');
                    if (self.zoomed) {
                        location.reload();
                    }
                    else {
                       $( '#stopka').css( "display", "none" );
                       $( '#lng').css( "display", "none" );
                       $( '#main').css( "display", "none" );
                       $( '#tlo2').css( "display", "none" );
                       ownbody.css( "width", "100%" );
                       ownbody.css( "padding", "0" );
                       $('<div id="bg"><div class="ctr"><div id="big"></div></div></div>').appendTo(ownbody);
                       var big = $('#big');
                       self.screen.appendTo(big);
                       self.nes.touch.padBg( big);
                       $( nescontrols).appendTo(big);
                       self.buttons.zoom.attr("title", "zoom out");
                       self.buttons.zoom.attr("src", "img/zoomout.png");
                       self.zoomed = true;
                       self.nes.touch.highlightOff( self.screen);
                       self.updateWindow();
                       self.nes.touch.autoResizeOn();
                       self.nes.touch.zoomoff();
                    }
                });

                /*
                 * Lightgun experiments with mouse
                 * (wymaga $.fn.offset - jQuery >= 1.2)
                 */
                if ($.fn && $.fn.offset) {
                    self.screen.mousedown(function(e) {
                        if (self.nes.mmap) {
                            self.nes.mmap.mousePressed = true;
                            // FIXME: does not take into account zoom
                            self.nes.mmap.mouseX = e.pageX - self.screen.offset().left;
                            self.nes.mmap.mouseY = e.pageY - self.screen.offset().top;
                        }
                    }).mouseup(function() {
                        setTimeout(function() {
                            if (self.nes.mmap) {
                                self.nes.mmap.mousePressed = false;
                                self.nes.mmap.mouseX = 0;
                                self.nes.mmap.mouseY = 0;
                            }
                        }, 500);
                    });
                }

                if (typeof roms != 'undefined') {
                    self.setRoms(roms);
                    self.loadROM();
                    self.screen.animate({
                            width: '512px',
                            height: '480px'
                        });

                }

                /*
                 * Canvas
                 */
                self.canvasContext = self.screen[0].getContext('2d');

                if (!self.canvasContext.getImageData) {
                    return;
                }

                self.canvasImageData = self.canvasContext.getImageData(0, 0, 256, 240);
                self.resetCanvas();

                /*
                 * Keyboard
                 */
                if (!self.nes.touch.goOnTouch)
                {
                      $(document).
                          on('keydown', function(evt) {
                              self.nes.keyboard.keyDown(evt);
                          }).
                          on('keyup', function(evt) {
                              self.nes.keyboard.keyUp(evt);
                          }).
                          on('keypress', function(evt) {
                              self.nes.keyboard.keyPress(evt);
                          });
                }

                /*
                 * Sound
                 * Czestotliwosc probek musi byc taka sama jak w emulatorze (nes.opts.sampleRate),
                 * inaczej (np. AudioContext 48000 Hz) dzwiek jest za wysoki i przyspieszony.
                 */
                self.dynamicaudio = new DynamicAudio({
                    sampleRate: nes.opts.sampleRate
                });
                self.nes.opts.emulateSound = true;

                /*
                 * Screen resizeing for touch device and fix touch hanging.
                 */
                if(self.nes.touch.goOnTouch) {
                    setInterval(function() {
                        self.nes.touch.autoRotate();
                    }, 2000);
                }
            };

            UI.prototype = {
                loadROM: function() {
                    var self = this;
                    $.ajax({
                        url: encodeRomUrl(self.romSelect.val()),
                        xhr: function() {
                            var xhr = $.ajaxSettings.xhr();
                            if (typeof xhr.overrideMimeType !== 'undefined') {
                                // Download as binary
                                xhr.overrideMimeType('text/plain; charset=x-user-defined');
                            }
                            self.xhr = xhr;
                            return xhr;
                        },

                        complete: function(xhr, status) {
                            var i, data;

                            // Bez tego strona bledu (404 itp.) byla ladowana jako ROM
                            if (status !== 'success' && status !== 'notmodified') {
                                if (typeof console !== 'undefined') {
                                    console.log('Could not load ROM "' + self.romSelect.val() + '": ' + status);
                                }
                                return;
                            }
                            JSNES2.Utils.rom = self.romSelect.val();
                            self.enablefps = 1;
                            if (typeof JSNES2.Utils.isIE === 'function' && JSNES2.Utils.isIE() &&
                                    typeof JSNESBinaryToArray !== 'undefined') {
                                var charCodes = JSNESBinaryToArray(xhr.responseBody).toArray();
                                data = String.fromCharCode.apply(undefined,charCodes);
                            }else{
                                data = xhr.responseText;
                            }
                            self.nes.loadRom(data);
                            self.nes.start();
                            self.enable();
                        }


                    });
                },

                resetCanvas: function() {
                    this.canvasContext.fillStyle = 'black';
                    // set alpha to opaque
                    this.canvasContext.fillRect(0, 0, 256, 240);

                    // Set alpha (rowniez ostatni piksel - wczesniej petla konczyla sie o jeden za wczesnie)
                    for (var i = 3; i < this.canvasImageData.data.length; i += 4) {
                        this.canvasImageData.data[i] = 0xFF;
                    }
                },

                /*
                *
                * nes.ui.screenshot() --> return <img> element :)
                */
                screenshot: function() {
                    var data = this.screen[0].toDataURL("image/png"),
                        img = new Image();
                    img.src = data;
                    return img;
                },

                /*
                 * Enable and reset UI elements
                 */
                enable: function() {
                    this.buttons.pause.prop("disabled", false);
                    if (this.nes.isRunning) {
                        this.buttons.pause.attr("title", "pause");
                        this.buttons.pause.attr("src", "img/pause.png");
                    }
                    else {
                        this.buttons.pause.attr("title", "resume");
                        this.buttons.pause.attr("src", "img/play.png");

                    }
                    this.buttons.restart.prop("disabled", false);
                    if (this.nes.opts.emulateSound) {
                        this.buttons.sound.attr("title", "disable sound");
                        this.buttons.sound.attr("src", "img/nosound.png");
                    }
                    else {
                        this.buttons.sound.attr("title", "enable sound");
                        this.buttons.sound.attr("src", "img/sound.png");
                    }
                },

                updateWindow: function() {
                       // wczesniej brakowalo "var self = this" - dzialalo tylko gdy istniala globalna zmienna "nes"
                       var self = this;
                       var wwidth = $(window).width();
                       var wheight = $(window).height();

                       self.nes.touch.resizeScreen(wwidth,wheight,self.screen);
                       self.nes.touch.nesBt(wwidth);
                       if( self.nes.touch.goOnTouch) {
                           self.nes.touch.makeControler( wwidth);
                           self.nes.touch.connectButtons();
                       }
                },

                setRoms: function(roms) {
                    this.romSelect.children().remove();
                    for (var groupName in roms) {
                        if (roms.hasOwnProperty(groupName)) {
                            var optgroup = $('<optgroup></optgroup>').
                                attr("label", groupName);
                                // tytul jako tekst, nie HTML (znaki < & w nazwie nie psuja DOM)
                                $('<option selected="selected"></option>')
                                    .text(roms[groupName][0][0])
                                    .attr("value", roms[groupName][0][1])

                                    .appendTo(optgroup);

                            this.romSelect.append(optgroup);
                            JSNES2.Utils.rom = roms[groupName][0][1];
                        }
                    }
                },


                writeAudio: function(samples) {
                    return this.dynamicaudio.writeInt(samples);
                },

                writeFrame: function(buffer, prevBuffer) {
                    var imageData = this.canvasImageData.data;
                    var pixel, i, j;

                    // Piksele sa w formacie 0xBBGGRR (tak jak tablica palety w ppu.js)
                    for (i=0; i<256*240; i++) {
                        pixel = buffer[i];

                        if (pixel != prevBuffer[i]) {
                            j = i*4;
                            imageData[j] = pixel & 0xFF;
                            imageData[j+1] = (pixel >> 8) & 0xFF;
                            imageData[j+2] = (pixel >> 16) & 0xFF;
                            prevBuffer[i] = pixel;
                        }
                    }

                    this.canvasContext.putImageData(this.canvasImageData, 0, 0);
                }
            };

            return UI;
        };
    })(jQuery);
} 
