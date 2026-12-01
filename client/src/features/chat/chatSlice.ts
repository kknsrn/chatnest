import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

interface TypingUser {
  userId: string;
  name: string;
}

interface ChatState {
  activeId: string | null;
  online: string[];
  typing: Record<string, TypingUser[]>;
  connected: boolean;
}

const initialState: ChatState = { activeId: null, online: [], typing: {}, connected: false };

const chatSlice = createSlice({
  name: 'chat',
  initialState,
  reducers: {
    setActive(state, action: PayloadAction<string | null>) {
      state.activeId = action.payload;
    },
    setOnline(state, action: PayloadAction<string[]>) {
      state.online = action.payload;
    },
    setConnected(state, action: PayloadAction<boolean>) {
      state.connected = action.payload;
    },
    setTyping(state, action: PayloadAction<{ conversationId: string; userId: string; name: string; isTyping: boolean }>) {
      const { conversationId, userId, name, isTyping } = action.payload;
      const list = (state.typing[conversationId] || []).filter((t) => t.userId !== userId);
      if (isTyping) list.push({ userId, name });
      state.typing[conversationId] = list;
    },
    reset() {
      return initialState;
    },
  },
});

export const { setActive, setOnline, setConnected, setTyping, reset } = chatSlice.actions;
export default chatSlice.reducer;
