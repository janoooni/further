// Further: private answer sheet.
// Paste this into Extensions > Apps Script of a Google Sheet you own. See SETUP.md.
// Only people you share the Sheet with can see the answers. Players never see them.
//
// One row per player, in the "Players" tab. A row is made as soon as someone opens the game,
// so players who skip every question still show up, with how far they played.

var TAB = 'Players';
// [what the game sends, the column heading you see]
var COLUMNS = [
  ['person', 'Person'],
  ['pre_feelings', 'Bats make me feel (entering)'],
  ['post_feelings', 'Bats make me feel (exiting)'],
  ['pre_help', 'How much would you do to help a bat? (entering, 1 to 5)'],
  ['post_help', 'How much would you do to help a bat? (exiting, 1 to 5)'],
  ['post_takeaway', 'What surprised you the most'],
  ['feedback', 'Feedback'],
  ['played_till', 'Played till level'],
  // more detail, to the right
  ['post_give', 'Would give'],
  ['seeds_given', 'Seeds given to her route'],
  ['help_bought', 'Help bought'],
  ['pollinated_total', 'Agave pollinated'],
  ['retries_total', 'Retries'],
  ['pre_skipped', 'Skipped first questions'],
  ['ended_early', 'Ended early'],
  ['device_type', 'Device'],
  ['started_at', 'Started'],
  ['updated_at', 'Last seen'],
  ['session_id', 'Session id']
];
var ID_COL = COLUMNS.length;            // session id is the last column
var FEEDBACK_COL = 7;                   // "Feedback"

function tab_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(TAB) || ss.insertSheet(TAB, 0);
  if (sh.getLastRow() === 0) {
    sh.appendRow(COLUMNS.map(function (c) { return c[1]; }));
    sh.setFrozenRows(1);
    sh.getRange(1, 1, 1, COLUMNS.length).setFontWeight('bold').setWrap(true);
    sh.setColumnWidths(2, 7, 220);
  }
  return sh;
}

function clean_(v) {
  var s = (v === null || v === undefined) ? '' : String(v);
  if (/^[=+\-@]/.test(s)) s = "'" + s;      // stop formulas sneaking in through answers
  return s.slice(0, 2000);
}

// the row for this player, made if it is not there yet
function rowFor_(sh, id) {
  var n = sh.getLastRow();
  if (n > 1) {
    var ids = sh.getRange(2, ID_COL, n - 1, 1).getValues();
    for (var i = 0; i < ids.length; i++) if (ids[i][0] === id) return i + 2;
  }
  var blank = COLUMNS.map(function () { return ''; });
  blank[0] = 'Person ' + n;                // header is row 1, so the next person is number n
  blank[ID_COL - 1] = id;
  sh.appendRow(blank);
  return sh.getLastRow();
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var item = JSON.parse(e.postData.contents);
    var p = item.payload || {};
    if (!p.session_id) return ContentService.createTextOutput('no id');
    var sh = tab_();
    var r = rowFor_(sh, p.session_id);
    if (item.kind === 'session') {
      var cur = sh.getRange(r, 1, 1, COLUMNS.length).getValues()[0];
      var row = COLUMNS.map(function (c, i) {
        if (c[0] === 'person' || c[0] === 'feedback') return cur[i];   // kept as they are
        return clean_(p[c[0]]);
      });
      sh.getRange(r, 1, 1, row.length).setValues([row]);
    } else if (item.kind === 'feedback') {
      var cell = sh.getRange(r, FEEDBACK_COL);
      var note = (p.rating ? '[' + p.rating + '] ' : '') + clean_(p.text) + (p.screen ? ' (on ' + p.screen + ')' : '');
      cell.setValue(cell.getValue() ? cell.getValue() + '\n' + note : note);
    }
    return ContentService.createTextOutput('ok');
  } catch (err) {
    return ContentService.createTextOutput('error');
  } finally {
    lock.releaseLock();
  }
}

// Visit the web app link to check it: it says how many players are in the sheet.
function doGet() {
  var sh = tab_();
  return ContentService.createTextOutput('Further answer sheet is running. Players so far: ' + Math.max(0, sh.getLastRow() - 1));
}
