import type { LLMProvider, LLMMessage, LLMOptions, LLMResponse } from './types';
import { OpenAIProvider } from './openai';
import { AnthropicProvider } from './anthropic';
import { OllamaProvider } from './ollama';
import { DashScopeProvider } from './dashscope';

export type { LLMProvider, LLMMessage, LLMOptions, LLMResponse };

class LLMRouter {
  private providers = new Map<string, LLMProvider>();
  private defaultProviderId: string;

  constructor() {
    this.defaultProviderId = process.env.LLM_DEFAULT_PROVIDER ?? 'openai';
    this.initProviders();
  }

  private initProviders() {
    if (process.env.DASHSCOPE_API_KEY) {
      this.providers.set('dashscope', new DashScopeProvider());
    }
    if (process.env.OPENAI_API_KEY) {
      this.providers.set('openai', new OpenAIProvider());
    }
    if (process.env.ANTHROPIC_API_KEY) {
      this.providers.set('anthropic', new AnthropicProvider());
    }
    this.providers.set('ollama', new OllamaProvider());
  }

  getProvider(id?: string): LLMProvider {
    const providerId = id ?? this.defaultProviderId;
    const provider = this.providers.get(providerId);
    if (!provider) {
      const available = Array.from(this.providers.keys()).join(', ');
      throw new Error(
        `LLM provider "${providerId}" not available. Available: ${available}`
      );
    }
    return provider;
  }

  async chat(
    messages: LLMMessage[],
    options?: LLMOptions & { provider?: string }
  ): Promise<LLMResponse> {
    const provider = this.getProvider(options?.provider);
    return provider.chat(messages, options);
  }

  streamChat(
    messages: LLMMessage[],
    options?: LLMOptions & { provider?: string }
  ): AsyncIterable<string> | null {
    const provider = this.getProvider(options?.provider);
    if (!provider.streamChat) return null;
    return provider.streamChat(messages, options);
  }

  listProviders(): { id: string; name: string }[] {
    return Array.from(this.providers.entries()).map(([id, p]) => ({
      id,
      name: p.name,
    }));
  }
}

const globalForLLM = globalThis as unknown as {
  llmRouter: LLMRouter | undefined;
};

export const llm = globalForLLM.llmRouter ?? new LLMRouter();

if (process.env.NODE_ENV !== 'production') {
  globalForLLM.llmRouter = llm;
}
