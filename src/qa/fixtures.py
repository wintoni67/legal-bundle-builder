"""Restore the bundled synthetic inputs without overwriting local changes."""
from hashlib import sha256
from io import BytesIO
from pathlib import Path
from zipfile import ZipFile

root = Path(__file__).resolve().parent
data = (root / "fixtures.zip").read_bytes()
if sha256(data).hexdigest() != "5c39073a495c3cf1f1a32958164d294832668e0f1391a4e730870ac94fa5f174":
    raise SystemExit("Unexpected fixture archive. Restore the tracked fixtures.zip before testing.")

pending = []
with ZipFile(BytesIO(data)) as archive:
    for file in archive.infolist():
        relative = Path(file.filename)
        if relative.parts[0] not in {"batch", "cases", "compat", "edges", "postcodes"}:
            raise ValueError(file.filename)
        if ".." in relative.parts or relative.is_absolute():
            raise ValueError(file.filename)
        target = root / relative
        if not target.resolve().is_relative_to(root) or target.resolve() != target:
            raise ValueError(f"Unexpected link in {relative}")
        original = archive.read(file)
        if target.exists():
            if target.read_bytes() != original:
                raise SystemExit(f"Existing fixture differs: {relative}. Move it aside before retrying.")
        else:
            pending.append((target, original))
    for target, original in pending:
        target.parent.mkdir(parents=True, exist_ok=True)
        with target.open("xb") as out:
            out.write(original)
    print(f"Verified {len(archive.infolist())} fictional test inputs. Restored {len(pending)} files.")
