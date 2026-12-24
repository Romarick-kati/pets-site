import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import PageHero from '../components/PageHero';
import { Newsletter } from '../components/Layout';
import { brand } from '../lib/brand';

const pages = {
  about: {
    title: 'About us', icon: 'fa-heart',
    sub: 'We make finding a pet clearer, calmer and more honest.',
    image: 'https://images.unsplash.com/photo-1548199973-03cce0bbc87b?auto=format&fit=crop&w=1800&q=70',
    blocks: [
      ['Our mission', 'Choosing a pet should be an informed, joyful decision. We bring listings, breed information and direct conversations together in one place so you can take your time and ask what matters.'],
      ['What we believe', 'Animals are not products. The best outcomes happen when buyers and sellers are open with each other, when questions are welcomed and when everyone puts the animal’s needs first.'],
      ['How we work', 'Every listing is reviewed for complete information before it is published. Buyers contact sellers directly, and we provide the tools to keep that conversation clear and respectful.'],
    ],
    stats: [['fa-paw', 'Dogs, cats, small pets and birds'], ['fa-comments', 'Direct seller messaging'], ['fa-clipboard-check', 'Reviewed listings'], ['fa-lock', 'Secure accounts']],
  },
  'how-it-works': {
    title: 'How it works', icon: 'fa-route', sub: 'Simple steps from searching to welcoming your new companion home.',
    image: 'https://images.unsplash.com/photo-1517849845537-4d257902454a?auto=format&fit=crop&w=1800&q=70',
    steps: [
      ['Search and filter', 'Use the filters to browse by pet type, breed and price. Save the ones you like with the heart icon.'],
      ['Send an enquiry', 'Open a listing and send a message. Ask about health, temperament, parents and aftercare.'],
      ['Reserve online', 'Pay a small deposit by card or Bitcoin to hold your pet while you arrange a visit, or pay in full.'],
      ['Meet in person', 'Arrange a visit. See the animal with its mother, meet the seller and check where it was raised.'],
      ['Decide with confidence', 'Take your time. There is no obligation, and a good seller will welcome your questions.'],
    ],
  },
  standards: {
    title: 'Our standards', icon: 'fa-shield-heart', sub: 'What we expect from every listing on the platform.',
    image: 'https://images.unsplash.com/photo-1583511655857-d19b40a7a54e?auto=format&fit=crop&w=1800&q=70',
    list: [
      ['Complete information', 'Listings must include age, breed or type, location and a truthful description.'],
      ['Welfare first', 'Animals must be kept in clean, safe conditions and be old enough to leave their mother. Local rules apply too, such as Lucy’s Law in England, which limits who can sell puppies and kittens under six months.'],
      ['Health transparency', 'Sellers share vaccination, worming and microchip details. Many countries require dogs to be microchipped, so always ask for the paperwork.'],
      ['Respectful contact', 'All enquiries are answered directly, without pressure to commit.'],
      ['Review before publishing', 'New listings are reviewed by our team and can be removed if they fall short.'],
      ['Report a concern', 'Contact us at any time if something about a listing does not look right.'],
    ],
  },
  safety: {
    title: 'Buyer safety', icon: 'fa-user-shield', sub: 'How to avoid scams and buy with confidence, wherever you are.',
    image: 'https://images.unsplash.com/photo-1583511655857-d19b40a7a54e?auto=format&fit=crop&w=1800&q=70',
    list: [
      ['Always visit first', 'Meet the animal and see where it lives. Be wary of any seller who refuses a visit or video call.'],
      ['Beware of pressure', 'Genuine sellers let you take your time. Urgent deadlines and “other buyers waiting” are warning signs.'],
      ['Pay through the platform', 'Use our checkout for deposits. Never send money by gift card, wire transfer or to a personal account.'],
      ['Check the paperwork', 'Ask for vet records, vaccination and microchip details, and check they match the animal.'],
      ['Too good to be true', 'Prices far below the market, or stock photos, are common signs of fraud.'],
      ['Report anything odd', 'Contact us straight away if something does not feel right and we will review the listing.'],
    ],
  },
  'health-and-care': {
    title: 'Health and care', icon: 'fa-stethoscope', sub: 'General guidance for new pet owners. It is not a substitute for veterinary advice.',
    image: 'https://images.unsplash.com/photo-1450778869180-41d0601e046e?auto=format&fit=crop&w=1800&q=70',
    list: [
      ['Register with a vet', 'Book a first check within the first week and keep up to date with vaccinations. Animal charities such as the RSPCA, ASPCA and local equivalents publish free care guides.'],
      ['Feed a suitable diet', 'Choose food for your pet’s age and size, and change diets gradually.'],
      ['Exercise and enrichment', 'Daily activity and mental stimulation prevent boredom and behaviour problems.'],
      ['Microchip and insure', 'A registered microchip brings lost pets home, and is a legal requirement for dogs in many countries. Insurance helps with unexpected vet bills.'],
      ['Socialise early', 'Calm, positive introductions to people, animals and places build confident adults.'],
      ['Routine matters', 'Consistent feeding, sleep and play times help a new pet settle quickly.'],
    ],
  },
  privacy: { title: 'Privacy notice', icon: 'fa-user-shield', sub: 'How we handle your personal information.', legal: true,
    blocks: [['What we collect', 'Account details (name, email, hashed password), saved listings, the enquiries you send, and anonymous visit statistics (page viewed, device type, referring site) with no cookies or stored IP addresses.'], ['Advertising', 'If you click one of our adverts, we record which campaign you came from. With your consent, Meta may also receive your activity and, for enquiries and payments, a hashed (scrambled) email or phone number to measure results. We do not sell personal data.'], ['How we use it', 'To run your account, pass enquiries to sellers and keep the platform secure. We do not sell personal data.'], ['Your rights', `Under UK GDPR, EU GDPR and similar laws in your country you may ask to access, correct or delete your data at any time by contacting ${brand.email}.  You can also complain to your local data protection authority.`], ['Security', 'Passwords are hashed with Argon2id, sessions are server-side and cookies are HttpOnly.']] },
  terms: { title: 'Terms of use', icon: 'fa-file-contract', sub: 'The ground rules for using the platform.', legal: true,
    blocks: [['Using the platform', 'You must be 18 or over to create an account and agree to provide accurate information.'], ['Listings', 'Sellers are responsible for the accuracy of their listings. We may remove any listing that breaches our standards.'], ['Enquiries', 'Enquiries are agreements to talk, not to buy. Any sale is between you and the seller.'], ['Payments', 'Deposits and payments are taken by card or Bitcoin. Your statutory consumer rights in your country are not affected.'], ['Liability', 'We provide the platform as a service and are not a party to any transaction between users.']] },
  cookies: { title: 'Cookie policy', icon: 'fa-cookie-bite', sub: 'The small files that keep you signed in.', legal: true,
    blocks: [['Essential cookies', 'We use one session cookie to keep you signed in. It is strictly necessary, so it does not need consent under most cookie rules.'], ['Marketing cookies (only if you accept)', 'If the site runs Facebook adverts and you choose “Accept all”, Meta (Facebook) may set cookies such as _fbp and receive the pages you view and actions you take (for example sending an enquiry), to measure adverts and show relevant ones. Choose “Essential only” and none of this is loaded. You can change your choice any time from “Cookie settings” in the footer.'],
    ['Analytics', 'No analytics or advertising cookies are set. We count visits with a simple, cookie-free method that does not store your IP address or follow you across sites. Browsers that send “Do Not Track” are not counted.'], ['Managing cookies', 'You can clear cookies in your browser at any time. You will be signed out.']] },
};

export function SimplePage() {
  const slug = useLocation().pathname.split('/').filter(Boolean).pop() || 'about';
  const p = pages[slug] || pages.about;
  return (
    <>
      <PageHero title={p.title} sub={p.sub} image={p.image} />
      <section className="section tight">
        <div className={`container ${p.legal ? 'narrow' : ''}`}>
          {p.blocks && (
            <div className={p.legal ? 'legal' : 'about-grid'}>
              {p.blocks.map(([t, d], i) => <div className={p.legal ? '' : 'about-card reveal'} style={{ '--i': i }} key={t}><h2 className="h3">{t}</h2><p>{d}</p></div>)}
            </div>
          )}
          {p.stats && <div className="mini-stats">{p.stats.map(([ic, t]) => <div key={t} className="reveal"><i className={`fa-solid ${ic}`} /><span>{t}</span></div>)}</div>}
          {p.steps && <div className="timeline">{p.steps.map(([t, d], i) => <div className="tl-item reveal" key={t}><span className="tl-num">{i + 1}</span><div><h3>{t}</h3><p>{d}</p></div></div>)}</div>}
          {p.list && <div className="check-grid">{p.list.map(([t, d], i) => <div className="check-card reveal" style={{ '--i': i % 3 }} key={t}><span><i className="fa-solid fa-check" /></span><div><h3>{t}</h3><p>{d}</p></div></div>)}</div>}
          {p.legal && <p className="muted small">Last updated {new Date().getFullYear()}. This is a summary written for this project and should be reviewed by a solicitor before live use.</p>}
        </div>
      </section>
      {!p.legal && <section className="section tight"><div className="container"><div className="match-banner"><div><h2>Ready to start looking?</h2><p>Browse the latest pets or take the quiz to see what suits you.</p></div><Link className="btn btn-primary btn-lg" to="/pets">Find a pet <i className="fa-solid fa-arrow-right" /></Link></div></div></section>}
      <Newsletter />
    </>
  );
}

/* ---------- Match quiz ---------- */
const questions = [
  { k: 'home', q: 'Where will your pet live?', o: [['Apartment', 'fa-building'], ['House with a garden', 'fa-house'], ['Countryside', 'fa-tree']] },
  { k: 'time', q: 'How much time are you home each day?', o: [['Most of the day', 'fa-couch'], ['Part of the day', 'fa-clock'], ['Out most days', 'fa-briefcase']] },
  { k: 'active', q: 'How active is your household?', o: [['Very active', 'fa-person-running'], ['Moderately active', 'fa-person-walking'], ['Relaxed', 'fa-mug-hot']] },
  { k: 'exp', q: 'Have you owned a pet before?', o: [['Yes, many', 'fa-star'], ['A little', 'fa-star-half-stroke'], ['This is my first', 'fa-seedling']] },
];

function recommend(a) {
  if (a.home === 'Apartment' && a.time === 'Out most days') return { category: 'cats', label: 'Cats and small pets', why: 'Independent companions that are happy with a flexible schedule and a smaller space.' };
  if (a.active === 'Very active' && a.home !== 'Apartment') return { category: 'dogs', label: 'Active dogs', why: 'Breeds like retrievers and collies thrive with space, walks and play.' };
  if (a.exp === 'This is my first' && a.time === 'Out most days') return { category: 'small-pets', label: 'Small pets', why: 'Rabbits and guinea pigs are a gentle first step with manageable routines.' };
  if (a.active === 'Relaxed') return { category: 'cats', label: 'Calm cats', why: 'Relaxed, affectionate cats suit a quieter household.' };
  return { category: 'dogs', label: 'Friendly family dogs', why: 'Sociable, adaptable dogs suit a home with time to give.' };
}

export function Match() {
  const [step, setStep] = useState(0);
  const [ans, setAns] = useState({});
  const done = step >= questions.length;
  const cur = questions[step];
  const res = done && recommend(ans);
  const pick = (v) => { setAns({ ...ans, [cur.k]: v }); setStep(step + 1); };
  return (
    <>
      <PageHero title="Find your match" sub="Answer four quick questions and we will point you to the pets that suit your life." image="https://images.unsplash.com/photo-1601979031925-424e53b6caaa?auto=format&fit=crop&w=1800&q=70" />
      <section className="section tight"><div className="container narrow">
        <div className="quiz">
          {!done ? (
            <>
              <div className="progress" role="progressbar" aria-valuenow={step} aria-valuemax={questions.length}><span style={{ width: `${(step / questions.length) * 100}%` }} /></div>
              <small className="muted">Question {step + 1} of {questions.length}</small>
              <h2 key={step} className="rise">{cur.q}</h2>
              <div className="quiz-opts" key={`o${step}`}>
                {cur.o.map(([t, ic], i) => <button key={t} className="quiz-opt rise" style={{ '--d': `${i * 70}ms` }} onClick={() => pick(t)}><span><i className={`fa-solid ${ic}`} /></span>{t}</button>)}
              </div>
              {step > 0 && <button className="link-plain back" onClick={() => setStep(step - 1)}><i className="fa-solid fa-arrow-left" /> Back</button>}
            </>
          ) : (
            <div className="quiz-result rise">
              <span className="empty-icon"><i className="fa-solid fa-paw" /></span>
              <small className="muted">Your best match</small>
              <h2>{res.label}</h2>
              <p>{res.why}</p>
              <div className="row-actions"><Link className="btn btn-primary btn-lg" to={`/pets?category=${res.category}`}>See matching pets <i className="fa-solid fa-arrow-right" /></Link><button className="btn btn-outline btn-lg" onClick={() => { setStep(0); setAns({}); }}>Retake quiz</button></div>
            </div>
          )}
        </div>
      </div></section>
    </>
  );
}
