import { api } from '../../app/api';
import type { ChatUser, Conversation, Message } from './types';

export const chatApi = api.injectEndpoints({
  endpoints: (b) => ({
    getConversations: b.query<Conversation[], void>({
      query: () => '/conversations',
      providesTags: ['Conversation'],
    }),
    getMessages: b.query<{ messages: Message[]; hasMore: boolean }, string>({
      query: (id) => `/conversations/${id}/messages`,
      keepUnusedDataFor: 300,
    }),
    getOlderMessages: b.query<{ messages: Message[]; hasMore: boolean }, { id: string; before: string }>({
      query: ({ id, before }) => ({ url: `/conversations/${id}/messages`, params: { before } }),
    }),
    sendMessage: b.mutation<Message, { id: string; text: string }>({
      query: ({ id, text }) => ({ url: `/conversations/${id}/messages`, method: 'POST', body: { text } }),
    }),
    markRead: b.mutation<{ updated: number }, string>({
      query: (id) => ({ url: `/conversations/${id}/read`, method: 'POST' }),
    }),
    createConversation: b.mutation<Conversation, { userId: string } | { name: string; participants: string[] }>({
      query: (body) => ({ url: '/conversations', method: 'POST', body }),
      invalidatesTags: ['Conversation'],
    }),
    searchUsers: b.query<ChatUser[], string>({
      query: (search) => ({ url: '/users', params: { search } }),
    }),
  }),
});

export const {
  useGetConversationsQuery,
  useGetMessagesQuery,
  useLazyGetOlderMessagesQuery,
  useSendMessageMutation,
  useMarkReadMutation,
  useCreateConversationMutation,
  useSearchUsersQuery,
} = chatApi;
