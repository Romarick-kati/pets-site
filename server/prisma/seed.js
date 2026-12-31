import '../src/env.js';
import argon2 from 'argon2';
import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();
const img = (id) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=1000&q=80`;

const categories = [
  ['Dogs', 'dogs', 'Puppies and adult dogs'], ['Cats', 'cats', 'Kittens and adult cats'],
  ['Small pets', 'small-pets', 'Rabbits, guinea pigs and more'], ['Birds', 'birds', 'Parrots, finches and more'],
];
const breeds = [
  ['Cavapoo', 'cavapoo', 'dogs'], ['Golden Retriever', 'golden-retriever', 'dogs'], ['French Bulldog', 'french-bulldog', 'dogs'],
  ['Labrador', 'labrador', 'dogs'], ['Cockapoo', 'cockapoo', 'dogs'], ['Border Collie', 'border-collie', 'dogs'],
  ['British Shorthair', 'british-shorthair', 'cats'], ['Maine Coon', 'maine-coon', 'cats'], ['Domestic Shorthair', 'domestic-shorthair', 'cats'],
  ['Holland Lop', 'holland-lop', 'small-pets'], ['Guinea Pig', 'guinea-pig', 'small-pets'], ['Cockatiel', 'cockatiel', 'birds'],
];
// [title, breedSlug, category, price, city, country, currency, age, gender, size, photo, description]
const listings = [
  ['Milo', 'cavapoo', 'dogs', 1450, 'London', 'GB', 'GBP', '10 weeks', 'Male', 'Small', 'photo-1517849845537-4d257902454a', 'Milo is a confident, curious pup who loves people. He has been raised around children and is used to household noise.'],
  ['Sunny', 'golden-retriever', 'dogs', 2200, 'Austin, TX', 'US', 'USD', '12 weeks', 'Female', 'Large', 'photo-1552053831-71594a27632d', 'Sunny is playful and gentle. She is starting lead training and settles quickly after a walk.'],
  ['Bruno', 'labrador', 'dogs', 1100, 'Dublin', 'IE', 'EUR', '9 weeks', 'Male', 'Large', 'photo-1587300003388-59208cc962cb', 'Bruno is energetic and food motivated, which makes training a joy.'],
  ['Luna', 'british-shorthair', 'cats', 900, 'Manchester', 'GB', 'GBP', '11 weeks', 'Female', 'Small', 'photo-1514888286974-6c03e2ca1dba', 'Luna is calm and quietly sociable. She suits a home where she can settle on a favourite chair.'],
  ['Oscar', 'maine-coon', 'cats', 1800, 'Sydney, NSW', 'AU', 'AUD', '13 weeks', 'Male', 'Large', 'photo-1533738363-b7f9aef128ce', 'Oscar is a gentle giant in the making with a lovely, chatty personality.'],
  ['Biscuit', 'holland-lop', 'small-pets', 95, 'Berlin', 'DE', 'EUR', '8 weeks', 'Male', 'Small', 'photo-1585110396000-c9ffd4e4b308', 'Biscuit is a friendly rabbit used to being handled daily.'],
  ['Pip', 'cockatiel', 'birds', 450, 'Dubai', 'AE', 'AED', '6 months', 'Male', 'Small', 'photo-1522926193341-e9ffd686c60f', 'Pip whistles to music and loves to be around people.'],
  ['Daisy', 'cockapoo', 'dogs', 1300, 'Leeds', 'GB', 'GBP', '11 weeks', 'Female', 'Medium', 'photo-1601979031925-424e53b6caaa', 'Daisy is bright and eager to please, with a soft, curly coat.'],
];
const faqs = [
  ['Buying', 'How does the enquiry process work?', 'Open any listing, send an enquiry and the seller replies directly. There is no obligation, and you can ask as many questions as you need.'],
  ['Buying', 'Can I visit before I decide?', 'Yes. We encourage every buyer to meet the animal and see where it was raised before committing.'],
  ['Buying', 'What should I ask a seller?', 'Ask about health checks, vaccinations, microchipping, the parents, socialisation and what support is offered after you take your new pet home.'],
  ['Account', 'Do I need an account to browse?', 'No. An account lets you save favourites and keep track of your enquiries in one place.'],
  ['Account', 'How do I save a listing?', 'Select the heart on any listing card. Saved listings appear in your account.'],
  ['Selling', 'Can I list my own animals?', 'Seller accounts are on our roadmap and will include identity checks and listing review.'],
];
const posts = [
  ['first-week-with-a-puppy', 'Your puppy’s first week at home', 'A simple routine for sleep, meals, toilet training and gentle introductions.'],
  ['choosing-the-right-breed', 'How to choose the right breed for your lifestyle', 'Energy, size, grooming and time at home: four things to weigh before you decide.'],
  ['cat-proofing-your-home', 'Cat-proofing your home in an afternoon', 'Small changes that keep curious kittens safe and your furniture intact.'],
  ['questions-for-a-seller', 'Ten questions to ask before you buy', 'A checklist to take with you when you visit a seller.'],
];

try {
  const cat = {};
  for (const [i, [name, slug, description]] of categories.entries())
    cat[slug] = await prisma.category.upsert({ where: { slug }, update: { name, description, sortOrder: i }, create: { name, slug, description, sortOrder: i } });

  const br = {};
  for (const [name, slug, c] of breeds)
    br[slug] = await prisma.breedOrType.upsert({ where: { slug }, update: {}, create: { categoryId: cat[c].id, name, slug, description: `${name} information shown for demonstration.` } });

  for (const [title, b, c, price, loc, country, currency, age, gender, size, photo, description] of listings) {
    const slug = `demo-${b}`;
    const data = { title, description, categoryId: cat[c].id, breedOrTypeId: br[b].id, status: 'PUBLISHED', isDemo: true, price, currency, country, locationPublic: loc, publishedAt: new Date(), attributes: { age, gender, size, vaccinated: 'Yes', microchipped: 'Yes' } };
    await prisma.listing.upsert({ where: { slug }, update: data, create: { ...data, slug, media: { create: { storageKey: img(photo), altText: `${title}, ${age}`, sortOrder: 0 } } } });
  }

  // French Bulldog puppies with the supplied photos. SAMPLE DATA: confirm every detail with the breeder.
  const day = 86400000, dateIn = (d) => new Date(Date.now() + d * day).toISOString().slice(0, 10);
  const seller = { sellerName: 'Tato’s Frenchies', sellerLocation: 'Florida, USA', sellerFacebook: 'https://www.facebook.com/share/19gwkg8UDR/', sellerAbout: 'French Bulldog breeder in Florida. See more puppies and updates on their Facebook page.', sellerEmail: (process.env.CONTACT_EMAIL || process.env.ADMIN_NOTIFY_EMAIL || process.env.ADMIN_EMAIL || '').toLowerCase() || undefined };
  const shared = { color: 'Blue merle', size: 'Small', freeDelivery: true, vaccinated: 'Yes', microchipped: 'Yes', includes: ['Vet check', 'Vaccinations', 'Microchip', 'Health records'], delivery: ['Free ground transport', 'Flight companion', 'In-person pickup'] };
  const pups = [
    { slug: 'taco-french-bulldog', title: 'Taco', price: 4300, description: 'Meet Taco, a male blue merle French Bulldog with tan point markings. He has a smooth coat and a calm, curious look. Expected adult weight is 24–28 pounds. Both parents are listed below, and he is microchipped. Ask the breeder for registration papers, health-test results and vet records before you reserve.',
      attributes: { ...seller, ...shared, age: '14 weeks', gender: 'Male', born: dateIn(-98), adultWeight: '24–28 lbs', goHome: dateIn(21), deposit: 449, parents: [{ name: 'Ingrid', role: 'Mom', weight: '23 lbs', health: 'DNA tested', registration: 'AKC registered' }, { name: 'Buddy', role: 'Dad', weight: '27 lbs', health: 'DNA tested', registration: 'AKC registered' }] },
      media: [['taco-1', 'Taco the blue merle French Bulldog walking in a mustard bow tie'], ['taco-2', 'Taco sitting on the path'], ['taco-3', 'Taco walking towards the camera']] },
    { slug: 'mochi-french-bulldog', title: 'Mochi', price: 3800, description: 'Meet Mochi, a blue merle French Bulldog with soft tan markings and big, curious eyes. Expected adult weight is 22–26 pounds. Ask the breeder about registration, health testing, vaccinations and the go-home date.',
      attributes: { ...seller, ...shared, age: '12 weeks', gender: 'Female', born: dateIn(-84), adultWeight: '22–26 lbs', goHome: dateIn(14) },
      media: [['mochi-1', 'Mochi the blue merle French Bulldog wearing a striped bow tie'], ['mochi-2', 'Mochi sitting among autumn leaves']] },
  ];
  await prisma.listing.updateMany({ where: { slug: 'demo-french-bulldog' }, data: { status: 'ARCHIVED' } });
  for (const p of pups) {
    const media = p.media.map(([k, alt], i) => ({ storageKey: `/pets/${k}.jpg`, altText: alt, sortOrder: i }));
    const data = { title: p.title, description: p.description, categoryId: cat.dogs.id, breedOrTypeId: br['french-bulldog'].id, status: 'PUBLISHED', isDemo: true, price: p.price, currency: 'USD', country: 'US', locationPublic: 'Florida', publishedAt: new Date(), attributes: p.attributes };
    await prisma.listing.upsert({ where: { slug: p.slug }, update: { ...data, media: { deleteMany: {}, create: media } }, create: { ...data, slug: p.slug, media: { create: media } } });
  }

  for (const [i, [category, question, answer]] of faqs.entries()) {
    const id = `00000000-0000-4000-8000-00000000000${i + 1}`;
    await prisma.faq.upsert({ where: { id }, update: { category, question, answer, sortOrder: i }, create: { id, category, question, answer, sortOrder: i } });
  }

  for (const [slug, title, excerpt] of posts)
    await prisma.blogPost.upsert({ where: { slug }, update: {}, create: { slug, title, excerpt, body: `${excerpt}\n\nThis is demonstration article text. Replace it from the admin area once your editorial content is ready.\n\nGood information, taken calmly, leads to good decisions. Start with the animal’s needs, then look at the home you can offer.`, status: 'PUBLISHED', publishedAt: new Date() } });

  // Contact email shown on the website (editable later in Admin > Settings). Never overwrites an existing value.
  const contact = process.env.CONTACT_EMAIL || process.env.ADMIN_NOTIFY_EMAIL || process.env.ADMIN_EMAIL;
  if (contact && !(await prisma.siteSetting.findUnique({ where: { key: 'site' } }))) await prisma.siteSetting.create({ data: { key: 'site', value: { email: contact.toLowerCase() } } });
  if (process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD) {
    const passwordHash = await argon2.hash(process.env.ADMIN_PASSWORD, { type: argon2.argon2id });
    await prisma.user.upsert({ where: { email: process.env.ADMIN_EMAIL.toLowerCase() }, update: { passwordHash, role: 'ADMIN', status: 'ACTIVE' }, create: { email: process.env.ADMIN_EMAIL.toLowerCase(), passwordHash, firstName: 'Site', lastName: 'Administrator', role: 'ADMIN' } });
    if (process.env.ADMIN_EXCLUSIVE === 'true') { const n = await prisma.user.updateMany({ where: { role: 'ADMIN', email: { not: process.env.ADMIN_EMAIL.toLowerCase() } }, data: { role: 'CUSTOMER' } }); if (n.count) console.log(`Moved ${n.count} other admin account(s) back to customer.`); }
  }
  console.log('Seed complete: categories, breeds, listings, FAQs and articles.');
} finally { await prisma.$disconnect(); }
