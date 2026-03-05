// scrapers/bond-wolfe.js
const axios = require('axios');
const cheerio = require('cheerio');

const BASE = 'https://www.bondwolfe.com';

async function scrape() {
  const results = [];
  try {
    const urls = [
      `${BASE}/auction-results/`,
      `${BASE}/past-auctions/`,
    ];

    for (const url of urls) {
      try {
        const { data } = await axios.get(url, {
          headers: { 'User-Agent': 'Mozilla/5.0 (compatible; PropPing/1.0)' },
          timeout: 15000,
        });
        const $ = cheerio.load(data);

        $('article, .property, .lot, .property-card').each((i, el) => {
          const $el = $(el);
          const address = $el.find('.address, h2, h3, .property-title').first().text().trim();
          if (!address || address.length < 5) return;

          const priceText = $el.find('.price, .guide-price, [class*="price"]').first().text();
          const price = parseInt(priceText.replace(/[^0-9]/g, '')) || 0;
          const resultText = $el.find('.result, .status, [class*="result"]').first().text().toLowerCase();

          if (resultText && !resultText.includes('unsold') && !resultText.includes('withdrawn') && !resultText.includes('not sold')) return;

          const link = $el.find('a').first().attr('href') || '';
          const region = extractRegion(address);
          const id = `bw-${Buffer.from(address).toString('base64').slice(0, 16)}`;

          results.push({
            id,
            address,
            auctionHouse: 'Bond Wolfe',
            auctionHouseId: 'bond-wolfe',
            guidPrice: price,
            estimatedValue: Math.round(price * 1.3),
            region,
            regionId: toRegionId(region),
            daysOnMarket: null,
            url: link.startsWith('http') ? link : `${BASE}${link}`,
            contact: { phone: '0121 312 1212', email: 'enquiries@bondwolfe.com' },
          });
        });
      } catch (e) { /* try next */ }
    }
  } catch (err) {
    console.error(`[Bond Wolfe] Scrape error: ${err.message}`);
  }
  return results;
}

function extractRegion(address) {
  const lower = address.toLowerCase();
  if (lower.includes('birmingham') || lower.includes('wolverhampton') || lower.includes('walsall') || lower.includes('dudley') || lower.includes('solihull')) return 'West Midlands';
  if (lower.includes('nottingham') || lower.includes('derby') || lower.includes('leicester')) return 'East Midlands';
  if (lower.includes('stoke') || lower.includes('stafford') || lower.includes('shrewsbury')) return 'West Midlands';
  return 'West Midlands';
}

function toRegionId(region) {
  return region.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z-]/g, '');
}

module.exports = { scrape };
