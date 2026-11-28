# on&it Suppliers

Supplier database for the on&it shop: suppliers in A–Z order, search, products with brand, size/color variants, price and price date, MOQ, photos, call/text/email/Facebook buttons, and backup/restore.

## Files

| File | What it is |
|---|---|
| `index.html` | The app |
| `store.js` | Saves your data (on this device, or to Supabase) |
| `config.js` | Where you paste your Supabase keys (optional) |
| `supabase-setup.sql` | Run once in Supabase if you use it |
| `manifest.json`, `sw.js`, `*.png` | App icon, name and install support |

## 1. Put it on GitHub Pages

1. Sign in at github.com → **New repository** → name it e.g. `onandit-suppliers` → **Public** → **Create repository**.
2. Click **uploading an existing file**, select **all** the files from the unzipped folder (there are no sub-folders, so this works from a phone too), then **Commit changes**.
3. Go to **Settings → Pages** → under *Branch* choose `main` and `/ (root)` → **Save**.
4. After about a minute your site is at `https://YOUR-USERNAME.github.io/onandit-suppliers/`.
5. On your phone, open that link and tap **Install app** at the top of the page.
   - **Android:** use **Chrome**. If no install box appears, tap **⋮ → Install app** (or **Add to Home screen**).
   - **iPhone:** use **Safari**, tap **Share → Add to Home Screen**.
   - Links opened inside Facebook, Messenger or Viber can't install. Open the link in Chrome or Safari instead.
   - Use the `github.io` link. The `github.com/...` page that shows your code can't be installed.

That's it. Without Supabase the app saves your list **in that browser on that device only**. Use **Backup & restore** to keep copies and to move your list to another device.

> Free GitHub accounts need the repository to be **Public** for Pages. Your supplier data is **not** in the repository; only the app code is.

## 2. (Optional) Add Supabase to sync phone and computer

Do this if you want the same list on every device without moving backup files.

1. Create a free project at supabase.com.
2. Open **SQL Editor → New query**, paste everything from `supabase-setup.sql`, press **Run**.
3. Open **Project Settings → API** and copy the **Project URL** and the **anon public** key.
4. On GitHub, open `config.js` → pencil icon → paste them between the quotes → **Commit changes**.
5. Open your site, tap **Create account**, and sign up with your email and a password. If Supabase emails you a confirmation link, click it, then sign in.
6. Recommended: once your account exists, go to Supabase **Authentication → Sign In / Providers** and turn off **Allow new users to sign up**, so nobody else can make an account on your project.

The anon key is meant to be public. Your rows are protected by the sign-in rules in `setup.sql`: each account sees only its own suppliers. Product photos are stored in a public bucket under random file names, so anyone who has a photo's exact link could open that photo.

## Moving your list from the Claude version

1. In the Claude version, open **Backup & restore → Download backup** (keep "Include photos" ticked).
2. In the GitHub version (signed in, if you use Supabase), open **Backup & restore → Choose backup file** → **Restore now**.

Photos are uploaded again automatically during the restore.
