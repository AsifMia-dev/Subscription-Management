import {
  ALLOWED_TRANSITIONS,
  SubscriptionStatus,
  canTransition,
} from './subscription-status';

describe('subscription status rules', () => {
  it.each([
    [SubscriptionStatus.ACTIVE, SubscriptionStatus.CANCELLED],
    [SubscriptionStatus.ACTIVE, SubscriptionStatus.EXPIRED],
    [SubscriptionStatus.CANCELLED, SubscriptionStatus.EXPIRED],
  ])('allows %s -> %s', (from, to) => {
    expect(canTransition(from, to)).toBe(true);
  });

  it.each([
    [SubscriptionStatus.EXPIRED, SubscriptionStatus.ACTIVE],
    [SubscriptionStatus.EXPIRED, SubscriptionStatus.CANCELLED],
    [SubscriptionStatus.CANCELLED, SubscriptionStatus.ACTIVE],
    [SubscriptionStatus.ACTIVE, SubscriptionStatus.ACTIVE],
  ])('blocks %s -> %s', (from, to) => {
    expect(canTransition(from, to)).toBe(false);
  });

  it('has no transitions out of EXPIRED', () => {
    expect(ALLOWED_TRANSITIONS[SubscriptionStatus.EXPIRED]).toHaveLength(0);
  });
});
