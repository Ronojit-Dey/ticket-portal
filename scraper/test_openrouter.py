import os, requests
from dotenv import load_dotenv
load_dotenv()
r = requests.post("https://openrouter.ai/api/v1/chat/completions",
                  headers={"Authorization": f"Bearer {os.getenv('OPENROUTER_API_KEY')}"},
                  json={"model": "openai/gpt-4o", "messages": [{"role": "user", "content": "Reply with the word OK."}]},
                  timeout=45)
print(r.status_code, r.text[:300])