import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateSubscriptionDto } from './create-subscription.dto';

const options = { whitelist: true, forbidNonWhitelisted: true };

describe('CreateSubscriptionDto', () => {
  it('accepts a plan id', async () => {
    const errors = await validate(
      plainToInstance(CreateSubscriptionDto, {
        planId: '96f5848b-3b80-4a65-95dc-8bb76716a52e',
      }),
      options,
    );

    expect(errors).toHaveLength(0);
  });

  it.each([
    ['a missing plan id', {}],
    ['a non-uuid plan id', { planId: 'plan-1' }],
    [
      'an unknown field',
      { planId: '96f5848b-3b80-4a65-95dc-8bb76716a52e', amount: 1 },
    ],
  ])('rejects %s', async (_label, body) => {
    const errors = await validate(
      plainToInstance(CreateSubscriptionDto, body),
      options,
    );

    expect(errors.length).toBeGreaterThan(0);
  });
});
