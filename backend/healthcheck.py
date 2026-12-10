import json
from urllib.request import urlopen


def main():
    with urlopen("http://127.0.0.1:8000/api/v1/plan", timeout=5) as response:
        plan = json.load(response)
    if not plan.get("days"):
        raise RuntimeError("The API returned an empty workout plan")


if __name__ == "__main__":
    main()
