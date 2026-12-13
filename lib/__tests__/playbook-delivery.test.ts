import { PDFDocument } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { isPlaybookSale, parseBody, parseSale } from '../playbook/selar';
import { copyId, maskEmail, stampLine, stampPdf } from '../playbook/stamp';

describe('maskEmail / stampLine', () => {
  it('masks the address', () => {
    expect(maskEmail('Ada.Obi@Gmail.com')).toBe('a***@g***.com');
    expect(maskEmail('x@mail.co.uk')).toBe('x***@m***.uk');
    expect(maskEmail('nonsense')).toBe('***');
  });
  it('builds the licence line', () => {
    expect(stampLine({ name: 'Ada  Obi', email: 'ada@gmail.com', orderId: 'ORD-42' })).toBe('Licensed to Ada Obi · a***@g***.com · Order ORD-42');
    expect(stampLine({})).toBe('Licensed to the buyer');
  });
  it('clips very long names', () => {
    expect(stampLine({ name: 'A'.repeat(100) }).length).toBeLessThan(60);
  });
});

describe('copyId', () => {
  const base = { userId: 'u1', orderId: 'o1', version: '1' };
  it('is stable, keyed and 10 hex chars', () => {
    expect(copyId('s', base)).toBe(copyId('s', base));
    expect(copyId('s', base)).toMatch(/^[0-9A-F]{10}$/);
    expect(copyId('s', base)).not.toBe(copyId('other', base));
    expect(copyId('s', base)).not.toBe(copyId('s', { ...base, version: '2' }));
    expect(copyId('s', base)).not.toBe(copyId('s', { ...base, userId: 'u2' }));
  });
});

describe('stampPdf', () => {
  it('keeps every page and stamps names with diacritics', async () => {
    const src = await PDFDocument.create();
    for (let i = 0; i < 4; i++) src.addPage([595, 842]);
    const out = await stampPdf(await src.save(), { line: stampLine({ name: 'Ọlábọ̀dé Ṣeun', email: 'o@x.com', orderId: 'A1' }), copyId: 'ABC123DEF4', version: '1' });
    const doc = await PDFDocument.load(out);
    expect(doc.getPageCount()).toBe(4);
    expect(doc.getSubject()).toContain('ABC123DEF4');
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
