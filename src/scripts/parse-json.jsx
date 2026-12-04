// ExtendScript is ES3: install before workflow/bridge code uses timestamps.
if (typeof Date.prototype.toISOString !== 'function') {
    Date.prototype.toISOString = function () {
        if (!isFinite(this.getTime())) throw new RangeError('Invalid time value');
        function pad(n, width) {
            var s = String(n);
            while (s.length < width) s = '0' + s;
            return s;
        }
        var year = this.getUTCFullYear();
        var yearText = year >= 0 && year <= 9999 ? pad(year, 4) :
            (year < 0 ? '-' : '+') + pad(Math.abs(year), 6);
        return yearText + '-' + pad(this.getUTCMonth() + 1, 2) + '-' +
            pad(this.getUTCDate(), 2) + 'T' + pad(this.getUTCHours(), 2) + ':' +
            pad(this.getUTCMinutes(), 2) + ':' + pad(this.getUTCSeconds(), 2) + '.' +
            pad(this.getUTCMilliseconds(), 3) + 'Z';
    };
}

// Strict JSON parser: command files are data, never executable ExtendScript.
function parseBridgeJSON(text) {
    var i = 0;
    function fail() { throw new Error('Invalid JSON at ' + i); }
    function ws() { while (/\s/.test(text.charAt(i)) && i < text.length) i++; }
    function string() {
        var out = ''; i++;
        while (i < text.length) {
            var c = text.charAt(i++);
            if (c === '"') return out;
            if (c === '\\') {
                c = text.charAt(i++);
                var escapes = {'"':'"', '\\':'\\', '/':'/', b:'\b', f:'\f', n:'\n', r:'\r', t:'\t'};
                if (c === 'u') {
                    var hex = text.substr(i, 4);
                    if (!/^[0-9a-fA-F]{4}$/.test(hex)) fail();
                    out += String.fromCharCode(parseInt(hex, 16)); i += 4;
                } else if (escapes[c] !== undefined) out += escapes[c]; else fail();
            } else { if (c.charCodeAt(0) < 32) fail(); out += c; }
        }
        fail();
    }
    function value(depth) {
        if (depth > 100) fail();
        ws(); var c = text.charAt(i), result, key;
        if (c === '"') return string();
        if (c === '{' || c === '[') {
            var object = c === '{'; result = object ? {} : []; i++; ws();
            var end = object ? '}' : ']';
            if (text.charAt(i) === end) { i++; return result; }
            while (true) {
                ws();
                if (object) {
                    if (text.charAt(i) !== '"') fail();
                    key = string();
                    if (key === '__proto__' || key === 'constructor' || key === 'prototype') fail();
                    ws(); if (text.charAt(i++) !== ':') fail();
                    result[key] = value(depth + 1);
                } else result.push(value(depth + 1));
                ws(); c = text.charAt(i++);
                if (c === end) return result;
                if (c !== ',') fail();
            }
        }
        var rest = text.substring(i);
        var number = /^-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?(?:[eE][+-]?[0-9]+)?/.exec(rest);
        if (number) { i += number[0].length; var n = Number(number[0]); if (!isFinite(n)) fail(); return n; }
        if (rest.substr(0, 4) === 'true') { i += 4; return true; }
        if (rest.substr(0, 5) === 'false') { i += 5; return false; }
        if (rest.substr(0, 4) === 'null') { i += 4; return null; }
        fail();
    }
    var result = value(0); ws(); if (i !== text.length) fail(); return result;
}
