# CargoCloud

**Plan, dispatch and track deliveries for a small truck fleet.**

[**Try it live →**](https://cargocloud-nine.vercel.app)

Office staff see every truck, delivery and cost. Drivers see their own trip, share their location from their phone and collect proof of delivery. A delivery's tracking link works without signing in.

## Features

- **Route planner:** up to 10 pins on a real road map, with the best visiting order, estimated time and fuel.
- **Dispatch:** suggests a truck and driver, and blocks overloads and expired insurance, pollution certificates or licences.
- **Live tracking:** phone GPS when the driver shares it, otherwise a simulated position along the route.
- **Proof of delivery:** the receiver's name with a signature or photo.
- **Costs and upkeep:** fuel log, service bookings, monthly spend and alerts for documents about to expire.
- **Learning estimates:** driving time and fuel use adjust to what the fleet has actually done.

## How it works

```mermaid
flowchart LR
    B[Browser: React app] -->|/api| A[Node API]
    A --> D[(SQLite or Turso)]
    B -->|/ai| M[FastAPI estimate service]
    A -->|trip time| M
    B --> O[OpenStreetMap routing and search]
```

A delivery goes from **Pending** to **Assigned**, **In Transit** and **Delivered**.

| Role | What they can do |
|---|---|
| Administrator | Everything the fleet manager can, plus reset the sample data |
| Fleet manager | Deliveries, trucks, drivers, driver logins, costs and service |
| Driver | Their own trips: start, share location, report a problem, deliver |

## The estimates

Both models are ridge regression that corrects a simple formula using past records. They are trained again on every request.

| Estimate | Starts learning after | Learns from |
|---|---|---|
| Driving time | 20 trips | Completed trips |
| Fuel use | 10 records | Distance between full tanks |

A learned result is used only if it beats the formula on data the model had not seen. Until then, you get the formula.

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React 19, TypeScript, Vite 8, Tailwind CSS 4, Leaflet |
| API | Node.js, SQLite locally, Turso when hosted |
| Estimates | Python 3.12, FastAPI, NumPy |
| Maps | OpenStreetMap, OSRM, Nominatim |
| Hosting | Vercel |

## Quick start

You need Node 22, Python 3.12 and Git.

```bash
git clone https://github.com/lokeshwarsura/CargoCloud.git
cd CargoCloud
```

**1. Estimate service** (http://localhost:8000)

```bash
cd ai-services
pip install -r requirements.txt
python main.py
```

**2. API** (http://localhost:4000), in a second terminal:

```bash
cd frontend
npm ci
npm run server
```

**3. Website** (http://localhost:5173), in a third terminal:

```bash
cd frontend
npm run dev
```

On first start the API creates sample data and three demo accounts: `manager@cargocloud.com`, `driver@cargocloud.com` and `admin@cargocloud.com`. Their shared password is generated and written to `frontend/server/data/logins.txt`.

The site still works without the estimate service, using rough local estimates.

### Using a phone for GPS

Phones only share location over HTTPS. Run `npm run phone` instead of `npm run dev`, then open the network address it prints.

## Configuration

| Variable | Where | Purpose |
|---|---|---|
| `DEMO_PASSWORD` | API | Password for the demo accounts. Required on Vercel |
| `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN` | API on Vercel | Hosted database |
| `PORT` | Local API | Defaults to `4000` |
| `AI_URL` | Local API | Defaults to `http://127.0.0.1:8000` |
| `VITE_ROUTER_URL` | Website build | Your own routing server |

## Tests

```bash
cd frontend
npm run lint
npm test
npm run build
```

```bash
cd ai-services
python -m unittest
```

## Project structure

```
frontend/src/     website: screens, map and fleet rules
frontend/server/  Node API and database
ai-services/      estimate service
backend/          earlier Spring Boot prototype, not used by the app
database/         earlier PostgreSQL schema, not used by the app
```

## Known limitations

- Routing and place search use free public OpenStreetMap services, which suit a demo, not heavy traffic.
- Screens check for changes every few seconds rather than receiving them instantly.
- A driver's phone stops sharing location if the page is hidden or the screen is off.
- Fuel prices and costs are in Indian rupees.
