import "@testing-library/jest-dom/vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { EmailAgentChat } from "@/components/EmailAgentChat";
import type { ChatMessage } from "@/types";

const reply: ChatMessage = {
  id: "m2",
  conversation_id: "conv-1",
  scope: "email",
  email_id: "email-001",
  role: "assistant",
  content: "Here is a reply.",
  latency_ms: 14.2,
  metadata: {
    prompts_used: ["auto_reply"],
    suggested_draft: { subject: "Re: Roadmap", body: "Thursday at 2 works.", suggested_followups: [] },
  },
  created_at: "2026-11-15T09:30:01Z",
};

const renderChat = (save: () => Promise<boolean>, saveAndEdit = vi.fn(async () => true)) =>
  render(
    <EmailAgentChat
      selectedEmail={null}
      messages={[reply]}
      activeConversationId="conv-1"
      busy={false}
      onSendChat={vi.fn(async () => true)}
      onNewConversation={vi.fn()}
      onRateMessage={vi.fn(async () => true)}
      onSaveSuggestedDraft={save}
      onSaveAndEditSuggestedDraft={saveAndEdit}
      onClearHistory={vi.fn(async () => true)}
    />,
  );

describe("Suggested reply card", () => {
  it("shows the saved receipt only after the save succeeds", async () => {
    const save = vi.fn(async () => true);
    renderChat(save);
    expect(screen.getByText("Not saved yet")).toBeInTheDocument();
    expect(screen.getByText("4 words")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Save as draft" }));
    expect(await screen.findByText("Saved as a draft, not sent")).toBeInTheDocument();
    expect(save).toHaveBeenCalledWith(reply.metadata.suggested_draft, "email-001");
    expect(screen.queryByRole("button", { name: "Save as draft" })).toBeNull();
  });

  it("returns to the unsaved state when the save fails", async () => {
    const save = vi.fn(async () => false);
    renderChat(save);
    fireEvent.click(screen.getByRole("button", { name: "Save as draft" }));
    await waitFor(() => expect(save).toHaveBeenCalledOnce());
    expect(await screen.findByText("Not saved yet")).toBeInTheDocument();
    expect(screen.queryByText("Saved as a draft, not sent")).toBeNull();
  });

  it("routes Save and edit to its own handler", async () => {
    const save = vi.fn(async () => true);
    const saveAndEdit = vi.fn(async () => true);
    renderChat(save, saveAndEdit);
    fireEvent.click(screen.getByRole("button", { name: "Save and edit" }));
    await waitFor(() => expect(saveAndEdit).toHaveBeenCalledOnce());
    expect(save).not.toHaveBeenCalled();
  });
});
