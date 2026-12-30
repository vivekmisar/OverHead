# Live Flight Tracker

A flight-tracking application built on live aircraft data from the [OpenSky Network](https://opensky-network.org/). It currently tracks aircraft over India.

> **Status:** in development. The backend API is complete and tested; the React frontend has not been started yet.

## Features

- Live aircraft positions, refreshed every 90 seconds
- Search by callsign or ICAO24 code
- Filters for country, altitude, speed and ground status
- Flight path of an individual aircraft
- Statistics: totals, averages, highest, fastest and aircraft per country
- Keeps serving the last known data if OpenSky goes down
- Rate limits per client, to protect the daily OpenSky credits

## How it works

```mermaid
flowchart LR
    OpenSky[OpenSky API] -->|every 90 s| Poller
    Poller --> Snapshot[(In-memory snapshot)]
    Snapshot --> API[Express API]
    API --> Clients
    OpenSky -->|flight paths on demand| Cache[(5-minute cache)]
    Cache --> API
```

OpenSky allows 4,000 credits a day, and each request for this region costs 4. Calling it for every visitor would use that up quickly, so the server fetches on its own timer and every client reads the same snapshot. The number of users does not affect the number of position requests.

Flight paths are fetched only when requested, from a separate credit allowance, and cached for 5 minutes.

## Getting started

You need Node.js 22 (the version used in development) and a free OpenSky account with an API client, which you can create on your OpenSky account page.

```bash
git clone https://github.com/vivekmisar/Boeing.git
cd Boeing
npm install
```

Copy `.env.example` to `.env` and fill in your credentials:

| Variable | Description |
|---|---|
| `PORT` | Server port, 5000 by default |
| `OPENSKY_CLIENT_ID` | OpenSky API client ID |
| `OPENSKY_CLIENT_SECRET` | OpenSky API client secret |

Then start the server:

```bash
npm run dev    # restarts when files change
npm start      # normal start
```

To check your OpenSky credentials on their own, run `node scripts/test_api.js`.

## Tests

```bash
npm test
```

The tests use a fake OpenSky, so they need no credentials or network and spend no credits. They cover the endpoints, filters, polling, caching, rate limits and OpenSky failures.

## API

| Endpoint | Description |
|---|---|
| `GET /api/health` | Server health and data freshness |
| `GET /api/aircraft` | All tracked aircraft, with optional filters |
| `GET /api/aircraft/:icao24` | One aircraft |
| `GET /api/aircraft/:icao24/track` | Flight path of one aircraft |
| `GET /api/stats` | Summary statistics |

### Filters for `/api/aircraft`

| Parameter | Description |
|---|---|
| `search` | Part of a callsign or ICAO24 code |
| `country` | Country of registration, e.g. `India` |
| `onGround` | `true` or `false` |
| `minAltitude`, `maxAltitude` | Metres |
| `minSpeed`, `maxSpeed` | Metres per second |

Filters can be combined:

```
GET /api/aircraft?country=India&onGround=false&minAltitude=10000
```

Responses include `ageSeconds`, the age of the data, and `stale`, which becomes `true` after 3 minutes without an update.

### Errors

| Status | Meaning |
|---|---|
| 400 | Invalid parameter; `details` names the field |
| 404 | Unknown route, aircraft not tracked, or no flight path available |
| 429 | Too many requests; `Retry-After` says how long to wait |
| 502, 503 | OpenSky is unavailable, or no data has loaded yet |

### Rate limits

| Requests | Limit per client IP |
|---|---|
| All endpoints except `/api/health` | 100 per minute |
| Flight paths | 30 per 15 minutes |

## Project structure

```
src/
  server.js        Starts the server and the polling
  app.js           Express app, middleware and error handling
  config/          Tracked region and polling interval
  routes/          URL definitions
  controllers/     Request and response handling
  services/        OpenSky client, polling, caching, filters and stats
  middleware/      Rate limits
  validation/      Request validation
  errors/          Error types
tests/             Automated tests
scripts/           Manual OpenSky check
```

## Data limitations

OpenSky relies on volunteer-run receivers, so coverage varies by region. Callsign, altitude and other fields can be missing, and are returned as `null`.

## Roadmap

- [x] OpenSky integration, polling and caching
- [x] Search, filters, statistics and flight paths
- [x] Rate limiting and automated tests
- [ ] React frontend with a live map
- [ ] Deployment

## Tech stack

Node.js, Express 5, Zod, Helmet, express-rate-limit, Supertest
