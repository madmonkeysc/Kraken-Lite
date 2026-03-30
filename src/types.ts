export interface Message {
  role: 'user' | 'assistant';
  content: string;
  images?: string[]; 
}

export interface ChatSession {
  id: string;
  title: string;
  updatedAt: number;
  messages: Message[];
}

export interface InferenceOptions {
  temperature: number;
  num_ctx: number;
  top_p: number;
  repeat_penalty: number;
}
