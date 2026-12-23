const test = require('node:test');
const assert = require('node:assert');
const { createHmac } = require('node:crypto');
const { BitladeTrigger } = require('../dist/nodes/BitladeTrigger/BitladeTrigger.node');

const secret = 'whsec_test_123';
function ctx(body, header, params = {}) {
	const res = { code: 200, payload: null, status(c) { this.code = c; return this; }, json(p) { this.payload = p; } };
	const p = { events: ['invoice.paid'], livemode: 'any', ...params };
	return {
		res,
		self: {
			getRequestObject: () => ({ rawBody: Buffer.from(body), body: JSON.parse(body) }),
			getResponseObject: () => res,
			getCredentials: async () => ({ secret, previousSecret: '' }),
			getHeaderData: () => (header ? { 'bitlade-signature': header } : {}),
			getNodeParameter: (n) => p[n],
			helpers: { returnJsonArray: (a) => a.map((json) => ({ json })) },
		},
	};
}
const sig = (b, t = Math.floor(Date.now() / 1000)) => `t=${t},v1=${createHmac('sha256', secret).update(`${t}.${b}`).digest('hex')}`;
const paid = JSON.stringify({ id: 'evt_1', type: 'invoice.paid', livemode: false, data: { id: 'inv_1' } });

test('valid paid event starts the workflow', async () => {
	const { self } = ctx(paid, sig(paid));
	const r = await new BitladeTrigger().webhook.call(self);
	assert.strictEqual(r.workflowData[0][0].json.data.id, 'inv_1');
});
test('bad signature gets 401 and does not start', async () => {
	const { self, res } = ctx(paid, sig(paid).replace(/v1=(.)/, (_, c) => `v1=${c === '0' ? '1' : '0'}`));
	const r = await new BitladeTrigger().webhook.call(self);
	assert.strictEqual(res.code, 401);
	assert.deepStrictEqual(r, { noWebhookResponse: true });
});
test('stale timestamp gets 401', async () => {
	const { self, res } = ctx(paid, sig(paid, Math.floor(Date.now() / 1000) - 400));
	await new BitladeTrigger().webhook.call(self);
	assert.strictEqual(res.code, 401);
});
test('unselected event is acknowledged with 200 and ignored', async () => {
	const b = JSON.stringify({ id: 'evt_2', type: 'invoice.expired', livemode: false, data: {} });
	const { self, res } = ctx(b, sig(b));
	const r = await new BitladeTrigger().webhook.call(self);
	assert.strictEqual(res.code, 200);
	assert.strictEqual(r.workflowData, undefined);
});
test('live-only filter ignores test events', async () => {
	const { self } = ctx(paid, sig(paid), { livemode: 'live' });
	const r = await new BitladeTrigger().webhook.call(self);
	assert.strictEqual(r.workflowData, undefined);
});
