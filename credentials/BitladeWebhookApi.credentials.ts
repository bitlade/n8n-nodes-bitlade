import type { ICredentialType, INodeProperties } from 'n8n-workflow';

export class BitladeWebhookApi implements ICredentialType {
	name = 'bitladeWebhookApi';

	displayName = 'Bitlade Webhook API';

	icon = 'file:bitlade.svg' as const;

	documentationUrl = 'https://docs.bitlade.com/webhooks';

	properties: INodeProperties[] = [
		{
			displayName: 'Webhook Secret',
			name: 'secret',
			type: 'string',
			typeOptions: { password: true },
			default: '',
			required: true,
			description: 'From the Bitlade console, Developers > Webhooks. Used to verify the Bitlade-Signature header.',
		},
		{
			displayName: 'Previous Secret',
			name: 'previousSecret',
			type: 'string',
			typeOptions: { password: true },
			default: '',
			description: 'Optional. Keep the old secret here while you rotate it.',
		},
	];
}
