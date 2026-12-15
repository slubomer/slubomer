"""Import glossary terms from a JSON file on the command line.

An invalid file prints its errors and nothing is saved.

Usage (in backend/): python -m app.import_glossary ../data/slovnik.json
"""

import json
import sys
from pathlib import Path

from pydantic import ValidationError

from app.core.db import SessionLocal
from app.schemas.glossary_import import GlossaryImportFile
from app.services.glossary_import_service import import_glossary


def main() -> None:
    if len(sys.argv) != 2:
        sys.exit("Usage: python -m app.import_glossary <path/to/slovnik.json>")
    path = Path(sys.argv[1])
    try:
        data = GlossaryImportFile.model_validate(json.loads(path.read_text(encoding="utf-8")))
    except ValidationError as error:
        sys.exit(f"Invalid file {path.name}, nothing was imported:\n{error}")

    with SessionLocal() as db:
        created = import_glossary(db, data, source=path.name)
    print(f"Glossary terms created: {created}, skipped: {len(data.slova) - created}")


if __name__ == "__main__":
    main()
