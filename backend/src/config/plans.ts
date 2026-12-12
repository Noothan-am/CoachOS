export type CoachPlanId = "free" | "pro" | "scale";

export interface CoachPlanDefinition {
  id: CoachPlanId;
  name: string;
  priceInr: number;
  billingLabel: string;
  maxClients: number;
  clientRangeLabel: string;
  premiumFeatures: boolean;
  badge?: string;
  description: string;
  features: string[];
}

export const COACH_PLANS: Record<CoachPlanId, CoachPlanDefinition> = {
  free: {
    id: "free",
    name: "Freemium",
    priceInr: 0,
    billingLabel: "₹0 / month",
    maxClients: 2,
    clientRangeLabel: "Up to 2 clients",
    premiumFeatures: false,
    description: "Start instantly with email — test CoachOS with your first 2 clients free.",
    features: [
      "Up to 2 onboarded clients",
      "1 basic shared coaching plan",
      "Client progress & weekly check-in tracking",
      "Direct text messaging with clients",
    ],
  },
  pro: {
    id: "pro",
    name: "Pro",
    priceInr: 250,
    billingLabel: "₹250 / month",
    maxClients: 20,
    clientRangeLabel: "Up to 20 clients",
    premiumFeatures: true,
    badge: "Most Popular",
    description: "Everything a growing coach needs to manage up to 20 clients smoothly.",
    features: [
      "Up to 20 onboarded clients",
      "Daily Food & Calories tracking + coach alterations",
      "Custom per-client personal plans & unlimited templates",
      "Photo, video & file attachments in chat",
      "Voice note check-in replies",
    ],
  },
  scale: {
    id: "scale",
    name: "Scale",
    priceInr: 500,
    billingLabel: "₹500 / month",
    maxClients: 100,
    clientRangeLabel: "21 to 100 clients",
    premiumFeatures: true,
    badge: "Best for Creators",
    description: "Built for fitness creators and high-volume coaches scaling past 20 clients.",
    features: [
      "Above 20 up to 100 onboarded clients",
      "All Pro premium features included",
      "Daily Food & Calories alterations for every client",
      "Unlimited custom per-client plans & media uploads",
      "Priority roster & cohort management",
    ],
  },
};

export function getPlanConfig(plan?: string | null): CoachPlanDefinition {
  if (plan === "pro" || plan === "scale") return COACH_PLANS[plan];
  return COACH_PLANS.free;
}
