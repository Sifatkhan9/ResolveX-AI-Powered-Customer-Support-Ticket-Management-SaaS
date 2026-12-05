// Configurable workload thresholds in one place.
// Active tickets = OPEN + IN_PROGRESS + WAITING_FOR_CUSTOMER.
export const WORKLOAD_THRESHOLDS = {
  lowMax: 4, // 0..4 active tickets -> LOW
  mediumMax: 10, // 5..10 active tickets -> MEDIUM; >10 -> HIGH
};

export function getWorkloadLevel(activeCount) {
  if (activeCount <= WORKLOAD_THRESHOLDS.lowMax) return "LOW";
  if (activeCount <= WORKLOAD_THRESHOLDS.mediumMax) return "MEDIUM";
  return "HIGH";
}
