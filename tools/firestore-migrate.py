"""Prepare the first wolno.art migration. Preview by default, apply only in Cloud Shell."""

import argparse
import json
import subprocess
from collections import Counter
from pathlib import Path
from urllib.error import HTTPError
from urllib.request import Request, urlopen
from zipfile import ZipFile


PROJECT = "wolno-ee25d"
ROOT = f"projects/{PROJECT}/databases/(default)/documents"
API = f"https://firestore.googleapis.com/v1/{ROOT}"
SECTIONS = {
    "Abigail": "wiki:personaje:abigail",
    "Inu": "wiki:personaje:inu",
    "IF1": "comic:inusual-feelings:ch1",
    "IF3": "comic:inusual-feelings:ch3",
    "MT1": "comic:mcthingies:ch1",
}
PORTRAITS = {
    name.lower(): Path(name).stem
    for name in (
        "Wolno.png", "inu.png", "abigail3.png", "aws.jpg",
        "laika.png", "chloe.png", "abigail.png", "inu5.png",
    )
}


def load_backup(path):
    if path.is_dir():
        read = lambda name: (path / name).read_bytes()
        return parse_backup(read)
    with ZipFile(path) as archive:
        return parse_backup(archive.read)


def parse_backup(read):
    if json.loads(read("snapshot.json"))["project"] != PROJECT:
        raise ValueError("La copia pertenece a otro proyecto.")
    users = json.loads(read("1-user.json"))
    comments = json.loads(read("3-comentario.json"))
    if json.loads(read("2-Comentario.json")) or len(users) != 9 or len(comments) != 12:
        raise ValueError("La copia no coincide con el inventario revisado.")
    return users, comments


def field(document, key):
    return document["fields"].get(key, {}).get("stringValue")


def document_id(document, collection):
    prefix = f"{ROOT}/{collection}/"
    name = document["name"]
    if not name.startswith(prefix) or not name[len(prefix):] or "/" in name[len(prefix):]:
        raise ValueError("Ruta de documento inesperada.")
    return name[len(prefix):]


def plan(users, comments):
    writes = []
    user_ids = set()
    for user in users:
        uid = document_id(user, "user")
        name = field(user, "nombreUsuario")
        photo = (field(user, "foto") or "").split("/")[-1].lower()
        if uid in user_ids or field(user, "userId") != uid or not name or photo not in PORTRAITS:
            raise ValueError("Perfil duplicado, incompleto o con retrato desconocido.")
        user_ids.add(uid)
        writes.append({
            "update": {
                "name": f"{ROOT}/perfiles/{uid}",
                "fields": {
                    "nombreUsuario": {"stringValue": name},
                    "foto": {"stringValue": PORTRAITS[photo]},
                },
            },
            "currentDocument": {"exists": False},
        })

    pages = {document_id(c, "comentario"): field(c, "pagina") for c in comments}
    if len(pages) != len(comments):
        raise ValueError("Hay comentarios duplicados.")
    counts = Counter()
    for comment in comments:
        page = field(comment, "pagina")
        parent = field(comment, "respuesta")
        if field(comment, "userId") not in user_ids or (parent and pages.get(parent) != page):
            raise ValueError("Hay un autor ausente o una respuesta fuera de su sección.")
        if page == "EF2025":
            continue
        if page not in SECTIONS or "seccionId" in comment["fields"]:
            raise ValueError("Hay una sección desconocida o un comentario ya migrado.")
        section = SECTIONS[page]
        counts[section] += 1
        writes.append({
            "update": {"name": comment["name"], "fields": {"seccionId": {"stringValue": section}}},
            "updateMask": {"fieldPaths": ["seccionId"]},
            "currentDocument": {"updateTime": comment["updateTime"]},
        })
    if len(writes) != 19:
        raise ValueError("Se esperaban 9 perfiles y 10 comentarios.")
    return writes, counts


def apply(users, writes):
    token = subprocess.check_output(["gcloud", "auth", "print-access-token"], text=True).strip()
    headers = {"Authorization": f"Bearer {token}", "Content-Type": "application/json"}
    for user in users:
        request = Request(f"https://firestore.googleapis.com/v1/{user['name']}", headers=headers)
        with urlopen(request, timeout=30) as response:
            if json.load(response)["updateTime"] != user["updateTime"]:
                raise ValueError("Un perfil cambió desde la copia. No se realizaron escrituras.")
    request = Request(f"{API}:commit", json.dumps({"writes": writes}).encode(), headers)
    with urlopen(request, timeout=60) as response:
        result = json.load(response)
    if len(result["writeResults"]) != len(writes):
        raise ValueError("Revisa el resultado en Firestore antes de repetir la operación.")
    print(f"Firestore confirmó {len(writes)} escrituras.")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("backup", type=Path)
    parser.add_argument("--apply", action="store_true", help="Enviar las escrituras a Firestore")
    args = parser.parse_args()
    users, comments = load_backup(args.backup)
    writes, counts = plan(users, comments)
    print(f"Proyecto: {PROJECT}. Perfiles públicos: {len(users)}")
    for section, count in sorted(counts.items()):
        print(f"{section}: {count}")
    print("EF2025: 2 comentarios conservados sin asignar.")
    if args.apply:
        apply(users, writes)
    else:
        print("Vista previa local. No se enviaron escrituras.")


if __name__ == "__main__":
    try:
        main()
    except HTTPError as error:
        raise SystemExit(f"Firestore devolvió HTTP {error.code}. Revisa el estado antes de reintentar.")
    except (ValueError, KeyError, OSError) as error:
        raise SystemExit(str(error))
