function b64encode(str) {
  var bytes = [];
  for (var i = 0; i < str.length; i++) {
    var code = str.charCodeAt(i);
    if (code < 0x80) {
      bytes.push(code);
    } else if (code < 0x800) {
      bytes.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
    } else if (code < 0xd800 || code >= 0xe000) {
      bytes.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
    } else {
      i++;
      code = 0x10000 + (((code & 0x3ff) << 10) | (str.charCodeAt(i) & 0x3ff));
      bytes.push(0xf0 | (code >> 18), 0x80 | ((code >> 12) & 0x3f), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
    }
  }
  return btoa(String.fromCharCode.apply(null, bytes))
    .replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
}

function b64decode(str) {
  str = str.replace(/-/g, '+').replace(/_/g, '/');
  while (str.length % 4) str += '=';
  var binary = atob(str);
  var result = '';
  var i = 0;
  while (i < binary.length) {
    var c = binary.charCodeAt(i);
    var len;
    if (c < 0x80) { len = 1; result += binary[i]; }
    else if (c < 0xe0) { len = 2; result += String.fromCharCode(((c & 0x1f) << 6) | (binary.charCodeAt(i + 1) & 0x3f)); }
    else if (c < 0xf0) { len = 3; result += String.fromCharCode(((c & 0x0f) << 12) | ((binary.charCodeAt(i + 1) & 0x3f) << 6) | (binary.charCodeAt(i + 2) & 0x3f)); }
    else { len = 4; var cp = ((c & 0x07) << 18) | ((binary.charCodeAt(i + 1) & 0x3f) << 12) | ((binary.charCodeAt(i + 2) & 0x3f) << 6) | (binary.charCodeAt(i + 3) & 0x3f); cp -= 0x10000; result += String.fromCharCode(0xd800 | (cp >> 10), 0xdc00 | (cp & 0x3ff)); }
    i += len;
  }
  return result;
}
