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

JSNES2.CPU = function(nes) {
    this.nes = nes;

    // Keep Chrome happy
    this.mem = null;
    this.REG_ACC = 0;
    this.REG_X = 0;
    this.REG_Y = 0;
    this.REG_SP = null;
    this.REG_PC = null;
    this.REG_PC_NEW = null;
    this.REG_STATUS = 0x28;
    this.F_CARRY = 0;
    this.F_DECIMAL = 0;
    this.F_INTERRUPT = 1;
    this.F_INTERRUPT_NEW = 1;
    this.F_OVERFLOW = 0;
    this.F_SIGN = 0;
    this.F_ZERO = 1;       // przechowywane odwrocone: 0 = wynik zero, 1 = wynik niezerowy
    this.F_NOTUSED = 1;
    this.F_BRK = 1;
    this.F_BRK_NEW = 1;
    this.opdata = null;
    this.cyclesToHalt = null;
    this.crash = null;
    this.irqRequested = null;
    this.irqType = null;

    this.mem = new Array(0x10000);
    for (var i=0; i < 0x800; i++) {
        this.mem[i] = 0xFF;
    }
    this.mem[0x008] = 0xF7;
    this.mem[0x009] = 0xEF;
    this.mem[0x00A] = 0xDF;
    this.mem[0x00F] = 0xBF;

    for (var i=1; i < 4; i++) {
        JSNES2.Utils.copyArrayElements(this.mem, 0, this.mem, 0x800*i, 0x800);
    }

    for (var i=0x2000; i < this.mem.length; i++) {
        this.mem[i] = 0;
    }
    this.opdata = new JSNES2.CPU.OpData().opdata;
    this.reset();
};

JSNES2.CPU.prototype = {
    // IRQ Types
    IRQ_NORMAL: 0,
    IRQ_NMI: 1,
    IRQ_RESET: 2,

    reset: function() {
        // Reset Stack pointer:
        this.REG_SP = 0x1FF;
        // Reset Program counter:
        this.REG_PC = (this.mem[0xFFFD]<<8) | this.mem[0xFFFC];
        this.REG_PC_NEW = this.REG_PC;
        // Reset Status register:
        this.REG_STATUS |= 4;
        this.setStatus(this.REG_STATUS);

        this.cyclesToHalt = 0;
        // Reset crash flag:
        this.crash = false;

        // Interrupt notification:
        this.irqRequested = false;
        this.irqType = null;
    },

    // Emulates a single CPU instruction, returns the number of cycles
    emulate: function() {
        var temp;
        var add;
        var addr2;
        var intCycles = 0;

        // Check interrupts:
        if(this.irqRequested){
            temp = this.getStatus();

            this.REG_PC_NEW = this.REG_PC;
            this.F_INTERRUPT_NEW = this.F_INTERRUPT;
            switch(this.irqType){
                case 0: {
                    // Normal IRQ:
                    if(this.F_INTERRUPT!=0){
                        break;
                    }
                    intCycles = this.doIrq(temp);
                    break;
                }case 1:{
                    // NMI:
                    intCycles = this.doNonMaskableInterrupt(temp);
                    break;

                }case 2:{
                    // Reset:
                    intCycles = this.doResetInterrupt();
                    break;
                }
            }

            this.REG_PC = this.REG_PC_NEW;
            this.F_INTERRUPT = this.F_INTERRUPT_NEW;
            this.F_BRK = this.F_BRK_NEW;
            this.irqRequested = false;
        }

        var opinf = this.opdata[this.nes.mmap.load(this.REG_PC+1)&0xFF];
        var cycleCount = (opinf>>24)&0xF;
        var cycleAdd = 0;

        // Find address mode:
        var addrMode = (opinf >> 8) & 0xFF;

        // Increment PC by number of op bytes:
        var opaddr = this.REG_PC;
        this.REG_PC += ((opinf >> 16) & 0xFF);

        var addr = 0;
        switch(addrMode){
            case 0:{
                // ADDR_ZP
                addr=this.load(opaddr+2);
                break;
            }case 1:
             case 2:{
                // ADDR_REL
                addr = this.load(opaddr+2);
                if(addr<0x80){
                    addr += this.REG_PC;
                }else{
                    addr += this.REG_PC-256;
                }
                break;
            }case 3:{
                // ADDR_ABS
                addr = this.load16bit(opaddr+2);
                break;
            }case 4:{
                // ADDR_ACC
                addr = this.REG_ACC;
                break;
            }case 5:{
                // ADDR_IMM
                addr = this.REG_PC;
                break;
            }case 6:{
                // ADDR_ZPX
                addr = (this.load(opaddr+2)+this.REG_X)&0xFF;
                break;
            }case 7:{
                // ADDR_ZPY
                addr = (this.load(opaddr+2)+this.REG_Y)&0xFF;
                break;
            }case 8:{
                // ADDR_ABSX
                addr = this.load16bit(opaddr+2);
                if((addr&0xFF00)!=((addr+this.REG_X)&0xFF00)){
                    cycleAdd = 1;
                }
                addr+=this.REG_X;
                break;
            }case 9:{
                // ADDR_ABSY
                addr = this.load16bit(opaddr+2);
                if((addr&0xFF00)!=((addr+this.REG_Y)&0xFF00)){
                    cycleAdd = 1;
                }
                addr+=this.REG_Y;
                break;
            }case 10:{
                // ADDR_PREIDXIND
                addr2 = this.load(opaddr+2);
                addr = addr2 + this.REG_X;
                addr = this.loadZpg16(addr&0xFF);
                break;
            }case 11:{
                // ADDR_POSTIDXIND
                addr = this.load(opaddr+2);
                addr2 = this.loadZpg16(addr);
                addr = addr2 + this.REG_Y;
                if((addr^addr2) > 0xFF){
                    cycleAdd = 1;
                }
                addr&=0xFFFF;
                break;
            }case 12:{
                // ADDR_INDABS (JMP ($xxxx)), z bledem 6502 na granicy strony
                addr = this.indAbs(this.load16bit(opaddr+2));
                break;
            }

        }
        addr&=0xFFFF;
        switch(opinf&0xFF){
            case 0:{
                // *******
                // * ADC *
                // *******

                // Add with carry.
                add = this.load(addr);
                temp = this.REG_ACC + add + this.F_CARRY;
                this.F_OVERFLOW = ((((this.REG_ACC ^ add) & 0x80)==0 && ((this.REG_ACC ^ temp) & 0x80)!=0)?1:0);
                this.F_CARRY = (temp>255?1:0);
                this.F_SIGN = (temp>>7)&1;
                this.F_ZERO = (temp&0xFF)>0?1:0;
                this.REG_ACC = (temp&255);
                cycleCount+=cycleAdd;
                break;

            }case 1:{
                // *******
                // * AND *
                // *******

                // AND memory with accumulator.
                this.REG_ACC = this.REG_ACC & this.load(addr);
                this.F_SIGN = (this.REG_ACC>>7)&1;
                this.F_ZERO = this.REG_ACC>0?1:0;
                cycleCount+=cycleAdd;
                break;
            }case 2:{
                // *******
                // * ASL *
                // *******

                // Shift left one bit
                if(addrMode == 4){

                    this.F_CARRY = (this.REG_ACC>>7)&1;
                    this.REG_ACC = (this.REG_ACC<<1)&255;
                    this.F_SIGN = (this.REG_ACC>>7)&1;
                    this.F_ZERO = this.REG_ACC>0?1:0;

                }else{

                    temp = this.load(addr);
                    this.F_CARRY = (temp>>7)&1;
                    temp = (temp<<1)&255;
                    this.F_SIGN = (temp>>7)&1;
                    this.F_ZERO = temp>0?1:0;
                    this.write(addr, temp);

                }
                break;

            }case 3:{

                // *******
                // * BCC *
                // *******

                // Branch on carry clear
                if(this.F_CARRY == 0){
                    cycleCount += this.branch(addr);
                }
                break;

            }case 4:{

                // *******
                // * BCS *
                // *******

                // Branch on carry set
                if(this.F_CARRY == 1){
                    cycleCount += this.branch(addr);
                }
                break;

            }case 5:{

                // *******
                // * BEQ *
                // *******

                // Branch on zero
                if(this.F_ZERO == 0){
                    cycleCount += this.branch(addr);
                }
                break;

            }case 6:{

                // *******
                // * BIT *
                // *******

                temp = this.load(addr);
                this.F_SIGN = (temp>>7)&1;
                this.F_OVERFLOW = (temp>>6)&1;
                temp &= this.REG_ACC;
                this.F_ZERO = temp>0?1:0;
                break;

            }case 7:{

                // *******
                // * BMI *
                // *******

                // Branch on negative result
                if(this.F_SIGN == 1){
                    cycleCount += this.branch(addr);
                }
                break;

            }case 8:{

                // *******
                // * BNE *
                // *******

                // Branch on not zero
                if(this.F_ZERO != 0){
                    cycleCount += this.branch(addr);
                }
                break;

            }case 9:{

                // *******
                // * BPL *
                // *******

                // Branch on positive result
                if(this.F_SIGN == 0){
                    cycleCount += this.branch(addr);
                }
                break;

            }case 10:{

                // *******
                // * BRK *
                // *******

                this.REG_PC+=2;
                this.push((this.REG_PC>>8)&255);
                this.push(this.REG_PC&255);
                this.F_BRK = 1;
                this.F_NOTUSED = 1;
                this.push(this.getStatus());
                this.F_INTERRUPT = 1;
                this.REG_PC = this.load16bit(0xFFFE);
                this.REG_PC--;
                break;

            }case 11:{

                // *******
                // * BVC *
                // *******

                // Branch on overflow clear
                if(this.F_OVERFLOW == 0){
                    cycleCount += this.branch(addr);
                }
                break;

            }case 12:{

                // *******
                // * BVS *
                // *******

                // Branch on overflow set
                if(this.F_OVERFLOW == 1){
                    cycleCount += this.branch(addr);
                }
                break;

            }case 13:{

                // *******
                // * CLC *
                // *******

                // Clear carry flag
                this.F_CARRY = 0;
                break;

            }case 14:{

                // *******
                // * CLD *
                // *******

                // Clear decimal flag
                this.F_DECIMAL = 0;
                break;

            }case 15:{

                // *******
                // * CLI *
                // *******

                // Clear interrupt flag
                this.F_INTERRUPT = 0;
                break;

            }case 16:{

                // *******
                // * CLV *
                // *******

                // Clear overflow flag
                this.F_OVERFLOW = 0;
                break;

            }case 17:{

                // *******
                // * CMP *
                // *******

                // Compare memory and accumulator:
                temp = this.REG_ACC - this.load(addr);
                this.F_CARRY = (temp>=0?1:0);
                this.F_SIGN = (temp>>7)&1;
                this.F_ZERO = (temp&0xFF)>0?1:0;
                cycleCount+=cycleAdd;
                break;

            }case 18:{

                // *******
                // * CPX *
                // *******

                // Compare memory and index X:
                temp = this.REG_X - this.load(addr);
                this.F_CARRY = (temp>=0?1:0);
                this.F_SIGN = (temp>>7)&1;
                this.F_ZERO = (temp&0xFF)>0?1:0;
                break;

            }case 19:{

                // *******
                // * CPY *
                // *******

                // Compare memory and index Y:
                temp = this.REG_Y - this.load(addr);
                this.F_CARRY = (temp>=0?1:0);
                this.F_SIGN = (temp>>7)&1;
                this.F_ZERO = (temp&0xFF)>0?1:0;
                break;

            }case 20:{

                // *******
                // * DEC *
                // *******

                // Decrement memory by one:
                temp = (this.load(addr)-1)&0xFF;
                this.F_SIGN = (temp>>7)&1;
                this.F_ZERO = temp>0?1:0;
                this.write(addr, temp);
                break;

            }case 21:{

                // *******
                // * DEX *
                // *******

                // Decrement index X by one:
                this.REG_X = (this.REG_X-1)&0xFF;
                this.F_SIGN = (this.REG_X>>7)&1;
                this.F_ZERO = this.REG_X>0?1:0;
                break;

            }case 22:{

                // *******
                // * DEY *
                // *******

                // Decrement index Y by one:
                this.REG_Y = (this.REG_Y-1)&0xFF;
                this.F_SIGN = (this.REG_Y>>7)&1;
                this.F_ZERO = this.REG_Y>0?1:0;
                break;

            }case 23:{

                // *******
                // * EOR *
                // *******

                // XOR Memory with accumulator, store in accumulator:
                this.REG_ACC = (this.load(addr)^this.REG_ACC)&0xFF;
                this.F_SIGN = (this.REG_ACC>>7)&1;
                this.F_ZERO = this.REG_ACC>0?1:0;
                cycleCount+=cycleAdd;
                break;

            }case 24:{

                // *******
                // * INC *
                // *******

                // Increment memory by one:
                temp = (this.load(addr)+1)&0xFF;
                this.F_SIGN = (temp>>7)&1;
                this.F_ZERO = temp>0?1:0;
                this.write(addr, temp&0xFF);
                break;

            }case 25:{

                // *******
                // * INX *
                // *******

                // Increment index X by one:
                this.REG_X = (this.REG_X+1)&0xFF;
                this.F_SIGN = (this.REG_X>>7)&1;
                this.F_ZERO = this.REG_X>0?1:0;
                break;

            }case 26:{

                // *******
                // * INY *
                // *******

                // Increment index Y by one:
                this.REG_Y++;
                this.REG_Y &= 0xFF;
                this.F_SIGN = (this.REG_Y>>7)&1;
                this.F_ZERO = this.REG_Y>0?1:0;
                break;

            }case 27:{

                // *******
                // * JMP *
                // *******

                // Jump to new location:
                this.REG_PC = addr-1;
                break;

            }case 28:{

                // *******
                // * JSR *
                // *******

                // Jump to new location, saving return address.
                // Push return address on stack:
                this.push((this.REG_PC>>8)&255);
                this.push(this.REG_PC&255);
                this.REG_PC = addr-1;
                break;

            }case 29:{

                // *******
                // * LDA *
                // *******

                // Load accumulator with memory:
                this.REG_ACC = this.load(addr);
                this.F_SIGN = (this.REG_ACC>>7)&1;
                this.F_ZERO = this.REG_ACC>0?1:0;
                cycleCount+=cycleAdd;
                break;

            }case 30:{

                // *******
                // * LDX *
                // *******

                // Load index X with memory:
                this.REG_X = this.load(addr);
                this.F_SIGN = (this.REG_X>>7)&1;
                this.F_ZERO = this.REG_X>0?1:0;
                cycleCount+=cycleAdd;
                break;

            }case 31:{

                // *******
                // * LDY *
                // *******

                // Load index Y with memory:
                this.REG_Y = this.load(addr);
                this.F_SIGN = (this.REG_Y>>7)&1;
                this.F_ZERO = this.REG_Y>0?1:0;
                cycleCount+=cycleAdd;
                break;

            }case 32:{

                // *******
                // * LSR *
                // *******

                // Shift right one bit:
                if(addrMode == 4){ // ADDR_ACC

                    temp = (this.REG_ACC & 0xFF);
                    this.F_CARRY = temp&1;
                    temp >>= 1;
                    this.REG_ACC = temp;

                }else{

                    temp = this.load(addr) & 0xFF;
                    this.F_CARRY = temp&1;
                    temp >>= 1;
                    this.write(addr, temp);

                }
                this.F_SIGN = 0;
                this.F_ZERO = temp>0?1:0;
                break;

            }case 33:{

                // *******
                // * NOP *
                // *******

                break;

            }case 34:{

                // *******
                // * ORA *
                // *******

                // OR memory with accumulator, store in accumulator.
                temp = (this.load(addr)|this.REG_ACC)&255;
                this.F_SIGN = (temp>>7)&1;
                this.F_ZERO = temp>0?1:0;
                this.REG_ACC = temp;
                cycleCount+=cycleAdd;
                break;

            }case 35:{

                // *******
                // * PHA *
                // *******

                // Push accumulator on stack
                this.push(this.REG_ACC);
                break;

            }case 36:{

                // *******
                // * PHP *
                // *******

                // Push processor status on stack
                this.F_BRK = 1;
                this.F_NOTUSED = 1;
                this.push(this.getStatus());
                break;

            }case 37:{

                // *******
                // * PLA *
                // *******

                // Pull accumulator from stack
                this.REG_ACC = this.pull();
                this.F_SIGN = (this.REG_ACC>>7)&1;
                this.F_ZERO = this.REG_ACC>0?1:0;
                break;

            }case 38:{

                // *******
                // * PLP *
                // *******

                // Pull processor status from stack
                temp = this.pull();
                this.F_CARRY     = (temp   )&1;
                this.F_ZERO      = ((temp>>1)&1)?0:1;
                this.F_INTERRUPT = (temp>>2)&1;
                this.F_DECIMAL   = (temp>>3)&1;
                this.F_BRK       = (temp>>4)&1;
                this.F_NOTUSED   = (temp>>5)&1;
                this.F_OVERFLOW  = (temp>>6)&1;
                this.F_SIGN      = (temp>>7)&1;
                this.F_NOTUSED = 1;
                break;

            }case 39:{

                // *******
                // * ROL *
                // *******

                add = this.F_CARRY;
                if(addrMode == 4){

                    temp = this.REG_ACC;
                    this.F_CARRY = (temp>>7)&1;
                    temp = ((temp<<1)&0xFF)+add;
                    this.REG_ACC = temp;

                }else{

                    temp = this.load(addr);
                    this.F_CARRY = (temp>>7)&1;
                    temp = ((temp<<1)&0xFF)+add;
                    this.write(addr, temp);

                }
                this.F_SIGN = (temp>>7)&1;
                this.F_ZERO = temp>0?1:0;
                break;

            }case 40:{

                // *******
                // * ROR *
                // *******

                // Rotate one bit right
                if(addrMode == 4){ // ADDR_ACC = 4

                    add = this.F_CARRY<<7;
                    this.F_CARRY = this.REG_ACC&1;
                    temp = (this.REG_ACC>>1)+add;
                    this.REG_ACC = temp;

                }else{

                    temp = this.load(addr);
                    add = this.F_CARRY<<7;
                    this.F_CARRY = temp&1;
                    temp = (temp>>1)+add;
                    this.write(addr, temp);

                }
                this.F_SIGN = (temp>>7)&1;
                this.F_ZERO = temp>0?1:0;
                break;

            }case 41:{

                // *******
                // * RTI *
                // *******

                // Return from interrupt. Pull status and PC from stack.
                temp = this.pull();
                this.F_CARRY     = (temp   )&1;
                this.F_ZERO      = ((temp>>1)&1)?0:1;
                this.F_INTERRUPT = (temp>>2)&1;
                this.F_DECIMAL   = (temp>>3)&1;
                this.F_BRK       = (temp>>4)&1;
                this.F_NOTUSED   = (temp>>5)&1;
                this.F_OVERFLOW  = (temp>>6)&1;
                this.F_SIGN      = (temp>>7)&1;
                this.REG_PC = this.pull();
                this.REG_PC += (this.pull()<<8);
                if(this.REG_PC==0xFFFF){
                    return cycleCount+intCycles;
                }
                this.REG_PC--;
                this.F_NOTUSED = 1;
                break;

            }case 42:{

                // *******
                // * RTS *
                // *******

                // Return from subroutine. Pull PC from stack.

                this.REG_PC = this.pull();
                this.REG_PC += (this.pull()<<8);
                if(this.REG_PC==0xFFFF){
                    return cycleCount+intCycles; // return from NSF play routine:
                }
                break;

            }case 43:{

                // *******
                // * SBC *
                // *******

                add = this.load(addr);
                temp = this.REG_ACC-add-(1-this.F_CARRY);
                this.F_SIGN = (temp>>7)&1;
                this.F_ZERO = (temp&0xFF)>0?1:0;
                this.F_OVERFLOW = ((((this.REG_ACC^temp)&0x80)!=0 && ((this.REG_ACC^add)&0x80)!=0)?1:0);
                this.F_CARRY = (temp<0?0:1);
                this.REG_ACC = (temp&0xFF);
                cycleCount+=cycleAdd;
                break;

            }case 44:{

                // *******
                // * SEC *
                // *******

                // Set carry flag
                this.F_CARRY = 1;
                break;

            }case 45:{

                // *******
                // * SED *
                // *******

                // Set decimal mode
                this.F_DECIMAL = 1;
                break;

            }case 46:{

                // *******
                // * SEI *
                // *******

                // Set interrupt disable status
                this.F_INTERRUPT = 1;
                break;

            }case 47:{

                // *******
                // * STA *
                // *******

                // Store accumulator in memory
                this.write(addr, this.REG_ACC);
                break;

            }case 48:{

                // *******
                // * STX *
                // *******

                // Store index X in memory
                this.write(addr, this.REG_X);
                break;

            }case 49:{

                // *******
                // * STY *
                // *******

                // Store index Y in memory:
                this.write(addr, this.REG_Y);
                break;

            }case 50:{

                // *******
                // * TAX *
                // *******

                // Transfer accumulator to index X:
                this.REG_X = this.REG_ACC;
                this.F_SIGN = (this.REG_ACC>>7)&1;
                this.F_ZERO = this.REG_ACC>0?1:0;
                break;

            }case 51:{

                // *******
                // * TAY *
                // *******

                // Transfer accumulator to index Y:
                this.REG_Y = this.REG_ACC;
                this.F_SIGN = (this.REG_ACC>>7)&1;
                this.F_ZERO = this.REG_ACC>0?1:0;
                break;

            }case 52:{

                // *******
                // * TSX *
                // *******

                // Transfer stack pointer to index X:
                this.REG_X = (this.REG_SP-0x0100);
                this.F_SIGN = (this.REG_SP>>7)&1;
                this.F_ZERO = this.REG_X>0?1:0;
                break;

            }case 53:{

                // *******
                // * TXA *
                // *******

                // Transfer index X to accumulator:
                this.REG_ACC = this.REG_X;
                this.F_SIGN = (this.REG_X>>7)&1;
                this.F_ZERO = this.REG_X>0?1:0;
                break;

            }case 54:{

                // *******
                // * TXS *
                // *******

                // Transfer index X to stack pointer:
                this.REG_SP = (this.REG_X+0x0100);
                this.stackWrap();
                break;

            }case 55:{

                // *******
                // * TYA *
                // *******

                // Transfer index Y to accumulator:
                this.REG_ACC = this.REG_Y;
                this.F_SIGN = (this.REG_Y>>7)&1;
                this.F_ZERO = this.REG_Y>0?1:0;
                break;

            }case 56:{

                // *******
                // * ALR *
                // *******

                temp = this.load(addr);
                this.F_CARRY = temp & this.REG_ACC & 0x1;
                this.REG_ACC = (temp & this.REG_ACC) >> 1;
                this.F_ZERO = this.REG_ACC>0?1:0;
                this.F_SIGN = (this.REG_ACC>>7)&1;
                break;

            }case 57:{

                // *******
                // * ANC *
                // *******

                this.REG_ACC &= this.load(addr);
                this.F_SIGN = (this.REG_ACC>>7)&1;
                this.F_ZERO = this.REG_ACC>0?1:0;
                this.F_CARRY = this.F_SIGN;
                break;

            }case 58:{

                // *******
                // * ARR *
                // *******

                this.REG_ACC = ((this.load(addr) & this.REG_ACC) >> 1) | (this.F_CARRY << 7);
                this.F_ZERO = this.REG_ACC>0?1:0;
                this.F_CARRY = this.REG_ACC >> 6 & 0x1;
                this.F_OVERFLOW = (this.REG_ACC >> 6 ^ this.REG_ACC >> 5) & 1;
                this.F_SIGN = (this.REG_ACC>>7)&1;
                break;

            }case 59:{

                // *******
                // * AXS *
                // *******
                this.REG_X &= this.REG_ACC;
                this.REG_X -= this.load(addr);
                this.F_CARRY = (this.REG_X<0?0:1);
                this.REG_X &= 0xFF;
                this.F_ZERO = this.REG_X>0?1:0;
                this.F_SIGN = (this.REG_X>>7)&1;
                break;

            }case 60:{

                // *******
                // * LAX *
                // *******

                temp = this.load(addr);
                this.REG_X = temp;
                this.REG_ACC = temp;
                this.F_SIGN = (temp>>7)&1;
                this.F_ZERO = temp>0?1:0;
                cycleCount+=cycleAdd;
                break;

            }case 61:{

                // *******
                // * SAX *
                // *******

                this.write(addr, this.REG_X&this.REG_ACC);
                break;

            }case 62:{

                // *******
                // * DCP *
                // *******

                temp = (this.load(addr) - 1) & 0xFF;
                this.write(addr, temp);
                temp = this.REG_ACC - temp;
                this.F_CARRY = (temp>=0?1:0);
                this.F_SIGN = (temp>>7)&1;
                this.F_ZERO = (temp&0xFF)>0?1:0;
                break;

            }case 63:{

                // *******
                // * ISC *
                // *******

                add = (this.load(addr)+1)&0xFF;
                this.write(addr, add);
                temp = this.REG_ACC-add-(1-this.F_CARRY);
                this.F_SIGN = (temp>>7)&1;
                this.F_ZERO = (temp&0xFF)>0?1:0;
                this.F_OVERFLOW = ((((this.REG_ACC^temp)&0x80)!=0 && ((this.REG_ACC^add)&0x80)!=0)?1:0);
                this.F_CARRY = (temp<0?0:1);
                this.REG_ACC = (temp&0xFF);
                break;

            }case 64:{

                // *******
                // * RLA *
                // *******

                add = this.F_CARRY;
                temp = this.load(addr);
                this.F_CARRY = (temp>>7)&1;
                temp = ((temp<<1)&0xFF)+add;
                this.write(addr, temp);
                this.REG_ACC &= temp;
                this.F_SIGN = (this.REG_ACC>>7)&1;
                this.F_ZERO = this.REG_ACC>0?1:0;
                break;

            }case 65:{

                // *******
                // * RRA *
                // *******

                temp = this.load(addr);
                add = this.F_CARRY<<7;
                this.F_CARRY = temp&1;
                temp = (temp>>1)+add;
                this.write(addr, temp);

                add = temp;
                temp = this.REG_ACC + add + this.F_CARRY;
                this.F_OVERFLOW = ((((this.REG_ACC ^ add) & 0x80)==0 && ((this.REG_ACC ^ temp) & 0x80)!=0)?1:0);
                this.F_CARRY = (temp>255?1:0);
                this.F_SIGN = (temp>>7)&1;
                this.F_ZERO = (temp&0xFF)>0?1:0;
                this.REG_ACC = (temp&255);
                break;

            }case 66:{

                // *******
                // * SLO *
                // *******

                temp = this.load(addr);
                this.F_CARRY = (temp>>7)&1;
                temp = (temp<<1)&255;
                this.write(addr, temp);
                this.REG_ACC = (this.REG_ACC | temp)&0xFF;
                this.F_SIGN = (this.REG_ACC>>7)&1;
                this.F_ZERO = this.REG_ACC>0?1:0;
                break;

            }case 67:{

                // *******
                // * SRE *
                // *******

                temp = this.load(addr);
                this.F_CARRY = temp&1;
                temp = (temp & 0xFF) >> 1;
                this.write(addr, temp);
                this.REG_ACC = (temp^this.REG_ACC)&0xFF;
                this.F_SIGN = (this.REG_ACC>>7)&1;
                this.F_ZERO = this.REG_ACC>0?1:0;
                break;

            }case 68:{

                // *******
                // * ATX *
                // *******

                this.REG_ACC = this.load(addr);
                this.REG_X = this.REG_ACC;
                this.F_ZERO = this.REG_ACC>0?1:0;
                this.F_SIGN = (this.REG_ACC>>7)&1;
                break;

            }case 69:{

                // *******
                // * AXA *
                // *******

                // M = A & X & (starsza czesc adresu bazowego + 1)
                temp = (addr - this.REG_Y) & 0xFFFF;
                this.write(addr, this.REG_X & this.REG_ACC & (((temp>>8)+1)&0xFF));
                break;

            }case 70:{

                // *******
                // * DOP *
                // *******
                break;

            }case 71:{

                // *******
                // * KIL *
                // *******

                this.nes.stop();
                break;

            }case 72:{

                // *******
                // * LAR *
                // *******

                temp = this.load(addr) & (this.REG_SP & 0xFF);
                this.REG_SP = 0x0100 | temp;
                this.REG_X = temp;
                this.REG_ACC = temp;
                this.F_SIGN = (temp>>7)&1;
                this.F_ZERO = temp>0?1:0;
                cycleCount+=cycleAdd;
                break;

            }case 73:{

                // *******
                // * SXA *
                // *******

                temp = (this.REG_X & ((addr >> 8) + 1)) & 0xFF;
                add = (addr - this.REG_Y) & 0xFF;
                if ((this.REG_Y + add) <= 0xFF) {
                    this.write(addr, temp);
                }
                break;

            }case 74:{

                // *******
                // * SYA *
                // *******

                temp = (this.REG_Y & ((addr >> 8) + 1)) & 0xFF;
                add = (addr - this.REG_X) & 0xFF;
                if ((this.REG_X + add) <= 0xFF) {
                    this.write(addr, temp);
                }
                break;

            }case 75:{

                // *******
                // * TOP *
                // *******

                cycleCount+=cycleAdd;
                break;

            }case 76:{

                // *******
                // * XAA *
                // *******

                // Niestabilna instrukcja: A = (A | 0xEE) & X & #imm
                this.REG_ACC = (this.REG_ACC | 0xEE) & this.REG_X & this.load(addr);
                this.F_SIGN = (this.REG_ACC>>7)&1;
                this.F_ZERO = this.REG_ACC>0?1:0;
                break;

            }case 77:{

                // *******
                // * XAS *
                // *******

                // SP = A & X; M = SP & (starsza czesc adresu bazowego + 1)
                temp = this.REG_X & this.REG_ACC;
                this.REG_SP = 0x0100 | temp;
                add = (addr - this.REG_Y) & 0xFFFF;
                this.write(addr, temp & (((add>>8)+1)&0xFF));
                break;

            }default:{

                // *******
                // * ??? *
                // *******
                this.nes.stop();
                this.nes.reloadRom();
                this.nes.start();
                break;

            }

        }
        return cycleCount+intCycles;
    },

    // Wykonuje skok warunkowy, zwraca dodatkowe cykle (1, lub 2 przy zmianie strony)
    branch: function(addr){
        var extra = (((this.REG_PC+1)&0xFF00) != ((addr+1)&0xFF00)) ? 2 : 1;
        this.REG_PC = addr;
        return extra;
    },

    load: function(addr){
        if (addr < 0x2000) {
            return this.mem[addr & 0x7FF];
        }
        else {
            return this.nes.mmap.load(addr);
        }
    },

    loadZpg16: function(addr){
        return this.mem[addr]  | (this.mem[(addr+1)&0xFF]<<8);
    },

    load16bit: function(addr){
        return this.load(addr&0xFFFF) | (this.load((addr+1)&0xFFFF)<<8);
    },

    // Odczyt 16 bitow z bledem 6502: starszy bajt z tej samej strony
    badload16bit: function(addr){
        return this.load(addr) | (this.load((addr&0xFF00) | ((addr+1)&0xFF))<<8);
    },

    indAbs: function(addr){
        return this.load(addr) | (this.load((addr & 0xFF00) | ((addr+1) & 0xFF)) << 8);
    },

    write: function(addr, val){
        this.nes.mmap.write(addr,val);
    },

    requestIrq: function(type){
        if(this.irqRequested){
            if(type == this.IRQ_NORMAL){
                return;
            }
        }
        this.irqRequested = true;
        this.irqType = type;
    },

    breakIrq: function(type){
        this.irqRequested = false;
        this.irqType = type;
    },

    push: function(value){
        this.nes.mmap.write(this.REG_SP, value);
        this.REG_SP--;
        this.stackWrap();
    },

    stackWrap: function(){
        this.REG_SP = 0x0100 | (this.REG_SP&0xFF);
    },

    pull: function(){
        this.REG_SP++;
        this.stackWrap();
        return this.nes.mmap.load(this.REG_SP);
    },

    pageCrossed: function(addr1, addr2){
        return ((addr1&0xFF00) != (addr2&0xFF00));
    },

    haltCycles: function(cycles){
        this.cyclesToHalt += cycles;
    },

    // Wszystkie do*Interrupt zwracaja liczbe zuzytych cykli (0 jesli przerwanie nie zostalo obsluzone)
    doNonMaskableInterrupt: function(status){
        if((this.nes.mmap.load(0x2000) & 128) != 0) { // Check whether VBlank Interrupts are enabled

            this.REG_PC_NEW++;
            this.push((this.REG_PC_NEW>>8)&0xFF);
            this.push(this.REG_PC_NEW&0xFF);

            this.push((status|0x20)&0xEF);
            this.F_INTERRUPT_NEW = 1;
            this.F_BRK_NEW = 0;

            this.REG_PC_NEW = this.nes.mmap.load(0xFFFA) | (this.nes.mmap.load(0xFFFB) << 8);
            this.REG_PC_NEW--;
            return 7;
        }
        return 0;
    },

    doResetInterrupt: function(){
        this.REG_PC_NEW = this.nes.mmap.load(0xFFFC) | (this.nes.mmap.load(0xFFFD) << 8);
        this.REG_PC_NEW--;
        return 7;
    },

    doIrq: function(status){
        this.REG_PC_NEW++;
        this.push((this.REG_PC_NEW>>8)&0xFF);
        this.push(this.REG_PC_NEW&0xFF);

        this.push((status|0x20)&0xEF);
        this.F_INTERRUPT_NEW = 1;
        this.F_BRK_NEW = 0;

        this.REG_PC_NEW = this.nes.mmap.load(0xFFFE) | (this.nes.mmap.load(0xFFFF) << 8);
        this.REG_PC_NEW--;
        return 7;
    },

    getStatus: function(){
        return (  (this.F_CARRY&1))
                |((this.F_ZERO?0:1)<<1)
                |((this.F_INTERRUPT&1)<<2)
                |((this.F_DECIMAL&1)<<3)
                |((this.F_BRK&1)<<4)
                |((this.F_NOTUSED&1)<<5)
                |((this.F_OVERFLOW&1)<<6)
                |((this.F_SIGN&1)<<7);
    },

    setStatus: function(st){
        st&=0xFF;
        this.F_CARRY     = (st   )&1;
        this.F_ZERO      = ((st>>1)&1)?0:1;
        this.F_INTERRUPT = (st>>2)&1;
        this.F_DECIMAL   = (st>>3)&1;
        this.F_BRK       = (st>>4)&1;
        this.F_NOTUSED   = (st>>5)&1;
        this.F_OVERFLOW  = (st>>6)&1;
        this.F_SIGN      = (st>>7)&1;
    }
};

JSNES2.CPU.OpData = function() {
    this.opdata = new Array(256);
    for(var i=0;i<256;i++) this.opdata[i]=0xFF;

    // ADC:
    this.setOp(this.INS_ADC,0x61,this.ADDR_PREIDXIND,2,6);
    this.setOp(this.INS_ADC,0x65,this.ADDR_ZP,2,3);
    this.setOp(this.INS_ADC,0x69,this.ADDR_IMM,2,2);
    this.setOp(this.INS_ADC,0x6D,this.ADDR_ABS,3,4);
    this.setOp(this.INS_ADC,0x71,this.ADDR_POSTIDXIND,2,5); // +
    this.setOp(this.INS_ADC,0x75,this.ADDR_ZPX,2,4);
    this.setOp(this.INS_ADC,0x79,this.ADDR_ABSY,3,4); // +
    this.setOp(this.INS_ADC,0x7D,this.ADDR_ABSX,3,4); // +

    // ALR: (undocumented)
    this.setOp(this.INS_ALR,0x4B,this.ADDR_IMM,2,2);

    // ANC: (undocumented)
    this.setOp(this.INS_ANC,0x0B,this.ADDR_IMM,2,2);
    this.setOp(this.INS_ANC,0x2B,this.ADDR_IMM,2,2);

    // AND:
    this.setOp(this.INS_AND,0x29,this.ADDR_IMM,2,2);
    this.setOp(this.INS_AND,0x25,this.ADDR_ZP,2,3);
    this.setOp(this.INS_AND,0x35,this.ADDR_ZPX,2,4);
    this.setOp(this.INS_AND,0x2D,this.ADDR_ABS,3,4);
    this.setOp(this.INS_AND,0x3D,this.ADDR_ABSX,3,4);  // +
    this.setOp(this.INS_AND,0x39,this.ADDR_ABSY,3,4);  // +
    this.setOp(this.INS_AND,0x21,this.ADDR_PREIDXIND,2,6);
    this.setOp(this.INS_AND,0x31,this.ADDR_POSTIDXIND,2,5); //+

    // ARR: (undocumented)
    this.setOp(this.INS_ARR,0x6B,this.ADDR_IMM,2,2);

    // ASL:
    this.setOp(this.INS_ASL,0x0A,this.ADDR_ACC,1,2);
    this.setOp(this.INS_ASL,0x06,this.ADDR_ZP,2,5);
    this.setOp(this.INS_ASL,0x16,this.ADDR_ZPX,2,6);
    this.setOp(this.INS_ASL,0x0E,this.ADDR_ABS,3,6);
    this.setOp(this.INS_ASL,0x1E,this.ADDR_ABSX,3,7);

    // ATX: (undocumented)
    this.setOp(this.INS_ATX,0xAB,this.ADDR_IMM,2,2);

    // AXA: (undocumented)
    this.setOp(this.INS_AXA,0x93,this.ADDR_POSTIDXIND,2,6);
    this.setOp(this.INS_AXA,0x9F,this.ADDR_ABSY,3,5);

    // AXS: (undocumented)
    this.setOp(this.INS_AXS,0xCB,this.ADDR_IMM,2,2);

    // BCC:
    this.setOp(this.INS_BCC,0x90,this.ADDR_REL,2,2); // +

    // BCS:
    this.setOp(this.INS_BCS,0xB0,this.ADDR_REL,2,2); // +

    // BEQ:
    this.setOp(this.INS_BEQ,0xF0,this.ADDR_REL,2,2); // +

    // BIT:
    this.setOp(this.INS_BIT,0x24,this.ADDR_ZP,2,3);
    this.setOp(this.INS_BIT,0x2C,this.ADDR_ABS,3,4);

    // BMI:
    this.setOp(this.INS_BMI,0x30,this.ADDR_REL,2,2); // +

    // BNE:
    this.setOp(this.INS_BNE,0xD0,this.ADDR_REL,2,2); // +

    // BPL:
    this.setOp(this.INS_BPL,0x10,this.ADDR_REL,2,2); // +

    // BRK:
    this.setOp(this.INS_BRK,0x00,this.ADDR_IMP,1,7);

    // BVC:
    this.setOp(this.INS_BVC,0x50,this.ADDR_REL,2,2); // +

    // BVS:
    this.setOp(this.INS_BVS,0x70,this.ADDR_REL,2,2); // +

    // CLC:
    this.setOp(this.INS_CLC,0x18,this.ADDR_IMP,1,2);

    // CLD:
    this.setOp(this.INS_CLD,0xD8,this.ADDR_IMP,1,2);

    // CLI:
    this.setOp(this.INS_CLI,0x58,this.ADDR_IMP,1,2);

    // CLV:
    this.setOp(this.INS_CLV,0xB8,this.ADDR_IMP,1,2);

    // CMP:
    this.setOp(this.INS_CMP,0xC1,this.ADDR_PREIDXIND,2,6);
    this.setOp(this.INS_CMP,0xC5,this.ADDR_ZP,2,3);
    this.setOp(this.INS_CMP,0xC9,this.ADDR_IMM,2,2);
    this.setOp(this.INS_CMP,0xCD,this.ADDR_ABS,3,4);
    this.setOp(this.INS_CMP,0xD1,this.ADDR_POSTIDXIND,2,5); // +
    this.setOp(this.INS_CMP,0xD5,this.ADDR_ZPX,2,4);
    this.setOp(this.INS_CMP,0xD9,this.ADDR_ABSY,3,4); // +
    this.setOp(this.INS_CMP,0xDD,this.ADDR_ABSX,3,4); // +

    // CPX:
    this.setOp(this.INS_CPX,0xE0,this.ADDR_IMM,2,2);
    this.setOp(this.INS_CPX,0xE4,this.ADDR_ZP,2,3);
    this.setOp(this.INS_CPX,0xEC,this.ADDR_ABS,3,4);

    // CPY:
    this.setOp(this.INS_CPY,0xC0,this.ADDR_IMM,2,2);
    this.setOp(this.INS_CPY,0xC4,this.ADDR_ZP,2,3);
    this.setOp(this.INS_CPY,0xCC,this.ADDR_ABS,3,4);

    // DCP: (undocumented)
    this.setOp(this.INS_DCP,0xC3,this.ADDR_PREIDXIND,2,8);
    this.setOp(this.INS_DCP,0xC7,this.ADDR_ZP,2,5);
    this.setOp(this.INS_DCP,0xCF,this.ADDR_ABS,3,6);
    this.setOp(this.INS_DCP,0xD3,this.ADDR_POSTIDXIND,2,8);
    this.setOp(this.INS_DCP,0xD7,this.ADDR_ZPX,2,6);
    this.setOp(this.INS_DCP,0xDB,this.ADDR_ABSY,3,7);
    this.setOp(this.INS_DCP,0xDF,this.ADDR_ABSX,3,7);

    // DEC:
    this.setOp(this.INS_DEC,0xC6,this.ADDR_ZP,2,5);
    this.setOp(this.INS_DEC,0xD6,this.ADDR_ZPX,2,6);
    this.setOp(this.INS_DEC,0xCE,this.ADDR_ABS,3,6);
    this.setOp(this.INS_DEC,0xDE,this.ADDR_ABSX,3,7);

    // DEX:
    this.setOp(this.INS_DEX,0xCA,this.ADDR_IMP,1,2);

    // DEY:
    this.setOp(this.INS_DEY,0x88,this.ADDR_IMP,1,2);

    // DOP: (undocumented)
    this.setOp(this.INS_DOP,0x04,this.ADDR_ZP,2,3);
    this.setOp(this.INS_DOP,0x14,this.ADDR_ZPX,2,4);
    this.setOp(this.INS_DOP,0x34,this.ADDR_ZPX,2,4);
    this.setOp(this.INS_DOP,0x44,this.ADDR_ZP,2,3);
    this.setOp(this.INS_DOP,0x54,this.ADDR_ZPX,2,4);
    this.setOp(this.INS_DOP,0x64,this.ADDR_ZP,2,3);
    this.setOp(this.INS_DOP,0x74,this.ADDR_ZPX,2,4);
    this.setOp(this.INS_DOP,0x80,this.ADDR_IMM,2,2);
    this.setOp(this.INS_DOP,0x82,this.ADDR_IMM,2,2);
    this.setOp(this.INS_DOP,0x89,this.ADDR_IMM,2,2);
    this.setOp(this.INS_DOP,0xC2,this.ADDR_IMM,2,2);
    this.setOp(this.INS_DOP,0xD4,this.ADDR_ZPX,2,4);
    this.setOp(this.INS_DOP,0xE2,this.ADDR_IMM,2,2);
    this.setOp(this.INS_DOP,0xF4,this.ADDR_ZPX,2,4);

    // EOR:
    this.setOp(this.INS_EOR,0x41,this.ADDR_PREIDXIND,2,6);
    this.setOp(this.INS_EOR,0x45,this.ADDR_ZP,2,3);
    this.setOp(this.INS_EOR,0x49,this.ADDR_IMM,2,2);
    this.setOp(this.INS_EOR,0x4D,this.ADDR_ABS,3,4);
    this.setOp(this.INS_EOR,0x51,this.ADDR_POSTIDXIND,2,5); // +
    this.setOp(this.INS_EOR,0x55,this.ADDR_ZPX,2,4);
    this.setOp(this.INS_EOR,0x59,this.ADDR_ABSY,3,4); // +
    this.setOp(this.INS_EOR,0x5D,this.ADDR_ABSX,3,4); // +

    // INC:
    this.setOp(this.INS_INC,0xE6,this.ADDR_ZP,2,5);
    this.setOp(this.INS_INC,0xEE,this.ADDR_ABS,3,6);
    this.setOp(this.INS_INC,0xF6,this.ADDR_ZPX,2,6);
    this.setOp(this.INS_INC,0xFE,this.ADDR_ABSX,3,7);

    // INX:
    this.setOp(this.INS_INX,0xE8,this.ADDR_IMP,1,2);

    // INY:
    this.setOp(this.INS_INY,0xC8,this.ADDR_IMP,1,2);

    // ISC: (undocumented)
    this.setOp(this.INS_ISC,0xE3,this.ADDR_PREIDXIND,2,8);
    this.setOp(this.INS_ISC,0xE7,this.ADDR_ZP,2,5);
    this.setOp(this.INS_ISC,0xEF,this.ADDR_ABS,3,6);
    this.setOp(this.INS_ISC,0xF3,this.ADDR_POSTIDXIND,2,8);
    this.setOp(this.INS_ISC,0xF7,this.ADDR_ZPX,2,6);
    this.setOp(this.INS_ISC,0xFB,this.ADDR_ABSY,3,7);
    this.setOp(this.INS_ISC,0xFF,this.ADDR_ABSX,3,7);

    // JMP:
    this.setOp(this.INS_JMP,0x4C,this.ADDR_ABS,3,3);
    this.setOp(this.INS_JMP,0x6C,this.ADDR_INDABS,3,5);

    // JSR:
    this.setOp(this.INS_JSR,0x20,this.ADDR_ABS,3,6);

    // KIL: (undocumented)
    this.setOp(this.INS_KIL,0x02,this.ADDR_IMM,1,1);
    this.setOp(this.INS_KIL,0x12,this.ADDR_IMM,1,1);
    this.setOp(this.INS_KIL,0x22,this.ADDR_IMM,1,1);
    this.setOp(this.INS_KIL,0x32,this.ADDR_IMM,1,1);
    this.setOp(this.INS_KIL,0x42,this.ADDR_IMM,1,1);
    this.setOp(this.INS_KIL,0x52,this.ADDR_IMM,1,1);
    this.setOp(this.INS_KIL,0x62,this.ADDR_IMM,1,1);
    this.setOp(this.INS_KIL,0x72,this.ADDR_IMM,1,1);
    this.setOp(this.INS_KIL,0x92,this.ADDR_IMM,1,1);
    this.setOp(this.INS_KIL,0xB2,this.ADDR_IMM,1,1);
    this.setOp(this.INS_KIL,0xD2,this.ADDR_IMM,1,1);
    this.setOp(this.INS_KIL,0xF2,this.ADDR_IMM,1,1);

    // LAR: (undocumented)
    this.setOp(this.INS_LAR,0xBB,this.ADDR_ABSY,3,4); // +

    // LAX: (undocumented)
    this.setOp(this.INS_LAX,0xA3,this.ADDR_PREIDXIND,2,6);
    this.setOp(this.INS_LAX,0xA7,this.ADDR_ZP,2,3);
    this.setOp(this.INS_LAX,0xAF,this.ADDR_ABS,3,4);
    this.setOp(this.INS_LAX,0xB3,this.ADDR_POSTIDXIND,2,5); // +
    this.setOp(this.INS_LAX,0xB7,this.ADDR_ZPY,2,4);
    this.setOp(this.INS_LAX,0xBF,this.ADDR_ABSY,3,4); // +

    // LDA:
    this.setOp(this.INS_LDA,0xA1,this.ADDR_PREIDXIND,2,6);
    this.setOp(this.INS_LDA,0xA5,this.ADDR_ZP,2,3);
    this.setOp(this.INS_LDA,0xA9,this.ADDR_IMM,2,2);
    this.setOp(this.INS_LDA,0xAD,this.ADDR_ABS,3,4);
    this.setOp(this.INS_LDA,0xB1,this.ADDR_POSTIDXIND,2,5); // +
    this.setOp(this.INS_LDA,0xB5,this.ADDR_ZPX,2,4);
    this.setOp(this.INS_LDA,0xB9,this.ADDR_ABSY,3,4); // +
    this.setOp(this.INS_LDA,0xBD,this.ADDR_ABSX,3,4); // +

    // LDX:
    this.setOp(this.INS_LDX,0xA2,this.ADDR_IMM,2,2);
    this.setOp(this.INS_LDX,0xA6,this.ADDR_ZP,2,3);
    this.setOp(this.INS_LDX,0xAE,this.ADDR_ABS,3,4);
    this.setOp(this.INS_LDX,0xB6,this.ADDR_ZPY,2,4);
    this.setOp(this.INS_LDX,0xBE,this.ADDR_ABSY,3,4); // +

    // LDY:
    this.setOp(this.INS_LDY,0xA0,this.ADDR_IMM,2,2);
    this.setOp(this.INS_LDY,0xA4,this.ADDR_ZP,2,3);
    this.setOp(this.INS_LDY,0xAC,this.ADDR_ABS,3,4);
    this.setOp(this.INS_LDY,0xB4,this.ADDR_ZPX,2,4);
    this.setOp(this.INS_LDY,0xBC,this.ADDR_ABSX,3,4); // +

    // LSR:
    this.setOp(this.INS_LSR,0x46,this.ADDR_ZP,2,5);
    this.setOp(this.INS_LSR,0x4A,this.ADDR_ACC,1,2);
    this.setOp(this.INS_LSR,0x4E,this.ADDR_ABS,3,6);
    this.setOp(this.INS_LSR,0x56,this.ADDR_ZPX,2,6);
    this.setOp(this.INS_LSR,0x5E,this.ADDR_ABSX,3,7);

    // NOP:
    this.setOp(this.INS_NOP,0x1A,this.ADDR_IMP,1,2);
    this.setOp(this.INS_NOP,0x3A,this.ADDR_IMP,1,2);
    this.setOp(this.INS_NOP,0x5A,this.ADDR_IMP,1,2);
    this.setOp(this.INS_NOP,0x7A,this.ADDR_IMP,1,2);
    this.setOp(this.INS_NOP,0xDA,this.ADDR_IMP,1,2);
    this.setOp(this.INS_NOP,0xEA,this.ADDR_IMP,1,2);
    this.setOp(this.INS_NOP,0xFA,this.ADDR_IMP,1,2);

    // ORA:
    this.setOp(this.INS_ORA,0x09,this.ADDR_IMM,2,2);
    this.setOp(this.INS_ORA,0x05,this.ADDR_ZP,2,3);
    this.setOp(this.INS_ORA,0x15,this.ADDR_ZPX,2,4);
    this.setOp(this.INS_ORA,0x0D,this.ADDR_ABS,3,4);
    this.setOp(this.INS_ORA,0x1D,this.ADDR_ABSX,3,4); // +
    this.setOp(this.INS_ORA,0x19,this.ADDR_ABSY,3,4); // +
    this.setOp(this.INS_ORA,0x01,this.ADDR_PREIDXIND,2,6);
    this.setOp(this.INS_ORA,0x11,this.ADDR_POSTIDXIND,2,5); // +

    // PHA:
    this.setOp(this.INS_PHA,0x48,this.ADDR_IMP,1,3);

    // PHP:
    this.setOp(this.INS_PHP,0x08,this.ADDR_IMP,1,3);

    // PLA:
    this.setOp(this.INS_PLA,0x68,this.ADDR_IMP,1,4);

    // PLP:
    this.setOp(this.INS_PLP,0x28,this.ADDR_IMP,1,4);

    // RLA: (undocumented)
    this.setOp(this.INS_RLA,0x27,this.ADDR_ZP,2,5);
    this.setOp(this.INS_RLA,0x37,this.ADDR_ZPX,2,6);
    this.setOp(this.INS_RLA,0x2F,this.ADDR_ABS,3,6);
    this.setOp(this.INS_RLA,0x3F,this.ADDR_ABSX,3,7);
    this.setOp(this.INS_RLA,0x3B,this.ADDR_ABSY,3,7);
    this.setOp(this.INS_RLA,0x23,this.ADDR_PREIDXIND,2,8);
    this.setOp(this.INS_RLA,0x33,this.ADDR_POSTIDXIND,2,8);

    // ROL:
    this.setOp(this.INS_ROL,0x2A,this.ADDR_ACC,1,2);
    this.setOp(this.INS_ROL,0x26,this.ADDR_ZP,2,5);
    this.setOp(this.INS_ROL,0x36,this.ADDR_ZPX,2,6);
    this.setOp(this.INS_ROL,0x2E,this.ADDR_ABS,3,6);
    this.setOp(this.INS_ROL,0x3E,this.ADDR_ABSX,3,7);

    // ROR:
    this.setOp(this.INS_ROR,0x66,this.ADDR_ZP,2,5);
    this.setOp(this.INS_ROR,0x6A,this.ADDR_ACC,1,2);
    this.setOp(this.INS_ROR,0x6E,this.ADDR_ABS,3,6);
    this.setOp(this.INS_ROR,0x76,this.ADDR_ZPX,2,6);
    this.setOp(this.INS_ROR,0x7E,this.ADDR_ABSX,3,7);

    // RRA: (undocumented)
    this.setOp(this.INS_RRA,0x63,this.ADDR_PREIDXIND,2,8);
    this.setOp(this.INS_RRA,0x67,this.ADDR_ZP,2,5);
    this.setOp(this.INS_RRA,0x6F,this.ADDR_ABS,3,6);
    this.setOp(this.INS_RRA,0x73,this.ADDR_POSTIDXIND,2,8);
    this.setOp(this.INS_RRA,0x77,this.ADDR_ZPX,2,6);
    this.setOp(this.INS_RRA,0x7B,this.ADDR_ABSY,3,7);
    this.setOp(this.INS_RRA,0x7F,this.ADDR_ABSX,3,7);

    // RTI:
    this.setOp(this.INS_RTI,0x40,this.ADDR_IMP,1,6);

    // RTS:
    this.setOp(this.INS_RTS,0x60,this.ADDR_IMP,1,6);

    // SAX: (undocumented)
    this.setOp(this.INS_SAX,0x83,this.ADDR_PREIDXIND,2,6);
    this.setOp(this.INS_SAX,0x87,this.ADDR_ZP,2,3);
    this.setOp(this.INS_SAX,0x8F,this.ADDR_ABS,3,4);
    this.setOp(this.INS_SAX,0x97,this.ADDR_ZPY,2,4);

    // SBC:
    this.setOp(this.INS_SBC,0xE1,this.ADDR_PREIDXIND,2,6);
    this.setOp(this.INS_SBC,0xE5,this.ADDR_ZP,2,3);
    this.setOp(this.INS_SBC,0xE9,this.ADDR_IMM,2,2);
    this.setOp(this.INS_SBC,0xEB,this.ADDR_IMM,2,2);
    this.setOp(this.INS_SBC,0xED,this.ADDR_ABS,3,4);
    this.setOp(this.INS_SBC,0xF1,this.ADDR_POSTIDXIND,2,5); // +
    this.setOp(this.INS_SBC,0xF5,this.ADDR_ZPX,2,4);
    this.setOp(this.INS_SBC,0xF9,this.ADDR_ABSY,3,4); // +
    this.setOp(this.INS_SBC,0xFD,this.ADDR_ABSX,3,4); // +

    // SEC:
    this.setOp(this.INS_SEC,0x38,this.ADDR_IMP,1,2);

    // SED:
    this.setOp(this.INS_SED,0xF8,this.ADDR_IMP,1,2);

    // SEI:
    this.setOp(this.INS_SEI,0x78,this.ADDR_IMP,1,2);

    // SLO: (undocumented)
    this.setOp(this.INS_SLO,0x07,this.ADDR_ZP,2,5);
    this.setOp(this.INS_SLO,0x17,this.ADDR_ZPX,2,6);
    this.setOp(this.INS_SLO,0x0F,this.ADDR_ABS,3,6);
    this.setOp(this.INS_SLO,0x1F,this.ADDR_ABSX,3,7);
    this.setOp(this.INS_SLO,0x1B,this.ADDR_ABSY,3,7);
    this.setOp(this.INS_SLO,0x03,this.ADDR_PREIDXIND,2,8);
    this.setOp(this.INS_SLO,0x13,this.ADDR_POSTIDXIND,2,8);

    // SRE: (undocumented)
    this.setOp(this.INS_SRE,0x43,this.ADDR_PREIDXIND,2,8);
    this.setOp(this.INS_SRE,0x47,this.ADDR_ZP,2,5);
    this.setOp(this.INS_SRE,0x4F,this.ADDR_ABS,3,6);
    this.setOp(this.INS_SRE,0x53,this.ADDR_POSTIDXIND,2,8);
    this.setOp(this.INS_SRE,0x57,this.ADDR_ZPX,2,6);
    this.setOp(this.INS_SRE,0x5B,this.ADDR_ABSY,3,7);
    this.setOp(this.INS_SRE,0x5F,this.ADDR_ABSX,3,7);

    // STA:
    this.setOp(this.INS_STA,0x81,this.ADDR_PREIDXIND,2,6);
    this.setOp(this.INS_STA,0x85,this.ADDR_ZP,2,3);
    this.setOp(this.INS_STA,0x8D,this.ADDR_ABS,3,4);
    this.setOp(this.INS_STA,0x91,this.ADDR_POSTIDXIND,2,6);
    this.setOp(this.INS_STA,0x95,this.ADDR_ZPX,2,4);
    this.setOp(this.INS_STA,0x99,this.ADDR_ABSY,3,5);
    this.setOp(this.INS_STA,0x9D,this.ADDR_ABSX,3,5);

    // STX:
    this.setOp(this.INS_STX,0x86,this.ADDR_ZP,2,3);
    this.setOp(this.INS_STX,0x8E,this.ADDR_ABS,3,4);
    this.setOp(this.INS_STX,0x96,this.ADDR_ZPY,2,4);

    // STY:
    this.setOp(this.INS_STY,0x84,this.ADDR_ZP,2,3);
    this.setOp(this.INS_STY,0x8C,this.ADDR_ABS,3,4);
    this.setOp(this.INS_STY,0x94,this.ADDR_ZPX,2,4);

    // SXA: (undocumented)
    this.setOp(this.INS_SXA,0x9E,this.ADDR_ABSY,3,5);

    // SYA: (undocumented)
    this.setOp(this.INS_SYA,0x9C,this.ADDR_ABSX,3,5);

    // TAX:
    this.setOp(this.INS_TAX,0xAA,this.ADDR_IMP,1,2);

    // TAY:
    this.setOp(this.INS_TAY,0xA8,this.ADDR_IMP,1,2);

    // TOP: (undocumented)
    this.setOp(this.INS_TOP,0x0C,this.ADDR_ABS,3,4);
    this.setOp(this.INS_TOP,0x1C,this.ADDR_ABSX,3,4); // +
    this.setOp(this.INS_TOP,0x3C,this.ADDR_ABSX,3,4); // +
    this.setOp(this.INS_TOP,0x5C,this.ADDR_ABSX,3,4); // +
    this.setOp(this.INS_TOP,0x7C,this.ADDR_ABSX,3,4); // +
    this.setOp(this.INS_TOP,0xDC,this.ADDR_ABSX,3,4); // +
    this.setOp(this.INS_TOP,0xFC,this.ADDR_ABSX,3,4); // +

    // TSX:
    this.setOp(this.INS_TSX,0xBA,this.ADDR_IMP,1,2);

    // TXA:
    this.setOp(this.INS_TXA,0x8A,this.ADDR_IMP,1,2);

    // TXS:
    this.setOp(this.INS_TXS,0x9A,this.ADDR_IMP,1,2);

    // TYA:
    this.setOp(this.INS_TYA,0x98,this.ADDR_IMP,1,2);

    // XAA: (undocumented)
    this.setOp(this.INS_XAA,0x8B,this.ADDR_IMM,2,2);

    // XAS: (undocumented)
    this.setOp(this.INS_XAS,0x9B,this.ADDR_ABSY,3,5);
};

JSNES2.CPU.OpData.prototype = {
    INS_ADC: 0,
    INS_AND: 1,
    INS_ASL: 2,

    INS_BCC: 3,
    INS_BCS: 4,
    INS_BEQ: 5,
    INS_BIT: 6,
    INS_BMI: 7,
    INS_BNE: 8,
    INS_BPL: 9,
    INS_BRK: 10,
    INS_BVC: 11,
    INS_BVS: 12,

    INS_CLC: 13,
    INS_CLD: 14,
    INS_CLI: 15,
    INS_CLV: 16,
    INS_CMP: 17,
    INS_CPX: 18,
    INS_CPY: 19,

    INS_DEC: 20,
    INS_DEX: 21,
    INS_DEY: 22,

    INS_EOR: 23,

    INS_INC: 24,
    INS_INX: 25,
    INS_INY: 26,

    INS_JMP: 27,
    INS_JSR: 28,

    INS_LDA: 29,
    INS_LDX: 30,
    INS_LDY: 31,
    INS_LSR: 32,

    INS_NOP: 33,

    INS_ORA: 34,

    INS_PHA: 35,
    INS_PHP: 36,
    INS_PLA: 37,
    INS_PLP: 38,

    INS_ROL: 39,
    INS_ROR: 40,
    INS_RTI: 41,
    INS_RTS: 42,

    INS_SBC: 43,
    INS_SEC: 44,
    INS_SED: 45,
    INS_SEI: 46,
    INS_STA: 47,
    INS_STX: 48,
    INS_STY: 49,

    INS_TAX: 50,
    INS_TAY: 51,
    INS_TSX: 52,
    INS_TXA: 53,
    INS_TXS: 54,
    INS_TYA: 55,

/* unoficial instructions */
    INS_ALR: 56,
    INS_ANC: 57,
    INS_ARR: 58,
    INS_AXS: 59,
    INS_LAX: 60,
    INS_SAX: 61,
    INS_DCP: 62,
    INS_ISC: 63,
    INS_RLA: 64,
    INS_RRA: 65,
    INS_SLO: 66,
    INS_SRE: 67,
    INS_ATX: 68,
    INS_AXA: 69,
    INS_DOP: 70,
    INS_KIL: 71,
    INS_LAR: 72,
    INS_SXA: 73,
    INS_SYA: 74,
    INS_TOP: 75,
    INS_XAA: 76,
    INS_XAS: 77,

    // Addressing modes:
    ADDR_ZP        : 0,
    ADDR_REL       : 1,
    ADDR_IMP       : 2,
    ADDR_ABS       : 3,
    ADDR_ACC       : 4,
    ADDR_IMM       : 5,
    ADDR_ZPX       : 6,
    ADDR_ZPY       : 7,
    ADDR_ABSX      : 8,
    ADDR_ABSY      : 9,
    ADDR_PREIDXIND : 10,
    ADDR_POSTIDXIND: 11,
    ADDR_INDABS    : 12,

    setOp: function(inst, op, addr, size, cycles){
        this.opdata[op] =
            ((inst  &0xFF)    )|
            ((addr  &0xFF)<< 8)|
            ((size  &0xFF)<<16)|
            (((cycles)&0xFF)<<24);
    }
};