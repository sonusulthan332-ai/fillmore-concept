/* ============================================================
   EVERYTHING YOU CHANGE LIVES HERE: name, colours, menu, prices, photos.
   Prices were read from the Fillmore menu card. Check them before going live.

   PHOTOS: add  photo: 'images/juicy.png'  to any dish (cut out, clear background)
   and it replaces the 3D picture on cards, menu, trays and posters.
   LOGO: put the original file at images/logo.png and set  logo: 'images/logo.png'
   opts: choices the visitor makes, [label, price]
   ============================================================ */
const size = (a, b) => [['Single', a], ['Double', b]], mince = p => [['Beef mince', p], ['Chicken mince', p]];
export const BRAND = {
  name: 'Fillmore', logo: '',
  currency: '₹', whatsapp: '',          // e.g. '919876543210'
  find: ['Panampilly Nagar, Kochi', 'Halal. Cooked to order.'],
  sealed: 'PACKED WITH LOVE',
  colors: { blue: '#0a38b0', yellow: '#f6a81a', red: '#b5221b', sky: '#82b1ee', sand: '#f3ead6', ink: '#0b1d5e', cream: '#fff6e2', green: '#1d8a3e' },

  items: {
    classic:  { name: 'Classic Beef',      price: 170, opts: size(170, 240), desc: 'Smashed patty, cheese, lettuce, tomato, special sauce.', look: { burger: ['heel', 'island', 'smash', 'cheese', 'tomato', 'lettuce', 'crown'] } },
    baconator:{ name: 'Beef Baconator',    price: 190, opts: size(190, 260), desc: 'Beef bacon, sweet onions, cheese, two sauces.', look: { burger: ['heel', 'island', 'smash', 'cheese', 'conion', 'rashers', 'bbq', 'lettuce', 'crown'] } },
    mushroom: { name: 'Mushroom Beef',     price: 240, tag: 'Signature', desc: 'Sweet onions, mushrooms, cheese, lettuce, special sauce.', look: { burger: ['heel', 'island', 'smash', 'cheese', 'conion', 'mushrooms', 'lettuce', 'crown'] } },
    ham:      { name: 'Smashed Ham',       price: 240, opts: size(240, 280), desc: 'Beef ham, sweet onions, jalapeños, cheese.', look: { burger: ['heel', 'smash', 'cheese', 'ham', 'conion', 'jalapeno', 'tomato', 'island', 'crown'] } },
    oklahoma: { name: 'Oklahoma Beef',     price: 260, tag: 'New', desc: 'Two smashed patties with onions pressed right in.', look: { burger: ['heel', 'island', 'smash', 'conion', 'cheese', 'smash', 'conion', 'cheese', 'pickles', 'crown'] } },
    juicy:    { name: 'Juicy Lucy',        price: 270, tag: 'Signature', desc: 'Thick patty stuffed with oozing cheese, sweet onions.', look: { burger: ['heel', 'island', 'patty', 'ooze', 'patty', 'cheese', 'conion', 'island', 'crown'] } },

    chicken:  { name: 'Classic Chicken',   price: 170, opts: size(170, 240), desc: 'Griddled patty, cheese, lettuce, tomato, house sauce.', look: { burger: ['heel', 'island', 'cpatty', 'cheese', 'tomato', 'lettuce', 'crown'] } },
    sunny:    { name: 'Chicken Sunny Side',price: 190, opts: size(190, 260), desc: 'A bright fried egg, melted cheese, relish, mayo.', look: { burger: ['heel', 'mayo', 'cpatty', 'cheese', 'tomato', 'lettuce', 'egg', 'crown'] } },
    nashville:{ name: 'Nashville',         price: 200, desc: 'Deep-fried chicken breast, cheese, slaw, sweet onions.', look: { burger: ['heel', 'mayo', 'chicken', 'cheese', 'conion', 'slaw', 'crown'] } },
    triple:   { name: 'Triple Cluck',      price: 240, opts: size(240, 300), desc: 'Griddled chicken, ham, bacon, double cheese.', look: { burger: ['heel', 'island', 'cpatty', 'cheese', 'ham', 'rashers', 'cheese', 'conion', 'lettuce', 'crown'] } },
    chicklucy:{ name: 'Chick Lucy',        price: 260, tag: 'Signature', desc: 'Chicken patty stuffed with oozing cheese.', look: { burger: ['heel', 'island', 'cpatty', 'ooze', 'cpatty', 'cheese', 'conion', 'lettuce', 'crown'] } },

    hotdog:   { name: 'Classic Hotdog',    price: 150, desc: 'Zesty onion, a jalapeño kick, house sauce.', look: 'dog:classic' },
    western:  { name: 'Western Mushroom Dog', price: 170, desc: 'Cheese, caramelised mushrooms, onions.', look: 'dog:western' },
    chicago:  { name: 'Chicago Hotdog',    price: 220, desc: 'Bacon, minced beef, jalapeños, honey mustard.', look: 'dog:chicago' },
    vegan:    { name: 'Mushroom Vegan',    price: 140, veg: true, desc: 'Fried veg patty, mushrooms, lettuce, tomato.', look: { burger: ['heel', 'veg', 'mushrooms', 'tomato', 'lettuce', 'mayo', 'crown'] } },

    french:   { name: 'French Fries',      price: 70,  veg: true, desc: 'Golden, crispy, seasoned right.', look: 'fries:plain' },
    fiery:    { name: 'Fiery Fries',       price: 100, veg: true, desc: 'Bold, spicy, still golden.', look: 'fries:fiery' },
    veggie:   { name: 'Veggie Mushroom Fries', price: 180, veg: true, desc: 'Caramelised mushrooms, jalapeño, special sauce.', look: 'fries:mushroom' },
    texas:    { name: 'Texas Cheesy Fries',price: 190, opts: mince(190), desc: 'Cheese sauce, jalapeño, pickles, your mince.', look: 'fries:cheesy' },
    dynamite: { name: 'Dynamite Crispy Fries', price: 230, desc: 'Crispy fried chicken, jalapeño, cheese sauce.', look: 'fries:dynamite' },
    animal:   { name: 'Animal Fries',      price: 260, tag: 'Signature', opts: mince(260), desc: 'Bacon, sweet onions, cheese sauce, BBQ, your mince.', look: 'fries:animal' },

    mojito:   { name: 'Mojito',            price: 79,  veg: true, desc: 'Lime, mint, loads of ice.', look: 'glass:mojito' },
    tota:     { name: 'Green Tota',        price: 89,  veg: true, desc: 'Green mocktail over ice.', look: 'glass:tota' },
    straw:    { name: 'Strawberry',        price: 89,  veg: true, desc: 'Strawberry mocktail over ice.', look: 'glass:straw' },
    passion:  { name: 'Passion Fruit',     price: 99,  veg: true, desc: 'Passion fruit mocktail over ice.', look: 'glass:passion' },
    peanut:   { name: 'Peanut Butter Shake', price: 99, veg: true, desc: 'Thick peanut butter shake.', look: 'shake:peanut' },
    choco:    { name: 'Belgian Chocolate Shake', price: 119, veg: true, desc: 'Dark, thick, chocolatey.', look: 'shake:choco' },
    caramel:  { name: 'Salted Caramel Shake', price: 139, veg: true, desc: 'Sweet with a little salt.', look: 'shake:caramel' },
    lotus:    { name: 'Lotus Biscoff Shake', price: 179, veg: true, desc: 'Biscuit crumbs all the way.', look: 'shake:lotus' }
  },

  // trays: only a suggestion, the price is the menu prices added up.  place: [x, z, size, turn]
  combos: [
    { id: 'c1', word: 'LUCY',   tab: 'Lucy',   name: 'The Lucy tray',   color: 'blue',   line: 'Juicy Lucy, french fries and a mojito.', items: ['juicy', 'french', 'mojito'],
      place: [[-1.35, 0, 1.22, .3], [1.15, .35, .92, -.12], [2.75, -.3, 1.18, 0]] },
    { id: 'c2', word: 'CLUCK',  tab: 'Cluck',  name: 'The Cluck tray',  color: 'yellow', line: 'Nashville, fiery fries and a passion fruit.', items: ['nashville', 'fiery', 'passion'],
      place: [[-1.35, 0, 1.25, .3], [1.15, .35, .92, .1], [2.75, -.3, 1.18, 0]] },
    { id: 'c3', word: 'DOGS',   tab: 'Dogs',   name: 'The Dog tray',    color: 'red',    line: 'Chicago hotdog, french fries and a strawberry.', items: ['chicago', 'french', 'straw'],
      place: [[-1.45, .45, 1.12, .16], [1.2, -.2, .92, -.12], [2.85, .2, 1.18, 0]] },
    { id: 'c4', word: 'ANIMAL', tab: 'Animal', name: 'The Animal tray', color: 'sky',    line: 'Mushroom Beef, dynamite fries and a Lotus Biscoff shake.', items: ['mushroom', 'dynamite', 'lotus'],
      place: [[-1.35, 0, 1.22, .3], [1.15, .35, .94, -.1], [2.75, -.3, 1.18, 0]] }
  ],

  build: {
    item: 'juicy', title: 'The one with cheese inside.', button: 'Add Juicy Lucy',
    layers: [
      ['Brioche base', 'Buttery, toasted, ready.'], ['Thousand island', 'Tangy, sweet, a little messy.'], ['Thick patty', 'Griddled hot, the bottom half.'], ['Oozing cheese', 'The secret. It lives inside.'],
      ['Patty, again', 'The top half seals it in.'], ['Cheese slice', 'More cheese? Always.'], ['Sweet onions', 'Slow cooked till golden.'], ['More sauce', 'You will need a napkin.'], ['Brioche top', 'Soft, shiny, done.']
    ]
  },

  menu: [
    { title: 'Beef',    color: 'blue',   line: 'Smashed or thick. On brioche.',  list: ['classic', 'baconator', 'mushroom', 'ham', 'oklahoma', 'juicy'], hero: 'oklahoma' },
    { title: 'Chicken', color: 'yellow', line: 'Griddled or fried. Both loud.',  list: ['chicken', 'sunny', 'nashville', 'triple', 'chicklucy'], hero: 'nashville' },
    { title: 'Dogs+',   color: 'red',    line: 'Three dogs and a vegan burger.', list: ['hotdog', 'western', 'chicago', 'vegan'], hero: 'chicago' },
    { title: 'Fries',   color: 'sky',    line: 'From plain to out of control.',  list: ['french', 'fiery', 'veggie', 'texas', 'dynamite', 'animal'], hero: 'animal' },
    { title: 'Sips',    color: 'blue',   line: 'Mocktails up top, shakes below.',list: ['mojito', 'tota', 'straw', 'passion', 'peanut', 'choco', 'caramel', 'lotus'], hero: 'lotus' }
  ],

  range: [
    { tab: 'Burgers', color: 'blue',   list: ['juicy', 'oklahoma', 'nashville', 'mushroom', 'sunny', 'triple'] },
    { tab: 'Fries',   color: 'red',    list: ['animal', 'dynamite', 'french', 'fiery', 'texas', 'veggie'] },
    { tab: 'Dogs+sips', color: 'yellow', list: ['chicago', 'western', 'mojito', 'straw', 'choco', 'lotus'] }
  ],

  tray: { title: 'Load the pan.', line: 'Tap something. It falls. The needle shows the bill.', list: ['juicy', 'nashville', 'classic', 'french', 'animal', 'chicago', 'mojito', 'passion', 'lotus'] },

  posters: [
    { item: 'juicy',    top: 'JUICY',    bottom: 'LUCY',  color: 'blue',   floor: '#071f6e' },
    { item: 'animal',   top: 'ANIMAL',   bottom: 'FRIES', color: 'red',    floor: '#5c0d0d' },
    { item: 'chicklucy',top: 'CHICK',    bottom: 'LUCY',  color: 'yellow', floor: '#0a38b0' },
    { item: 'mushroom', top: 'MUSHROOM', bottom: 'BEEF',  color: 'sky',    floor: '#0a38b0' },
    { item: 'oklahoma', top: 'OKLA',     bottom: 'HOMA',  color: 'blue',   floor: '#b5221b' }
  ],

  // add  photo: 'images/bite-1.jpg'  (square) to use a photo of a person eating
  bites: [
    { title: 'Worth the mess.',    item: 'juicy',     color: 'blue' },
    { title: 'Mine. All mine.',    item: 'chicago',   color: 'red' },
    { title: 'Do not talk to me.', item: 'nashville', color: 'yellow' },
    { title: 'Just one more.',     item: 'oklahoma',  color: 'blue' },
    { title: 'Eyes on my fries.',  item: 'animal',    color: 'sky' },
    { title: 'Goodbye, diet.',     item: 'triple',    color: 'red' }
  ],

  footer: { line: ['Push it around.', 'Then come hungry.'], foods: ['juicy', 'cup', 'chicago', 'nashville', 'lotus', 'french', 'mushroom', 'cup', 'straw', 'classic', 'mojito', 'animal'] }
};
for (const c of BRAND.combos) c.price = c.items.reduce((s, i) => s + BRAND.items[i].price, 0);
