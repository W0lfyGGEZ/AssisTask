"""AI service using Emergent LLM (GPT-5.2) for assignment suggestions."""
import os
import tempfile
from pathlib import Path
from pypdf import PdfReader
from emergentintegrations.llm.chat import LlmChat, UserMessage


SYSTEM_PROMPT = (
    "You are AssisTask's AI study coach. You help university/school students tackle "
    "their assignments. You are concise, practical, and motivating. Always respond in "
    "the SAME language as the user's assignment description (Spanish or English). "
    "Structure your answer with clear sections: 1) Resumen / Summary, "
    "2) Plan paso a paso / Step-by-step plan, 3) Recursos sugeridos / Suggested resources, "
    "4) Consejos clave / Key tips. Keep total length under 450 words."
)


def _chat(session_id: str) -> LlmChat:
    return LlmChat(
        api_key=os.environ["EMERGENT_LLM_KEY"],
        session_id=session_id,
        system_message=SYSTEM_PROMPT,
    ).with_model("openai", "gpt-5.2")


def extract_pdf_text(pdf_bytes: bytes, max_chars: int = 30000) -> str:
    with tempfile.NamedTemporaryFile(suffix=".pdf", delete=False) as tmp:
        tmp.write(pdf_bytes)
        path = tmp.name
    try:
        reader = PdfReader(path)
        parts = []
        total = 0
        for page in reader.pages:
            try:
                t = page.extract_text() or ""
            except Exception:
                t = ""
            parts.append(t)
            total += len(t)
            if total >= max_chars:
                break
        text = "\n".join(parts).strip()
        return text[:max_chars]
    finally:
        Path(path).unlink(missing_ok=True)


async def generate_assignment_suggestion(
    session_id: str,
    title: str,
    description: str,
    course_name: str,
    materials_text: str = "",
) -> str:
    prompt = (
        f"Course: {course_name}\n"
        f"Assignment title: {title}\n"
        f"Assignment description: {description or '(no description provided)'}\n\n"
        f"Attached material extracted from PDFs (truncated if large):\n"
        f"{materials_text or '(no material attached)'}\n\n"
        "Please provide actionable guidance for the student to complete this assignment."
    )
    chat = _chat(session_id)
    response = await chat.send_message(UserMessage(text=prompt))
    return response
