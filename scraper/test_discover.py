import os
from dotenv import load_dotenv
from discover import discover_ticket_ids

load_dotenv()
ids = discover_ticket_ids(os.getenv("PORTAL_USERNAME"), os.getenv("PORTAL_PASSWORD"))
print(len(ids), "tickets")
print(ids)