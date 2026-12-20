import type {
	IAuthenticateGeneric,
	ICredentialTestRequest,
	ICredentialType,
	INodeProperties,
} from 'n8n-workflow';

export class BitladeApi implements ICredentialType {
	name = 'bitladeApi';

	displayName = 'Bitlade API';

	icon = 'file:bitlade.svg' as const;

	documentationUrl = 'https://docs.bitlade.com/n8n';

	properties: INodeProperties[] = [
		{
			displayName: 'API Key',
			name: 'apiKey',
			type: 'string',
			typeOptions: { password: true },
			default: '',
			required: true,
			description:
				'Secret key from the Bitlade console (Developers > API keys). Keys starting with tp_test_ work in test mode and never move real money.',
		},
		{
			displayName: 'Base URL',
			name: 'baseUrl',
			type: 'string',
			default: 'https://api.bitlade.com',
			description: 'Leave as is unless Bitlade support gave you another URL',
		},
	];

	authenticate: IAuthenticateGeneric = {
		type: 'generic',
		properties: {
			headers: {
				Authorization: '=Bearer {{$credentials.apiKey}}',
			},
		},
	};

	test: ICredentialTestRequest = {
		request: {
			baseURL: '={{$credentials.baseUrl}}',
			url: '/v1/invoices',
			qs: { limit: 1 },
		},
	};
}
