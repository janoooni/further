# Collect answers and feedback in a private Google Sheet

Takes about 5 minutes. Only you (and anyone you share the Sheet with) can see the answers.

1. Make a new Google Sheet in your own Google Drive. Name it "Further answers".
2. In the Sheet, open **Extensions → Apps Script**.
3. Delete what is there. Paste in everything from `Code.gs`. Click **Save**.
4. Click **Deploy → New deployment**. Click the gear and choose **Web app**.
   - Execute as: **Me**
   - Who has access: **Anyone**
   (This only lets the game *send* rows in. Nobody can read the Sheet through it.)
5. Click **Deploy**, allow the permissions, and copy the **Web app URL** (it ends in `/exec`).
6. Open `js/config.js` in the game folder and paste the URL between the quotes:
   `export const SHEET_URL = 'https://script.google.com/macros/s/…/exec';`
7. If you use the single-file version, run `python3 build_single.py` again afterwards.

A **Players** tab appears the first time someone opens the game. One row per player, made as soon as they open it, so players who skip every question still show up:

| Person | Bats make me feel (entering) | Bats make me feel (exiting) | How much would you do to help a bat? (entering) | (exiting) | What surprised you the most | Feedback | Played till level |
|---|---|---|---|---|---|---|---|

The help answers are on a 1 to 5 scale. More detail (seeds given, help bought, device, dates) is in the columns to the right.

To check it is working, open the Web app URL in a browser: it says how many players are in the sheet.

Answers given before the URL is set, or while offline, wait on that device and are sent next time it is online.

If you used the Sheet for an earlier version, the old **Sessions** and **Feedback** tabs stay as they were; new answers go to **Players**.

If you change `Code.gs` later, use **Deploy → Manage deployments → Edit → New version** so the URL stays the same.
