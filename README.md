# Green Ketha website + app

A farm shop that takes orders on WhatsApp. It opens with an animated logo intro and sound,
uses real product photos, shows live stock, installs on phones like an app, and comes with a store dashboard.
Plain HTML, CSS and JavaScript. There is no build step: open `index.html` and it runs.

## Files

```
index.html              the shop
admin.html              store dashboard (stock, orders, customers, reviews)
manifest.webmanifest    makes the site installable as an app
sw.js                   service worker: offline support for the installed app
css/
  base.css              colours, fonts, buttons, form fields, toasts, slide-in panels
  intro.css             the logo intro
  layout.css            top bar, header, hero, collections, story, steps, reviews, app section, footer, phone tab bar
  shop.css              product cards, shop grid, product sheet, bag, search, checkout
  admin.css             dashboard only
js/
  config.js             <- EDIT THIS: WhatsApp number, delivery fee, top-bar messages, Firebase keys
  data.js               products, categories and sample reviews
  sound.js              every sound effect, made in code (no audio files)
  intro.js              logo intro timeline
  effects.js            "fly to bag" animation and the sideways rails
  store.js              data layer (Firebase, or this browser in demo mode)
  cart.js               the bag
  ui.js                 renders the shop
  checkout.js           delivery form + WhatsApp message
  main.js               starts everything
  admin.js              dashboard logic
assets/
  logo/                 your logo as clean vectors: logo.svg (full), mark.svg (leaves only),
                        favicon.svg, app icons, and original-logo.png (the file you sent)
  img/products/         product photos (two per product: main + hover)
  img/scenes/           hero, collection and story photos
firebase/firestore.rules  database security rules
firebase.json           for Firebase Hosting (optional)
```

## 1. WhatsApp number

Orders go to **+94 76 998 9502**. To change it, open `js/config.js`:

```js
whatsappNumber: "94769989502",   // 076 998 9502 -> 94769989502 (no + or spaces)
```

At checkout the site opens WhatsApp with the order already written to that number:

```
*New order GK-3002IC*
Items
• Heirloom tomatoes (1 kg) × 2 = Rs 1,300
...
*Total: Rs 3,030*
Payment: Cash on delivery
Deliver to
Name / Phone / Address / City, District / Notes
```

Every product page also has "Order just this on WhatsApp" for quick single-item orders.
Delivery fee, free-delivery threshold, opening hours, low-stock level and the messages in the top bar are in the same file.

## 2. Products and photos

Without Firebase: edit `js/data.js`. With Firebase: use the dashboard (`admin.html`) to add, edit, price, restock and hide products.

The photos are free stock images from Pexels (free to use, see pexels.com/license) so the shop looks real while you set up.
Replace them with your own as soon as you can: put a photo in `assets/img/products/` (portrait, about 800×1000 works best)
and point the product's `image` (and optional `image2`, shown on hover) at it.

## 3. The logo, the intro and sound

The logo is your original artwork redrawn as vectors, split into pieces so it can be animated: the stem,
the inner swoosh, the three leaves, and the words "Green" and "KETHA". The shapes live once, as `<symbol>`s at the top
of `index.html`, and the header, footer, menu, checkout, dashboard and intro all use them.

The intro:

0. **Tap to open.** A green seed waits on a white screen. Browsers never let a website play sound before
   the visitor's first tap, so the intro asks for that tap first, and everything after it has sound.
1. The seed drops into place, lines fly in from the edges and meet there, and the seed pops.
2. The stem grows from the seed round the curve and up, while the inner swoosh sweeps the other way.
3. The three leaves fly in from the left, right and top, each trailing a line, and snap onto the stem.
4. The finished mark pops, slides left, and "Green" then "KETHA" rise letter by letter.
5. The logo pops, its pieces fly into the header, and the white opens out in a circle to show the shop.

Each step has its own sound (the tap, whooshes, a seed pop, a rising tone, a wooden note per leaf, a chord,
the pop-off), and phones that support it give a small vibration on each pop.

How the sound is made to reach as many people as possible:

- The tap comes first, so every visitor who taps hears the whole thing, on any browser.
- If the browser already allows sound (the site installed as an app on a phone or computer, or a regular
  visitor in Chrome), "Tap to open" is skipped and the intro plays straight away with sound.
- On iPhone (iOS 17 and later) the sound plays as media, so it is heard even with the silent switch on.
  Visitors can turn it off with "Sound on" at the top right before they tap.
- If nobody taps within `introAutoEnter` seconds (8), the intro plays anyway, silently.
- "Replay intro" in the footer plays it again with sound.
- In the Claude preview the site runs inside a frame, so there it always needs the tap.

- Timings are at the top of `js/intro.js`; the sounds are the `plant` to `popoff` recipes in `js/sound.js`.
- `introEveryVisit: false` plays the intro once per browser session.
- `introAutoEnter: 7` opens the site by itself after 7 seconds if nobody taps.
- Visitors can mute everything from the intro or the speaker icon in the header. The choice is remembered.
- Each sound is a short recipe in `js/sound.js` you can tweak.

## 4. The app

On phones the shop behaves like an app: a bottom tab bar (Home, Shop, Search, Bag, WhatsApp) and product pages that slide up from the bottom.
Once the site is on real hosting (https), customers can install it:

- **Android (Chrome):** the "Add to home screen" button in the app section opens the install prompt.
- **iPhone (Safari):** Share, then Add to Home Screen.

It opens full screen with its own icon. `sw.js` keeps a copy of the pages so it still opens on a weak connection.
When you publish changes, bump `VERSION` at the top of `sw.js` so installed copies update.

## 5. Demo mode vs Firebase

**Demo mode** (default, Firebase keys empty): everything works, but data lives in the browser.
Open the shop in one tab and `admin.html` in another (PIN `1234`, set in config.js). Orders placed in the shop
appear in the dashboard, and stock changes in the dashboard show up in the shop instantly.

**Firebase mode** makes stock and orders shared and live for everyone:

1. Create a project at https://console.firebase.google.com and add a **Web app**. Copy its config into `firebase: { ... }` in `js/config.js`.
2. **Firestore Database** > Create database. Then open **Rules** and paste in `firebase/firestore.rules`.
3. **Authentication** > Sign-in method > enable **Email/Password**. Under **Users**, add yourself and copy your **User UID**.
4. **Firestore** > Start collection `admins` > Document ID = your UID (add any field, e.g. `role: "owner"`).
5. Open `admin.html`, sign in, and press **Upload sample products** (or add your own).

From then on each checkout is saved in the `orders` collection **and** sent on WhatsApp. In the dashboard,
setting an order to **Confirmed** takes its items out of stock, and **Cancelled** puts them back.
The **Customers** tab shows each customer, how many orders they've placed, and what they've spent.

## 6. Card payments

Checkout offers Cash on delivery and Bank transfer, plus a greyed-out "coming soon" card option
(turn it off with `showOnlinePaymentSoon: false`). Taking card payments needs a payment gateway merchant account
(PayHere is a common choice in Sri Lanka) and a small server function to sign each payment, because the secret key
must never sit in these files. There is a marked `PAYMENT HOOK` in `js/checkout.js` where that step plugs in.

## 7. Publish

Any static host works because there is no build step.

- **Vercel / Netlify:** push this folder to GitHub and import the repo. Framework preset "Other", no build command.
- **Firebase Hosting:** `npm i -g firebase-tools`, `firebase login`, `firebase init hosting` (public directory `.`), then `firebase deploy`.

The demo PIN is not real security, because anyone can read `config.js`. Use Firebase sign-in before going live.
