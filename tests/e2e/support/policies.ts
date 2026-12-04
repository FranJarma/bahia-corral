import { type APIRequestContext, expect } from '@playwright/test';

export async function acceptCurrentPolicies(request: APIRequestContext, baseURL = '') {
  const loaded = await request.get(baseURL + '/api/public/checkout/consent');
  expect(loaded.status(), await loaded.text()).toBe(200);
  const { policy } = await loaded.json();
  const accepted = await request.post(baseURL + '/api/public/checkout/consent', {
    data: { policyVersionId: policy.id, accepted: true },
  });
  expect(accepted.status(), await accepted.text()).toBe(200);
}
