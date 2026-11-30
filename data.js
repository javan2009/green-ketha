/* =====================================================================
   GREEN KETHA — data.js
   Sample catalogue and sample reviews. Edit freely.

   Product fields
     id        unique, lowercase, no spaces (used in orders and the database)
     name      shown on the card
     si        optional Sinhala name
     category  one of the category ids below
     price     number, in rupees
     unit      what one "qty" means: "1 kg", "bunch", "each" ...
     stock     units available now (the dashboard changes this)
     capacity  what a full shelf looks like (used for the stock meter)
     origin    where it comes from
     image     main photo   (assets/img/products/...)
     image2    optional second photo, shown on hover and in the product gallery
     tag       optional small label on the card: "New", "Seasonal" ...
     desc      a couple of sentences for the product page
     tags      extra search words

   Photos are free-to-use stock images from Pexels (pexels.com/license).
   Swap them for your own product photos whenever you have them.
   ===================================================================== */
window.GK_DATA = {
  categories: [
    { id: "vegetables", name: "Vegetables", image: "assets/img/products/carrot.jpg" },
    { id: "greens", name: "Leafy greens", image: "assets/img/products/gotukola.jpg" },
    { id: "fruit", name: "Fruit", image: "assets/img/products/banana.jpg" },
    { id: "grains", name: "Rice and grains", image: "assets/img/products/redrice.jpg" },
    { id: "plants", name: "Plants", image: "assets/img/products/monstera.jpg" },
    { id: "seeds", name: "Seeds and seedlings", image: "assets/img/products/seedlings.jpg" },
    { id: "garden", name: "Garden", image: "assets/img/products/wateringcan.jpg" }
  ],

  /* Header links can point at a group of categories */
  groups: {
    fresh: ["vegetables", "greens", "fruit", "grains"],
    grow: ["plants", "seeds", "garden"]
  },

  products: [
    { id: "tomato", name: "Heirloom tomatoes", si: "තක්කාලි", category: "vegetables", price: 650, unit: "1 kg", stock: 42, capacity: 60, origin: "Nuwara Eliya",
      image: "assets/img/products/tomato.jpg", image2: "assets/img/products/tomato-2.jpg",
      desc: "Thin-skinned, sweet and red all the way through. Picked ripe on the vine two days before delivery.", tags: ["salad", "curry", "thakkali"] },
    { id: "carrot", name: "Nuwara Eliya carrots", si: "කැරට්", category: "vegetables", price: 480, unit: "1 kg", stock: 56, capacity: 70, origin: "Nuwara Eliya",
      image: "assets/img/products/carrot.jpg", image2: "assets/img/products/carrot-2.jpg",
      desc: "Crunchy upcountry carrots with a natural sweetness. Washed, trimmed and ready for the pot or a lunchbox.", tags: ["juice", "salad"] },
    { id: "chilli", name: "Green chillies", si: "අමු මිරිස්", category: "vegetables", price: 220, unit: "250 g", stock: 8, capacity: 40, origin: "Dambulla",
      image: "assets/img/products/chilli.jpg", image2: "assets/img/products/chilli-2.jpg",
      desc: "Properly hot green chillies for sambols, curries and tempering. Small batches, so they sell quickly.", tags: ["miris", "spicy"] },
    { id: "gotukola", name: "Gotukola bundle", si: "ගොටුකොළ", category: "greens", price: 120, unit: "bunch", stock: 35, capacity: 50, origin: "Gampaha",
      image: "assets/img/products/gotukola.jpg", tag: "New",
      desc: "Tender, freshly cut gotukola that stays crisp for days in the fridge. Made for mallung and sambol.", tags: ["mallung", "sambol", "kola", "pennywort"] },
    { id: "nivithi", name: "Nivithi bundle", si: "නිවිති", category: "greens", price: 150, unit: "bunch", stock: 0, capacity: 50, origin: "Gampaha",
      image: "assets/img/products/nivithi.jpg", image2: "assets/img/products/nivithi-2.jpg",
      desc: "Soft-leaf local spinach picked in the morning. Back in stock after the next harvest.", tags: ["spinach", "mallung", "kola"] },
    { id: "kurumba", name: "Young coconut", si: "කුරුම්බා", category: "fruit", price: 150, unit: "each", stock: 48, capacity: 60, origin: "Kurunegala",
      image: "assets/img/products/kurumba.jpg", image2: "assets/img/products/kurumba-2.jpg",
      desc: "Full, sweet kurumba straight from the estate. Plenty of water and soft flesh. Order a few extra for the weekend.", tags: ["kurumba", "drink", "coconut", "thambili"] },
    { id: "banana", name: "Embul bananas", si: "ඇඹුල් කෙසෙල්", category: "fruit", price: 360, unit: "1 kg", stock: 24, capacity: 40, origin: "Embilipitiya",
      image: "assets/img/products/banana.jpg", image2: "assets/img/products/banana-2.jpg",
      desc: "The everyday Sri Lankan banana, slightly tangy and firm. Sent at mixed ripeness so they last the week.", tags: ["kesel", "sour banana"] },
    { id: "mango", name: "TJC mangoes", si: "අඹ", category: "fruit", price: 900, unit: "1 kg", stock: 5, capacity: 30, origin: "Anuradhapura",
      image: "assets/img/products/mango.jpg", image2: "assets/img/products/mango-2.jpg", tag: "Seasonal",
      desc: "Fragrant, fibre-free TJC mangoes. Seasonal and limited, so stock moves fast.", tags: ["amba", "seasonal"] },
    { id: "redrice", name: "Red kekulu rice", si: "රතු කැකුළු හාල්", category: "grains", price: 1650, unit: "5 kg", stock: 22, capacity: 40, origin: "Polonnaruwa",
      image: "assets/img/products/redrice.jpg", image2: "assets/img/products/redrice-2.jpg",
      desc: "Unpolished red rice from this season's paddy. Cleaned twice, so no stones and no husks.", tags: ["haal", "rice", "kekulu"] },
    { id: "compost", name: "Organic compost", si: "කොම්පෝස්ට්", category: "garden", price: 1250, unit: "5 kg bag", stock: 30, capacity: 40, origin: "Made at our farm",
      image: "assets/img/products/compost.jpg", image2: "assets/img/products/compost-2.jpg",
      desc: "Fine, well-rotted compost from farm waste and cow dung. Mix one part to three parts soil.", tags: ["fertiliser", "fertilizer", "soil"] },
    { id: "seedlings", name: "Herb seedlings", category: "seeds", price: 1200, unit: "tray of 6", stock: 18, capacity: 30, origin: "Our nursery, Gampaha",
      image: "assets/img/products/seedlings.jpg", image2: "assets/img/products/seedlings-2.jpg", tag: "New",
      desc: "Six young herb plants ready to pot: basil, mint, coriander, rampe, karapincha and lemongrass.", tags: ["herbs", "plants", "balcony"] },
    { id: "seeds", name: "Heirloom seed kit", si: "බීජ කට්ටලය", category: "seeds", price: 950, unit: "6 varieties", stock: 40, capacity: 60, origin: "Saved from our own crops",
      image: "assets/img/products/seeds.jpg", image2: "assets/img/products/seeds-2.jpg",
      desc: "Tomato, carrot, beans, okra, chilli and brinjal seeds with a planting guide in Sinhala and English.", tags: ["beej", "garden", "starter"] },
    { id: "monstera", name: "Monstera deliciosa", category: "plants", price: 3800, unit: "potted, 40 cm", stock: 6, capacity: 20, origin: "Kandy nursery",
      image: "assets/img/products/monstera.jpg", image2: "assets/img/products/monstera-2.jpg",
      desc: "A healthy, well-rooted monstera in a ceramic pot. Wrapped carefully so leaves arrive untorn.", tags: ["indoor", "house plant"] },
    { id: "wateringcan", name: "Watering can, 5 L", category: "garden", price: 1900, unit: "each", stock: 12, capacity: 25, origin: "Galvanised steel",
      image: "assets/img/products/wateringcan.jpg", image2: "assets/img/products/wateringcan-2.jpg",
      desc: "Light, rust-resistant can with a fine rose head that won't wash away seedlings.", tags: ["tool", "garden"] }
  ],

  /* Sample reviews for the demo. Real reviews from customers are added on top of these. */
  reviews: [
    { productId: "tomato", name: "Nadeesha P.", rating: 5, date: "2026-11-18", text: "Tasted like the tomatoes from my grandmother's garden. Every one arrived firm, none squashed." },
    { productId: "tomato", name: "Kasun R.", rating: 4, date: "2026-11-02", text: "Very fresh. Would love a 500 g option for smaller households." },
    { productId: "carrot", name: "Fathima R.", rating: 5, date: "2026-11-21", text: "Sweet and crunchy, the kids eat them raw. Delivery to Dehiwala came the next morning." },
    { productId: "gotukola", name: "Tharushi W.", rating: 5, date: "2026-11-12", text: "Leaves were still crisp after two days in the fridge. Perfect for sambol." },
    { productId: "kurumba", name: "Dilshan F.", rating: 5, date: "2026-10-29", text: "Ordered twelve for a family function. Every single one was full of water." },
    { productId: "banana", name: "Ayesha M.", rating: 4, date: "2026-11-08", text: "Good ripeness. A couple were a day away from ready, which actually suited us." },
    { productId: "mango", name: "Ramesh K.", rating: 5, date: "2026-11-25", text: "Proper TJC sweetness. Sold out fast last week, so I ordered early this time." },
    { productId: "redrice", name: "Chamod S.", rating: 5, date: "2026-11-15", text: "Clean grains, no stones. Ordering on WhatsApp made it easy for my parents too." },
    { productId: "compost", name: "Ishara D.", rating: 5, date: "2026-11-05", text: "My chilli plants took off after one bag. Fine texture and no bad smell." },
    { productId: "seeds", name: "Malini J.", rating: 4, date: "2026-10-22", text: "Beans and okra came up fast. The tomato seeds were a bit slower." },
    { productId: "monstera", name: "Sahan G.", rating: 5, date: "2026-11-27", text: "Healthy plant, well wrapped, and not a single torn leaf." },
    { productId: "seedlings", name: "Nimesha L.", rating: 5, date: "2026-11-10", text: "All six herbs survived the trip and the move to bigger pots. The mint is already everywhere." },
    { productId: "chilli", name: "Ruwan T.", rating: 4, date: "2026-11-19", text: "Hot and fresh. Could use a little less plastic in the packing." },
    { productId: "wateringcan", name: "Priya N.", rating: 5, date: "2026-11-01", text: "Light but sturdy. The rose head gives a gentle spray for seedlings." }
  ]
};
