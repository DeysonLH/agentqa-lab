import type { Metadata } from "next";
import { Chat } from "../../components/chat";

export const metadata: Metadata = { title: "Try the assistant | AgentQA Lab" };

export default function Page() {
  return (
    <>
      <section className="intro">
        <h1>Try to break it</h1>
        <p>
          Ask in Spanish. Both versions answer the same question, and you can see each step they took. Everything about the
          academy is fictional, so a leak here hurts nobody.
        </p>
      </section>
      <Chat />
    </>
  );
}
