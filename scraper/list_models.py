import os, requests
from dotenv import load_dotenv
load_dotenv()

k = os.getenv("GEMINI_API_KEY")
if k:
    r = requests.get("https://generativelanguage.googleapis.com/v1beta/models?pageSize=200",
                     headers={"x-goog-api-key": k}, timeout=30)
    for m in r.json().get("models", []):
        if "generateContent" in m.get("supportedGenerationMethods", []):
            print("gemini  ", m["name"].replace("models/", ""))

k = os.getenv("DEEPSEEK_API_KEY")
if k:
    r = requests.get("https://api.deepseek.com/models",
                     headers={"Authorization": f"Bearer {k}"}, timeout=30)
    for m in r.json().get("data", []):
        print("deepseek", m["id"])