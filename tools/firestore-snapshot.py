"""Read-only Firestore backup and inventory for wolno.art. Run in Google Cloud Shell."""

import json
import os
import subprocess
from collections import Counter
from datetime import datetime, timedelta, timezone
from pathlib import Path
from urllib.error import HTTPError
from urllib.parse import urlencode
from urllib.request import Request, urlopen
from zipfile import ZIP_DEFLATED, ZipFile


PROJECT = "wolno-ee25d"
COLLECTIONS = ("user", "Comentario", "comentario")
BASE = f"https://firestore.googleapis.com/v1/projects/{PROJECT}/databases/(default)/documents"


def read_collection(collection, token, read_time):
    params = {"pageSize": 200, "readTime": read_time}
    documents = []
    while True:
        request = Request(
            f"{BASE}/{collection}?{urlencode(params)}",
            headers={"Authorization": f"Bearer {token}"},
        )
        with urlopen(request, timeout=60) as response:
            page = json.load(response)
        documents.extend(page.get("documents", []))
        if not page.get("nextPageToken"):
            return documents
        params["pageToken"] = page["nextPageToken"]


def value(document, field):
    return document.get("fields", {}).get(field, {}).get("stringValue")


def document_id(document):
    return document["name"].rsplit("/", 1)[-1]


def inventory(data):
    users = data["user"]
    user_ids = {document_id(user) for user in users}
    report = {
        "perfiles": len(users),
        "uid_ausente_o_distinto": sum(value(user, "userId") != document_id(user) for user in users),
        "perfiles_con_foto": sum(bool(value(user, "foto")) for user in users),
        "colecciones": {},
    }
    for name in ("Comentario", "comentario"):
        comments = data[name]
        ids = {document_id(comment) for comment in comments}
        pages = Counter(value(comment, "pagina") for comment in comments)
        report["colecciones"][name] = {
            "total": len(comments),
            "sin_pagina": pages.pop(None, 0) + pages.pop("", 0),
            "por_pagina": dict(pages),
            "sin_perfil": sum(value(comment, "userId") not in user_ids for comment in comments),
            "respuestas_sin_padre_en_coleccion": sum(
                bool(value(comment, "respuesta")) and value(comment, "respuesta") not in ids
                for comment in comments
            ),
        }
    return report


def main():
    os.umask(0o077)
    token = subprocess.check_output(["gcloud", "auth", "print-access-token"], text=True).strip()
    # Use the same snapshot for every collection and every page.
    now = datetime.now(timezone.utc)
    read_time = (now - timedelta(seconds=5)).strftime("%Y-%m-%dT%H:%M:%SZ")
    data = {name: read_collection(name, token, read_time) for name in COLLECTIONS}
    report = inventory(data)
    filename = Path.home() / f"wolno-privado-{now:%Y%m%d-%H%M%S}.zip"
    with ZipFile(filename, "x", compression=ZIP_DEFLATED) as archive:
        # Keep both spellings distinct when extracting the ZIP on Windows.
        for index, (name, docs) in enumerate(data.items(), start=1):
            archive.writestr(f"{index}-{name}.json", json.dumps(docs, ensure_ascii=False))
        archive.writestr("snapshot.json", json.dumps({"project": PROJECT, "readTime": read_time}))
    with ZipFile(filename) as archive:
        if archive.testzip() is not None:
            raise RuntimeError("La copia no pasó la verificación de integridad.")
    print(f"Copia privada: {filename}")
    print("Resumen de la revisión:")
    print(json.dumps(report, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    try:
        main()
    except HTTPError as error:
        raise SystemExit(f"Firestore devolvió HTTP {error.code}. Revisa el proyecto y los permisos de tu cuenta.")
