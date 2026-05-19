// SSE イベント・スナップショット・chat リクエストの共有型。

export interface ServerSnapshot {
  id: string;
  name: string;
  label: string;
  online: boolean;
  error?: string;
  // サーバー側でカウンタ差分から算出した瞬間値
  tokensPerSec: number; // Δtokens_predicted_total / Δt
  promptTokensPerSec: number; // Δprompt_tokens_total / Δt
  // Prometheus ゲージ（瞬間値）
  predictedTokensSecondsGauge: number; // llamacpp:predicted_tokens_seconds
  promptTokensSecondsGauge: number; // llamacpp:prompt_tokens_seconds
  requestsProcessing: number; // llamacpp:requests_processing
  requestsDeferred: number; // llamacpp:requests_deferred
  kvCacheUsageRatio: number | null; // llamacpp:kv_cache_usage_ratio（無い場合 null）
  // 累積カウンタ（表示用）
  tokensPredictedTotal: number;
  promptTokensTotal: number;
  nDecodeTotal: number;
  // /slots 由来
  slotsBusy: number;
  slotsTotal: number;
}

export interface MetricsTick {
  t: number; // emit 時刻 Date.now()
  servers: ServerSnapshot[]; // LLAMA_SERVERS と同じ順
}

export interface ChatRequestBody {
  serverId: string; // 'a' | 'b'
  prompt: string;
  maxTokens?: number;
}

export interface PropsInfo {
  id: string;
  online: boolean;
  modelAlias?: string;
  nCtx?: number;
  totalSlots?: number;
  error?: string;
}
