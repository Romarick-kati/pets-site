// Presentation fallback. Used only when the API / database cannot be reached,
// so every page still renders during a demo. Real data always wins.
const img = (id, w = 1000) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${w}&q=80`;

export const categories = [
  { id: 'c1', name: 'Dogs', slug: 'dogs', description: 'Puppies and adult dogs', icon: 'fa-dog' },
  { id: 'c2', name: 'Cats', slug: 'cats', description: 'Kittens and adult cats', icon: 'fa-cat' },
  { id: 'c3', name: 'Small pets', slug: 'small-pets', description: 'Rabbits, guinea pigs and more', icon: 'fa-otter' },
  { id: 'c4', name: 'Birds', slug: 'birds', description: 'Parrots, finches and more', icon: 'fa-dove' },
];

export const breeds = [
  ['Cavapoo', 'cavapoo', 0], ['Golden Retriever', 'golden-retriever', 0], ['French Bulldog', 'french-bulldog', 0],
  ['Labrador', 'labrador', 0], ['Cockapoo', 'cockapoo', 0], ['Border Collie', 'border-collie', 0],
  ['British Shorthair', 'british-shorthair', 1], ['Maine Coon', 'maine-coon', 1], ['Domestic Shorthair', 'domestic-shorthair', 1],
  ['Holland Lop', 'holland-lop', 2], ['Guinea Pig', 'guinea-pig', 2], ['Cockatiel', 'cockatiel', 3],
].map(([name, slug, c], i) => ({
  id: `b${i}`, name, slug, category: categories[c],
  description: `${name} information shown for demonstration.`,
}));

const L = (i, title, slug, c, b, price, loc, age, gender, size, photo, text) => ({
  id: `l${i}`, title, slug: `demo-${slug}`, isDemo: true, price, currency: 'GBP', locationPublic: loc,
  category: categories[c], breedOrType: breeds.find((x) => x.slug === slug) || breeds[b],
  attributes: { age, gender, size, vaccinated: 'Yes', microchipped: 'Yes' },
  description: text, media: [{ storageKey: img(photo), altText: `${title}, ${age}` }],
  createdAt: new Date(Date.now() - i * 86400000).toISOString(),
});

export const listings = [
  L(1, 'Milo', 'cavapoo', 0, 0, '1450', 'London', '10 weeks', 'Male', 'Small', 'photo-1517849845537-4d257902454a', 'Milo is a confident, curious pup who loves people. He has been raised around children and is already used to household noise.'),
  L(2, 'Sunny', 'golden-retriever', 0, 1, '1200', 'Manchester', '12 weeks', 'Female', 'Large', 'photo-1552053831-71594a27632d', 'Sunny is playful and gentle. She is just starting lead training and settles quickly after a walk.'),
  L(3, 'Coco', 'french-bulldog', 0, 2, '2100', 'Bristol', '14 weeks', 'Female', 'Small', 'photo-1583337130417-3346a1be7dee', 'Coco is affectionate and relaxed, and happy with short walks and long cuddles.'),
  L(4, 'Bruno', 'labrador', 0, 3, '1050', 'Leeds', '9 weeks', 'Male', 'Large', 'photo-1587300003388-59208cc962cb', 'Bruno is energetic and food motivated, which makes training a joy.'),
  L(5, 'Luna', 'british-shorthair', 1, 6, '900', 'London', '11 weeks', 'Female', 'Small', 'photo-1514888286974-6c03e2ca1dba', 'Luna is calm and quietly sociable. She suits a home where she can settle on a favourite chair.'),
  L(6, 'Oscar', 'maine-coon', 1, 7, '1300', 'Brighton', '13 weeks', 'Male', 'Large', 'photo-1533738363-b7f9aef128ce', 'Oscar is a gentle giant in the making with a lovely, chatty personality.'),
  L(7, 'Biscuit', 'holland-lop', 2, 9, '85', 'Cambridge', '8 weeks', 'Male', 'Small', 'photo-1585110396000-c9ffd4e4b308', 'Biscuit is a friendly rabbit used to being handled daily.'),
  L(8, 'Pip', 'cockatiel', 3, 11, '120', 'Oxford', '6 months', 'Male', 'Small', 'photo-1522926193341-e9ffd686c60f', 'Pip whistles to music and loves to be around people.'),
  L(9, 'Daisy', 'cockapoo', 0, 4, '1300', 'London', '11 weeks', 'Female', 'Medium', 'photo-1601979031925-424e53b6caaa', 'Daisy is bright and eager to please, with a soft, curly coat.'),
];

const geo = { Milo: ['GB', 'GBP', 'London', 1450], Sunny: ['US', 'USD', 'Austin, TX', 2200], Coco: ['CA', 'CAD', 'Toronto, ON', 2400], Bruno: ['IE', 'EUR', 'Dublin', 1100], Luna: ['GB', 'GBP', 'Manchester', 900], Oscar: ['AU', 'AUD', 'Sydney, NSW', 1800], Biscuit: ['DE', 'EUR', 'Berlin', 95], Pip: ['AE', 'AED', 'Dubai', 450], Daisy: ['GB', 'GBP', 'Leeds', 1300] };
listings.forEach((l) => { const [country, currency, city, price] = geo[l.title]; Object.assign(l, { country, currency, locationPublic: city, price: String(price) }); });

// --- French Bulldog puppies with the supplied photos (sample data: confirm every detail with the breeder) ---
const dayMs = 86400000;
const dateIn = (d) => new Date(Date.now() + d * dayMs).toISOString().slice(0, 10);
const FB = 'https://www.facebook.com/share/19gwkg8UDR/';
const seller = { sellerName: 'Tato’s Frenchies', sellerLocation: 'Florida, USA', sellerFacebook: FB, sellerAbout: 'French Bulldog breeder in Florida. See more puppies and updates on their Facebook page.', sellerEmail: 'tatosfrenchiesfloridabestfrenc@gmail.com' };
const frenchie = breeds.find((b) => b.slug === 'french-bulldog');
const pup = (i, o) => ({ id: `l${i}`, isDemo: true, currency: 'USD', country: 'US', locationPublic: 'Florida', category: categories[0], breedOrType: frenchie, createdAt: new Date(Date.now() - i * 3600000).toISOString(), ...o });
listings.splice(listings.findIndex((l) => l.title === 'Coco'), 1);
listings.unshift(
  pup(101, { title: 'Taco', slug: 'taco-french-bulldog', price: '4300', description: 'Meet Taco, a male blue merle French Bulldog with tan point markings. He has a smooth coat and a calm, curious look. Expected adult weight is 24–28 pounds. Both parents are listed below, and he is microchipped. Ask the breeder for registration papers, health-test results and vet records before you reserve.',
    attributes: { ...seller, age: '14 weeks', gender: 'Male', color: 'Blue merle', size: 'Small', born: dateIn(-98), adultWeight: '24–28 lbs', goHome: dateIn(21), freeDelivery: true, deposit: 449, vaccinated: 'Yes', microchipped: 'Yes', includes: ['Vet check', 'Vaccinations', 'Microchip', 'Health records'],
      parents: [{ name: 'Ingrid', role: 'Mom', weight: '23 lbs', health: 'DNA tested', registration: 'AKC registered' }, { name: 'Buddy', role: 'Dad', weight: '27 lbs', health: 'DNA tested', registration: 'AKC registered' }], delivery: ['Free ground transport', 'Flight companion', 'In-person pickup'] },
    media: [['taco-1', 'Taco the blue merle French Bulldog walking in a mustard bow tie'], ['taco-2', 'Taco sitting on the path'], ['taco-3', 'Taco walking towards the camera']].map(([k, a]) => ({ storageKey: `/pets/${k}.jpg`, altText: a })) }),
  pup(100, { title: 'Mochi', slug: 'mochi-french-bulldog', price: '3800', description: 'Meet Mochi, a blue merle French Bulldog with soft tan markings and big, curious eyes. Expected adult weight is 22–26 pounds. Ask the breeder about registration, health testing, vaccinations and the go-home date.',
    attributes: { ...seller, age: '12 weeks', gender: 'Female', color: 'Blue merle', size: 'Small', born: dateIn(-84), adultWeight: '22–26 lbs', goHome: dateIn(14), freeDelivery: true, vaccinated: 'Yes', microchipped: 'Yes', includes: ['Vet check', 'Vaccinations', 'Microchip', 'Health records'], delivery: ['Free ground transport', 'Flight companion', 'In-person pickup'] },
    media: [['mochi-1', 'Mochi the blue merle French Bulldog wearing a striped bow tie'], ['mochi-2', 'Mochi sitting among autumn leaves']].map(([k, a]) => ({ storageKey: `/pets/${k}.jpg`, altText: a })) }),
);

export const faqs = [
  ['Buying', 'How does the enquiry process work?', 'Open any listing, send an enquiry and the seller replies directly. There is no obligation, and you can ask as many questions as you need.'],
  ['Buying', 'Can I visit before I decide?', 'Yes. We encourage every buyer to meet the animal and see where it was raised before committing.'],
  ['Buying', 'What should I ask a seller?', 'Ask about health checks, vaccinations, microchipping, the parents, socialisation and what support is offered after you take your new pet home.'],
  ['Account', 'Do I need an account to browse?', 'No. An account lets you save favourites and keep track of your enquiries in one place.'],
  ['Account', 'How do I save a listing?', 'Select the heart on any listing card. Saved listings appear in your account.'],
  ['Selling', 'Can I list my own animals?', 'Seller accounts are on our roadmap and will include identity checks and listing review.'],
].map(([category, question, answer], i) => ({ id: `f${i}`, category, question, answer }));

export const posts = [
  ['first-week-with-a-puppy', 'Your puppy’s first week at home', 'A simple routine for sleep, meals, toilet training and gentle introductions.', 'photo-1450778869180-41d0601e046e'],
  ['choosing-the-right-breed', 'How to choose the right breed for your lifestyle', 'Energy, size, grooming and time at home: four things to weigh before you decide.', 'photo-1477884213360-7e9d7dcc1e48'],
  ['cat-proofing-your-home', 'Cat-proofing your home in an afternoon', 'Small changes that keep curious kittens safe and your furniture intact.', 'photo-1573865526739-10659fec78a5'],
  ['questions-for-a-seller', 'Ten questions to ask before you buy', 'A checklist to take with you when you visit a seller.', 'photo-1583511655857-d19b40a7a54e'],
].map(([slug, title, excerpt, p], i) => ({
  id: `p${i}`, slug, title, excerpt, image: img(p, 900), publishedAt: new Date(Date.now() - i * 6 * 86400000).toISOString(),
  body: `${excerpt}\n\nThis is demonstration article text. Replace it from the admin area once your editorial content is ready.\n\nGood information, taken calmly, leads to good decisions. Start with the animal’s needs, then look at the home you can offer.`,
}));

export const sampleReviews = [
  ['Charlotte H.', 'London, UK', 5, 'Everything was clearly explained and the seller answered every question. Our puppy is settling in beautifully.'],
  ['James T.', 'Toronto, Canada', 5, 'Easy to use and felt trustworthy from the first enquiry to collection day.'],
  ['Priya S.', 'Dubai, UAE', 4, 'Great listings with proper detail. Saving favourites made it easy to compare.'],
  ['Oliver W.', 'Sydney, Australia', 5, 'Paying the deposit online gave us real peace of mind while we arranged the visit.'],
  ['Emma R.', 'Dublin, Ireland', 5, 'Calm, honest and no pressure. Exactly what we were hoping for.'],
  ['Tom B.', 'Austin, USA', 5, 'Our kitten came home last week. Lovely experience throughout.'],
].map(([name, city, rating, comment], i) => ({ id: `r${i}`, name, city, rating, comment, createdAt: new Date(Date.now() - i * 5 * 86400000).toISOString() }));

export function fallback(path) {
  const url = new URL(path, 'http://x');
  const p = url.pathname, q = url.searchParams;
  if (p === '/reviews/summary') return { data: { average: 4.8, count: 128, sample: true, recent: sampleReviews } };
  if (p.endsWith('/reviews')) return { data: { average: 4.9, count: sampleReviews.length, sample: true, reviews: sampleReviews.slice(0, 3) } };
  if (p === '/categories') return { data: categories };
  if (p === '/breeds-or-types') return { data: breeds };
  if (p === '/faqs') return { data: faqs };
  if (p === '/blog') return { data: posts };
  if (p.startsWith('/blog/')) { const x = posts.find((y) => y.slug === p.slice(6)); return x ? { data: x } : null; }
  if (p.startsWith('/listings/')) { const x = listings.find((y) => y.slug === p.slice(10)); return x ? { data: x } : null; }
  if (p === '/listings') {
    let rows = [...listings];
    const cat = q.get('category'), type = q.get('type'), text = (q.get('q') || '').toLowerCase(), sort = q.get('sort');
    const ctry = q.get('country');
    if (ctry && ctry !== 'all') rows = rows.filter((x) => x.country === ctry);
    const place = (q.get('location') || '').toLowerCase();
    if (place) rows = rows.filter((x) => (x.locationPublic || '').toLowerCase().includes(place));
    if (cat) rows = rows.filter((x) => x.category.slug === cat);
    if (type) rows = rows.filter((x) => x.breedOrType?.slug === type);
    const sellerQ = q.get('seller'); if (sellerQ) rows = rows.filter((x) => x.attributes?.sellerName === sellerQ);
    if (text) rows = rows.filter((x) => `${x.title} ${x.description} ${x.breedOrType?.name}`.toLowerCase().includes(text));
    if (sort === 'price-low') rows.sort((a, b) => a.price - b.price);
    if (sort === 'price-high') rows.sort((a, b) => b.price - a.price);
    if (sort === 'oldest') rows.reverse();
    const limit = Number(q.get('limit')) || 12, page = Number(q.get('page')) || 1;
    return { data: rows.slice((page - 1) * limit, page * limit), pagination: { page, limit, total: rows.length, pages: Math.max(1, Math.ceil(rows.length / limit)) } };
  }
  return null;
}
