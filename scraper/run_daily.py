import subprocess, sys

for step in ["run_scrape.py", "summarize.py", "build_report.py"]:
    print(f"\n=== {step} ===")
    code = subprocess.run([sys.executable, step]).returncode
    if code != 0 and step != "summarize.py":
        print(f"{step} failed, stopping.")
        sys.exit(1)