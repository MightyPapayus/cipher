# Cipher (Python PWA)

A Google Translate–style iPhone web app that runs your exact Python encryption/decryption code (`cipher.py`) locally in the browser via **Pyodide** (WebAssembly). Each message is encrypted with a secret random shift (1–10) chosen automatically in Python without showing it to the user. Nothing is ever sent to a server.

## Step-by-step: Put Cipher on your iPhone (and share with your friend)

### 1. Host the folder free on HTTPS
Pick **either** option:

- **Option A — Netlify Drop (fastest, ~1 minute):**
  1. Go to https://app.netlify.com/drop (create a free account if prompted).
  2. Drag and drop the `cipher-pwa` folder onto the page.
  3. Copy the `https://...netlify.app` link it gives you.

- **Option B — GitHub Pages (free, easy to update later):**
  1. Go to https://github.com/new and create a **Public** repository named `cipher`.
  2. Click **Add file → Upload files**, drag in all files *inside* `cipher-pwa`, and click **Commit changes**.
  3. Go to **Settings → Pages**.
  4. Under **Source**, choose **Deploy from a branch**, pick **`main`** and **`/ (root)`**, then click **Save**.
  5. Wait ~1 minute and copy your `https://<your-username>.github.io/cipher/` link.

### 2. Install it as an app on iPhone (you and your friend)
1. Open that link in **Safari** *(must be Safari—not inside iMessage or Chrome)*.
2. Wait until the top pill turns green (**Python ready**) so it caches locally for offline use.
3. Tap the **Share** button (square with an arrow pointing up).
4. Scroll down and tap **Add to Home Screen**.
5. Tap **Add**. **Cipher** now appears as a standalone app icon on your Home Screen and works offline!

## Try it locally on your Mac

```bash
cd cipher-pwa
python3 -m http.server 8000
```

Then open http://localhost:8000 in your browser.
