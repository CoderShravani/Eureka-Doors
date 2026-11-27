# Eureka Decorative Ply & Doors

Production web platform for **Eureka Decorative Ply & Doors** — uniting 9 architectural product catalogs, an interactive 103-partner dealer locator, a 108-organization client directory, an Architects Hub, and serverless Resend inquiry & recruitment pipelines.

---

## Quantifiable Platform & Business Metrics

| Dimension | Metric | Scope & Implementation |
| --- | --- | --- |
| **Routed Pages** | **17 dedicated URLs** | Clean History API routing + `vercel.json` SPA rewrites across Home, 9 Catalogs, Hubs, Network & Company views |
| **Product Catalogs** | **9 specialized categories / 500+ finishes** | Wooden Laminate (8 SKUs), Post Forming, Wooden Flush, Molded/FRP, Solid PVC Panel (7 SKUs), PVC Flush, Theme Doors (8 SKUs), Frames & IS:710/303 Plywood |
| **Dealer Locator** | **103 mapped dealers / 200+ cities** | Geo-indexed Leaflet map + instant city/region filtering (`src/data/dealersData.ts`) |
| **Client Directory** | **108 verified institutions** | Real-time search & filtering across Builders (`69`), Educational (`15`), Government (`12`), and Hospitals (`12`) |
| **Manufacturing Scale** | Capacity | Khed-Shivapur, Pune production plant backing **Delivered projects** since 1998 with a **5-year warranty** |
| **Serverless API** | **4 Resend endpoints** | Dedicated routes for Quick Contact, Consultation, Dealership, and Careers with **up to 10 MB** resume uploads (`.pdf`, `.doc`, `.docx`) |

---

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, Motion, Lucide React
- **Interactive Mapping**: Leaflet
- **Backend & Serverless**: Express (Node/local dev) + Vercel Serverless Functions (`/api/*`)
- **Email & File Processing**: Resend (`resend`) + `multer` in-memory multipart upload parsing

---

## Project Structure

```text
├── api/
│   ├── contact.ts          # POST /api/contact — Footer quick contact inquiries
│   ├── consultation.ts     # POST /api/consultation — Custom door quotes & consultations
│   ├── dealer.ts           # POST /api/dealer — Authorised dealership applications
│   └── careers.ts          # POST /api/careers — Job applications + resume attachments (<= 10 MB)
├── public/                 # Product photography, showcase video, certificates, and brochure PDF
├── src/
│   ├── components/         # 29 modular views, product catalogs, maps, modals, and forms
│   ├── data/               # 103-partner dealer network dataset
│   ├── App.tsx             # History API router & 17-route view switcher
│   ├── data.ts             # Catalog specifications, client showcases & technical attributes
│   └── types.ts            # Shared TypeScript interfaces
├── server.ts               # Express entry point serving Vite/dist + /api/* routes
├── vercel.json             # Production SPA rewrites preserving /api/* endpoints
└── package.json
```

---

## Application Routes & API Endpoints

### Dedicated Frontend URLs (17 Routes)

| Group | Routes |
| --- | --- |
| **Core** | `/`, `/products`, `/about-us`, `/contact` |
| **Wooden & Theme Doors** | `/wooden-laminate-doors`, `/post-forming-doors`, `/wooden-flush-doors`, `/wooden-molded-doors`, `/theme-doors` |
| **PVC, Frames & Ply** | `/pvc-panel-doors`, `/pvc-flush-doors`, `/frames`, `/plywood` |
| **Network & Growth** | `/architects-hub`, `/dealer-network`, `/become-a-dealer`, `/our-clients`, `/careers` |

### Serverless API (`/api/*`)

| Endpoint | Method | Purpose | Payload Format |
| --- | --- | --- | --- |
| `/api/contact` | `POST` | Footer quick contact inquiries | `application/json` |
| `/api/consultation` | `POST` | Custom door quotation & engineering consultation | `application/json` |
| `/api/dealer` | `POST` | Authorised dealership partner onboarding | `application/json` |
| `/api/careers` | `POST` | Candidate applications with `.pdf`/`.doc`/`.docx` resume | `multipart/form-data` |

---

## Local Development & Build

```bash
# 1. Install dependencies
npm install

# 2. Run full-stack development server (port 3000)
npm run dev

# 3. Type-check & generate production bundle
npm run lint
npm run build

# 4. Serve production build
npm start
```
