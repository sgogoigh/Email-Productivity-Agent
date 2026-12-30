import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { DraftsStudio } from "@/components/DraftsStudio";
import { EmailAgentChat } from "@/components/EmailAgentChat";
import { PromptBrainPanel } from "@/components/PromptBrainPanel";
import type { ChatMessage, DraftItem, PromptConfig } from "@/types";

// ------------------------------------------------------------------ PromptBrainPanel
const prompt = (key: string, name: string, template: string, updated = "2026-11-15T09:00:00Z"): PromptConfig => ({
  key,
  name,
  description: "",
  template,
  is_default: true,
  updated_at: updated,
});

function promptPanel(prompts: PromptConfig[], onResetPrompts = vi.fn().mockResolvedValue(undefined)) {
  return (
    <PromptBrainPanel
      prompts={prompts}
      busy={false}
      onSavePrompt={vi.fn().mockResolvedValue(undefined)}
      onCreatePrompt={vi.fn().mockResolvedValue(undefined)}
      onDeletePrompt={vi.fn().mockResolvedValue(undefined)}
      onResetPrompts={onResetPrompts}
      onProcessInbox={vi.fn().mockResolvedValue(undefined)}
    />
  );
}

describe("PromptBrainPanel (F8)", () => {
  const A = prompt("categorization", "Categorization Prompt", "Categorize emails into: A, B.");
  const B = prompt("action_item", "Action Item Prompt", "Extract tasks as JSON.");

  it("keeps unsaved prompt edits when another prompt is saved", () => {
    const { rerender } = render(promptPanel([A, B]));
    const bBox = screen.getByLabelText("Action Item Prompt template") as HTMLTextAreaElement;
    fireEvent.change(bBox, { target: { value: "Extract tasks, my unsaved edit." } });

    // Parent re-fetches the list after prompt A was saved: new array, A changed, B unchanged.
    const savedA = { ...A, template: "Categorize emails into: A, B, VIP.", updated_at: "2026-11-15T10:00:00Z" };
    rerender(promptPanel([savedA, { ...B }]));

    expect((screen.getByLabelText("Action Item Prompt template") as HTMLTextAreaElement).value).toBe(
      "Extract tasks, my unsaved edit.",
    );
    expect((screen.getByLabelText("Categorization Prompt template") as HTMLTextAreaElement).value).toBe(
      "Categorize emails into: A, B, VIP.",
    );
  });

  it("takes the new server value for cards without local edits", () => {
    const { rerender } = render(promptPanel([A, B]));
    rerender(promptPanel([A, { ...B, template: "Server-side new text." }]));
    expect((screen.getByLabelText("Action Item Prompt template") as HTMLTextAreaElement).value).toBe(
      "Server-side new text.",
    );
  });

  it("reset to defaults replaces edited cards too", () => {
    const onReset = vi.fn().mockResolvedValue(undefined);
    const { rerender } = render(promptPanel([A, B], onReset));
    fireEvent.change(screen.getByLabelText("Action Item Prompt template"), {
      target: { value: "Unsaved edit to discard." },
    });
    fireEvent.click(screen.getByRole("button", { name: /Reset Defaults/i }));
    expect(onReset).toHaveBeenCalledTimes(1);
    rerender(promptPanel([{ ...A }, { ...B, template: "Default extraction template." }], onReset));
    expect((screen.getByLabelText("Action Item Prompt template") as HTMLTextAreaElement).value).toBe(
      "Default extraction template.",
    );
  });
});

// ------------------------------------------------------------------ DraftsStudio
const draft = (id: string, subject: string, body: string, updated = "2026-11-15T09:00:00Z"): DraftItem => ({
  id,
  email_id: null,
  subject,
  body,
  suggested_followups: [],
  metadata: {},
  status: "draft",
  created_at: "2026-11-15T09:00:00Z",
  updated_at: updated,
});

function studio(drafts: DraftItem[], selectedDraftId: string | null) {
  return (
    <DraftsStudio
      drafts={drafts}
      emails={[]}
      selectedDraftId={selectedDraftId}
      busy={false}
      onSelectDraft={vi.fn()}
      onGenerateDraft={vi.fn().mockResolvedValue(undefined)}
      onCreateManualDraft={vi.fn().mockResolvedValue(undefined)}
      onUpdateDraft={vi.fn().mockResolvedValue(undefined)}
      onDeleteDraft={vi.fn().mockResolvedValue(undefined)}
    />
  );
}

describe("DraftsStudio (F8)", () => {
  const d1 = draft("draft-1", "First subject", "First body text");
  const d2 = draft("draft-2", "Second subject", "Second body text");

  it("keeps unsaved draft edits when the drafts list refreshes", () => {
    const { rerender } = render(studio([d1, d2], "draft-1"));
    fireEvent.change(screen.getByDisplayValue("First body text"), {
      target: { value: "My unsaved edit" },
    });
    // Parent replaced the list (new objects) after an unrelated save; draft-1 is unchanged.
    rerender(studio([{ ...d1 }, { ...d2 }, draft("draft-3", "Third", "Third body")], "draft-1"));
    expect(screen.getByDisplayValue("My unsaved edit")).toBeInTheDocument();
  });

  it("selecting a different draft loads its content", () => {
    const { rerender } = render(studio([d1, d2], "draft-1"));
    rerender(studio([d1, d2], "draft-2"));
    expect(screen.getByDisplayValue("Second body text")).toBeInTheDocument();
    expect(screen.getByDisplayValue("Second subject")).toBeInTheDocument();
  });

  it("a server-side update of the open draft is loaded", () => {
    const { rerender } = render(studio([d1], "draft-1"));
    rerender(studio([draft("draft-1", "First subject", "Saved body", "2026-11-15T10:00:00Z")], "draft-1"));
    expect(screen.getByDisplayValue("Saved body")).toBeInTheDocument();
  });
});

// ------------------------------------------------------------------ EmailAgentChat
const message = (id: string, conversation: string, content: string): ChatMessage => ({
  id,
  conversation_id: conversation,
  scope: "inbox",
  email_id: null,
  role: "user",
  content,
  created_at: "2026-11-15T09:00:00Z",
} as ChatMessage);

function chat(messages: ChatMessage[], activeConversationId: string | null, onNewConversation = vi.fn()) {
  return (
    <EmailAgentChat
      selectedEmail={null}
      messages={messages}
      activeConversationId={activeConversationId}
      busy={false}
      onSendChat={vi.fn().mockResolvedValue(undefined)}
      onNewConversation={onNewConversation}
      onRateMessage={vi.fn().mockResolvedValue(undefined)}
      onSaveSuggestedDraft={vi.fn().mockResolvedValue(undefined)}
      onClearHistory={vi.fn().mockResolvedValue(undefined)}
    />
  );
}

describe("EmailAgentChat (F8)", () => {
  const history = [message("m1", "conv-1", "Old question one"), message("m2", "conv-2", "Old question two")];

  it("initial load with no conversation shows history", () => {
    render(chat(history, null));
    expect(screen.getByText("Old question one")).toBeInTheDocument();
    expect(screen.getByText("Old question two")).toBeInTheDocument();
  });

  it("new conversation shows an empty transcript", () => {
    const onNew = vi.fn();
    const { rerender } = render(chat(history, "conv-2", onNew));
    expect(screen.getByText("Old question two")).toBeInTheDocument();

    fireEvent.click(screen.getByTitle("Start a fresh conversation ID"));
    expect(onNew).toHaveBeenCalledTimes(1);
    rerender(chat(history, null, onNew)); // parent clears the id
    expect(screen.queryByText("Old question one")).toBeNull();
    expect(screen.queryByText("Old question two")).toBeNull();

    // First turn of the new conversation arrives with its id.
    rerender(chat([...history, message("m3", "conv-3", "Fresh question")], "conv-3", onNew));
    expect(screen.getByText("Fresh question")).toBeInTheDocument();
    expect(screen.queryByText("Old question two")).toBeNull();
  });
});
