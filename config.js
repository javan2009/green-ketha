/* =====================================================================
   GREEN KETHA — config.js
   The only file you need to edit to go live. Everything else reads from here.
   ===================================================================== */
window.GK_CONFIG = {
  storeName: "Green Ketha",

  /* WhatsApp number that receives orders.
     Country code + number, digits only, no "+" or spaces.
     Example for 077 123 4567  ->  "94771234567"
     Leave empty and WhatsApp will ask the customer to pick a chat (demo mode). */
  whatsappNumber: "94769989502",   // +94 76 998 9502

  currency: "Rs",
  deliveryFee: 350,          // charged when the order is below freeDeliveryOver
  freeDeliveryOver: 7500,    // set to 0 to turn free delivery off
  deliveryTime: "1 to 3 days, islandwide",
  businessHours: "Orders open 7am to 9pm, every day",
  lowStockAt: 10,            // "Only N left" appears at or below this

  /* Messages that rotate in the thin bar at the very top */
  announcements: [
    "Free islandwide delivery on orders over Rs 7,500",
    "Order on WhatsApp, pay when it arrives",
    "Harvested this week, delivered in 1 to 3 days"
  ],

  /* Intro / logo reveal */
  introEveryVisit: true,     // false = play the intro once per browser session
  introAutoEnter: 8,         // seconds "Tap to open" waits before playing the intro anyway (without sound)

  /* Checkout */
  showOnlinePaymentSoon: true,   // shows a greyed-out "Card or online payment, coming soon" option

  /* Firebase (optional). Paste the web-app config from
     Firebase console > Project settings > Your apps > SDK setup and configuration.
     While apiKey is empty the site runs in demo mode and keeps data in the browser. */
  firebase: {
    apiKey: "",
    authDomain: "",
    projectId: "",
    storageBucket: "",
    messagingSenderId: "",
    appId: ""
  },
  firebaseSdkVersion: "10.12.2",

  /* Dashboard PIN for demo mode only (no Firebase). Not real security:
     anyone can read this file. Connect Firebase for proper admin logins. */
  adminDemoPin: "1234"
};
