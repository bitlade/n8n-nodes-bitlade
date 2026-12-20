const test = require('node:test');
const assert = require('node:assert');
const { createHmac } = require('node:crypto');
const { verifyBitladeSignature } = require('../dist/nodes/BitladeTrigger/signature');

const secret = 'whsec_test_123';
const body = '{"id":"evt_1","type":"invoice.paid","livemode":false,"data":{"id":"inv_1"}}';
const now = 1766200000;
const sign = (t, b = body, s = secret) => createHmac('sha256', s).update(`${t}.${b}`).digest('hex');

test('accepts a valid signature', () => {
	assert.deepStrictEqual(verifyBitladeSignature(body, `t=${now},v1=${sign(now)}`, secret, now), { valid: true });
});
test('accepts a Buffer body', () => {
	assert.strictEqual(verifyBitladeSignature(Buffer.from(body), `t=${now},v1=${sign(now)}`, secret, now).valid, true);
});
test('accepts when one of two v1 values matches (secret rotation)', () => {
	const h = `t=${now},v1=${sign(now, body, 'old')},v1=${sign(now)}`;
	assert.strictEqual(verifyBitladeSignature(body, h, secret, now).valid, true);
});
test('rejects a tampered body', () => {
	const r = verifyBitladeSignature(body.replace('inv_1', 'inv_2'), `t=${now},v1=${sign(now)}`, secret, now);
	assert.deepStrictEqual(r, { valid: false, reason: 'signature mismatch' });
});
test('rejects a wrong secret', () => {
	assert.strictEqual(verifyBitladeSignature(body, `t=${now},v1=${sign(now, body, 'x')}`, secret, now).valid, false);
});
test('accepts at the 300s edge, rejects past it (both directions)', () => {
	const t = now - 300;
	assert.strictEqual(verifyBitladeSignature(body, `t=${t},v1=${sign(t)}`, secret, now).valid, true);
	const old = now - 301;
	assert.deepStrictEqual(verifyBitladeSignature(body, `t=${old},v1=${sign(old)}`, secret, now), {
		valid: false, reason: 'timestamp outside tolerance',
	});
	const future = now + 301;
	assert.strictEqual(verifyBitladeSignature(body, `t=${future},v1=${sign(future)}`, secret, now).valid, false);
});
test('rejects missing or malformed headers', () => {
	assert.strictEqual(verifyBitladeSignature(body, undefined, secret, now).valid, false);
	assert.strictEqual(verifyBitladeSignature(body, `v1=${sign(now)}`, secret, now).valid, false);
	assert.strictEqual(verifyBitladeSignature(body, `t=${now}`, secret, now).valid, false);
	assert.strictEqual(verifyBitladeSignature(body, `t=abc,v1=${sign(now)}`, secret, now).valid, false);
	assert.strictEqual(verifyBitladeSignature(body, `t=${now},v1=zz`, secret, now).valid, false);
	assert.strictEqual(verifyBitladeSignature(body, `t=${now},v1=${sign(now).slice(2)}`, secret, now).valid, false);
});
test('rejects when the secret is empty', () => {
	assert.strictEqual(verifyBitladeSignature(body, `t=${now},v1=${sign(now, body, '')}`, '', now).valid, false);
});
