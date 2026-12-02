import { getProviderStatus } from '@/lib/seogram/services/providers';
import { jsonResponse } from '@/lib/seogram/http/response';

export const runtime = 'nodejs';

export async function GET() {
  return jsonResponse({ providers: getProviderStatus() });
}
