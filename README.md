# 🏠 PropPing — Automated Auction Scraper

Monitors 12 UK auction houses for unsold properties and emails you automatically.

---

## What it does

- Scrapes all 12 auction houses every 4 hours (configurable)
- Detects newly unsold / withdrawn lots
- Only alerts you on **new** properties (no repeat spam)
- Filters by your chosen regions
- Sends a clean HTML email digest with contact details

---

## Quick Setup (Hetzner VPS — recommended, ~£3.50/mo)

### Step 1 — Get a server

1. Go to [hetzner.com/cloud](https://www.hetzner.com/cloud)
2. Create account → New Project → Add Server
3. Choose: **CX11** (cheapest, £3.49/mo), **Ubuntu 24.04**, any region
4. Add your SSH key or use a root password
5. Create server — note the IP address

### Step 2 — Connect and install Node.js

```bash
# Connect to your server (replace YOUR_IP)
ssh root@YOUR_IP

# Install Node.js 20
curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
apt-get install -y nodejs

# Verify
node --version   # should show v20.x
npm --version
```

### Step 3 — Upload the scraper

On your **local machine** (not the server), run:

```bash
# Upload this folder to your server
scp -r auction-scraper/ root@YOUR_IP:/root/auction-scraper
```

Or if you prefer, copy-paste the files manually via the server terminal.

### Step 4 — Configure

```bash
# On your server:
cd /root/auction-scraper
npm install

# Create your config file
cp .env.example .env
nano .env
```

Fill in your `.env` file:

```env
ALERT_EMAIL=your@email.com
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-gmail@gmail.com
SMTP_PASS=your-gmail-app-password
```

**Getting a Gmail App Password:**
1. Go to myaccount.google.com → Security → 2-Step Verification (enable it)
2. Then go to myaccount.google.com/apppasswords
3. Create a new app password → copy the 16-character code → paste into SMTP_PASS

**OR use Resend (easier, free):**
1. Sign up at resend.com → get API key
2. Set: `SMTP_HOST=smtp.resend.com`, `SMTP_USER=resend`, `SMTP_PASS=re_yourkey`

### Step 5 — Test it

```bash
# Test email works
node index.js --test-email

# Run a single scan (see output, no scheduler)
node index.js --once
```

### Step 6 — Run forever with PM2

```bash
# Install PM2 (process manager — keeps it running after reboots)
npm install -g pm2

# Start PropPing
pm2 start index.js --name proppingscraper

# Make it start automatically on server reboot
pm2 startup
pm2 save

# Useful commands
pm2 logs proppingscraper       # see live output
pm2 status                     # check it's running
pm2 restart proppingscraper    # restart after config changes
node index.js --status         # see scan history
```

---

## Configuration Options (.env)

| Variable | Default | Description |
|---|---|---|
| `ALERT_EMAIL` | — | Where to send alerts |
| `SMTP_HOST` | smtp.gmail.com | Email server |
| `SMTP_USER` | — | Your email login |
| `SMTP_PASS` | — | App password |
| `CRON_SCHEDULE` | `0 */4 * * *` | How often to scan |
| `WATCH_REGIONS` | (all) | Comma-separated regions to watch |
| `MIN_DISCOUNT_ALERT` | 15 | Min % below market to flag |

**Region filter examples:**
```
WATCH_REGIONS=London,Kent
WATCH_REGIONS=Yorkshire,West Midlands,North West
WATCH_REGIONS=   (blank = all regions)
```

**Cron schedule examples:**
```
0 */4 * * *       every 4 hours (default)
0 8,12,18 * * *   at 8am, noon and 6pm daily
0 */2 * * *       every 2 hours
```

---

## Auction Houses Monitored

| House | Method |
|---|---|
| Auction House London | Generic HTML scraper |
| Clive Emson | Dedicated scraper |
| Allsop Residential | Generic HTML scraper |
| Allsop Commercial | Generic HTML scraper |
| BTG Eddisons | Generic HTML scraper |
| Barnard Marcus | Generic HTML scraper |
| SDL Auctions | Dedicated scraper |
| Bond Wolfe | Dedicated scraper |
| McHugh & Co | Generic HTML scraper |
| Savills Auctions | Generic HTML scraper |
| Taylor James | Generic HTML scraper |
| Sutton Kersh | Generic HTML scraper |

---

## Important Notes

- **Scrapers may need updating** if auction house websites change their HTML structure. This is normal — HTML scrapers are fragile by nature. Check logs if alerts stop coming.
- **Some sites use JavaScript** to load properties — if a scraper returns 0 results consistently, that house may need a Playwright (browser-based) upgrade.
- **This is for personal research use.** Be respectful — the default 4-hour interval is not aggressive.

---

## Troubleshooting

```bash
# Check logs
pm2 logs proppingscraper --lines 100

# Run manually to debug
node index.js --once

# Re-test email
node index.js --test-email

# Check what's been found so far
node index.js --status
```

---

## Monthly Cost Summary

| Item | Cost |
|---|---|
| Hetzner CX11 VPS | ~£3.49/mo |
| Email (Resend free tier) | £0 |
| **Total** | **~£3.50/mo** |
