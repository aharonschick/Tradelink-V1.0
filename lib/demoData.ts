export interface WorkerProfile {
  id: string;
  full_name: string;
  trade: string;
  service_area: string;
  hourly_rate: number;
  years_experience: number;
  bio: string;
  is_verified: boolean;
}

export interface RepairJob {
  id: string;
  title: string;
  trade: string;
  service_area: string;
  description: string;
  match_mode: "direct" | "auto_experience" | "auto_rate" | "bidding";
  status: "open" | "assigned" | "completed";
  created_at: string;
}

export const DEMO_WORKERS: WorkerProfile[] = [
  {
    id: "demo-w1",
    full_name: "Marcus Vance",
    trade: "Plumbing",
    service_area: "Northside & Downtown",
    hourly_rate: 95,
    years_experience: 14,
    bio: "Licensed master plumber specializing in leak diagnostics, water heaters, and fixture replacements.",
    is_verified: true,
  },
  {
    id: "demo-w2",
    full_name: "Elena Rostova",
    trade: "Electrical",
    service_area: "Metro Central",
    hourly_rate: 110,
    years_experience: 11,
    bio: "Residential panel upgrades, EV charger installs, and troubleshooting.",
    is_verified: true,
  },
  {
    id: "demo-w3",
    full_name: "Devon Brooks",
    trade: "Carpentry",
    service_area: "West End & Suburbs",
    hourly_rate: 75,
    years_experience: 8,
    bio: "Door framing, drywall repair, deck restoration, and trim carpentry.",
    is_verified: true,
  },
];

export const DEMO_JOBS: RepairJob[] = [
  {
    id: "demo-j1",
    title: "Kitchen sink P-trap leak & cabinet base check",
    trade: "Plumbing",
    service_area: "Northside",
    description: "Slow drip under the kitchen basin when running the disposal. Looking for pipe replacement and moisture inspection.",
    match_mode: "bidding",
    status: "open",
    created_at: new Date().toISOString(),
  },
  {
    id: "demo-j2",
    title: "Install 240V outlet in attached garage",
    trade: "Electrical",
    service_area: "Metro Central",
    description: "Main breaker panel is on the opposite garage wall (~25 ft run). Need quote and permit guidance.",
    match_mode: "auto_experience",
    status: "open",
    created_at: new Date().toISOString(),
  },
];
