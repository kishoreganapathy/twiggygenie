"use client";

import { FormEvent, useEffect, useRef, useState } from "react";

type Message = {
  id: string;
  role: "user" | "assistant";
  content: string;
  orderPlaced?: boolean;
};
function AssistantContent({ content }: { content: string }) {
  const lines = content
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

  const sections: { title: string; lines: string[] }[] = [];
  let current = { title: "Here's what I found", lines: [] as string[] };

  for (const line of lines) {
    const heading = line.match(/^(?:#{1,3}\s+|\*\*)(.*?)(?:\*\*)?[:：]?$/);

    if (heading && line.length < 90) {
      if (current.lines.length) sections.push(current);
      current = {
        title: heading[1].replace(/\*\*/g, "").replace(/:$/, ""),
        lines: [],
      };
    } else {
      current.lines.push(line);
    }
  }

  if (current.lines.length) sections.push(current);

  function renderLine(line: string, index: number) {
    const clean = line.replace(/^[-*•]\s*/, "").replace(/^\d+[.)]\s*/, "");

    const unsafe = /NOT_SAFE|CONFLICT|blocked|unsafe/i.test(clean);
    const review =
      /REVIEW_REQUIRED|review required|unknown allergen|metadata unavailable/i.test(
        clean,
      );
    const safe = /verified safe|safety verified|isVerifiedSafe:\s*true/i.test(
      clean,
    );
    const price = clean.match(/₹\s?[\d,]+(?:\.\d{1,2})?/);
    const isBullet = /^[-*•]\s|^\d+[.)]\s/.test(line);
    const isStatus = unsafe || review || safe;

    return (
      <div
        className={`structured-line ${isStatus ? "status-line" : ""} ${unsafe ? "unsafe" : ""} ${review ? "review" : ""} ${safe ? "safe" : ""}`}
        key={index}
      >
        {isBullet && <span className="line-bullet">•</span>}
        <span className="line-text">{clean.replace(/\*\*/g, "")}</span>
        {price && <strong className="line-price">{price[0]}</strong>}
        {unsafe && <span className="safety-pill danger">Not safe</span>}
        {!unsafe && review && (
          <span className="safety-pill warning">Needs review</span>
        )}
        {!unsafe && !review && safe && (
          <span className="safety-pill success">Verified safe</span>
        )}
      </div>
    );
  }

  return (
    <div className="structured-response">
      {sections.map((section, sectionIndex) => (
        <section className="response-section" key={sectionIndex}>
          <h3>{section.title}</h3>
          <div className="response-section-content">
            {section.lines.map(renderLine)}
          </div>
        </section>
      ))}
    </div>
  );
}
export default function Home() {
  const [token, setToken] = useState("");
  const [conversationId, setConversationId] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [showToken, setShowToken] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setConversationId(crypto.randomUUID());
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  async function sendMessage(
    event?: FormEvent<HTMLFormElement>,
    text?: string,
  ) {
    event?.preventDefault();

    const message = (text ?? input).trim();

    if (!message || loading) return;

    if (!token.trim()) {
      setError("Enter your evaluation bearer token to start chatting.");
      return;
    }

    setError("");
    setInput("");

    setMessages((previous) => [
      ...previous,
      {
        id: crypto.randomUUID(),
        role: "user",
        content: message,
      },
    ]);

    setLoading(true);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token: token.trim(),
          message,
          conversation_id: conversationId,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || data.detail || "Something went wrong.");
      }

      setMessages((previous) => [
        ...previous,
        {
          id: crypto.randomUUID(),
          role: "assistant",
          content: data.response || "I couldn't generate a response.",
          orderPlaced: data.order_placed === true,
        },
      ]);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to reach Twiggy Genie.",
      );
    } finally {
      setLoading(false);
    }
  }

  function startNewChat() {
    if (loading) return;
    setConversationId(crypto.randomUUID());
    setMessages([]);
    setError("");
    setInput("");
  }

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">t</div>
          <div>
            <div className="brand-name">
              twiggy<span>genie</span>
            </div>
            <div className="brand-caption">YOUR FOOD, YOUR WAY</div>
          </div>
        </div>

        <button className="new-chat-button" onClick={startNewChat}>
          <span>＋</span> New conversation
        </button>

        <div className="sidebar-section">
          <div className="sidebar-label">YOUR ASSISTANT</div>
          <div className="assistant-card">
            <div className="assistant-avatar">✦</div>
            <div>
              <strong>Twiggy Genie</strong>
              <span>AI food companion</span>
            </div>
            <span className="online-dot" />
          </div>
        </div>

        <div className="sidebar-note">
          <span className="note-icon">✳</span>
          <strong>Good food. Good mood.</strong>
          <p>Discover dishes, stay within budget, and order with confidence.</p>
        </div>

        <div className="sidebar-footer">
          <span className="footer-dot" />
          Powered by LangGraph + Groq
        </div>
      </aside>

      <section className="main-panel">
        <header className="topbar">
          <div className="topbar-title">
            <span className="mobile-brand-mark">t</span>
            <div>
              <strong>Food assistant</strong>
              <span>Ask. Discover. Enjoy.</span>
            </div>
          </div>
          <div className="topbar-status">
            <span className="online-dot" />
            Ready to help
          </div>
        </header>

        <section className="chat-area">
          {messages.length === 0 ? (
            <div className="welcome">
              <div className="welcome-icon">✳</div>
              <div className="eyebrow">A LITTLE MAGIC, A LOT OF FLAVOUR</div>
              <h1>
                What are you
                <br />
                <span>craving today?</span>
              </h1>
              <p>
                Tell me what sounds delicious. I’ll find dishes that match your
                preferences, dietary needs, and budget.
              </p>

              <div className="suggestion-heading">
                A few ideas to get started
              </div>
              <div className="suggestions">
                <button
                  onClick={() =>
                    sendMessage(
                      undefined,
                      "Find vegetarian food options in Chennai under ₹500.",
                    )
                  }
                >
                  <span>🥗</span>
                  <div>
                    <strong>Find vegetarian food</strong>
                    <small>Fresh picks within my budget</small>
                  </div>
                  <b>↗</b>
                </button>
                <button
                  onClick={() =>
                    sendMessage(
                      undefined,
                      "Show me highly rated restaurants in Chennai.",
                    )
                  }
                >
                  <span>⭐</span>
                  <div>
                    <strong>Explore restaurants</strong>
                    <small>Discover popular places nearby</small>
                  </div>
                  <b>↗</b>
                </button>
                <button
                  onClick={() =>
                    sendMessage(
                      undefined,
                      "Show my cart and prepare an order preview. Do not place the order.",
                    )
                  }
                >
                  <span>🛍️</span>
                  <div>
                    <strong>Review my cart</strong>
                    <small>Check items before ordering</small>
                  </div>
                  <b>↗</b>
                </button>
              </div>
            </div>
          ) : (
            <div className="messages">
              {messages.map((message) => (
                <article className={`message ${message.role}`} key={message.id}>
                  {message.role === "assistant" && (
                    <div className="message-avatar">✦</div>
                  )}
                  <div className="message-content">
                    <div className="message-author">
                      {message.role === "user" ? "You" : "Twiggy Genie"}
                    </div>
                    <div className="message-bubble">
                      {message.role === "assistant" ? (
                        <>
                          <AssistantContent content={message.content} />
                          {message.orderPlaced && (
                            <div className="message-order-success">
                              ✓ Order placed successfully
                            </div>
                          )}
                        </>
                      ) : (
                        message.content
                      )}
                    </div>
                  </div>
                </article>
              ))}

              {loading && (
                <article className="message assistant">
                  <div className="message-avatar">✦</div>
                  <div className="message-content">
                    <div className="message-author">Twiggy Genie</div>
                    <div className="message-bubble typing">
                      <span />
                      <span />
                      <span />
                      <small>Finding the good stuff...</small>
                    </div>
                  </div>
                </article>
              )}
              <div ref={bottomRef} />
            </div>
          )}
        </section>

        <footer className="composer-area">
          {error && <div className="error-banner">{error}</div>}

          <div className="token-panel">
            <label htmlFor="token">EVALUATION BEARER TOKEN</label>
            <div className="token-input-row">
              <input
                id="token"
                type={showToken ? "text" : "password"}
                placeholder="Paste your evaluation token"
                value={token}
                onChange={(event) => setToken(event.target.value)}
                autoComplete="off"
              />
              <button type="button" onClick={() => setShowToken(!showToken)}>
                {showToken ? "Hide" : "Show"}
              </button>
            </div>
            <small>
              Your token stays in this page's memory and is not saved.
            </small>
          </div>

          <form className="composer" onSubmit={(event) => sendMessage(event)}>
            <textarea
              value={input}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  void sendMessage();
                }
              }}
              placeholder="Tell Twiggy what you're craving..."
              rows={1}
              disabled={loading}
            />
            <button
              className="send-button"
              type="submit"
              disabled={loading || !input.trim()}
              aria-label="Send message"
            >
              {loading ? "…" : "↑"}
            </button>
          </form>
          <div className="composer-hint">
            <span>↵ Send</span>
            <span>Shift + ↵ for a new line</span>
            <span className="secure-hint">
              🔒 Secure ordering with confirmation
            </span>
          </div>
        </footer>
      </section>
    </main>
  );
}
