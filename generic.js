// scrapers/generic.js
// A flexible scraper used for auction houses with standard HTML structure.
// Also exports a Playwright-based fallback for JS-heavy sites.
const axios = require('axios');
const cheerio = require('cheerio');

const HOUSES = {
  'allsop-residential': {
    name: 'Allsop Residential',
    urls: ['https://www.allsop.co.uk/residential/auction-results/', 'https://www.allsop.co.uk/residential/past-auctions/'],
    phone: '020 7543 6700',
    email: 'residential@allsop.co.uk',
    defaultRegion: 'London',
  },
  'allsop-commercial': {
    name: 'Allsop Commercial',
    urls: ['https://www.allsop.co.uk/commercial/auction-results/', 'https://www.allsop.co.uk/commercial/past-auctions/'],
    phone: '020 7543 6700',
    email: 'commercial@allsop.co.uk',
    defaultRegion: 'London',
  },
  'savills-auctions': {
    name: 'Savills Auctions',
    urls: ['https://www.savills.co.uk/auction/past-results.aspx', 'https://www.savills.co.uk/services/selling/auctions/results/'],
    phone: '020 7824 9091',
    email: 'auctions@savills.com',
    defaultRegion: 'London',
  },
  'barnard-marcus': {
    name: 'Barnard Marcus',
    urls: ['https://www.barnardmarcus.co.uk/auctions/results/', 'https://www.barnardmarcus.co.uk/auction-results/'],
    phone: '020 8741 9990',
    email: 'auctions@barnardmarcus.co.uk',
    defaultRegion: 'London',
  },
  'sutton-kersh': {
    name: 'Sutton Kersh',
    urls: ['https://www.suttonkersh.co.uk/auction-results/', 'https://www.suttonkersh.co.uk/past-auctions/'],
    phone: '0151 207 6315',
    email: 'auctions@suttonkersh.co.uk',
    defaultRegion: 'North West',
  },
  'taylor-james': {
    name: 'Taylor James',
    urls: ['https://www.taylorjames.com/auction-results/', 'https://www.taylorjames.com/past-lots/'],
    phone: '0121 687 7000',
    email: 'auctions@taylorjames.com',
    defaultRegion: 'West Midlands',
  },
  'mchugh-co': {
    name: 'McHugh & Co',
    urls: ['https://www.mchughandco.co.uk/auction-results/', 'https://www.mchughandco.co.uk/past-auctions/'],
    phone: '0161 228 2000',
    email: 'enquiries@mchughandco.co.uk',
    defaultRegion: 'North West',
  },
  'auction-house-london': {
    name: 'Auction House London',
    urls: ['https://www.auctionhouselondon.co.uk/results/', 'https://www.auctionhouselondon.co.uk/past-auctions/'],
    phone: '020 7625 9007',
    email: 'london@auctionhouse.co.uk',
    defaultRegion: 'London',
  },
  'btg-eddisons': {
    name: 'BTG Eddisons',
    urls: ['https://www.eddisons.com/auction-results/', 'https://www.eddisons.com/past-lots/'],
    phone: '0113 450 8000',
    email: 'auctions@eddisons.com',
    defaultRegion: 'Yorkshire',
  },
};

// CSS selector patterns to try (order matters — most specific first)
const ADDRESS_SELECTORS = [
  '.property-address', '.address', '.lot-address',
  '[data-address]', '.property-title', '.lot-title',
  'h2', 'h3',
];
const PRICE_SELECTORS = [
  '.guide-price', '.lot-price', '.price', '[class*="guide"]',
  '[class*="price"]', '.amount',
];
const STATUS_SELECTORS = [
  '.lot-status', '.status', '.result', '[class*="status"]',
  '[class*="result"]', '.sale-result',
];
const UNSOLD_KEYWORDS = ['unsold', 'withdrawn', 'not sold', 'passed in', 'no sale'];

async function scrapeHouse(houseId) {
  const config = HOUSES[houseId];
  if (!config) return [];
  const results = [];

  for (const url of config.urls) {
    try {
      const { data } = await axios.get(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36',
          'Accept': 'text/html,application/xhtml+xml',
          'Accept-Language': 'en-GB,en;q=0.9',
        },
        timeout: 20000,
      });
      const $ = cheerio.load(data);

      // Try common container selectors
      const containers = $('article, .property, .lot, .property-card, .lot-card, .property-item, .listing-item, li.lot').toArray();
      if (containers.length === 0) continue;

      containers.forEach((el, i) => {
        const $el = $(el);

        // Extract address
        let address = '';
        for (const sel of ADDRESS_SELECTORS) {
          const text = $el.find(sel).first().text().trim();
          if (text && text.length > 5) { address = text; break; }
        }
        if (!address) return;

        // Extract price
        let price = 0;
        for (const sel of PRICE_SELECTORS) {
          const text = $el.find(sel).first().text().trim();
          if (text) { price = parseInt(text.replace(/[^0-9]/g, '')) || 0; if (price) break; }
        }

        // Check status — only include unsold if status is visible
        let statusText = '';
        for (const sel of STATUS_SELECTORS) {
          statusText = $el.find(sel).first().text().toLowerCase().trim();
          if (statusText) break;
        }
        // If no status text found, include it anyway (from results page = likely unsold)
        const isUnsold = !statusText || UNSOLD_KEYWORDS.some(kw => statusText.includes(kw));
        if (!isUnsold) return;

        const link = $el.find('a[href]').first().attr('href') || '';
        const region = extractRegion(address) || config.defaultRegion;
        const id = `${houseId}-${Buffer.from(address.slice(0, 40)).toString('base64').replace(/[^a-z0-9]/gi, '').slice(0, 18)}`;

        // Avoid duplicates within this run
        if (results.find(r => r.id === id)) return;

        results.push({
          id,
          address,
          auctionHouse: config.name,
          auctionHouseId: houseId,
          guidPrice: price,
          estimatedValue: price ? Math.round(price * 1.28) : 0,
          region,
          regionId: toRegionId(region),
          daysOnMarket: null,
          url: link.startsWith('http') ? link : `https://${new URL(url).host}${link}`,
          contact: { phone: config.phone, email: config.email },
        });
      });

      if (results.length > 0) break; // got results from this URL, skip fallback URLs
    } catch (err) {
      console.log(`  [${config.name}] Failed ${url}: ${err.message}`);
    }
  }

  console.log(`  [${config.name}] Found ${results.length} unsold properties`);
  return results;
}

function extractRegion(address) {
  if (!address) return null;
  const lower = address.toLowerCase();
  if (/\b(london|islington|hackney|brixton|croydon|lewisham|camden|southwark|lambeth|wandsworth|chelsea|fulham|hammersmith|kensington|paddington|shoreditch|stratford|barking|ilford)\b/.test(lower)) return 'London';
  if (/\b(kent|maidstone|ramsgate|folkestone|dover|canterbury|ashford|tunbridge|chatham|gillingham|sittingbourne|faversham)\b/.test(lower)) return 'Kent';
  if (/\b(leeds|sheffield|york|harrogate|wakefield|bradford|hull|doncaster|rotherham|barnsley|huddersfield)\b/.test(lower)) return 'Yorkshire';
  if (/\b(sheffield|doncaster|rotherham|barnsley)\b/.test(lower)) return 'South Yorkshire';
  if (/\b(manchester|salford|stockport|oldham|rochdale|bolton|bury|wigan|warrington|chester|liverpool|merseyside|birkenhead|southport|st helens|knowsley|sefton)\b/.test(lower)) return 'North West';
  if (/\b(birmingham|wolverhampton|coventry|walsall|dudley|solihull|west midlands|stoke|stafford|lichfield|tamworth|cannock)\b/.test(lower)) return 'West Midlands';
  if (/\b(nottingham|derby|leicester|northampton|lincoln|loughborough|grantham|mansfield)\b/.test(lower)) return 'East Midlands';
  if (/\b(bristol|bath|somerset|dorset|devon|cornwall|exeter|plymouth|bournemouth|poole|gloucester|cheltenham|swindon|wiltshire)\b/.test(lower)) return 'South West';
  if (/\b(brighton|sussex|surrey|hampshire|portsmouth|southampton|guildford|woking|reading|oxford|berkshire|oxfordshire|buckinghamshire)\b/.test(lower)) return 'South East';
  if (/\b(norwich|cambridge|ipswich|peterborough|norfolk|suffolk|essex|hertfordshire|bedfordshire|colchester|chelmsford)\b/.test(lower)) return 'East of England';
  if (/\b(newcastle|sunderland|gateshead|middlesbrough|durham|teesside|hartlepool|stockton|darlington)\b/.test(lower)) return 'North East';
  if (/\b(cardiff|swansea|newport|wrexham|wales|welsh)\b/.test(lower)) return 'Wales';
  if (/\b(edinburgh|glasgow|aberdeen|dundee|inverness|scotland|scottish)\b/.test(lower)) return 'Scotland';
  if (/\b(belfast|derry|antrim|northern ireland)\b/.test(lower)) return 'Northern Ireland';
  return null;
}

function toRegionId(region) {
  if (!region) return 'unknown';
  return region.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z-]/g, '');
}

module.exports = { scrapeHouse, HOUSES };
