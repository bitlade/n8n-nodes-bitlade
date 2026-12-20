import { createHmac, timingSafeEqual } from 'crypto';

export const SIGNATURE_TOLERANCE_SECONDS = 300;

export type SignatureResult = { valid: true } | { valid: false; reason: string };

/**
 * Verifies a Bitlade-Signature header: "t=<unix seconds>,v1=<hex>[,v1=<hex>]".
 * v1 = hex(HMAC_SHA256(secret, t + "." + rawBody)). One matching v1 is enough
 * (two are sent while a secret is being rotated).
 */
export function verifyBitladeSignature(
	rawBody: Buffer | string,
	header: string | undefined,
	secret: string,
	nowSeconds: number = Math.floor(Date.now() / 1000),
	toleranceSeconds: number = SIGNATURE_TOLERANCE_SECONDS,
): SignatureResult {
	if (!secret) return { valid: false, reason: 'webhook secret is not set' };
	if (!header) return { valid: false, reason: 'missing Bitlade-Signature header' };

	let t: string | undefined;
	const v1: string[] = [];
	for (const part of header.split(',')) {
		const i = part.indexOf('=');
		if (i < 0) continue;
		const key = part.slice(0, i).trim();
		const value = part.slice(i + 1).trim();
		if (key === 't') t = value;
		else if (key === 'v1') v1.push(value);
	}
	if (!t || !/^\d+$/.test(t)) return { valid: false, reason: 'missing or bad timestamp' };
	if (v1.length === 0) return { valid: false, reason: 'missing v1 signature' };
	if (Math.abs(nowSeconds - Number(t)) > toleranceSeconds) {
		return { valid: false, reason: 'timestamp outside tolerance' };
	}

	const body = typeof rawBody === 'string' ? Buffer.from(rawBody, 'utf8') : rawBody;
	const expected = createHmac('sha256', secret)
		.update(Buffer.concat([Buffer.from(t + '.', 'utf8'), body]))
		.digest();

	for (const sig of v1) {
		if (!/^[0-9a-fA-F]+$/.test(sig) || sig.length !== expected.length * 2) continue;
		if (timingSafeEqual(Buffer.from(sig, 'hex'), expected)) return { valid: true };
	}
	return { valid: false, reason: 'signature mismatch' };
}
