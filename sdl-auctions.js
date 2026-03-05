// scrapers/sdl-auctions.js
const axios = require('axios');
const cheerio = require('cheerio');

const BASE = 'https://www.sdlauctions.co.uk';

async function scrape() {
  const results = [];
  try {
    const pages = [
      `${BASE}/property-auctions/results/`,
      `${BASE}/property-auctions/unsold/`,
    ];

    for (const url of pages) {
      try {
        const { data } = await axios.get(url, {
          headers: { 'User-Agent': 'Mozilla/5.0 (compatible; PropPing/1.0)' },
          timeout: 15000,
        });
        const $ = cheerio.load(data);

        $('.property-card, .lot-card, .property-listing, article').each((i, el) => {
          const $el = $(el);
          const address = $el.find('.address, .property-address, h2, h3, .title').first().text().trim();
          if (!address || address.length < 5) return;

          const priceText = $el.find('.guide-price, .price, .lot-price, [class*="price"]').first().text().trim();
          const price = parseInt(priceText.replace(/[^0-9]/g, '')) || 0;
          const status = $el.find('.status, .lot-status, [class*="status"]').first().text().trim().toLowerCase();

          // Only include unsold / withdrawn lots
          if (status && !status.includes('unsold') && !status.includes('withdrawn') && !status.includes('passed')) return;

          const link = $el.find('a').first().attr('href') || '';
          const region = extractRegion(address);
          const id = `sdl-${Buffer.from(address).toString('base64').slice(0, 16)}`;

          results.push({
            id,
            address,
            auctionHouse: 'SDL Auctions',
            auctionHouseId: 'sdl-auctions',
            guidPrice: price,
            estimatedValue: Math.round(price * 1.3),
            region,
            regionId: toRegionId(region),
            daysOnMarket: null,
            url: link.startsWith('http') ? link : `${BASE}${link}`,
            contact: { phone: '0800 046 5454', email: 'info@sdlauctions.co.uk' },
          });
        });
      } catch (e) {
        // try next URL
      }
    }
  } catch (err) {
    console.error(`[SDL Auctions] Scrape error: ${err.message}`);
  }
  return results;
}

function extractRegion(address) {
  const lower = address.toLowerCase();
  if (lower.includes('nottingham') || lower.includes('derby') || lower.includes('leicester') || lower.includes('northampton')) return 'East Midlands';
  if (lower.includes('birmingham') || lower.includes('wolverhampton') || lower.includes('coventry') || lower.includes('walsall')) return 'West Midlands';
  if (lower.includes('manchester') || lower.includes('liverpool') || lower.includes('salford') || lower.includes('warrington')) return 'North West';
  if (lower.includes('leeds') || lower.includes('sheffield') || lower.includes('bradford') || lower.includes('york')) return 'Yorkshire';
  if (lower.includes('london')) return 'London';
  return 'East Midlands'; // SDL primary region
}

function toRegionId(region) {
  return region.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z-]/g, '');
}

module.exports = { scrape };
