import { z } from 'zod';

/**
 * MCP Events として配信する freee の通知の定義。
 *
 * freee Webhook の `resource` と `action` を 1 対 1 でイベント名に写す。
 * 仕様: https://developer.freee.co.jp/reference/accounting/webhook
 */

const RESOURCES = {
  expense_application: { label: '経費精算', detailPath: '/api/1/expense_applications' },
  approval_request: { label: '各種申請', detailPath: '/api/1/approval_requests' },
  payment_request: { label: '支払依頼', detailPath: '/api/1/payment_requests' },
} as const;

type FreeeResource = keyof typeof RESOURCES;
type FreeeAction = 'created' | 'updated';

const STATUSES = ['draft', 'in_progress', 'approved', 'rejected', 'feedback'] as const;
const APPROVAL_ACTIONS = [
  'draft',
  'apply',
  'approve',
  'force_approve',
  'cancel',
  'reject',
  'feedback',
  'force_feedback',
  'approval_modify',
] as const;

// 絞り込みの引数は既知の値に限るが、配信する値は freee 側で種類が増えても落とさないよう string にする
const eventDataSchema = z.object({
  id: z.number().int().describe('申請 ID'),
  company_id: z.number().int().describe('事業所 ID'),
  status: z.string().describe(`申請の状態（${STATUSES.join(' / ')}）`),
  applicant_id: z.number().int().describe('申請者のユーザー ID'),
  approval_action: z.string().optional().describe('行われた操作（updated のみ）'),
  actor_id: z.number().int().optional().describe('操作したユーザーの ID（updated のみ）'),
  detail_path: z
    .string()
    .describe('詳細を取得する API パス。freee_api_get に company_id と一緒に渡す'),
});

const createdArgumentsSchema = z.object({
  company_id: z.number().int().positive().describe('購読する事業所の ID'),
  status: z.array(z.enum(STATUSES)).min(1).optional().describe('この状態の申請だけを受け取る'),
});

const updatedArgumentsSchema = createdArgumentsSchema.extend({
  approval_action: z
    .array(z.enum(APPROVAL_ACTIONS))
    .min(1)
    .optional()
    .describe('この操作が行われたときだけ受け取る'),
});

export type FreeeEventData = z.infer<typeof eventDataSchema>;
export type FreeeEventArguments = z.infer<typeof updatedArgumentsSchema>;

/** 蓄積する 1 件のイベント。`eventId` は freee の通知 ID。 */
export const storedEventSchema = z.object({
  eventId: z.string().min(1),
  timestamp: z.string(),
  data: eventDataSchema,
});
export type StoredEvent = z.infer<typeof storedEventSchema>;

export interface FreeeEventType {
  name: string;
  description: string;
  inputSchema: typeof createdArgumentsSchema | typeof updatedArgumentsSchema;
  payloadSchema: typeof eventDataSchema;
}

function eventName(resource: FreeeResource, action: FreeeAction): string {
  return `accounting.${resource}.${action}`;
}

export const FREEE_EVENT_TYPES: readonly FreeeEventType[] = (
  Object.keys(RESOURCES) as FreeeResource[]
).flatMap((resource) => [
  {
    name: eventName(resource, 'created'),
    description: `freee 会計の${RESOURCES[resource].label}が作成されたとき。購読者が閲覧できる申請だけが届く`,
    inputSchema: createdArgumentsSchema,
    payloadSchema: eventDataSchema,
  },
  {
    name: eventName(resource, 'updated'),
    description: `freee 会計の${RESOURCES[resource].label}が更新されたとき（申請、承認、差戻しなど）。購読者が閲覧できる申請だけが届く`,
    inputSchema: updatedArgumentsSchema,
    payloadSchema: eventDataSchema,
  },
]);

export function matchesArguments(data: FreeeEventData, args: FreeeEventArguments): boolean {
  const { status, approval_action: actions } = args;
  if (status && !status.some((s) => s === data.status)) return false;
  if (actions && !actions.some((a) => a === data.approval_action)) return false;
  return true;
}

const notificationEnvelopeSchema = z.object({
  id: z.string().min(1).max(200),
  resource: z.string(),
  action: z.string(),
  created_at: z.string(),
});

const notificationBodySchema = eventDataSchema.omit({ detail_path: true });

export type ParsedNotification =
  | { kind: 'event'; name: string; event: StoredEvent }
  | { kind: 'ignored' }
  | { kind: 'invalid' };

/**
 * freee Webhook の本文を、蓄積するイベントに変換する。
 * 配信の対象にしていない resource / action は `ignored` を返す。
 */
export function parseFreeeNotification(body: unknown): ParsedNotification {
  const envelope = notificationEnvelopeSchema.safeParse(body);
  if (!envelope.success) return { kind: 'invalid' };

  const { id, resource, action, created_at } = envelope.data;
  const [domain, resourceName] = resource.split(':');
  if (
    domain !== 'accounting' ||
    !Object.hasOwn(RESOURCES, resourceName ?? '') ||
    (action !== 'created' && action !== 'updated')
  ) {
    return { kind: 'ignored' };
  }

  const key = resourceName as FreeeResource;
  const data = notificationBodySchema.safeParse((body as Record<string, unknown>)[key]);
  const occurredAt = new Date(created_at);
  if (!data.success || Number.isNaN(occurredAt.getTime())) return { kind: 'invalid' };

  return {
    kind: 'event',
    name: eventName(key, action),
    event: {
      eventId: id,
      timestamp: occurredAt.toISOString(),
      data: { ...data.data, detail_path: `${RESOURCES[key].detailPath}/${data.data.id}` },
    },
  };
}
