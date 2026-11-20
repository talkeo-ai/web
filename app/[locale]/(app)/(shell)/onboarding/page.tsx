/**
 * The shell's first screen (#120, round 2), reached from the landing's
 * "start" without a page load. The shell itself is in the layout above; this
 * page only gives the route its address.
 *
 * The conversation that used to open here is switched off, not removed: it
 * still lives in `components/onboarding/` behind `<OnboardingEntry />`, and
 * rendering that here brings it back.
 */
export default function OnboardingPage() {
  return null;
}
