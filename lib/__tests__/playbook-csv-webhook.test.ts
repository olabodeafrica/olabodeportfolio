import { createHmac } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { parseSelarCsv } from '../playbook/csv';
import { verifyWebhook } from '../playbook/webhook';

describe('parseSelarCsv', () => {
  it('maps loosely named columns and normalises emails', () => {
    const csv = 'Customer Name,Email Address,Order ID,Purchase Date\nAda O,ADA@Example.com ,SEL-1,2027-01-02\nBayo,bayo@example.com,SEL-2,';
    const r = parseSelarCsv(csv);
    expect(r.skipped).toEqual([]);
    expect(r.rows).toEqual([
      { email: 'ada@example.com', name: 'Ada O', order_id: 'SEL-1', purchased_at: '2027-01-02T00:00:00.000Z' },
      { email: 'bayo@example.com', name: 'Bayo', order_id: 'SEL-2', purchased_at: null },
    ]);
  });
  it('skips bad and duplicate rows and says why', () => {
    const r = parseSelarCsv('email,name\nok@x.com,A\nnot-an-email,B\nOK@x.com,C\n,D');
    expect(r.rows.map(x => x.email)).toEqual(['ok@x.com']);
    expect(r.skipped).toEqual([
      { line: 3, reason: 'Missing or invalid email' },
      { line: 4, reason: 'Duplicate email in file' },
      { line: 5, reason: 'Missing or invalid email' },
    ]);
  });
  it('handles a BOM and reports a missing email column', () => {
    expect(parseSelarCsv('﻿email\na@b.co').rows).toHaveLength(1);
    expect(parseSelarCsv('foo,bar\n1,2').skipped[0].reason).toMatch(/No email column/);
  });
});

describe('verifyWebhook', () => {
  const secret = 's3cret', body = '{"email":"a@b.co"}';
  const h = (o: Record<string, string>) => new Headers(o);
  it('accepts a valid HMAC signature', () => {
    const sig = createHmac('sha256', secret).update(body).digest('hex');
    expect(verifyWebhook(body, h({ 'x-playbook-signature': sig }), secret)).toBe(true);
    expect(verifyWebhook(body, h({ 'x-playbook-signature': `sha256=${sig}` }), secret)).toBe(true);
  });
  it('rejects a signature for a different body', () => {
    const sig = createHmac('sha256', secret).update('other').digest('hex');
    expect(verifyWebhook(body, h({ 'x-playbook-signature': sig }), secret)).toBe(false);
  });
  it('accepts the bearer secret and rejects a wrong one', () => {
    expect(verifyWebhook(body, h({ authorization: `Bearer ${secret}` }), secret)).toBe(true);
    expect(verifyWebhook(body, h({ authorization: 'Bearer nope' }), secret)).toBe(false);
  });
  it('rejects everything when no secret is configured or no credentials are sent', () => {
    expect(verifyWebhook(body, h({ authorization: 'Bearer x' }), undefined)).toBe(false);
    expect(verifyWebhook(body, h({}), secret)).toBe(false);
  });
});
