// Markets the platform supports. Add a row to add a country.
export const countries = [
  { code: 'GB', name: 'United Kingdom', currency: 'GBP', postcode: 'Postcode', example: 'SW1A 1AA', phone: '07700 900123', re: /^[A-Za-z]{1,2}\d[A-Za-z\d]?\s*\d[A-Za-z]{2}$/ },
  { code: 'IE', name: 'Ireland', currency: 'EUR', postcode: 'Eircode', example: 'D02 X285', phone: '085 123 4567', re: /^[A-Za-z]\d{2}\s?[A-Za-z\d]{4}$/ },
  { code: 'US', name: 'United States', currency: 'USD', postcode: 'ZIP code', example: '90210', phone: '(555) 123-4567', re: /^\d{5}(-\d{4})?$/ },
  { code: 'CA', name: 'Canada', currency: 'CAD', postcode: 'Postal code', example: 'M5V 2T6', phone: '(416) 555-0123', re: /^[A-Za-z]\d[A-Za-z]\s?\d[A-Za-z]\d$/ },
  { code: 'AU', name: 'Australia', currency: 'AUD', postcode: 'Postcode', example: '2000', phone: '0412 345 678', re: /^\d{4}$/ },
  { code: 'DE', name: 'Germany', currency: 'EUR', postcode: 'Postleitzahl', example: '10115', phone: '0151 2345 6789', re: /^\d{5}$/ },
  { code: 'AE', name: 'United Arab Emirates', currency: 'AED', postcode: 'PO box or area code', example: '00000', phone: '050 123 4567', re: /^[\w\s-]{1,10}$/ },
  { code: 'ZA', name: 'South Africa', currency: 'ZAR', postcode: 'Postal code', example: '2196', phone: '082 123 4567', re: /^\d{4}$/ },
];
export const byCode = (c) => countries.find((x) => x.code === c) || countries[0];

// Short, general reminders. Rules differ by region and change, so these point buyers to local checks.
export const legalNotice = {
  GB: 'Lucy’s Law (England): puppies and kittens under six months must be bought directly from the breeder or a rescue. See the young animal with its mother. Dogs must be microchipped and registered by eight weeks old.',
  IE: 'In Ireland, dogs must be microchipped and licensed, and breeders of six or more breeding bitches must be registered with their local authority. Always see the puppy with its mother.',
  US: 'Many US states have “puppy lemon laws” and health-certificate rules for pet sales. Check your state and local requirements and ask for the vet records before you pay.',
  CA: 'Rules for breeders and pet sales vary by province. Check local requirements and ask for vet and vaccination records before you pay.',
  AU: 'Microchipping and breeder registration rules vary by state and territory. Check your local requirements and ask for the paperwork before you pay.',
  DE: 'Check local rules on dog registration and tax, and ask for the EU pet passport and vet records before you pay.',
  AE: 'Check local rules on pet ownership, registration and import or export permits before you buy.',
  ZA: 'Check local rules on pet ownership and breeder registration, and ask for vet records before you pay.',
};
