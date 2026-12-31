# Overhead: the world's flights, live on a globe

[![Overhead in use: spinning the globe, zooming in on a Thai Airways flight, following its path and zooming back out](docs/demo.webp)](docs/demo.mp4)

<sub>Real flights, recorded on 1 January 2027. Click for the sharper version.</sub>

Overhead is a live flight tracker. It takes positions from the [OpenSky Network](https://opensky-network.org/), usually several thousand aircraft at a time, and draws them on a 3D globe you can spin, search and filter. Pick a plane and it shows you where it's been.

Go from the whole planet down to a single plane crossing the screen, at its real speed.

> Runs on your own machine for now. [Setup](#run-it-yourself) takes a few minutes.

## What it does

- **Tracks the world.** Positions refresh every 90 seconds, and aircraft keep moving smoothly in between.
- **Goes right down.** Zoom from the whole planet to about 8 km up, close enough to watch a plane actually fly. The dots get finer as you go.
- **Finds a flight.** Search by callsign or airline, mouse optional.
- **Narrows things down.** Filter by country, airline, altitude or speed. The globe and the statistics follow along.
- **Fills in the details.** Click an aircraft for its altitude, speed, heading and the path it has flown.
- **Knows what time it is.** Night falls on the globe where it's actually night. Light and dark themes included.

## How it works

```mermaid
flowchart LR
    OpenSky[OpenSky API] -->|every 90 s| Poller
    Poller --> Snapshot[(In-memory snapshot)]
    Snapshot --> API[Express API]
    API -->|compact positions| Globe[React globe]
    OpenSky -->|flight paths on demand| Cache[(5-minute cache)]
    Cache --> API
```

OpenSky gives each account 4,000 credits a day, and one look at the whole world costs 4. Asking on behalf of every visitor would burn through that before lunch. So the server asks once every 90 seconds, keeps the answer in memory, and everyone reads the same copy. One visitor or a thousand, the bill for positions is the same.

Flight paths have their own allowance. They're fetched only when someone opens an aircraft, then cached for 5 minutes.

If OpenSky goes quiet, Overhead keeps serving the last known positions and says how old they are.

### Keeping it light

- All aircraft are drawn in a single call. The GPU works out their movement between updates from speed and heading.
- The globe gets a compact list of positions: about 160 KB per update instead of 310 KB, both compressed.
- Search, filters and statistics run in the browser on that same list, so they're instant and cost no extra requests.
- Finer land dots are worked out only for the area in view, from a coastline file that downloads the first time you zoom in.
- Frames are drawn only as often as the zoom needs, and updates pause while the tab is hidden.

## Built with

| | |
|---|---|
| **Frontend** | React, Three.js with React Three Fiber, Tailwind CSS, Vite |
| **Backend** | Node.js, Express 5, Zod, Helmet, express-rate-limit |
| **Tests** | Node's built-in test runner, Supertest |

## Run it yourself

You'll need Node.js 22 and a free OpenSky account with an API client, which you can create on your OpenSky account page.

```bash
git clone https://github.com/vivekmisar/OverHead.git
cd OverHead
npm install
npm install --prefix frontend
```

Copy `.env.example` to `.env` and fill it in:

| Variable | Description |
|---|---|
| `PORT` | Server port, 5000 by default |
| `OPENSKY_CLIENT_ID` | OpenSky API client ID |
| `OPENSKY_CLIENT_SECRET` | OpenSky API client secret |

Then start the two halves, each in its own terminal, and open http://localhost:5173:

```bash
npm run dev                      # backend
npm run dev --prefix frontend    # frontend
```

Nothing showing up? `node scripts/test_api.js` checks your OpenSky credentials on their own.

### Tests

```bash
npm test
```

The tests talk to a fake OpenSky, so they need no credentials or network and spend no credits. They cover the endpoints, filters, polling, caching, rate limits, globe geometry, and what happens when OpenSky has a bad day.

## API

The backend stands on its own if you'd rather skip the globe.

| Endpoint | Returns |
|---|---|
| `GET /api/health` | Server health and data freshness |
| `GET /api/aircraft` | All tracked aircraft, with optional filters |
| `GET /api/aircraft/positions` | Airborne aircraft in a compact format, used by the globe |
| `GET /api/aircraft/:icao24` | One aircraft |
| `GET /api/aircraft/:icao24/track` | The path of one aircraft |
| `GET /api/stats` | Totals, averages, records and aircraft per country |

Filters for `/api/aircraft` can be combined, for example `/api/aircraft?country=India&onGround=false&minAltitude=10000`.

| Parameter | Description |
|---|---|
| `search` | Part of a callsign or ICAO24 code |
| `country` | Country of registration, e.g. `India` |
| `onGround` | `true` or `false` |
| `minAltitude`, `maxAltitude` | Metres |
| `minSpeed`, `maxSpeed` | Metres per second |

Responses include `ageSeconds`, the age of the data, and `stale`, which turns `true` after 3 minutes without an update.

<details>
<summary>Errors and rate limits</summary>

| Status | Meaning |
|---|---|
| 400 | Invalid parameter; `details` names the field |
| 404 | Unknown route, aircraft not tracked, or no flight path available |
| 429 | Too many requests; `Retry-After` says how long to wait |
| 502, 503 | OpenSky is unavailable, or no data has loaded yet |

| Requests | Limit per client IP |
|---|---|
| All endpoints except `/api/health` | 100 per minute |
| Flight paths | 30 per 15 minutes |

</details>

<details>
<summary>Project structure</summary>

```
frontend/src/
  globe/           3D globe, aircraft and camera
  components/      Search, panels and buttons
  hooks/           Live data, selection and theme
  lib/             Geometry, search, filters and formatting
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
tests/             Backend tests
scripts/           Manual OpenSky check
```

</details>

## What it can't tell you

OpenSky listens through receivers run by volunteers, so busy regions look busy and oceans look suspiciously empty. It doesn't share routes, schedules or aircraft models, and Overhead doesn't guess them. Airline names are worked out from callsigns, for larger airlines only. "Country" means where an aircraft is registered, not where it is.

## Data

Flight data comes from [The OpenSky Network](https://opensky-network.org), under its [terms of use](https://opensky-network.org/about/terms-of-use). If you run Overhead, those terms apply to you too.

> Matthias Schäfer, Martin Strohmeier, Vincent Lenders, Ivan Martinovic and Matthias Wilhelm. "Bringing Up OpenSky: A Large-scale ADS-B Sensor Network for Research". In *Proceedings of the 13th IEEE/ACM International Symposium on Information Processing in Sensor Networks (IPSN)*, pages 83-94, April 2014.

Coastlines come from [Natural Earth](https://www.naturalearthdata.com/).

## License

The code is available under the [MIT License](LICENSE). It doesn't cover the flight data, which stays under OpenSky's terms.
