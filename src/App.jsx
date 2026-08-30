import { useEffect, useRef, useState } from "react";

const copy = {
  en: {
    eyebrow: "Personal intelligence system",
    greeting: "Good to see you, Ahmad.",
    prompt: "What are we solving today?",
    placeholder: "Message Jarvis...",
    listening: "Listening...",
    thinking: "Jarvis is thinking",
    disclaimer: "Jarvis can make mistakes. Verify important information.",
    status: "Systems online",
    newChat: "New conversation",
    empty: "Ask a question, build a plan, write something, or explore an idea.",
    voiceUnavailable: "Voice input is not supported in this browser.",
    error: "I couldn't reach the AI service. Check your Netlify API configuration and try again.",
    suggestions: ["Plan my day", "Explain something simply", "Write a professional message"],
    createdBy: "Created by",
    online: "OPENAI CONNECTED",
  },
  ur: {
    eyebrow: "ذاتی ذہانت کا نظام",
    greeting: "احمد، آپ کو دیکھ کر خوشی ہوئی۔",
    prompt: "آج ہم کیا حل کر رہے ہیں؟",
    placeholder: "جاروس کو پیغام لکھیں...",
    listening: "سن رہا ہوں...",
    thinking: "جاروس سوچ رہا ہے",
    disclaimer: "جاروس سے غلطی ہو سکتی ہے۔ اہم معلومات کی تصدیق کریں۔",
    status: "تمام نظام فعال ہیں",
    newChat: "نئی گفتگو",
    empty: "سوال پوچھیں، منصوبہ بنائیں، کچھ لکھیں یا کسی خیال پر غور کریں۔",
    voiceUnavailable: "اس براؤزر میں آواز کی سہولت دستیاب نہیں۔",
    error: "AI سروس سے رابطہ نہیں ہو سکا۔ Netlify API کی ترتیب چیک کریں اور دوبارہ کوشش کریں۔",
    suggestions: ["میرا دن پلان کریں", "کسی چیز کو آسان الفاظ میں سمجھائیں", "پروفیشنل پیغام لکھیں"],
    createdBy: "تیار کردہ",
    online: "OPENAI منسلک ہے",
  },
};

const initialMessages = [];

function Icon({ name, size = 20 }) {
  const paths = {
    send: <><path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/></>,
    mic: <><rect width="8" height="13" x="8" y="2" rx="4"/><path d="M4 10a8 8 0 0 0 16 0M12 18v4M8 22h8"/></>,
    sun: <><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.42 1.42M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.42"/></>,
    moon: <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79Z"/>,
    volume: <><path d="M11 5 6 9H2v6h4l5 4Z"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07M19.07 4.93a10 10 0 0 1 0 14.14"/></>,
    plus: <><path d="M12 5v14M5 12h14"/></>,
    stop: <rect width="12" height="12" x="6" y="6" rx="2"/>,
    copy: <><rect x="9" y="9" width="10" height="10" rx="2"/><path d="M15 9V7a2 2 0 0 0-2-2H7a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2"/></>,
  };

  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {paths[name]}
    </svg>
  );
}

function Orb({ compact = false, active = false }) {
  return (
    <div className={`orb ${compact ? "orb--compact" : ""} ${active ? "is-active" : ""}`} aria-hidden="true">
      <span className="orb__ring orb__ring--one" />
      <span className="orb__ring orb__ring--two" />
      <span className="orb__ring orb__ring--three" />
      <span className="orb__core"><span /></span>
    </div>
  );
}

function formatError(status) {
  if (status === 429) return "Too many requests right now. Please wait a moment and try again.";
  if (status === 401 || status === 403) return "The OpenAI API key is missing or invalid. Check your Netlify environment variable.";
  if (status >= 500) return "The AI service is temporarily unavailable. Please try again.";
  return "I couldn't reach the AI service. Please try again.";
}

function App() {
  const [language, setLanguage] = useState("en");
  const [theme, setTheme] = useState(() => localStorage.getItem("jarvis-theme") || "dark");
  const [messages, setMessages] = useState(initialMessages);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [notice, setNotice] = useState("");
  const [copiedIndex, setCopiedIndex] = useState(null);

  const recognitionRef = useRef(null);
  const messagesEndRef = useRef(null);
  const text = copy[language];
  const isUrdu = language === "ur";

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("jarvis-theme", theme);
  }, [theme]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading]);

  useEffect(() => () => recognitionRef.current?.stop(), []);

  const resetConversation = () => {
    setMessages([]);
    setInput("");
    setNotice("");
    setCopiedIndex(null);
    window.speechSynthesis?.cancel();
  };

  const speak = (content) => {
    if (!("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(content.replace(/[*#`]/g, ""));
    utterance.lang = isUrdu ? "ur-PK" : "en-US";
    utterance.rate = 0.96;
    window.speechSynthesis.speak(utterance);
  };

  const copyMessage = async (content, index) => {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedIndex(index);
      window.setTimeout(() => setCopiedIndex(null), 1500);
    } catch {
      setNotice("Copy is not available in this browser.");
    }
  };

  const toggleVoice = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setNotice(text.voiceUnavailable);
      return;
    }

    if (isListening) {
      recognitionRef.current?.stop();
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = isUrdu ? "ur-PK" : "en-US";
    recognition.interimResults = true;
    recognition.continuous = false;

    recognition.onstart = () => {
      setNotice("");
      setIsListening(true);
    };
    recognition.onresult = (event) => {
      const transcript = Array.from(event.results)
        .map((result) => result[0].transcript)
        .join("");
      setInput(transcript);
    };
    recognition.onerror = () => setIsListening(false);
    recognition.onend = () => setIsListening(false);

    recognitionRef.current = recognition;
    recognition.start();
  };

  const submitMessage = async (messageText = input) => {
    const cleanInput = messageText.trim();
    if (!cleanInput || isLoading) return;

    const nextMessages = [...messages, { role: "user", content: cleanInput }];
    setMessages(nextMessages);
    setInput("");
    setNotice("");
    setIsLoading(true);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: nextMessages.slice(-12),
          language,
        }),
      });

      if (!response.ok || !response.body) {
        let detail = "";
        try {
          const data = await response.json();
          detail = data?.error || "";
        } catch {}
        throw new Error(detail || formatError(response.status));
      }

      setMessages((current) => [...current, { role: "assistant", content: "" }]);

      const reader = response.body.getReader();
      const decoder = new TextDecoder();

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value, { stream: true });

        setMessages((current) => {
          const updated = [...current];
          const lastIndex = updated.length - 1;
          updated[lastIndex] = {
            ...updated[lastIndex],
            content: updated[lastIndex].content + chunk,
          };
          return updated;
        });
      }

      const finalChunk = decoder.decode();
      if (finalChunk) {
        setMessages((current) => {
          const updated = [...current];
          const lastIndex = updated.length - 1;
          updated[lastIndex] = {
            ...updated[lastIndex],
            content: updated[lastIndex].content + finalChunk,
          };
          return updated;
        });
      }
    } catch (error) {
      setMessages((current) => [
        ...current,
        {
          role: "assistant",
          content: error?.message || text.error,
          error: true,
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const onSubmit = (event) => {
    event.preventDefault();
    submitMessage();
  };

  return (
    <main className="app-shell" dir={isUrdu ? "rtl" : "ltr"}>
      <div className="ambient ambient--one" />
      <div className="ambient ambient--two" />
      <div className="grid-plane" />

      <header className="topbar">
        <button className="brand" onClick={resetConversation} aria-label={text.newChat}>
          <Orb compact />
          <span>
            <strong>JARVIS</strong>
            <small>PRO / AHMAD</small>
          </span>
        </button>

        <div className="topbar__actions">
          <span className="system-status">
            <i />{text.status}
          </span>

          <span className="provider-badge" title="AI responses are powered through your secure Netlify backend">
            {text.online}
          </span>

          <div className="language-switch" aria-label="Language">
            <button className={language === "en" ? "active" : ""} onClick={() => setLanguage("en")}>EN</button>
            <button className={language === "ur" ? "active" : ""} onClick={() => setLanguage("ur")}>اردو</button>
          </div>

          <button
            className="icon-button"
            onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
            aria-label="Toggle theme"
          >
            <Icon name={theme === "dark" ? "sun" : "moon"} />
          </button>

          <button
            className="icon-button new-chat"
            onClick={resetConversation}
            aria-label={text.newChat}
            title={text.newChat}
          >
            <Icon name="plus" />
          </button>
        </div>
      </header>

      <section className={`workspace ${messages.length ? "workspace--chat" : ""}`}>
        {!messages.length && (
          <div className="hero">
            <div className="hero__orb">
              <Orb active={isLoading || isListening} />
            </div>

            <p className="eyebrow">{text.eyebrow}</p>
            <h1>{text.greeting}</h1>
            <p className="hero__prompt">{text.prompt}</p>
            <p className="hero__description">{text.empty}</p>

            <div className="feature-strip" aria-label="Jarvis capabilities">
              <span>TEXT CHAT</span>
              <span>VOICE INPUT</span>
              <span>VOICE OUTPUT</span>
              <span>EN / اردو</span>
            </div>

            <div className="suggestions">
              {text.suggestions.map((suggestion, index) => (
                <button key={suggestion} onClick={() => submitMessage(suggestion)}>
                  <span>0{index + 1}</span>{suggestion}
                </button>
              ))}
            </div>
          </div>
        )}

        {!!messages.length && (
          <div className="conversation" aria-live="polite">
            {messages.map((message, index) => (
              <article
                className={`message message--${message.role} ${message.error ? "message--error" : ""}`}
                key={`${message.role}-${index}`}
              >
                <div className="message__identity">
                  {message.role === "assistant"
                    ? <Orb compact active={isLoading && index === messages.length - 1} />
                    : <span>AH</span>}
                </div>

                <div className="message__body">
                  <span className="message__label">
                    {message.role === "assistant" ? "JARVIS" : "AHMAD"}
                  </span>

                  <p>{message.content || text.thinking}</p>

                  {message.role === "assistant" && message.content && (
                    <div className="message__tools">
                      <button
                        className="speak-button"
                        onClick={() => speak(message.content)}
                        aria-label="Read response aloud"
                        title="Read aloud"
                      >
                        <Icon name="volume" size={17} />
                      </button>
                      <button
                        className="copy-button"
                        onClick={() => copyMessage(message.content, index)}
                        aria-label="Copy response"
                        title="Copy response"
                      >
                        <Icon name="copy" size={16} />
                        <span>{copiedIndex === index ? "Copied" : "Copy"}</span>
                      </button>
                    </div>
                  )}
                </div>
              </article>
            ))}

            {isLoading && messages.at(-1)?.role !== "assistant" && (
              <div className="thinking">
                <i /><i /><i /><span>{text.thinking}</span>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>
        )}
      </section>

      <footer className="composer-wrap">
        {notice && <p className="notice">{notice}</p>}

        <form className={`composer ${isListening ? "is-listening" : ""}`} onSubmit={onSubmit}>
          <button
            type="button"
            className="voice-button"
            onClick={toggleVoice}
            aria-label={isListening ? "Stop listening" : "Start voice input"}
          >
            <Icon name={isListening ? "stop" : "mic"} />
          </button>

          <textarea
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                submitMessage();
              }
            }}
            placeholder={isListening ? text.listening : text.placeholder}
            rows="1"
            aria-label={text.placeholder}
          />

          <button
            className="send-button"
            type="submit"
            disabled={!input.trim() || isLoading}
            aria-label="Send message"
          >
            <Icon name="send" />
          </button>
        </form>

        <p className="disclaimer">{text.disclaimer}</p>
      </footer>

      <div className="creator-badge" aria-label="Created by Ahmad Nisar">
        <span>{text.createdBy}</span>
        <strong>AHMAD NISAR</strong>
      </div>
    </main>
  );
}

export default App;
