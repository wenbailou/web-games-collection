function uuid() {
  return 'xxxx-xxxx-xxxx'.replace(/x/g, () => (Math.random() * 16 | 0).toString(16));
}

function formatDate(monthDay) {
  var parts = monthDay.split('-');
  return parts[0] + '月' + parts[1] + '日';
}

function isCurrentMonth(monthDay) {
  var now = new Date();
  var currentMonth = now.getMonth() + 1;
  var parts = monthDay.split('-');
  return parseInt(parts[0]) === currentMonth;
}

function calculateAge(birthYear) {
  if (!birthYear) return null;
  return new Date().getFullYear() - birthYear;
}

function getMonthName(month) {
  var names = ['一月', '二月', '三月', '四月', '五月', '六月', '七月', '八月', '九月', '十月', '十一月', '十二月'];
  return names[month - 1] || '';
}

function csvEscape(val) {
  val = String(val || '');
  if (val.includes(',') || val.includes('"') || val.includes('\n')) {
    return '"' + val.replace(/"/g, '""') + '"';
  }
  return val;
}

function parseCSV(text) {
  var lines = text.split('\n').filter(function(l) { return l.trim(); });
  if (lines.length < 2) return [];
  var headers = lines[0].split(',').map(function(h) { return h.trim(); });
  var results = [];
  for (var i = 1; i < lines.length; i++) {
    var values = [];
    var current = '';
    var inQuotes = false;
    for (var j = 0; j < lines[i].length; j++) {
      var ch = lines[i][j];
      if (inQuotes) {
        if (ch === '"') {
          if (j + 1 < lines[i].length && lines[i][j + 1] === '"') {
            current += '"';
            j++;
          } else {
            inQuotes = false;
          }
        } else {
          current += ch;
        }
      } else {
        if (ch === '"') {
          inQuotes = true;
        } else if (ch === ',') {
          values.push(current.trim());
          current = '';
        } else {
          current += ch;
        }
      }
    }
    values.push(current.trim());
    var row = {};
    headers.forEach(function(h, idx) { row[h] = values[idx] || ''; });
    results.push(row);
  }
  return results;
}

function readFileAsDataURL(file) {
  return new Promise(function(resolve, reject) {
    var reader = new FileReader();
    reader.onload = function() { resolve(reader.result); };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function debounce(fn, delay) {
  var timer;
  return function() {
    var ctx = this, args = arguments;
    clearTimeout(timer);
    timer = setTimeout(function() { fn.apply(ctx, args); }, delay);
  };
}
