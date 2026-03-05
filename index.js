// index.js — PropPing main entry point
require('dotenv').config();
const cron = require('node-cron');
const { scrape: scrapeCliveEmson } = require('./scrapers/clive-emson');
const { scrape: scrapeSDL } = require('./scrapers/sdl-auctions');
const { scrape: scrapeBondWolfe } = require('./scrapers/bond-wolfe');
const { scrapeHouse, HOUSES } = require('./scrapers/generic');
const { isNewProperty, upsertProperty, markAlerted, getUnalertedProperties, logScan, getRecentScans } = require('./utils/db');
const { sendAlert, sendTestEmail } = require('./utils/mailer');

const WATCH_REGIONS = process.env.WATCH_REGIONS
  ? process.env.WATCH_REGIONS.split(',').map(r => r.trim().toLowerCase())
  : []; // empty = watch all

const MIN_DISCOUNT = parseInt(process.env.MIN_DISCOUNT_ALERT || '15');
const CRON = process.env.CRON_SCHEDULE || '0 */4 * * *';

// ─── Main scan function ─────────────────────────────────────────────────────
async function runScan() {
  console.log(`\n${'═'.repeat(56)}`);
  console.log(`🏠 PropPing Scan — ${new Date().toLocaleString('en-GB')}`);
  console.log(`${'═'.repeat(56)}`);

  const allProperties = [];
  let housesScanned = 0;

  // 1. Dedicated scrapers
  const dedicated = [
    { name: 'Clive Emson', fn: scrapeCliveEmson },
    { name: 'SDL Auctions', fn: scrapeSDL },
    { name: 'Bond Wolfe', fn: scrapeBondWolfe },
  ];

  for (const { name, fn } of dedicated) {
    process.stdout.write(`  Scanning ${name}... `);
    try {
      const props = await fn();
      console.log(`${props.length} found`);
      allProperties.push(...props);
      housesScanned++;
    } catch (err) {
      console.log(`ERROR: ${err.message}`);
    }
  }

  // 2. Generic scraper for remaining houses
  const genericHouses = Object.keys(HOUSES);
  for (const houseId of genericHouses) {
    process.stdout.write(`  Scanning ${HOUSES[houseId].name}... `);
    try {
      const props = await scrapeHouse(houseId);
      allProperties.push(...props);
      housesScanned++;
    } catch (err) {
      console.log(`ERROR: ${err.message}`);
    }
  }

  console.log(`\n📊 Total scraped: ${allProperties.length} unsold properties across ${housesScanned} houses`);

  // 3. Filter by watched regions
  const regionFiltered = WATCH_REGIONS.length === 0
    ? allProperties
    : allProperties.filter(p => WATCH_REGIONS.some(r => (p.region || '').toLowerCase().includes(r) || (p.regionId || '').includes(r)));

  if (WATCH_REGIONS.length > 0) {
    console.log(`🗺️  After region filter (${WATCH_REGIONS.join(', ')}): ${regionFiltered.length} properties`);
  }

  // 4. Find new ones (not seen before)
  const newProperties = [];
  for (const prop of regionFiltered) {
    if (isNewProperty(prop.id)) {
      newProperties.push(prop);
    }
    upsertProperty(prop);
  }

  console.log(`🆕 New properties not seen before: ${newProperties.length}`);

  // 5. Send alert if there are new ones
  if (newProperties.length > 0) {
    console.log(`\n📧 Sending email alert for ${newProperties.length} new properties...`);
    try {
      await sendAlert(newProperties);
      markAlerted(newProperties.map(p => p.id));
    } catch (err) {
      console.error(`❌ Email failed: ${err.message}`);
    }
  } else {
    console.log(`📭 No new properties — no email sent`);
  }

  // 6. Log scan
  logScan({ housesScanned, newFound: newProperties.length, totalUnsold: allProperties.length });

  console.log(`\n✅ Scan complete. Next scan: ${CRON}`);
  return { newProperties, total: allProperties.length };
}

// ─── Entry point ────────────────────────────────────────────────────────────
const args = process.argv.slice(2);

if (args.includes('--test-email')) {
  console.log('Sending test email...');
  sendTestEmail().then(() => {
    console.log('Test email sent!');
    process.exit(0);
  }).catch(err => {
    console.error('Test email failed:', err.message);
    process.exit(1);
  });

} else if (args.includes('--once')) {
  // Run once and exit
  runScan().then(() => process.exit(0)).catch(err => {
    console.error(err);
    process.exit(1);
  });

} else if (args.includes('--status')) {
  // Show recent scan history
  const scans = getRecentScans(10);
  console.log('\n📋 Recent scan history:');
  scans.forEach(s => {
    console.log(`  ${s.scanned_at} — ${s.new_found} new / ${s.total_unsold} total unsold (${s.houses_scanned} houses)`);
  });
  process.exit(0);

} else {
  // Start scheduler
  console.log(`\n🏠 PropPing started`);
  console.log(`📅 Schedule: ${CRON}`);
  console.log(`🗺️  Watching: ${WATCH_REGIONS.length > 0 ? WATCH_REGIONS.join(', ') : 'ALL regions'}`);
  console.log(`📧 Alerts to: ${process.env.ALERT_EMAIL || process.env.SMTP_USER || '(not configured)'}`);
  console.log(`\nRunning initial scan now...\n`);

  // Run immediately on start, then on schedule
  runScan().catch(console.error);

  cron.schedule(CRON, () => {
    runScan().catch(console.error);
  });

  console.log(`\n⏰ Scheduler running. Press Ctrl+C to stop.`);
}
