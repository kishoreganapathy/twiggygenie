from dotenv import load_dotenv
from langchain_groq import ChatGroq
import os

load_dotenv()

api_key = os.getenv("GROQ_API_KEY")
model_name = os.getenv("GROQ_MODEL", "openai/gpt-oss-20b")

if not api_key:
    raise RuntimeError("GROQ_API_KEY is missing from .env")

print("Testing Groq connection...")
print("Model:", model_name)

llm = ChatGroq(
    model=model_name,
    temperature=0,
    max_tokens=200,
)

response = llm.invoke(
    "You are Twiggy Genie, a food ordering assistant. "
    "Introduce yourself in one short sentence."
)

print("\nGroq response:")
print(response.content)

print("\nSUCCESS: Groq LLM connection working!")
