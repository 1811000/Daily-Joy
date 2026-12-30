# Daily Joy: Alerts when the app is closed

Alerts need a small free server (a Cloudflare Worker) that sends a ping to your phone at reminder time.
Until you finish these steps, the "Alerts when closed" menu item shows "not set up yet" and nothing else changes.

You need: a free Cloudflare account, and the iPhone app installed on the Home Screen (iOS 16.4 or newer).

## 1. Make the keys

1. Open `push-server\make-keys.html` in your browser (double-click it).
2. Click **Make keys**.
3. Copy box 1 into a private note. This is the secret key.
4. Copy box 2. This is the public key.

## 2. Create the Worker

1. Go to https://dash.cloudflare.com, sign in, then **Workers & Pages > Create > Worker**. Name it `dailyjoy-push`, then **Deploy**.
2. Click **Edit code**, delete everything in the editor, and paste the whole of `push-server\worker.js`. Click **Deploy**.
3. Note the address shown, for example `https://dailyjoy-push.yourname.workers.dev`.

## 3. Add storage

1. In the Cloudflare dashboard go to **Storage & Databases > KV > Create**. Name it `dailyjoy`.
2. Back on the Worker, go to **Settings > Bindings > Add > KV namespace**. Variable name: `DJ`. Choose the `dailyjoy` namespace. Save.

## 4. Add the secrets and the timer

1. **Settings > Variables and Secrets > Add**:
   - Type **Secret**, name `VAPID_JWK`, value = box 1 from step 1.
   - Type **Text**, name `VAPID_SUBJECT`, value `mailto:` followed by your email.
2. **Settings > Triggers > Add Cron Trigger**: `* * * * *` (every minute). Save.

## 5. Connect the app

1. In `web\app.js`, find these lines near the top and fill them in:
   ```
   var PUSH_SERVER = 'https://dailyjoy-push.yourname.workers.dev';
   var VAPID_PUBLIC = '<box 2 from step 1>';
   ```
2. In `web\sw.js`, set the same address: `var PUSH_SERVER = 'https://dailyjoy-push.yourname.workers.dev';`
3. Copy both files to `publish\`, then upload them to GitHub Pages as before.

## 6. Test on the phone

1. Delete the old Daily Joy icon from the Home Screen and add it again from Safari (so it runs as an app).
2. Open it, then **menu > Alerts when closed**. Allow notifications when asked.
3. Add a task for 2 or 3 minutes from now with a time. Close the app completely.
4. The alert should arrive at the time you set.

## Notes

- Alerts only work when the app is installed to the Home Screen. iPhone does not allow them in Safari tabs.
- The server only sees the reminder titles and times you have, and only for your own phone.
- If something fails, the Worker's **Logs** tab in Cloudflare shows the errors.

## Update for Basket Joy (one Smart add for both apps)
The worker gained `/shop`, which does for the shopping list app Basket Joy (https://github.com/1811000/munchie) what `/parse` does for Daily Joy. Both apps use this one Worker, its one AI engine and its one key. This version is live since 27 December 2026. To set it up again, paste `worker.js` into Cloudflare (**Edit code**) and **Deploy**; keys, bindings, storage and alerts stay as they are.
With Cloudflare's own AI, `/shop` and `/parse` use `@cf/openai/gpt-oss-20b` (the **Text** variables `SHOP_MODEL` and `AI_MODEL` pick another). It did as well as `gpt-oss-120b` on the same Egyptian Arabic sentences and answers in 1 to 5 seconds. Named days, "every Sunday" and the hour of a moved task are settled in code, not by the AI. What is said in Arabic comes back in English.
`/hear` turns a short recording into words and works out by itself if it is Arabic or English. It always uses Cloudflare's own AI (`@cf/openai/whisper-large-v3-turbo`), and the recording is not kept.
Before replacing the live code, check that it still matches this file: changes made only in Cloudflare would be lost.
If Smart add was never set up, also do Option A or B under "Update for v26p" below.
Basket Joy sends the spoken sentence, the date and time, and the id, name, amount and day of up to 60 open items. Nothing is stored except the daily counter, which works per phone and per app.

## Update for v26au (Siri inbox removed)
The Siri inbox (the /add and /pull endpoints) is gone from both the app and the worker. This update is optional and nothing breaks if you skip it. To tidy up, paste the new worker.js into Cloudflare (Edit code) and Deploy. Nothing else changes; your keys and KV stay.

## Update for v26u (mark done by sentence)
The worker can now mark an open task done when you say you did it (*"I washed the car"*). Paste the new `worker.js` into Cloudflare (**Edit code**) and **Deploy**.

## Update for v26s (cancel and priority by sentence)
The worker can now also delete a task (*"cancel the gym"*) and raise or lower its priority (*"raise the priority of check Claude"*). Paste the new `worker.js` into Cloudflare (**Edit code**) and **Deploy**. Nothing else changes.

## Update for v26p (Smart add with AI)
The worker gained `/parse`, which turns one sentence ("Tomorrow gym at 6pm, call mom after that and buy milk Friday morning") into separate tasks. The app shows them for you to confirm before saving.

It can use either of two AI engines. Pick one:

**Option A: Cloudflare's own AI (no outside account, no key)**
1. Paste the new `worker.js` into Cloudflare (**Edit code**) and **Deploy**.
2. On the Worker: **Settings > Bindings > Add > Workers AI**. Variable name: `AI`. Save and deploy.
3. Optional: a **Text** variable `AI_MODEL` to choose another model (default `@cf/mistralai/mistral-small-3.1-24b-instruct`).
4. Check the usage in the Cloudflare dashboard. Workers AI includes a free daily allowance, and paid use is billed by Cloudflare.

**Option B: Claude (higher quality, needs an Anthropic API key)**
1. Make an API key at https://console.anthropic.com (**API Keys > Create Key**). Copy it once; it is shown only once.
2. On the Worker: **Settings > Variables and Secrets > Add**, Type **Secret**, name `ANTHROPIC_API_KEY`, value = the key. Save and deploy.
3. Optional: a **Text** variable `SMART_MODEL` to use a different Claude model (default `claude-opus-5-5`).
4. In the Anthropic console, set a monthly spend limit so costs can never surprise you.

If both are set, Claude is used. If neither is set, `/parse` answers "not set up" and the app silently uses its built-in parser.

Notes:
- Keys and bindings live only in Cloudflare. They are never in the app or on GitHub.
- Each phone may use Smart add up to 200 times a day (change `SMART_DAILY_LIMIT` in `worker.js`).
- Only the sentence itself, the phone's date, weekday and time zone, and the id, title, day and time of up to 30 open tasks (used to edit a task by sentence) are sent. Nothing is stored except a daily counter.
- Smart add can also be turned off in the app menu.
