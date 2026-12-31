import { ASSISTANT_LIMITS, isReadTool, PROPOSE_TOOL } from './assistantTools';

export const ASSISTANT_TEXTS = {
  title: 'Khazin',
  open: 'Falar com o Khazin',
  placeholder: 'Pergunte sobre seus gastos',
  send: 'Enviar',
  stop: 'Parar',
  newChat: 'Nova conversa',
  thinking: 'Pensando',
  hello: 'Olá!',
  greeting: (name: string) => {
    const [first] = name.trim().split(/\s+/);
    return first
      ? `Olá, ${first}! O que vamos olhar?`
      : 'Olá! O que vamos olhar?';
  },
  suggestions: [
    'Onde gastei mais este mês?',
    'Como foi meu ano?',
    'Onde dá para economizar?',
  ],
  consentTitle: 'Seus dados vão para a Anthropic',
  consentBody:
    'Para responder, o Khazin envia lançamentos, categorias, metas e objetivos deste espaço à Anthropic, que opera o modelo de IA. As pessoas do espaço vão como "membro 1", "membro 2", e o e-mail não é enviado. O que estiver escrito no nome de um lançamento vai como está.',
  close: 'Fechar',
  back: 'Voltar',
  requestedTitle: 'Alguém deste espaço quer usar o Khazin',
  waitingTitle: 'Falta o aceite de quem divide o espaço',
  waiting: (count: number) =>
    count === 1
      ? 'Uma pessoa deste espaço ainda não aceitou o envio dos dados. O Khazin só lê os lançamentos depois que todos aceitam.'
      : `${count} pessoas deste espaço ainda não aceitaram o envio dos dados. O Khazin só lê os lançamentos depois que todos aceitam.`,
  tooLarge:
    'Resultado grande demais. Peça de novo com um filtro: categoria, texto ou só gastos.',
  consentAccept: 'Aceitar e continuar',
  proposalShown: 'Proposta mostrada à pessoa na tela. Ela ainda não confirmou.',
  tooLong: 'A conversa ficou longa demais. Comece uma nova.',
  refused: 'O Khazin não pôde responder a esse pedido.',
  cutShort: 'A resposta foi cortada. Peça para continuar.',
  broken: 'O Khazin não conseguiu responder. Tente de novo.',
} as const;

export interface ToolUse {
  type: 'tool_use';
  id: string;
  name: string;
  input: unknown;
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: unknown;
}

export interface ModelTurn {
  content: unknown[];
  stopReason: string | null;
}

export interface ToolOutcome {
  result: unknown;
  failed?: boolean;
}

export interface TurnOptions {
  messages: ChatMessage[];
  ask(messages: ChatMessage[]): Promise<ModelTurn>;
  read(name: string, input: unknown): ToolOutcome;
  propose(input: unknown): ToolOutcome;
  onMessages(messages: ChatMessage[]): void;
}

const isToolUse = (block: unknown): block is ToolUse =>
  (block as { type?: unknown } | null)?.type === 'tool_use';

export function textOf(content: unknown): string {
  if (typeof content === 'string') return content;
  if (!Array.isArray(content)) return '';
  return content
    .map((block: { type?: unknown; text?: unknown }) =>
      block.type === 'text' && typeof block.text === 'string' ? block.text : '',
    )
    .join('');
}

const fits = (messages: ChatMessage[]): boolean =>
  messages.length < ASSISTANT_LIMITS.maxMessages &&
  JSON.stringify(messages).length <= ASSISTANT_LIMITS.maxConversationChars;

export async function runAssistantTurn(
  options: TurnOptions,
): Promise<string | null> {
  let messages = options.messages;
  for (let round = 0; round < ASSISTANT_LIMITS.maxRounds; round += 1) {
    if (!fits(messages)) return ASSISTANT_TEXTS.tooLong;
    const turn = await options.ask(messages);
    const cut = turn.stopReason === 'max_tokens';
    const said = cut
      ? turn.content.filter((block) => !isToolUse(block))
      : turn.content;
    if (said.length > 0) {
      messages = [...messages, { role: 'assistant', content: said }];
      options.onMessages(messages);
    }
    if (turn.stopReason === 'refusal') return ASSISTANT_TEXTS.refused;
    if (cut) return ASSISTANT_TEXTS.cutShort;
    if (turn.stopReason !== 'tool_use') return null;
    const results = turn.content.filter(isToolUse).map((call) => {
      const outcome =
        call.name === PROPOSE_TOOL
          ? options.propose(call.input)
          : isReadTool(call.name)
            ? options.read(call.name, call.input)
            : {
                result: `Ferramenta desconhecida: ${call.name}.`,
                failed: true,
              };
      const content =
        typeof outcome.result === 'string'
          ? outcome.result
          : JSON.stringify(outcome.result);
      const small = content.length <= ASSISTANT_LIMITS.maxToolResultChars;
      return {
        type: 'tool_result',
        tool_use_id: call.id,
        content: small ? content : ASSISTANT_TEXTS.tooLarge,
        ...((outcome.failed || !small) && { is_error: true }),
      };
    });
    messages = [...messages, { role: 'user', content: results }];
    options.onMessages(messages);
  }
  return ASSISTANT_TEXTS.tooLong;
}

export type GuideStep = 'locked' | 'consent' | 'waiting' | 'chat' | 'restart';

export const GUIDE_STEP_DEPTH: Record<GuideStep, number> = {
  locked: 0,
  consent: 0,
  waiting: 1,
  chat: 1,
  restart: 2,
};

export function guideStep(
  status: {
    consented: boolean;
    waiting: number;
    allowed: boolean;
    requested: boolean;
  } | null,
  restarting: boolean,
): GuideStep {
  if (status && !status.allowed && !status.requested) return 'locked';
  if (!status?.consented) return 'consent';
  if (status.waiting > 0) return 'waiting';
  return restarting ? 'restart' : 'chat';
}
