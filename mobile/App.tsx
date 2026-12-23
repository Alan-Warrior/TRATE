import { StatusBar } from 'expo-status-bar';
import { useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  type ScrollViewInstance,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

type Message = {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  failed?: boolean;
};

const API_URL = process.env.EXPO_PUBLIC_API_URL;
const INITIAL_MESSAGE: Message = {
  id: 'welcome',
  role: 'assistant',
  content: 'Welcome to TRATE. Ask me anything, or pick a prompt to get started.',
};
const SUGGESTIONS = [
  'Help me plan my day',
  'Explain something simply',
  'Give me a creative idea',
];

export default function App() {
  const [messages, setMessages] = useState<Message[]>([INITIAL_MESSAGE]);
  const [draft, setDraft] = useState('');
  const [isSending, setIsSending] = useState(false);
  const scrollView = useRef<ScrollViewInstance>(null);
  const messageSequence = useRef(0);

  function nextMessageId(role: string) {
    messageSequence.current += 1;
    return `${messageSequence.current}-${role}`;
  }

  async function sendMessage(text = draft) {
    const content = text.trim();
    if (!content || isSending) return;

    const userMessage: Message = {
      id: nextMessageId('user'),
      role: 'user',
      content,
    };
    const conversation = [
      ...messages.filter(
        (message) => message.id !== INITIAL_MESSAGE.id && !message.failed,
      ),
      userMessage,
    ];

    setMessages((current) => [...current, userMessage]);
    setDraft('');
    setIsSending(true);

    try {
      if (!API_URL) {
        throw new Error(
          'Connect the app to your server by setting EXPO_PUBLIC_API_URL in mobile/.env.local.',
        );
      }

      const response = await fetch(`${API_URL.replace(/\/$/, '')}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: conversation.slice(-20).map(({ role, content: message }) => ({
            role,
            content: message,
          })),
        }),
      });

      const result: { reply?: string; error?: string } = await response.json();
      if (!response.ok) {
        throw new Error(result.error ?? 'The assistant could not reply. Please try again.');
      }
      if (typeof result.reply !== 'string' || !result.reply.trim()) {
        throw new Error('The server returned an empty reply. Please try again.');
      }

      const reply = result.reply;
      const assistantMessage: Message = {
        id: nextMessageId('assistant'),
        role: 'assistant',
        content: reply,
      };
      setMessages((current) => [
        ...current,
        assistantMessage,
      ]);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Something went wrong. Please try again.';
      const errorMessage: Message = {
        id: nextMessageId('error'),
        role: 'assistant',
        content: message,
        failed: true,
      };
      setMessages((current) => [
        ...current.map((item) =>
          item.id === userMessage.id ? { ...item, failed: true } : item,
        ),
        errorMessage,
      ]);
    } finally {
      setIsSending(false);
    }
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right', 'bottom']}>
      <StatusBar style="light" />
      <KeyboardAvoidingView
        style={styles.keyboardView}
        behavior="padding"
      >
        <View style={styles.header}>
          <View style={styles.brand}>
            <View style={styles.brandMark}>
              <View style={styles.brandDot} />
            </View>
            <View>
              <Text style={styles.brandName}>TRATE</Text>
              <Text style={styles.brandCaption}>YOUR AI PLATFORM</Text>
            </View>
          </View>
          <View style={styles.onlineBadge}>
            <View style={styles.onlineDot} />
            <Text style={styles.onlineText}>READY</Text>
          </View>
        </View>

        <ScrollView
          ref={scrollView}
          style={styles.chat}
          contentContainerStyle={styles.chatContent}
          keyboardShouldPersistTaps="handled"
          onContentSizeChange={() => scrollView.current?.scrollToEnd({ animated: true })}
        >
          <View style={styles.dateLabel}>
            <View style={styles.dateLine} />
            <Text style={styles.dateText}>TODAY</Text>
            <View style={styles.dateLine} />
          </View>

          {messages.map((message, index) => {
            const isUser = message.role === 'user';
            return (
              <View
                key={message.id}
                style={[
                  styles.messageRow,
                  isUser ? styles.userMessageRow : styles.assistantMessageRow,
                ]}
              >
                {!isUser && (
                  <View style={styles.avatar}>
                    <View style={styles.avatarDot} />
                  </View>
                )}
                <View
                  style={[
                    styles.messageBubble,
                    isUser ? styles.userBubble : styles.assistantBubble,
                  ]}
                >
                  {!isUser && index !== 0 && <Text style={styles.sender}>TRATE</Text>}
                  <Text style={[styles.messageText, isUser && styles.userMessageText]}>
                    {message.content}
                  </Text>
                </View>
              </View>
            );
          })}

          {isSending && (
            <View style={[styles.messageRow, styles.assistantMessageRow]}>
              <View style={styles.avatar}>
                <View style={styles.avatarDot} />
              </View>
              <View style={[styles.messageBubble, styles.assistantBubble, styles.typingBubble]}>
                <ActivityIndicator size="small" color="#A78BFA" />
                <Text style={styles.typingText}>Thinking...</Text>
              </View>
            </View>
          )}

          {messages.length === 1 && (
            <View style={styles.suggestions}>
              <Text style={styles.suggestionsTitle}>TRY ASKING</Text>
              {SUGGESTIONS.map((suggestion) => (
                <Pressable
                  key={suggestion}
                  accessibilityRole="button"
                  disabled={isSending}
                  onPress={() => void sendMessage(suggestion)}
                  style={({ pressed }) => [
                    styles.suggestion,
                    pressed && styles.suggestionPressed,
                  ]}
                >
                  <Text style={styles.suggestionText}>{suggestion}</Text>
                  <Text style={styles.suggestionArrow}>↗</Text>
                </Pressable>
              ))}
            </View>
          )}
        </ScrollView>

        <View style={styles.composerArea}>
          <View style={styles.composer}>
            <TextInput
              accessibilityLabel="Message TRATE"
              style={styles.input}
              value={draft}
              onChangeText={setDraft}
              placeholder="Message TRATE..."
              placeholderTextColor="#7E879A"
              multiline
              maxLength={4000}
              editable={!isSending}
              returnKeyType="send"
              onSubmitEditing={() => void sendMessage()}
              blurOnSubmit={false}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Send message"
              disabled={!draft.trim() || isSending}
              onPress={() => void sendMessage()}
              style={({ pressed }) => [
                styles.sendButton,
                (!draft.trim() || isSending) && styles.sendButtonDisabled,
                pressed && styles.sendButtonPressed,
              ]}
            >
              <Text style={styles.sendIcon}>↑</Text>
            </Pressable>
          </View>
          <Text style={styles.disclaimer}>ORBIT CAN MAKE MISTAKES. CHECK IMPORTANT INFO.</Text>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#0B1020',
  },
  keyboardView: {
    flex: 1,
  },
  header: {
    minHeight: 76,
    paddingHorizontal: 22,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: '#20283A',
  },
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  brandMark: {
    width: 40,
    height: 40,
    borderRadius: 14,
    backgroundColor: '#8B5CF6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#F5F3FF',
  },
  brandName: {
    color: '#F8FAFC',
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: 2,
  },
  brandCaption: {
    color: '#8E98AD',
    fontSize: 9,
    fontWeight: '600',
    letterSpacing: 1.4,
    marginTop: 4,
  },
  onlineBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: '#17251F',
  },
  onlineDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#4ADE80',
  },
  onlineText: {
    color: '#86EFAC',
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1,
  },
  chat: {
    flex: 1,
  },
  chatContent: {
    paddingHorizontal: 20,
    paddingTop: 22,
    paddingBottom: 28,
    flexGrow: 1,
  },
  dateLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    marginBottom: 24,
  },
  dateLine: {
    height: 1,
    width: 30,
    backgroundColor: '#283146',
  },
  dateText: {
    color: '#778198',
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1.5,
  },
  messageRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    marginBottom: 18,
    gap: 9,
  },
  assistantMessageRow: {
    justifyContent: 'flex-start',
  },
  userMessageRow: {
    justifyContent: 'flex-end',
  },
  avatar: {
    width: 28,
    height: 28,
    borderRadius: 10,
    marginBottom: 3,
    backgroundColor: '#26203B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#A78BFA',
  },
  messageBubble: {
    maxWidth: '82%',
    borderRadius: 18,
    paddingHorizontal: 15,
    paddingVertical: 12,
  },
  assistantBubble: {
    backgroundColor: '#171E30',
    borderBottomLeftRadius: 5,
  },
  userBubble: {
    backgroundColor: '#7652D6',
    borderBottomRightRadius: 5,
  },
  sender: {
    color: '#B9A5FF',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 1.2,
    marginBottom: 7,
  },
  messageText: {
    color: '#E8ECF4',
    fontSize: 15,
    lineHeight: 22,
  },
  userMessageText: {
    color: '#FFFFFF',
  },
  typingBubble: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    minHeight: 44,
  },
  typingText: {
    color: '#A3ADC0',
    fontSize: 13,
  },
  suggestions: {
    marginLeft: 37,
    marginTop: 2,
    gap: 8,
  },
  suggestionsTitle: {
    color: '#8490A6',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 1.4,
    marginBottom: 2,
  },
  suggestion: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: '#293249',
    backgroundColor: '#11182A',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  suggestionPressed: {
    backgroundColor: '#1C2540',
  },
  suggestionText: {
    color: '#CDD4E1',
    fontSize: 13,
  },
  suggestionArrow: {
    color: '#A78BFA',
    fontSize: 16,
  },
  composerArea: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 8,
    borderTopWidth: 1,
    borderTopColor: '#20283A',
  },
  composer: {
    minHeight: 54,
    maxHeight: 130,
    paddingLeft: 16,
    paddingRight: 7,
    paddingVertical: 6,
    borderRadius: 18,
    backgroundColor: '#171E30',
    borderWidth: 1,
    borderColor: '#293249',
    flexDirection: 'row',
    alignItems: 'center',
  },
  input: {
    flex: 1,
    maxHeight: 112,
    paddingTop: 8,
    paddingBottom: 8,
    color: '#F8FAFC',
    fontSize: 15,
    lineHeight: 21,
  },
  sendButton: {
    width: 40,
    height: 40,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#8B5CF6',
  },
  sendButtonDisabled: {
    backgroundColor: '#39334D',
  },
  sendButtonPressed: {
    opacity: 0.8,
  },
  sendIcon: {
    color: '#FFFFFF',
    fontSize: 24,
    lineHeight: 28,
    fontWeight: '600',
  },
  disclaimer: {
    color: '#69748A',
    fontSize: 8,
    fontWeight: '600',
    letterSpacing: 0.8,
    textAlign: 'center',
    marginTop: 10,
  },
});
