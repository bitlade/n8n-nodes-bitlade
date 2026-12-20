import type {
	IDataObject,
	IExecuteFunctions,
	IHttpRequestMethods,
	IHttpRequestOptions,
	INodeExecutionData,
	INodeType,
	INodeTypeDescription,
} from 'n8n-workflow';
import { NodeApiError, NodeConnectionTypes, NodeOperationError } from 'n8n-workflow';

const show = (operation: string[], resource: string[] = ['invoice']) => ({
	displayOptions: { show: { resource, operation } },
});

export class Bitlade implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Bitlade',
		name: 'bitlade',
		icon: 'file:bitlade.svg',
		group: ['transform'],
		version: 1,
		subtitle: '={{$parameter["operation"] + ": " + $parameter["resource"]}}',
		description: 'Accept crypto payments with Bitlade: invoices, checkout links and test payments',
		defaults: { name: 'Bitlade' },
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		usableAsTool: true,
		credentials: [{ name: 'bitladeApi', required: true }],
		properties: [
			{
				displayName: 'Resource',
				name: 'resource',
				type: 'options',
				noDataExpression: true,
				options: [
					{ name: 'Invoice', value: 'invoice' },
					{ name: 'Payment Link', value: 'paymentLink' },
				],
				default: 'invoice',
			},
			{
				displayName: 'Operation',
				name: 'operation',
				type: 'options',
				noDataExpression: true,
				displayOptions: { show: { resource: ['invoice'] } },
				options: [
					{ name: 'Create', value: 'create', description: 'Create an invoice', action: 'Create an invoice' },
					{ name: 'Get', value: 'get', description: 'Get an invoice', action: 'Get an invoice' },
					{ name: 'Get Many', value: 'getAll', description: 'List invoices', action: 'Get many invoices' },
					{
						name: 'Simulate Payment',
						value: 'simulate',
						description: 'Test keys only: move a test invoice to a status and fire the real webhook',
						action: 'Simulate a payment',
					},
				],
				default: 'create',
			},
			{
				displayName: 'Operation',
				name: 'operation',
				type: 'options',
				noDataExpression: true,
				displayOptions: { show: { resource: ['paymentLink'] } },
				options: [
					{
						name: 'Create',
						value: 'create',
						description: 'Create a reusable payment link (many customers can pay it)',
						action: 'Create a payment link',
					},
					{ name: 'Deactivate', value: 'deactivate', description: 'Turn a payment link off', action: 'Deactivate a payment link' },
					{ name: 'Get', value: 'get', description: 'Get a payment link', action: 'Get a payment link' },
					{ name: 'Get Many', value: 'getAll', description: 'List payment links', action: 'Get many payment links' },
				],
				default: 'create',
			},
			// create (invoice and payment link)
			{
				displayName: 'Amount',
				name: 'amount',
				type: 'string',
				required: true,
				default: '',
				placeholder: '49.90',
				description: 'Decimal amount in the chosen currency. Minimum payment is $1 ($10 on BTC and ETH).',
				...show(['create']),
			},
			{
				displayName: 'Currency',
				name: 'currency',
				type: 'string',
				required: true,
				default: 'USD',
				description: 'Any enabled fiat or coin code, for example USD, EUR, TRY or USDT',
				...show(['create']),
			},
			{
				displayName: 'Additional Fields',
				name: 'additionalFields',
				type: 'collection',
				placeholder: 'Add Field',
				default: {},
				...show(['create']),
				options: [
					{
						displayName: 'Allowed Assets',
						name: 'assets',
						type: 'string',
						default: '',
						placeholder: 'USDT_TRON,BTC',
						description: 'Comma-separated asset codes to offer. Empty offers every enabled asset.',
					},
					{ displayName: 'Cancel URL', name: 'cancel_url', type: 'string', default: '' },
					{
						displayName: 'Customer Email',
						name: 'customer_email',
						type: 'string',
						placeholder: 'name@email.com',
						default: '',
					},
					{ displayName: 'Description', name: 'description', type: 'string', default: '' },
					{
						displayName: 'Idempotency Key',
						name: 'idempotencyKey',
						type: 'string',
						default: '',
						description: 'Same key returns the same invoice instead of creating a second one',
					},
					{
						displayName: 'Metadata (JSON)',
						name: 'metadata',
						type: 'json',
						default: '{}',
						description: 'Your own data, returned on the invoice and in webhooks (for example a Telegram user ID)',
					},
					{ displayName: 'Order ID', name: 'order_id', type: 'string', default: '' },
					{ displayName: 'Redirect URL', name: 'redirect_url', type: 'string', default: '' },
				],
			},
			// payment link
			{
				displayName: 'Name',
				name: 'linkName',
				type: 'string',
				required: true,
				default: '',
				placeholder: 'Pro plan',
				description: 'Shown to the customer on the checkout',
				...show(['create'], ['paymentLink']),
			},
			{
				displayName: 'Amount',
				name: 'linkAmount',
				type: 'string',
				default: '',
				placeholder: '49.90',
				description: 'Fixed amount. Leave empty to let the customer type the amount (you can prefill it with ?amount= on the URL).',
				...show(['create'], ['paymentLink']),
			},
			{
				displayName: 'Currency',
				name: 'linkCurrency',
				type: 'string',
				default: 'USD',
				...show(['create'], ['paymentLink']),
			},
			{
				displayName: 'Additional Fields',
				name: 'linkFields',
				type: 'collection',
				placeholder: 'Add Field',
				default: {},
				...show(['create'], ['paymentLink']),
				options: [
					{ displayName: 'Allowed Assets', name: 'assets', type: 'string', default: '', placeholder: 'USDT_TRON,BTC' },
					{ displayName: 'Cancel URL', name: 'cancel_url', type: 'string', default: '' },
					{ displayName: 'Description', name: 'description', type: 'string', default: '' },
					{
						displayName: 'Metadata (JSON)',
						name: 'metadata',
						type: 'json',
						default: '{}',
						description: 'Copied to every invoice the link creates',
					},
					{ displayName: 'Redirect URL', name: 'redirect_url', type: 'string', default: '' },
				],
			},
			{
				displayName: 'Payment Link ID',
				name: 'linkId',
				type: 'string',
				required: true,
				default: '',
				placeholder: 'pl_...',
				...show(['get', 'deactivate'], ['paymentLink']),
			},
			{
				displayName: 'Only Active',
				name: 'onlyActive',
				type: 'boolean',
				default: false,
				...show(['getAll'], ['paymentLink']),
			},
			// get / simulate
			{
				displayName: 'Invoice ID',
				name: 'invoiceId',
				type: 'string',
				required: true,
				default: '',
				placeholder: 'inv_...',
				...show(['get', 'simulate']),
			},
			{
				displayName: 'Status',
				name: 'status',
				type: 'options',
				options: [
					{ name: 'Confirming', value: 'confirming' },
					{ name: 'Expired', value: 'expired' },
					{ name: 'Overpaid', value: 'overpaid' },
					{ name: 'Paid', value: 'paid' },
					{ name: 'Underpaid', value: 'underpaid' },
				],
				default: 'paid',
				description: 'Status to move the test invoice to. Works only with tp_test_ keys.',
				...show(['simulate']),
			},
			// getAll
			{
				displayName: 'Return All',
				name: 'returnAll',
				type: 'boolean',
				default: false,
				description: 'Whether to return all results or only up to a given limit',
				...show(['getAll']),
			},
			{
				displayName: 'Limit',
				name: 'limit',
				type: 'number',
				typeOptions: { minValue: 1 },
				default: 50,
				description: 'Max number of results to return',
				displayOptions: { show: { resource: ['invoice'], operation: ['getAll'], returnAll: [false] } },
			},
			{
				displayName: 'Filters',
				name: 'filters',
				type: 'collection',
				placeholder: 'Add Filter',
				default: {},
				...show(['getAll']),
				options: [
					{
						displayName: 'Status',
						name: 'status',
						type: 'options',
						options: [
							{ name: 'Canceled', value: 'canceled' },
							{ name: 'Confirming', value: 'confirming' },
							{ name: 'Expired', value: 'expired' },
							{ name: 'Overpaid', value: 'overpaid' },
							{ name: 'Paid', value: 'paid' },
							{ name: 'Pending', value: 'pending' },
							{ name: 'Underpaid', value: 'underpaid' },
						],
						default: 'paid',
					},
				],
			},
		],
	};

	async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
		const items = this.getInputData();
		const out: INodeExecutionData[] = [];
		const credentials = await this.getCredentials('bitladeApi');
		const baseURL = ((credentials.baseUrl as string) || 'https://api.bitlade.com').replace(/\/+$/, '');

		const call = async (
			method: IHttpRequestMethods,
			url: string,
			body?: IDataObject,
			qs?: IDataObject,
			headers?: IDataObject,
		): Promise<IDataObject> => {
			const options: IHttpRequestOptions = { method, baseURL, url, json: true, qs, headers: headers as never };
			if (body) options.body = body;
			try {
				return (await this.helpers.httpRequestWithAuthentication.call(this, 'bitladeApi', options)) as IDataObject;
			} catch (error) {
				throw new NodeApiError(this.getNode(), error as never);
			}
		};

		for (let i = 0; i < items.length; i++) {
			try {
				const resource = this.getNodeParameter('resource', i) as string;
				const operation = this.getNodeParameter('operation', i) as string;

				if (resource === 'paymentLink') {
					if (operation === 'create') {
						const extra = this.getNodeParameter('linkFields', i, {}) as IDataObject;
						const body: IDataObject = {
							name: (this.getNodeParameter('linkName', i) as string).trim(),
							currency: ((this.getNodeParameter('linkCurrency', i) as string) || 'USD').trim().toUpperCase(),
						};
						const amount = String(this.getNodeParameter('linkAmount', i, '')).trim();
						if (amount) body.amount = amount;
						for (const k of ['description', 'redirect_url', 'cancel_url']) {
							if (extra[k]) body[k] = extra[k];
						}
						if (extra.assets) body.assets = String(extra.assets).split(',').map((s) => s.trim()).filter(Boolean);
						if (extra.metadata) {
							const m = typeof extra.metadata === 'string' ? JSON.parse(extra.metadata) : extra.metadata;
							if (m && Object.keys(m).length) body.metadata = m;
						}
						out.push({ json: await call('POST', '/v1/payment_links', body), pairedItem: { item: i } });
					} else if (operation === 'get' || operation === 'deactivate') {
						const id = encodeURIComponent(this.getNodeParameter('linkId', i) as string);
						const json = operation === 'get' ? await call('GET', `/v1/payment_links/${id}`) : await call('PATCH', `/v1/payment_links/${id}`, { active: false });
						out.push({ json, pairedItem: { item: i } });
					} else if (operation === 'getAll') {
						const qs = this.getNodeParameter('onlyActive', i, false) ? { active: 'true' } : undefined;
						const page = await call('GET', '/v1/payment_links', undefined, qs);
						for (const l of (page.data as IDataObject[]) ?? []) out.push({ json: l, pairedItem: { item: i } });
					} else {
						throw new NodeOperationError(this.getNode(), `Unknown operation ${operation}`, { itemIndex: i });
					}
				} else if (operation === 'create') {
					const extra = this.getNodeParameter('additionalFields', i, {}) as IDataObject;
					const body: IDataObject = {
						amount: String(this.getNodeParameter('amount', i)).trim(),
						currency: (this.getNodeParameter('currency', i) as string).trim().toUpperCase(),
					};
					for (const k of ['order_id', 'description', 'customer_email', 'redirect_url', 'cancel_url']) {
						if (extra[k]) body[k] = extra[k];
					}
					if (extra.assets) {
						body.assets = String(extra.assets).split(',').map((s) => s.trim()).filter(Boolean);
					}
					if (extra.metadata) {
						const m = typeof extra.metadata === 'string' ? JSON.parse(extra.metadata) : extra.metadata;
						if (m && Object.keys(m).length) body.metadata = m;
					}
					const headers = extra.idempotencyKey ? { 'Idempotency-Key': extra.idempotencyKey } : undefined;
					out.push({ json: await call('POST', '/v1/invoices', body, undefined, headers), pairedItem: { item: i } });
				} else if (operation === 'get') {
					const id = encodeURIComponent(this.getNodeParameter('invoiceId', i) as string);
					out.push({ json: await call('GET', `/v1/invoices/${id}`), pairedItem: { item: i } });
				} else if (operation === 'simulate') {
					const id = encodeURIComponent(this.getNodeParameter('invoiceId', i) as string);
					const status = this.getNodeParameter('status', i) as string;
					out.push({ json: await call('POST', `/v1/invoices/${id}/simulate`, { status }), pairedItem: { item: i } });
				} else if (operation === 'getAll') {
					const returnAll = this.getNodeParameter('returnAll', i) as boolean;
					const limit = returnAll ? Infinity : (this.getNodeParameter('limit', i) as number);
					const filters = this.getNodeParameter('filters', i, {}) as IDataObject;
					let after: string | undefined;
					let got = 0;
					for (;;) {
						const qs: IDataObject = { limit: Math.min(100, limit - got) };
						if (filters.status) qs.status = filters.status;
						if (after) qs.starting_after = after;
						const page = await call('GET', '/v1/invoices', undefined, qs);
						const data = (page.data as IDataObject[]) ?? [];
						for (const inv of data) out.push({ json: inv, pairedItem: { item: i } });
						got += data.length;
						if (!page.has_more || data.length === 0 || got >= limit) break;
						after = data[data.length - 1].id as string;
					}
				} else {
					throw new NodeOperationError(this.getNode(), `Unknown operation ${operation}`, { itemIndex: i });
				}
			} catch (error) {
				if (this.continueOnFail()) {
					out.push({ json: { error: (error as Error).message }, pairedItem: { item: i } });
					continue;
				}
				throw error;
			}
		}
		return [out];
	}
}
