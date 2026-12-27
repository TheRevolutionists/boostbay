const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const accountId = /^acct_[a-zA-Z0-9]+$/;
const version = '2025-02-24.acacia';

export function sandboxEnabled(env) {
  const price = Number(env.STRIPE_TEST_CENTS);
  const fee = Number(env.STRIPE_TEST_FEE_CENTS || 0);
  return env.STRIPE_TEST_ENABLED === 'true' && /^(sk|rk)_test_[a-zA-Z0-9]+$/.test(env.STRIPE_TEST_KEY || '') &&
    /^whsec_[a-zA-Z0-9]+$/.test(env.STRIPE_TEST_WEBHOOK_SECRET || '') && Number.isSafeInteger(price) && price >= 50 && price <= 100000 &&
    Number.isSafeInteger(fee) && fee >= 0 && fee < price;
}

async function stripe(env, path, fields, key) {
  const url = 'https://api.stripe.com/v1/' + path;
  const headers = { Authorization: 'Bearer ' + env.STRIPE_TEST_KEY, 'Stripe-Version': version };
  if (key) headers['Idempotency-Key'] = key;
  const response = await fetch(url, { method: fields ? 'POST' : 'GET', headers, body: fields ? new URLSearchParams(fields) : undefined,
    redirect: 'error', signal: AbortSignal.timeout(11000) });
  if (!response.ok) throw new Error('Stripe sandbox request failed.');
  return response.json();
}

function stripeLink(value, expected) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && url.hostname === expected && !url.username && !url.password ? url.href : '';
  } catch { return ''; }
}

export async function verifyStripeEvent(raw, signature, secret, now = Date.now()) {
  const parts = (signature || '').split(',').map((item) => item.trim().split('='));
  const timestamp = parts.find(([key]) => key === 't')?.[1];
  if (!/^\d{1,12}$/.test(timestamp || '') || Math.abs(now / 1000 - Number(timestamp)) > 300) return false;
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
  const data = encoder.encode(timestamp + '.' + raw);
  for (const [, digest] of parts.filter(([type, value]) => type === 'v1' && /^[a-f0-9]{64}$/i.test(value || '')).slice(0, 5)) {
    const bytes = Uint8Array.from(digest.match(/../g), (item) => parseInt(item, 16));
    if (await crypto.subtle.verify('HMAC', key, bytes, data)) return true;
  }
  return false;
}

export async function stripeRoute(request, env, url, { session, founder, reply, boundedJson, allowCreation, rawBody }) {
  const fail = (error, status = 400) => reply(null, { error }, status);
  if (!sandboxEnabled(env)) return fail('Stripe sandbox is disabled.', 503);
  const action = url.pathname.split('/').at(-1);
  if (request.method !== 'POST') return fail('Unsupported method.', 405);
  const query = (sql, ...bindings) => env.DB.prepare(sql).bind(...bindings);
  if (action === 'webhook') {
    const raw = await rawBody(request, 250_000);
    if (!await verifyStripeEvent(raw, request.headers.get('Stripe-Signature'), env.STRIPE_TEST_WEBHOOK_SECRET)) return fail('Invalid Stripe signature.');
    const event = JSON.parse(raw);
    if (event.livemode !== false) return fail('Only Stripe sandbox events are accepted.');
    const data = event.data?.object;
    if (event.type === 'checkout.session.completed' && data?.payment_status === 'paid' && data?.currency === 'usd' &&
        uuid.test(data?.client_reference_id || '') && /^cs_test_[a-zA-Z0-9]+$/.test(data?.id || '') && /^pi_[a-zA-Z0-9]+$/.test(data?.payment_intent || '')) {
      await query(`UPDATE stripe_test_payments SET state = 'paid', intent_id = ?, checkout_id = ?
        WHERE booking_id = ? AND (checkout_id IS NULL OR checkout_id = ?) AND cents = ? AND state IN ('starting', 'open', 'expired')`,
      data.payment_intent, data.id, data.client_reference_id, data.id, data.amount_total).run();
    } else if (event.type === 'checkout.session.expired' && /^cs_test_[a-zA-Z0-9]+$/.test(data?.id || '')) {
      await query("UPDATE stripe_test_payments SET state = 'expired' WHERE checkout_id = ? AND state = 'open'", data.id).run();
    } else if (event.type === 'charge.refunded' && data?.refunded === true && /^pi_[a-zA-Z0-9]+$/.test(data?.payment_intent || '')) {
      await query("UPDATE stripe_test_payments SET state = 'refunded' WHERE intent_id = ? AND state = 'paid'", data.payment_intent).run();
    }
    return reply(null, { received: true });
  }

  const identity = session(request);
  if (!identity || request.headers.get('Origin') !== url.origin) return fail('Sign in to continue.', 403);
  if (!await allowCreation(env, request, 'stripe-test', 40)) return fail('Stripe sandbox limit reached.', 429);
  const data = await boundedJson(request, 6000);
  if (data?.confirm !== true) return fail('Confirm the sandbox action before continuing.');
  const back = url.origin + '/#syndicate';
  if (action === 'onboard') {
    const coach = await query("SELECT slug FROM coach_listings WHERE owner_id = ? AND status = 'approved'", identity.owner).first();
    if (!coach) return fail('Coach approval is required.', 403);
    let link = await query('SELECT account_id FROM stripe_test_coaches WHERE owner_id = ?', identity.owner).first();
    if (!link) {
      const account = await stripe(env, 'accounts', { type: 'express', 'capabilities[card_payments][requested]': 'true',
        'capabilities[transfers][requested]': 'true' }, 'academy-test-coach-' + coach.slug);
      if (!accountId.test(account.id || '')) return fail('The sandbox account was unavailable.', 502);
      await query('INSERT OR IGNORE INTO stripe_test_coaches (owner_id, account_id) VALUES (?, ?)', identity.owner, account.id).run();
      link = await query('SELECT account_id FROM stripe_test_coaches WHERE owner_id = ?', identity.owner).first();
    }
    const accountLink = await stripe(env, 'account_links', { account: link.account_id, type: 'account_onboarding', return_url: back, refresh_url: back });
    const target = stripeLink(accountLink.url, 'connect.stripe.com');
    return target ? reply(null, { url: target }) : fail('The Stripe onboarding link was unavailable.', 502);
  }
  const id = uuid.test(data?.id || '') ? data.id : '';
  if (!id) return fail('Select a valid booking.');
  if (action === 'refund') {
    if (!founder(identity, env)) return fail('Founder access required.', 403);
    const payment = await query("SELECT intent_id FROM stripe_test_payments WHERE booking_id = ? AND state = 'paid'", id).first();
    if (!payment?.intent_id) return fail('This booking has no paid sandbox charge.', 409);
    const refund = await stripe(env, 'refunds', { payment_intent: payment.intent_id, reverse_transfer: 'true',
      refund_application_fee: 'true' }, 'academy-test-refund-' + id);
    if (refund.status === 'succeeded') {
      await query("UPDATE stripe_test_payments SET state = 'refunded' WHERE booking_id = ? AND state = 'paid'", id).run();
    }
    return reply(null, { status: refund.status });
  }
  if (action !== 'checkout') return fail('Unsupported sandbox action.', 404);
  const booking = await query(`SELECT t.account_id FROM coaching_requests b JOIN stripe_test_coaches t ON t.owner_id = b.coach_id
    JOIN coach_listings c ON c.owner_id = b.coach_id WHERE b.id = ? AND b.student_id = ? AND b.status = 'accepted'
    AND b.requested_at > ? AND c.status = 'approved'`, id, identity.owner, new Date().toISOString()).first();
  if (!booking) return fail('This session is unavailable or the coach has not connected a sandbox account.', 409);
  const profile = await stripe(env, 'accounts/' + booking.account_id);
  if (profile.capabilities?.transfers !== 'active') return fail('The coach must finish sandbox onboarding first.', 409);
  const cents = Number(env.STRIPE_TEST_CENTS);
  const fee = Number(env.STRIPE_TEST_FEE_CENTS || 0);
  // Reservation and the Stripe idempotency key cover concurrent clicks and
  // a response lost after Stripe created Checkout.
  await query(`INSERT OR IGNORE INTO stripe_test_payments (booking_id, cents, state)
    SELECT id, ?, 'starting' FROM coaching_requests WHERE id = ? AND student_id = ? AND status = 'accepted' AND requested_at > ?`,
  cents, id, identity.owner, new Date().toISOString()).run();
  const payment = await query('SELECT cents, state, redirect FROM stripe_test_payments WHERE booking_id = ?', id).first();
  if (!payment || !['starting', 'open'].includes(payment.state)) return fail('The sandbox checkout is no longer available.', 409);
  if (payment.state === 'open') return reply(null, { url: stripeLink(payment.redirect, 'checkout.stripe.com') });
  const checkout = await stripe(env, 'checkout/sessions', { mode: 'payment', client_reference_id: id,
    success_url: back, cancel_url: back, 'payment_method_types[0]': 'card', 'adaptive_pricing[enabled]': 'false',
    'line_items[0][price_data][currency]': 'usd', 'line_items[0][price_data][unit_amount]': String(payment.cents),
    'line_items[0][price_data][product_data][name]': 'Academy coaching session (sandbox)',
    'line_items[0][quantity]': '1', 'payment_intent_data[transfer_data][destination]': booking.account_id,
    ...(fee ? { 'payment_intent_data[application_fee_amount]': String(fee) } : {}),
  }, 'academy-test-checkout-' + id);
  const target = stripeLink(checkout.url, 'checkout.stripe.com');
  if (checkout.livemode !== false || !target || !/^cs_test_[a-zA-Z0-9]+$/.test(checkout.id || '')) return fail('The sandbox checkout was unavailable.', 502);
  await query("UPDATE stripe_test_payments SET checkout_id = ?, state = 'open', redirect = ? WHERE booking_id = ? AND state = 'starting'", checkout.id, target, id).run();
  return reply(null, { url: target });
}
