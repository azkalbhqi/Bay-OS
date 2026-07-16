# BayOS Dashboard

BayOS is an occupant-centric, event-driven building operating system. This dashboard serves as the real-time digital twin interface, streaming telemetry directly from the simulated building sensors and device status logs powered by the `bayos-producer` simulator.

## 🛠️ Technology Stack

The dashboard is built using a modern, performant, and type-safe web technology stack:

### 1. Core Framework & Routing
* **React 19**: Leveraging the latest React features and optimizations.
* **TypeScript**: Type-safe development across routing, API schemas, and component states.
* **TanStack Start**: A full-stack React framework featuring:
  * Full SSR (Server-Side Rendering) and hydration.
  * **TanStack Router**: Fully type-safe routing, route-level code splitting, and layout trees.
  * **TanStack Query (React Query)**: For declarative data-fetching state management.

### 2. Styling & Design System
* **TailwindCSS v4**: Next-generation utility-first CSS framework configured natively through Vite with the `@tailwindcss/vite` engine.
* **OKLCH Color Space**: Curated, harmonious, and highly vibrant futuristic color palette optimized for dark mode (utilizing `oklch` syntax in CSS).
* **Lucide React**: Clean, lightweight vector iconography.

### 3. Data Visualization & Telemetry
* **Recharts**: Responsive charting library used for data-rich telemetry visualizations:
  * **Area Charts**: Live occupancy vs. power load trends.
  * **Bar Charts**: Energy consumption breakdown by utility type.
  * **Pie/Donut Charts**: Position/Department distribution.
  * **Radial Charts**: Per-capita energy consumption rates.
  * **Line Charts**: Daily load trend timelines.

### 4. Real-time Database
* **Firebase Realtime Database (Web SDK v11)**: Low-latency WebSocket-based subscriptions using `onValue` handlers to sync with the simulation.
* **Firebase Authentication**: Client-side anonymous authentication (`signInAnonymously`) to comply with read access rules (`auth != null`).

---

## 🚀 Setup & Execution

### 1. Prerequisites
Ensure you have Node.js installed.

### 2. Install Dependencies
```bash
cd bayos-dashboard
npm install
```

### 3. Environment Variables
Create a `.env` file at the root of `bayos-dashboard` (already generated in workspace) containing:
```env
VITE_FIREBASE_API_KEY="..."
VITE_FIREBASE_AUTH_DOMAIN="..."
VITE_FIREBASE_PROJECT_ID="..."
VITE_FIREBASE_STORAGE_BUCKET="..."
VITE_FIREBASE_MESSAGING_SENDER_ID="..."
VITE_FIREBASE_APP_ID="..."
VITE_FIREBASE_MEASUREMENT_ID="..."
VITE_BAYOS_DATABASE_URL="https://your-project-default-rtdb.firebaseio.com/"
```

### 4. Start the Development Server
```bash
npm run dev
```

### 5. Build for Production
To bundle the client assets and compile the server-side Nitro engine:
```bash
npm run build
```

---

## 📂 Project Structure

* `src/routes/index.tsx`: The main Overview page. Connects to `/zones`, `/devices`, and `/logs/sensors` to display real-time sensor grids, floor performance, utility usage, and dynamic chart feeds.
* `src/routes/workforce.tsx`: The Workforce Analytics view. Connects to `/staff` and `/consumption_daily` to attribute daily occupancy draw to specific departments (Engineering, Sales, Operations, Design, Support).
* `src/data/floors.ts`: Floor-to-zone structural mapping matching the simulator configuration.
* `src/lib/firebase.ts`: Handles client-side initialization of the Firebase App and Realtime Database, including browser anonymous authentication.
