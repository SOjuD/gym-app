import argparse
from pathlib import Path

from backend.catalog import import_catalog
from backend.main import db

if __name__ == "__main__":
    parser = argparse.ArgumentParser(
        description="Import a Free Exercise DB JSON snapshot into the local SQLite database."
    )
    parser.add_argument("--file", type=Path, required=True)
    args = parser.parse_args()
    with db() as conn:
        print(import_catalog(conn, args.file))
