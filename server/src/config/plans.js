// Centralized SaaS plan definitions and limits.
// Synced into SubscriptionPlan in PostgreSQL via ensureDefaultPlans().
export const DEFAULT_PLANS = [
  {
    code: "FREE",
    name: "Free",
    description: "Essential customer support tools for small teams getting started.",
    price: 0,
    billingInterval: "MONTHLY",
    maxAgents: 2,
    monthlyTicketLimit: 100,
    monthlyAiLimit: 25,
    features: {
      basicTicketing: true,
      basicAnalytics: true,
      advancedAnalytics: false,
      aiClassification: true,
      aiReplySuggestions: false,
      emailNotifications: false,
      prioritySupport: false,
    },
  },
  {
    code: "PRO",
    name: "Pro",
    description: "AI-powered triage, reply suggestions, and analytics for growing teams.",
    price: 49,
    billingInterval: "MONTHLY",
    maxAgents: 10,
    monthlyTicketLimit: 2000,
    monthlyAiLimit: 1000,
    features: {
      basicTicketing: true,
      basicAnalytics: true,
      advancedAnalytics: true,
      aiClassification: true,
      aiReplySuggestions: true,
      emailNotifications: true,
      prioritySupport: false,
    },
  },
  {
    code: "BUSINESS",
    name: "Business",
    description: "High-volume multi-agent support with full AI capabilities and priority support.",
    price: 149,
    billingInterval: "MONTHLY",
    maxAgents: 50,
    monthlyTicketLimit: 10000,
    monthlyAiLimit: 10000,
    features: {
      basicTicketing: true,
      basicAnalytics: true,
      advancedAnalytics: true,
      aiClassification: true,
      aiReplySuggestions: true,
      emailNotifications: true,
      prioritySupport: true,
    },
  },
];

export const DEFAULT_PLAN_CODE = "FREE";
export const BILLING_CYCLE_DAYS = 30;
