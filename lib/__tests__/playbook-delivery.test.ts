import { PDFDocument } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { isPlaybookSale, parseBody, parseSale } from '../playbook/selar';
import { fingerprint, maskEmail, personalFileName, shortName, stampColourFor, stampLine, stampPlaybook } from '../playbook/stamp';

describe('maskEmail / names / stampLine', () => {
  it('masks the address but keeps it recognisable', () => {
    expect(maskEmail('Ada.Obi@Gmail.com')).toBe('ada***@gmail.com');
    expect(maskEmail('xy@mail.co.uk')).toBe('x***@mail.co.uk');
    expect(maskEmail('nonsense')).toBe('***');
  });
  it('shortens names and builds a safe file name', () => {
    expect(shortName('Chidinma Okafor')).toBe('Chidinma O.');
    expect(shortName('Madonna')).toBe('Madonna');
    expect(personalFileName('Ọlábọ̀dé Ṣeun Adéṣínà')).toBe('The-2027-Life-Playbook-by-Olabode-Ogunfuye-for-Olabode-A.pdf');
    expect(personalFileName('')).toBe('The-2027-Life-Playbook-by-Olabode-Ogunfuye.pdf');
  });
  it('builds the licence line', () => {
    expect(stampLine({ name: 'Ada  Obi', email: 'ada@gmail.com', orderId: 'ORD-42' })).toBe('Licensed to Ada Obi · a***@gmail.com · Order ORD-42 · Personal use only');
    expect(stampLine({})).toBe('Licensed to the buyer · Personal use only');
  });
  it('clips very long names', () => {
    expect(stampLine({ name: 'A'.repeat(100) }).length).toBeLessThan(80);
  });
});

describe('fingerprint', () => {
  const b = { email: 'Ada@Gmail.com', orderId: 'o1' };
  it('is stable, keyed, case-insensitive on email, and formatted OLB-XXXXXXXXXXXX', () => {
    expect(fingerprint('s', b)).toBe(fingerprint('s', { email: ' ada@gmail.com ', orderId: 'o1' }));
    expect(fingerprint('s', b)).toMatch(/^OLB-[0-9A-F]{12}$/);
    expect(fingerprint('s', b)).not.toBe(fingerprint('other', b));
    expect(fingerprint('s', b)).not.toBe(fingerprint('s', { ...b, orderId: 'o2' }));
    expect(fingerprint('s', b)).not.toBe(fingerprint('s', { ...b, email: 'bob@gmail.com' }));
  });
});

describe('stampColourFor', () => {
  const same = (a: { red: number; green: number; blue: number }, b: { red: number; green: number; blue: number }) => a.red === b.red && a.green === b.green && a.blue === b.blue;
  const ink = stampColourFor(null);
  it('keeps the muted ink on cream pages', () => {
    expect(same(stampColourFor([0.984, 0.965, 0.933]), ink)).toBe(true);
  });
  it('switches to light text on navy, and dark text on saffron', () => {
    const navy = stampColourFor([0.118, 0.165, 0.227]);
    expect(navy.red).toBeGreaterThan(0.8);
    const saffron = stampColourFor([0.788, 0.541, 0.071]);
    expect(saffron.red).toBeLessThan(0.3);
  });
});

describe('stampPlaybook', () => {
  it('stamps every page including the cover, keeps the page count, and records the fingerprint', async () => {
    const src = await PDFDocument.create();
    for (let i = 0; i < 4; i++) src.addPage([595, 842]);
    const { pdf, fingerprint: fp } = await stampPlaybook(await src.save(), { name: 'Ọlábọ̀dé Ṣeun', email: 'olabode@x.com', orderId: 'A1' }, { secret: 'k', version: '2' });
    const doc = await PDFDocument.load(pdf);
    expect(doc.getPageCount()).toBe(4);
    expect(fp).toMatch(/^OLB-[0-9A-F]{12}$/);
    expect(doc.getSubject()).toContain('Master 2');
    expect(doc.getKeywords()).toContain(fp);
    expect(doc.getTitle()).toContain('licensed to');
  });
});

describe('parseSale', () => {
  it('reads a flat payload', () => {
    const s = parseSale({ email: 'Ada@Example.com', name: 'Ada Obi', order_id: 'S-1', product_name: 'The 2027 Life Playbook', amount: '₦5,000', currency: 'ngn', created_at: '2027-01-02T10:00:00Z' });
    expect(s).toMatchObject({ email: 'ada@example.com', name: 'Ada Obi', orderId: 'S-1', product: 'The 2027 Life Playbook', amount: 5000, currency: 'NGN', purchasedAt: '2027-01-02T10:00:00.000Z' });
  });
  it('reads nested customer/product objects and ignores the seller', () => {
    const s = parseSale({ data: { id: 77, customer: { email: 'b@x.com', name: 'Bayo' }, product: { name: '2027 Life Playbook' }, seller: { email: 'me@olabode.africa', name: 'Olabode' } } });
    expect(s).toMatchObject({ email: 'b@x.com', name: 'Bayo', orderId: '77', product: '2027 Life Playbook' });
  });
  it('does not mistake a customer id for the order id', () => {
    expect(parseSale({ email: 'c@x.com', customer: { id: 'cust_9' } })?.orderId).toBeNull();
  });
  it('joins first and last name', () => {
    expect(parseSale({ customer_email: 'd@x.com', first_name: 'Dayo', last_name: 'Ade' })?.name).toBe('Dayo Ade');
  });
  it('rejects a payload without a valid buyer email', () => {
    expect(parseSale({ name: 'No email' })).toBeNull();
    expect(parseSale({ email: 'not-an-email' })).toBeNull();
    expect(parseSale({ seller: { email: 'me@x.com' } })).toBeNull();
    expect(parseSale(null)).toBeNull();
  });
  it('reads form-encoded bodies', () => {
    expect(parseSale(parseBody('email=e%40x.com&name=Eve&order_id=9', 'application/x-www-form-urlencoded'))).toMatchObject({ email: 'e@x.com', name: 'Eve', orderId: '9' });
    expect(() => parseBody('not json', 'application/json')).toThrow();
  });
});

describe('isPlaybookSale', () => {
  it('only counts the Playbook', () => {
    expect(isPlaybookSale('The 2027 Life Playbook (PDF)', '2027 life playbook')).toBe(true);
    expect(isPlaybookSale('Budget Planner 2026', '2027 life playbook')).toBe(false);
    expect(isPlaybookSale(null, '2027 life playbook')).toBe(true);
    expect(isPlaybookSale('Other thing', 'other, 2027 life playbook')).toBe(true);
  });
});

import { createHmac } from 'node:crypto';
import { authenticateDelivery } from '../playbook/webhook';
import { eventType, isSaleEvent, isTestEvent } from '../playbook/selar';

describe('authenticateDelivery', () => {
  const body = '{"event":"order.completed","data":{"customer":{"email":"a@b.com"}}}';
  const shared = 'my-shared-secret';
  const whsec = 'whsec_' + Buffer.from('0123456789abcdef0123456789abcdef').toString('base64');
  const key = Buffer.from('0123456789abcdef0123456789abcdef');
  const now = () => String(Math.floor(Date.now() / 1000));
  const h = (o: Record<string, string>) => new Headers(o);

  it('accepts the URL secret and Bearer secret', () => {
    expect(authenticateDelivery(body, h({}), shared, [shared])).toMatchObject({ ok: true, via: 'url' });
    expect(authenticateDelivery(body, h({ authorization: `Bearer ${shared}` }), null, [shared])).toMatchObject({ ok: true, via: 'bearer' });
  });
  it('rejects a wrong or missing secret', () => {
    expect(authenticateDelivery(body, h({}), 'nope', [shared]).ok).toBe(false);
    expect(authenticateDelivery(body, h({}), null, [shared]).ok).toBe(false);
    expect(authenticateDelivery(body, h({}), shared, []).ok).toBe(false);
  });
  it('verifies Standard Webhooks signatures made with a whsec_ secret', () => {
    const ts = now(), id = 'msg_1';
    const sig = createHmac('sha256', key).update(`${id}.${ts}.${body}`).digest('base64');
    expect(authenticateDelivery(body, h({ 'webhook-id': id, 'webhook-timestamp': ts, 'webhook-signature': `v1,${sig}` }), null, [whsec])).toMatchObject({ ok: true, via: 'signature' });
    expect(authenticateDelivery(body + ' ', h({ 'webhook-id': id, 'webhook-timestamp': ts, 'webhook-signature': `v1,${sig}` }), null, [whsec]).ok).toBe(false);
  });
  it('verifies a plain HMAC of the body (hex, sha256= prefix) keyed with the secret text', () => {
    const sig = createHmac('sha256', whsec).update(body).digest('hex');
    expect(authenticateDelivery(body, h({ 'x-selar-signature': `sha256=${sig}` }), null, [whsec]).ok).toBe(true);
  });
  it('verifies Stripe-style timestamp.body signatures', () => {
    const ts = now();
    const sig = createHmac('sha256', shared).update(`${ts}.${body}`).digest('hex');
    expect(authenticateDelivery(body, h({ 'x-signature': `t=${ts},v1=${sig}`, 'x-timestamp': ts }), null, [shared]).ok).toBe(true);
  });
  it('rejects a valid signature with a stale timestamp (replay)', () => {
    const ts = String(Math.floor(Date.now() / 1000) - 3600);
    const sig = createHmac('sha256', key).update(`m.${ts}.${body}`).digest('base64');
    const r = authenticateDelivery(body, h({ 'webhook-id': 'm', 'webhook-timestamp': ts, 'webhook-signature': `v1,${sig}` }), null, [whsec]);
    expect(r.ok).toBe(false);
    expect(r.hint).toContain('stale');
  });
  it('rejects a signature made with the wrong secret and explains why, without leaking values', () => {
    const sig = createHmac('sha256', 'other').update(body).digest('hex');
    const r = authenticateDelivery(body, h({ 'x-selar-signature': sig }), 'bad-url-secret', [shared]);
    expect(r.ok).toBe(false);
    expect(r.hint).toContain('x-selar-signature');
    expect(r.hint).not.toContain(sig);
    expect(r.hint).not.toContain('bad-url-secret');
  });
});

describe('event handling', () => {
  it('reads the event type and decides what is a sale', () => {
    expect(eventType({ event: 'order.completed' })).toBe('order.completed');
    expect(eventType({ type: 'Order.Refunded' })).toBe('order.refunded');
    expect(eventType({ email: 'a@b.com' })).toBeNull();
    expect(isSaleEvent('order.completed')).toBe(true);
    expect(isSaleEvent(null)).toBe(true);
    expect(isSaleEvent('order.refunded')).toBe(false);
    expect(isSaleEvent('checkout.abandoned')).toBe(false);
  });
  it('recognises Selar test events', () => {
    expect(isTestEvent({ test: true })).toBe(true);
    expect(isTestEvent({ test: 'true' })).toBe(true);
    expect(isTestEvent({ test: false })).toBe(false);
    expect(isTestEvent({})).toBe(false);
  });
  it('never takes the webhook event id as the order id', () => {
    expect(parseSale({ id: 'evt_01m9pzry5dy2e8pwr8t245sbwd', data: { customer: { email: 'a@b.com' } } })?.orderId).toBeNull();
    expect(parseSale({ id: 'evt_x', data: { order_id: 'ORD-9', customer: { email: 'a@b.com' } } })?.orderId).toBe('ORD-9');
  });
});

import { GOAL_PRESETS, HABIT_IDEAS, REMINDER_TIMES, WORD_IDEAS } from '../playbook/onboarding-presets';
import { formatValue, parseNumber } from '../playbook/format';
import { LIFE_AREAS } from '../playbook-config';
import { validateOnboarding } from '../playbook/onboarding';

describe('onboarding presets', () => {
  it('every area has ideas, and every idea passes the same validation the server runs', () => {
    for (const a of LIFE_AREAS) expect(GOAL_PRESETS[a.id].length).toBeGreaterThan(0);
    for (const [area, list] of Object.entries(GOAL_PRESETS)) {
      for (const p of list) {
        const r = validateOnboarding({
          word: 'Courage', goals: [{ ...p, area, why: '' }], habits: [],
          reminder: { day: 0, time: '18:00', timezone: 'Africa/Lagos', enabled: true },
        });
        expect(r.ok, `${area}: ${p.title}`).toBe(true);
        expect(p.start).not.toBe(p.target);
      }
    }
  });
  it('habit and word ideas fit the limits and reminder times are valid', () => {
    for (const h of HABIT_IDEAS) { expect(h.name.length).toBeLessThanOrEqual(80); expect(h.tiny.length).toBeLessThanOrEqual(140); expect(LIFE_AREAS.some(a => a.id === h.area)).toBe(true); }
    for (const w of WORD_IDEAS) expect(w.length).toBeLessThanOrEqual(40);
    for (const t of REMINDER_TIMES) expect(t.time).toMatch(/^([01]\d|2[0-3]):[0-5]\d$/);
  });
});

describe('number helpers', () => {
  it('formats symbols in front and words after', () => {
    expect(formatValue(500000, '₦')).toBe('₦500,000');
    expect(formatValue(7.4, 'km')).toBe('7.4 km');
    expect(formatValue(12, '')).toBe('12');
  });
  it('parses what people type', () => {
    expect(parseNumber('1,200,000')).toBe(1200000);
    expect(parseNumber(' ₦500000 ')).toBe(500000);
    expect(parseNumber('75.5')).toBe(75.5);
    expect(parseNumber('-3')).toBe(-3);
    expect(Number.isNaN(parseNumber(''))).toBe(true);
    expect(Number.isNaN(parseNumber('abc'))).toBe(true);
  });
});

import { signTicket, verifyTicket } from '../playbook/ticket';

describe('sign-in tickets', () => {
  const t = { e: 'ada@gmail.com', x: Date.now() + 60_000, n: '/2027/onboarding' };
  it('round-trips a valid ticket', () => {
    expect(verifyTicket(signTicket(t, 'k'), 'k')).toEqual(t);
  });
  it('rejects expired, tampered, wrong-key and malformed tickets', () => {
    expect(verifyTicket(signTicket({ ...t, x: Date.now() - 1 }, 'k'), 'k')).toBeNull();
    const good = signTicket(t, 'k');
    const [body, sig] = good.split('.');
    const forged = Buffer.from(JSON.stringify({ ...t, e: 'evil@x.com' })).toString('base64url');
    expect(verifyTicket(`${forged}.${sig}`, 'k')).toBeNull();
    expect(verifyTicket(`${body}.${sig.slice(0, -2)}AA`, 'k')).toBeNull();
    expect(verifyTicket(good, 'other')).toBeNull();
    expect(verifyTicket('garbage', 'k')).toBeNull();
    expect(verifyTicket('', 'k')).toBeNull();
    expect(verifyTicket(null, 'k')).toBeNull();
    expect(verifyTicket(good, '')).toBeNull();
  });
});
