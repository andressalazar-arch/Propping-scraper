// scrapers/clive-emson.js
const axios = require('axios');
const cheerio = require('cheerio');

const BASE = 'https://www.cliveemson.co.uk';

async function scrape() {
  const results = [];
  try {
    // Clive Emson lists unsold lots after each auction
    const { data } = await axios.get(`${BASE}/properties/?status=unsold`, {
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; PropPing/1.0)' },
      timeout: 15000,
    });
    const $ = cheerio.load(data);

    $('.property-item, .lot-item, article.property').each((i, el) => {
      const $el = $(el);
      const address = $el.find('.property-address, .address, h2, h3').first().text().trim();
      const priceText = $el.find('.guide-price, .price, .lot-price').first().text().trim();
      const price = parseInt(priceText.replace(/[^0-9]/g, '')) || 0;
      const lotId = $el.attr('data-lot-id') || $el.find('[data-lot-id]').attr('data-lot-id') || `ce-${i}`;
      const link = $el.find('a').first().attr('href') || '';
      const region = extractRegion(address);

      if (address) {
        results.push({
          id: `clive-emson-${lotId}`,
          address,
          auctionHouse: 'Clive Emson',
          auctionHouseId: 'clive-emson',
          guidPrice: price,
          estimatedValue: Math.round(price * 1.3), // fallback estimate
          region,
          regionId: toRegionId(region),
          daysOnMarket: null,
          url: link.startsWith('http') ? link : `${BASE}${link}`,
          contact: { phone: '01622 608400', email: 'enquiries@cliveemson.co.uk' },
        });
      }
    });
  } catch (err) {
    console.error(`[Clive Emson] Scrape error: ${err.message}`);
  }
  return results;
}

function extractRegion(address) {
  const lower = address.toLowerCase();
  if (lower.includes('london') || /\b[se|sw|nw|ne|w|e|ec|wc]\d/.test(lower)) return 'London';
  if (lower.includes('kent') || lower.includes('maidstone') || lower.includes('ramsgate') || lower.includes('folkestone') || lower.includes('dover') || lower.includes('canterbury')) return 'Kent';
  if (lower.includes('sussex') || lower.includes('surrey') || lower.includes('hampshire') || lower.includes('brighton')) return 'South East';
  if (lower.includes('essex') || lower.includes('hertford') || lower.includes('cambridge')) return 'East of England';
  return 'South East'; // Clive Emson is primarily South East / Kent
}

function toRegionId(region) {
  return region.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z-]/g, '');
}

module.exports = { scrape };
