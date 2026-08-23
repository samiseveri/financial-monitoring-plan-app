# Market Data Provider Investigation

Status: researched 23 August 2026 from public documentation, pricing pages, and API references.  
This is **not** a live integration test. Specific tickers (especially Finnish funds and Nordic indexes) must still be probed with a real API key before implementation. See the pre-implementation checklist in `PROJECT_PLAN.md`.

## What this project actually needs from a provider

| Capability | Priority | Notes |
| --- | --- | --- |
| Search by name, ticker, ISIN | Must | Distinguish listings across exchanges |
| Stable provider identifiers | Must | Stored so later quotes do not break |
| Latest price / NAV / index value | Must | Delayed is acceptable |
| Daily % change | Must | |
| Historical EOD prices | Must | For charts, performance periods, portfolio history |
| US stocks, ETFs, indexes | Must | |
| Nordic/European stocks (Helsinki, Stockholm, Copenhagen, Oslo, Xetra, LSE) | Must | User is in Finland |
| European funds / UCITS NAVs | High | Many Finnish investors hold funds, not only ETFs |
| ETF/index **constituents + weights** | High | Core product feature |
| Historical compositions | High | Providers mostly give current snapshots |
| FX rates vs EUR | Must | Prefer official ECB |
| News | Optional | Metadata + link only |
| True real-time quotes | Low | Expensive; not required for a monitoring thesis |

---

## Recommendation (summary)

**Primary provider: EODHD (EOD Historical Data)** on the All-in-One personal plan, with the student 50% discount if the university can confirm student status.

**FX: ECB Data Portal** (official EUR reference rates, free, no key).

**Identifier helper: OpenFIGI** (free FIGI mapping from ISIN/ticker).

**News (optional, later): EODHD News** if already on a paid EODHD plan; otherwise Finnhub company-news on the free personal-use tier for US-heavy names.

**Do not** build the production system on unofficial Yahoo Finance / `yfinance`, justETF scraping, or Nordnet page scraping. Those are fragile and a poor foundation for a software-engineering thesis.

---

## Provider comparison

### 1. EODHD — recommended primary

**What it is:** REST API for end-of-day (and optional delayed/intraday) prices, search, fundamentals, ETF/fund/index data, news.

| Topic | Finding |
| --- | --- |
| Search | Search API; tickers are `CODE.EXCHANGE` (e.g. `NOKIA.HE`, `AAPL.US`, `IWDA.LSE`, `GSPC.INDX`) |
| Identifiers | Exchange-suffixed ticker is the primary key; ISIN is present for many listings (not all) |
| US coverage | Strong |
| European stocks | Helsinki `HE` / XHEL, Stockholm `ST` / XSTO, Copenhagen `CO` / XCSE, Oslo `OL` / XOSL, plus LSE, Xetra, Euronext, etc. |
| European funds | Virtual exchange `EUFUND` with a very large fund list (tens of thousands), quoted mainly in EUR. Added as EOD first; fundamentals/holdings quality varies by fund |
| ETFs | 10,000+ ETFs; Fundamentals include `ETF_Data.Holdings` and `Top_10_Holdings` when available |
| Indexes | Current constituents (`Components`) for major indexes worldwide. **Historical membership** is documented mainly for the S&P family. Daily historical **weights** are a separate marketplace product, not the default plan |
| Historical prices | Paid plans: 30+ years EOD; free plan: past year only |
| Freshness | EOD is the reliable layer. Live/delayed APIs exist on higher packages (US delayed 15 min; other markets vary) |
| Rate limits | Free: **20 API calls/day**. Paid: **100,000 calls/day**, **1,000 requests/minute**. Fundamentals cost **10 calls** each; news/intraday/technical cost **5** |
| Free tier | Yes, 20 calls/day, 1 year history, some data types blocked |
| Paid (personal) | EOD All World **$19.99/mo**; EOD+Intraday **$29.99/mo**; Fundamentals **$59.99/mo**; **All-in-One $99.99/mo** (or ~$83.33/mo billed yearly) |
| Student discount | **50% for 12 months** on subscriptions for educational/internal projects, with proof of student status (`support@eodhistoricaldata.com`) |
| Licensing | Standard pricing page packages are **personal / non-professional**. No redistribution, no sharing the account, no displaying data as a public product. Commercial display requires a separate commercial license (internal-use commercial starts around $399/mo) |
| News | Included on paid plans (and technically on free, but 5 calls per request → 4 news requests/day) |

**Why it fits this thesis**

- Nordic exchanges are first-class, not an afterthought.
- ETF holdings **and** index constituents exist in one vendor.
- European fund NAVs exist (`EUFUND`), which Alpha Vantage / Polygon / Finnhub free tiers do not realistically cover.
- Cost is compatible with a solo student project if the All-in-One student discount applies (~$50/mo). If budget is tighter: EOD All World ($20) for prices, and treat holdings as a later paid add-on — but then the composition feature is blocked.

**Gaps that remain even with EODHD**

- Finnish speciality funds (Nordnet Superrahastot / Nordnet Indeksi, some Seligson funds) may have **NAV but incomplete or missing holdings**.
- Index **weights** are not guaranteed; constituents without weights still allow a movers list, not a true contribution calculation.
- Historical compositions must be **your own daily snapshots**. Do not expect point-in-time holdings for Nordic indexes.
- Live Nordic quotes are not a cheap, clean WebSocket feed. Design for **delayed / EOD**.

---

### 2. Twelve Data — strong prices, weak/expensive holdings

| Topic | Finding |
| --- | --- |
| Coverage | Broad: stocks, ETFs, funds, indexes, 50+ countries including SE, DK, DE, etc. |
| Holdings | `/etfs/world/composition` exists and returns `top_holdings` + asset mix. It is **High demand**, costs **200 credits/request**, and is documented as **Ultra plan and above** (individual Ultra is on the order of **$99/mo**, not the $29 Grow plan) |
| Free tier | 8 requests/min, **800/day** |
| Paid | Grow ~$29/mo (55 req/min); higher tiers for fundamentals/composition |
| Real-time | WebSockets exist; EU real-time is a higher-tier feature |
| Licensing | Standard SaaS API terms; check display/redistribution before any public demo |

**Verdict:** Excellent as a **price/search fallback**, poor as the holdings backbone unless you pay Ultra. Do not pick Twelve Data as the sole provider if composition is a thesis-critical feature.

---

### 3. Financial Modeling Prep (FMP) — holdings exist, Europe and licensing are weaker

| Topic | Finding |
| --- | --- |
| Quotes / search | Global symbol search, exchange variants, some European listings |
| Holdings | `/stable/etf/holdings` with weights; historical holdings via date parameter. **ETF & Mutual Fund Holdings are on the Ultimate plan (~$149/mo)**, not Starter/Premium |
| Free tier | 250 calls/day, 500 MB / 30-day bandwidth |
| European funds | Marketing claims global coverage; holdings quality is historically **US-ETF-first**. Nordic mutual funds are not a documented strength |
| Licensing | Displaying or redistributing FMP data requires a **Data Display and Licensing Agreement**. Free/starter plans are for analysis, not a hosted product UI, unless you confirm with sales |

**Verdict:** Useful reference API, too expensive and legally awkward as the primary feed for a student web app that **displays** prices and holdings.

---

### 4. Finnhub — good free news, global holdings locked behind enterprise pricing

| Topic | Finding |
| --- | --- |
| Free tier | **$0**, 60 calls/min, **personal use** |
| Prices | US real-time (free); international often EOD or delayed; LSE 15-min delayed on some plans |
| ETF holdings / index constituents | Documented endpoints (`/etf/holdings`, `/index/constituents`, mutual-fund holdings, historical skip/date). **Free plan coverage is US.** Global ETF/index data is on **All-in-One ≈ $3,500/month** |
| News | `/company-news` is usable on the free personal plan for many US tickers |

**Verdict:** Keep as an **optional news adapter** and as a US-only holdings supplement. It cannot be the Nordic composition source at student budget.

---

### 5. Alpha Vantage — fine for demos, not for this product

| Topic | Finding |
| --- | --- |
| Free | **25 requests/day**, 5/min |
| Search | Global ticker search exists |
| Holdings | `ETF_PROFILE` returns holdings/weights for supported ETFs (examples are US: QQQ, etc.) |
| Europe | Some global equities; not a Nordic-fund platform |
| Paid | From ~$50/mo |

**Verdict:** Rate limit kills a watchlist+portfolio+composition app even for one user if you refresh naively. Skip as primary.

---

### 6. Polygon.io / Massive — US specialist, skip as primary

Polygon rebranded to **Massive**. Coverage FAQs state **US markets only**, with international “planned”. ETF Global constituents exist as a **$99/mo add-on**, still not a Nordic solution.

**Verdict:** Irrelevant as the primary provider for a Finland-based user.

---

### 7. Unofficial Yahoo Finance (`yfinance` and similar)

Broad coverage (including many Nordic listings and some fund NAVs) and convenient for notebooks.

**Do not use as the production source.**

- Yahoo does not offer a public supported API for this use.
- Terms prohibit automated access and commercial reuse.
- Endpoints change without notice; a thesis system that “randomly breaks when Yahoo changes a cookie” is a weak engineering result.
- Acceptable only as a **manual comparison** during investigation (“does EODHD’s Nokia.HE close match Yahoo’s?”), not as a dependency.

---

### 8. justETF / extraETF / issuer websites

justETF has excellent **European UCITS ETF** profiles (ISIN-centric, top holdings, sectors). There is **no official public API**. Community scrapers exist and will violate typical site terms.

**Issuer sources (legal, ugly, useful as a last resort):**

- Seligson publishes holdings on `seligson.fi` FundViewer (example: Suomi Indeksirahasto list, updated periodically — observed April 2026 snapshot in public HTML).
- Nordnet Fonder publishes KIDs and reports at `nordnetab.com/funds` (e.g. Nordnet Suomi Indeksi, ISIN `SE0005993102`, tracks OMXH25 ESG). No API.
- iShares/BlackRock, Vanguard, Amundi publish official holding files (CSV/XLS) for **their** ETFs.

**Verdict:** Official issuer files can be a **manual or semi-automated fallback adapter** for a handful of personal funds. Scraping justETF should stay out of the thesis implementation.

---

### 9. Nasdaq Global Index Watch (GIW)

Official OMXH25 / OMXS30 constituent weights. Subscription product aimed at professionals, not a student API.

**Verdict:** Correct source in industry terms; unrealistic cost/access for this project. Use EODHD index components where available, and label missing weights honestly.

---

### 10. OpenFIGI — use as identifier utility

Free mapping from ISIN, ticker, etc. to FIGI. With a free API key: 25 mapping requests per 6 seconds, 100 jobs/request. FIGI itself has no reuse fee.

**Use:** when the user pastes an ISIN, map to a listing and reduce duplicate instruments (`NOKIA.HE` vs `NOKIA.ST` are different listings of related issuers/share classes — FIGI + MIC + currency is the disambiguation key).

---

### 11. ECB FX — use as official EUR converter

[ECB Data Portal](https://data.ecb.europa.eu/help/api/data) `EXR` dataset, e.g. `D.USD.EUR.SP00.A`. No API key. Daily **reference** rates, not tradable mid-market rates. Perfect for a EUR-based personal portfolio. Rates are typically published around 16:00 CET on business days; weekends/holidays need last-available-rate policy.

---

## Holdings reality check (the most important feature)

What you asked for:

> Nordic Technology Index +1.84% today, then NVIDIA +3.21%, Microsoft +1.42%, … with weights and contribution.

What is **realistically available**:

| Instrument class | Constituents | Weights | Historical composition | Daily contribution |
| --- | --- | --- | --- | --- |
| US ETFs (SPY, QQQ, VTI) | Usually yes (EODHD / FMP Ultimate / Finnhub US) | Usually yes | Snapshot yourself daily; some US history at FMP/Finnhub | Estimate `w_i * r_i` |
| UCITS ETFs (iShares Core MSCI World, Xetra/LSE listings) | Often top 10; full list sometimes | Often | Snapshot yourself | Estimate if weights exist |
| Major US indexes (S&P 500) | Yes | Sometimes extra paid | EODHD: membership history for S&P family | Estimate |
| OMXH25, OMXS30, OMXC25 | Maybe current members via EODHD index fundamentals — **must be verified with a key** | Official weights are GIW-paid | You snapshot daily | Only if weights exist |
| “Nordic Technology Index” as a branded index | Depends on the exact identifier (Nasdaq index vs a Nordnet/Seligson fund vs an ETF) | Often missing | Unlikely from vendors | Degrade to movers-without-weights |
| Finnish mutual funds / Nordnet Superrahastot | Often **not** in vendor APIs; monthly issuer reports | Monthly, lagged | You store whatever you ingest | Daily contribution will be **wrong** if weights are a month old — show as lagged |

**Product rule:** composition is a **capability with degradation**, not a guarantee.

- Full: constituents + weights + estimated contribution, with a freshness timestamp.
- Partial: constituents or top 10, daily % only, no contribution.
- Unavailable: explain why, link to issuer, allow **manual composition** for thesis/demo instruments.

That degradation path is academically stronger than pretending every fund is SPY.

---

## Licensing implications for the thesis artefact

The web app will **display** prices, charts, and holdings.

- EODHD personal plans: allowed for **your own** investment monitoring. Sharing the live app publicly, or using it as a multi-user SaaS, can cross into commercial/display licensing.
- Thesis PDF: describing architecture, showing **screenshots of your own portfolio**, and using recorded fixtures in tests is the safe path.
- University demo: restrict accounts to you (and possibly the supervisor), watermark “personal use / delayed data”, do not scrape a second provider to “fill gaps”.
- If the university requires a public URL: confirm with EODHD support in writing. This is a pre-implementation task, not an afterthought.

---

## Suggested procurement for implementation (when you start)

1. Register EODHD free key and run the probe list in `PROJECT_PLAN.md` §25.
2. If probes succeed for your actual holdings: apply for the **student 50% All-in-One** plan.
3. If All-in-One is rejected/too costly: EOD All World for prices + a **manual composition adapter** for the few funds/indexes you actually care about (still enough for a thesis if the adapter interface is real).
4. Do not subscribe to Finnhub All-in-One, FMP Ultimate, and EODHD All-in-One at once. One paid market-data bill is enough.
