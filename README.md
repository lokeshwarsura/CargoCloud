# CargoCloud

![React 19](https://img.shields.io/badge/React-19-61DAFB?logo=react)
![TypeScript 6](https://img.shields.io/badge/TypeScript-6-3178C6?logo=typescript&logoColor=white)
![Vite 8](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)
![Tailwind CSS 4](https://img.shields.io/badge/Tailwind%20CSS-4-06B6D4?logo=tailwindcss&logoColor=white)
![Leaflet 1.9](https://img.shields.io/badge/Leaflet-1.9-199900?logo=leaflet&logoColor=white)
![SQLite or Turso](https://img.shields.io/badge/SQLite-Turso-003B57?logo=sqlite&logoColor=white)
![FastAPI 0.111](https://img.shields.io/badge/FastAPI-0.111-009688?logo=fastapi&logoColor=white)

**A fleet dispatch and delivery tracking app** built with React, TypeScript, Node.js, SQLite/Turso and a FastAPI estimate service.

Office staff plan and dispatch deliveries and watch the fleet. Drivers see their own trip, share their location and collect proof of delivery. A tracking link shows a delivery's progress without signing in. It is a working demo with sample data, not a production logistics system.

> **Honest numbers:** an estimate says where it came from. It is learned from past trips or fill-ups, taken from a fixed formula, or a rough local fallback when the service is unreachable.

**[Try the live demo](https://cargocloud-nine.vercel.app)**

![Manager overview with trucks on the road, a map and the items that need attention](docs/images/overview.png)

<details>
<summary>More screens: live map, dispatch and customer tracking</summary>

**Live map**

![Live map listing every truck, with two trips shown on their routes](docs/images/live-map.png)

**Assigning a truck and driver**

![Delivery panel suggesting a truck and driver, with the reason](docs/images/assign-delivery.png)

**Tracking link on a phone**

<img src="docs/images/tracking-phone.png" alt="Customer tracking page showing arrival time and the truck on its route" width="320">

</details>

*Screenshots show the bundled sample fleet.*

---

## Contents

- [Project overview](#project-overview)
- [Capabilities](#capabilities)
- [Architecture](#architecture)
- [Repository layout](#repository-layout)
- [Installation](#installation)
- [Run the application](#run-the-application)
- [Testing](#testing)
- [Configuration](#configuration)
- [Data and persistence](#data-and-persistence)
- [Troubleshooting](#troubleshooting)
- [Limitations and responsible use](#limitations-and-responsible-use)

---

## Project overview

A small fleet often runs on phone calls and spreadsheets: which truck is free, whose papers have expired, where a load is now and what each trip costs. CargoCloud keeps these in one place and stops a dispatch that shouldn't happen.

### Core workflow

1. A manager creates a delivery between two places on a road route.
2. The app suggests a free truck that can carry the load and a free driver.
3. The assignment is checked for weight, insurance, pollution certificate and licence.
4. The driver or manager starts the trip.
5. The truck's position comes from the driver's phone, or is simulated along the route.
6. The delivery is confirmed with the receiver's name and a signature or photo.
7. The finished trip becomes training data for later time estimates.

### Main technologies

| Layer | Technology |
|---|---|
| User interface | React 19, TypeScript, Tailwind CSS 4, Leaflet |
| Build | Vite 8 |
| API | Node.js |
| Database | SQLite locally, Turso when hosted |
| Estimates | Python 3.12, FastAPI, NumPy |
| Maps | OpenStreetMap, OSRM, Nominatim |
| Hosting | Vercel |

---

## Capabilities

- **Route planner:** up to 10 pins, best visiting order, distance, time and fuel.
- **Assignment suggestions:** weighs distance to pickup and truck size, then picks the highest-scoring free driver.
- **Dispatch checks:** blocks overloads and expired insurance, pollution certificates or licences.
- **Live tracking:** phone GPS or a simulated position, with stop and resume.
- **Tracking links:** a customer view of one delivery.
- **Proof of delivery:** signature or photo, required from drivers.
- **Costs and upkeep:** fuel log, service bookings and monthly spend.
- **Attention list:** stopped trucks, unassigned loads, arrivals and expiring documents.
- **Role-based access:** drivers receive only their own trips.

---

## Architecture

### High-level view

```mermaid
flowchart TD
    U[Manager, driver or customer] --> UI[React app]
    UI -->|/api| API[Node API]
    API --> DB[(SQLite or Turso)]
    UI -->|/ai| AI[FastAPI estimate service]
    API -->|trip time at start| AI
    UI --> OSM[OpenStreetMap routing and search]
```

### Component responsibilities

| Component | Responsibility |
|---|---|
| `frontend/src/views/` | Screens for overview, map, deliveries, planner, fleet, costs, driver and tracking |
| `frontend/src/domain/fleet.ts` | Fleet rules: what is allowed and how each action changes the data |
| `frontend/src/domain/advice.ts` | Assignment suggestions, document alerts and the attention list |
| `frontend/src/domain/routing.ts` | Road routes, place search and visiting order |
| `frontend/src/domain/estimate.ts` | Calls the estimate service and falls back when it fails |
| `frontend/server/app.ts` | Sign-in, permissions and the API |
| `frontend/server/db.ts` | Tables, transactions and sessions |
| `ai-services/learning.py` | Time and fuel models |

The browser and the API share the same fleet rules, and the API checks every action again.

### Roles

| Role | What they can do |
|---|---|
| Administrator | Everything the fleet manager can, plus reset the sample data |
| Fleet manager | Deliveries, trucks, drivers, driver logins, costs and service |
| Driver | Their own trips: start, share location, report a problem, deliver |

### Delivery workflow

```mermaid
flowchart LR
    P[Pending] -->|assign| A[Assigned]
    A -->|start| T[In Transit]
    T -->|report problem| S[Stopped]
    S -->|resume| T
    T -->|proof of delivery| D[Delivered]
```

### Estimate workflow

```mermaid
flowchart TD
    Q[Trip to estimate] --> R{Service reachable?}
    R -->|No| L[Rough local estimate]
    R -->|Yes| E{Enough past records?}
    E -->|No| F[Formula]
    E -->|Yes| B{Beats the formula on unseen data?}
    B -->|No| F
    B -->|Yes| M[Learned estimate]
```

Both models are ridge regression that corrects a formula, trained again on every request. Time learning starts after 20 completed trips, fuel learning after 10 full-tank records.

---

## Repository layout

```text
.
├── frontend/
│   ├── src/
│   │   ├── views/        # Screens
│   │   ├── ui/           # Shared components and maps
│   │   ├── domain/       # Fleet rules, routing, estimates, tests
│   │   └── data/         # Sample fleet and places
│   ├── server/           # Node API and database
│   └── scripts/          # Route and deployment builds
├── ai-services/          # FastAPI estimate service
├── backend/              # Earlier Spring Boot prototype, not used by the app
└── database/             # Earlier PostgreSQL schema, not used by the app
```

---

## Installation

### Prerequisites

- Node 22
- Python 3.12
- Git

### Clone and install

```bash
git clone https://github.com/lokeshwarsura/CargoCloud.git
cd CargoCloud

cd ai-services
pip install -r requirements.txt

cd ../frontend
npm ci
```

---

## Run the application

Use three terminals, each starting in the repository root.

| Part | Commands | Address |
|---|---|---|
| Estimate service | `cd ai-services` then `python main.py` | http://localhost:8000 |
| API | `cd frontend` then `npm run server` | http://localhost:4000 |
| Website | `cd frontend` then `npm run dev` | http://localhost:5173 |

The first start creates sample data and three accounts: `manager@cargocloud.com`, `driver@cargocloud.com` and `admin@cargocloud.com`. Their shared password is generated and written to `frontend/server/data/logins.txt`.

### First-run demonstration

1. Sign in as the manager.
2. Open delivery `DEL-303` and assign the suggested truck and driver.
3. Start the trip and watch it on the map. **Demo speed** in the account menu makes it move faster.
4. Open the **Planner**, drop two or more pins and compare truck types.
5. Open http://localhost:5173/?track=demo-DEL-301 to see the customer view.

### Using a phone for GPS

Phones only share location over HTTPS. Run `npm run phone` instead of `npm run dev`, then open the network address it prints.

---

## Testing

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

Passing tests do not prove that the map services, phone GPS or the hosted deployment work. Check those by hand. The repository has no automated CI.

---

## Configuration

| Variable | Where | Purpose |
|---|---|---|
| `DEMO_PASSWORD` | API | Password for the demo accounts. Required on Vercel |
| `TURSO_DATABASE_URL` | API on Vercel | Hosted database address |
| `TURSO_AUTH_TOKEN` | API on Vercel | Hosted database credential. Do not commit |
| `PORT` | Local API | Defaults to `4000` |
| `AI_URL` | Local API | Defaults to `http://127.0.0.1:8000` |
| `VITE_ROUTER_URL` | Website build | Your own routing server |

---

## Data and persistence

- Local data is in `frontend/server/data/`, which Git ignores.
- The hosted app stores its data in Turso.
- Proof-of-delivery pictures are stored in the database and may show personal information.
- **Reset data** (administrator only) restores the sample fleet and cannot be undone.

---

## Troubleshooting

| Symptom | Checks |
|---|---|
| "Cannot reach the server" | Confirm `npm run server` is running on port 4000 |
| Estimates are marked as rough | Confirm the estimate service is running on port 8000 |
| "Could not reach the routing service" | Check your internet connection. The public routing server may be busy |
| "Too many attempts" at sign-in | Wait a minute and try again |
| Forgot the local password | Read `frontend/server/data/logins.txt` |
| Phone location is not shared | Use `npm run phone`, allow location and turn on precise location |

---

## Limitations and responsible use

- This is a demo with sample data. Review security, privacy and map-service terms before real use.
- Routing and place search use free public OpenStreetMap services, which are not meant for heavy traffic.
- Simulated positions and estimates are not measurements.
- Screens check for changes every few seconds rather than receiving them instantly.
- A driver's phone stops sharing location if the page is hidden or the screen is off.
- Sharing a driver's location needs that driver's knowledge and consent.
- Fuel prices and costs are in Indian rupees.

---

## License

The repository has no license file. Unless one is added, do not assume the code is free to reuse.
