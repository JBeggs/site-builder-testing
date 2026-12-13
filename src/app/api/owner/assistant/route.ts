import { NextResponse } from 'next/server';
import { loadSiteConfigFromDisk } from '@/lib/server/load-site-config';
import { proposeOwnerChanges } from '@/lib/server/owner-ai';
import { PublishAuthError } from '@/lib/server/publish-auth';
import { assertCanMutateSite } from '@/lib/server/onboarding-guard';
import { aiConfigured } from '@/lib/server/ai-client';
import { OwnerAssistantOutputError } from '@/lib/server/owner-assistant-output';
import { serverListProducts } from '@/lib/server/backend-server';
import { attachOnboardingResponseMeta } from '@/lib/server/onboarding-api-response';
import { ownerRouteErrorResponse } from '@/lib/server/owner-route-response';
import {
  aiAllowanceResponse,
  isAiAllowanceError,
  ownerAiAuth,
  refundAfterAiFailureOrRethrow,
  reserveOwnerAiEdit,
} from '@/lib/server/ai-usage-guard';
import { featureConsentAccepted } from '@/lib/commerce/feature-consent';
import { ownerEditorTabContext, type OwnerEditorTabId } from '@/lib/owner/owner-editor-tabs';

export async function POST(request: Request) {
  try {
    const { owner } = await assertCanMutateSite(request);
    if (!owner) {
      return NextResponse.json({ error: 'Owner authentication required' }, { status: 401 });
    }
    const config = await loadSiteConfigFromDisk();
    if (!config) {
      return NextResponse.json({ error: 'Site not configured' }, { status: 400 });
    }
    if (!featureConsentAccepted(config, 'ai_assisted_edits')) {
      return NextResponse.json(
        {
          error:
            'AI-assisted edits are off for this site. Turn them on under Settings → Feature choices.',
        },
        { status: 403 }
      );
    }
    const body = (await request.json()) as {
      message: string;
      language?: string;
      history?: { role: 'user' | 'assistant'; content: string }[];
      editorTab?: string;
    };
    const auth = ownerAiAuth(owner);
    const meterGemini = aiConfigured();
    const tabNote = body.editorTab
      ? `${ownerEditorTabContext(body.editorTab as OwnerEditorTabId)} `
      : '';
    const products = await serverListProducts(owner.accessToken, owner.companyId);
    const result = await proposeOwnerChanges({
      products,
      message: tabNote + body.message,
      language: body.language || config.preferredLanguage || 'en',
      config,
      history: body.history || [],
      onBeforeGemini: meterGemini
        ? async () => reserveOwnerAiEdit(auth, 'owner_assistant')
        : undefined,
      onGeminiFailed: meterGemini
        ? async (reservation, aiErr) =>
            refundAfterAiFailureOrRethrow(auth.companyId, auth, reservation, aiErr)
        : undefined,
    });
    const { metered: _m, needsInfoDetail, ...payload } = result;
    if (result.needsInfo) console.warn(`[owner-assistant] ${needsInfoDetail}`);
    return NextResponse.json(payload);
  } catch (err) {
    if (err instanceof OwnerAssistantOutputError) {
      console.error(`[owner-assistant] ${err.detail}`);
      return NextResponse.json(
        attachOnboardingResponseMeta(
          { error: err.message, code: 'assistant_invalid_output' },
          { httpStatus: 502, code: 'assistant_invalid_output' },
          new Error(err.detail)
        ),
        { status: 502 }
      );
    }
    if (isAiAllowanceError(err)) {
      return aiAllowanceResponse(err);
    }
    if (err instanceof PublishAuthError) {
      return ownerRouteErrorResponse(err, {
        status: err.status,
        code: 'owner_auth_failed',
        userMessage: err.message,
      });
    }
    return ownerRouteErrorResponse(err, {
      status: 502,
      code: 'assistant_failed',
      userMessage: 'Assistant failed',
    });
  }
}