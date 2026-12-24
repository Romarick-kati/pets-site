// One place to rename the brand and change contact details.
export const brand = {
  name: 'Pawvilla',
  short: 'PV',
  tagline: 'Find your kind of wonderful',
  email: import.meta.env.VITE_CONTACT_EMAIL || 'tatosfrenchiesfloridabestfrenc@gmail.com',
  phone: '+44 20 7946 0142',
  address: 'London, United Kingdom',
  hours: 'Daily, 8am – midnight',
  whatsapp: (import.meta.env.VITE_WHATSAPP_NUMBER || '').replace(/\D/g, ''),
  facebook: import.meta.env.VITE_FACEBOOK_URL || 'https://www.facebook.com/share/19gwkg8UDR/',
  instagram: import.meta.env.VITE_INSTAGRAM_URL || '',
  youtube: import.meta.env.VITE_YOUTUBE_URL || '',
  x: import.meta.env.VITE_X_URL || '',
};

// WhatsApp click-to-chat. With no number set, WhatsApp opens its contact picker with the message filled in,
// so the link never points at a stranger.
export const whatsappLink = (text = '', number) => `https://wa.me/${(number || brand.whatsapp || '').replace(/\D/g, '')}?text=${encodeURIComponent(text)}`;
