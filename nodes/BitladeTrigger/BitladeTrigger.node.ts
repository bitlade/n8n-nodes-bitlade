import type {
	IDataObject,
	INodeType,
	INodeTypeDescription,
	IWebhookFunctions,
	IWebhookResponseData,
} from 'n8n-workflow';
import { NodeConnectionTypes } from 'n8n-workflow';

import { verifyBitladeSignature } from './signature';

const EVENTS = [
	{ name: 'Invoice Canceled', value: 'invoice.canceled' },
	{ name: 'Invoice Confirming', value: 'invoice.confirming' },
	{ name: 'Invoice Expired', value: 'invoice.expired' },
	{ name: 'Invoice Late Payment', value: 'invoice.late_payment' },
	{ name: 'Invoice Overpaid', value: 'invoice.overpaid' },
	{ name: 'Invoice Paid', value: 'invoice.paid' },
	{ name: 'Invoice Settled', value: 'invoice.settled' },
	{ name: 'Invoice Underpaid', value: 'invoice.underpaid' },
	{ name: 'Refund Requested', value: 'refund.requested' },
	{ name: 'Refund Sent', value: 'refund.sent' },
	{ name: 'Webhook Test', value: 'webhook.test' },
];

export class BitladeTrigger implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Bitlade Trigger',
		name: 'bitladeTrigger',
		icon: 'file:bitlade.svg',
		group: ['trigger'],
		version: 1,
		subtitle: '={{$parameter["events"].join(", ")}}',
		description: 'Starts the workflow when Bitlade sends a signed payment webhook',
		defaults: { name: 'Bitlade Trigger' },
		inputs: [],
		outputs: [NodeConnectionTypes.Main],
		credentials: [{ name: 'bitladeWebhookApi', required: true }],
		webhooks: [
			{
				name: 'default',
				httpMethod: 'POST',
				responseMode: 'onReceived',
				path: 'webhook',
				rawBody: true,
			},
		],
		properties: [
			{
				displayName:
					'Copy the Production URL above into the Bitlade console (Developers > Webhooks > Add endpoint) and paste the webhook secret into the credential. Each endpoint has its own secret.',
				name: 'notice',
				type: 'notice',
				default: '',
			},
			{
				displayName: 'Events',
				name: 'events',
				type: 'multiOptions',
				options: EVENTS,
				default: ['invoice.paid', 'invoice.overpaid'],
				description:
					'Which events start the workflow. Other events are acknowledged with 200 and ignored. Leave empty to receive every event.',
			},
			{
				displayName: 'Livemode',
				name: 'livemode',
				type: 'options',
				options: [
					{ name: 'Live and Test', value: 'any' },
					{ name: 'Live Only', value: 'live' },
					{ name: 'Test Only', value: 'test' },
				],
				default: 'any',
				description: 'Ignore events from the other mode (test vs live keys)',
			},
		],
	};

	async webhook(this: IWebhookFunctions): Promise<IWebhookResponseData> {
		const req = this.getRequestObject();
		const res = this.getResponseObject();
		const credentials = await this.getCredentials('bitladeWebhookApi');
		const secrets = [credentials.secret, credentials.previousSecret]
			.filter((s) => typeof s === 'string' && s.length > 0) as string[];

		const raw = (req as unknown as { rawBody?: Buffer }).rawBody;
		const rawBody = raw ?? Buffer.from(JSON.stringify(req.body ?? {}), 'utf8');
		const header = this.getHeaderData()['bitlade-signature'] as string | undefined;

		let ok = false;
		let reason = 'webhook secret is not set';
		for (const secret of secrets) {
			const r = verifyBitladeSignature(rawBody, header, secret);
			if (r.valid) {
				ok = true;
				break;
			}
			reason = r.reason;
		}
		if (!ok) {
			res.status(401).json({ error: 'invalid signature', reason });
			return { noWebhookResponse: true };
		}

		let event: IDataObject;
		try {
			event = JSON.parse(rawBody.toString('utf8')) as IDataObject;
		} catch {
			res.status(400).json({ error: 'body is not JSON' });
			return { noWebhookResponse: true };
		}

		const events = this.getNodeParameter('events', []) as string[];
		const mode = this.getNodeParameter('livemode', 'any') as string;
		const wrongMode =
			(mode === 'live' && event.livemode !== true) || (mode === 'test' && event.livemode !== false);
		if ((events.length > 0 && !events.includes(event.type as string)) || wrongMode) {
			res.status(200).json({ received: true, ignored: true });
			return { noWebhookResponse: true };
		}

		return { workflowData: [this.helpers.returnJsonArray([event])] };
	}
}
