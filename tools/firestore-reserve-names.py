"""Reserve existing public display names. Run in Google Cloud Shell, preview by default."""

import argparse
import json
import re
import subprocess
from urllib.error import HTTPError
from urllib.parse import urlencode
from urllib.request import Request, urlopen


ROOT = "projects/wolno-ee25d/databases/(default)/documents"
API = "https://firestore.googleapis.com/v1/" + ROOT


def read_collection(collection, headers):
    documents = []
    params = {"pageSize": 200}
    while True:
        request = Request(f"{API}/{collection}?{urlencode(params)}", headers=headers)
        with urlopen(request, timeout=60) as response:
            page = json.load(response)
        documents.extend(page.get("documents", []))
        if not page.get("nextPageToken"):
            return documents
        params["pageToken"] = page["nextPageToken"]


def plan(profiles, claims):
    owners = {doc["name"].rsplit("/", 1)[-1]: doc["fields"]["uid"]["stringValue"] for doc in claims}
    names = {}
    writes = []
    for profile in profiles:
        uid = profile["name"].rsplit("/", 1)[-1]
        name = profile["fields"]["nombreUsuario"]["stringValue"]
        if not re.fullmatch(r"[^/\s]+( [^/\s]+)*", name) or len(name) > 32 or name in (".", "..") or re.fullmatch("__.*__", name):
            raise ValueError(f"El nombre {name!r} necesita revisión antes de reservarlo.")
        key = name.lower()
        if key in names:
            raise ValueError(f"Hay dos perfiles con el nombre {name!r}. Resuelve el duplicado antes de continuar.")
        names[key] = uid
        if key in owners:
            if owners[key] != uid:
                raise ValueError(f"El nombre {name!r} ya fue reservado por otro perfil.")
            continue
        writes.append({
            "update": {"name": f"{ROOT}/nombres/{key}", "fields": {"uid": {"stringValue": uid}}},
            "currentDocument": {"exists": False},
        })
    if not profiles:
        raise ValueError("No se encontraron perfiles. Revisa el proyecto y la migración anterior.")
    if len(writes) > 500:
        raise ValueError("Hay más de 500 nombres pendientes. Divide la migración en lotes.")
    return writes


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--apply", action="store_true", help="Crear las reservas en Firestore")
    args = parser.parse_args()
    token = subprocess.check_output(["gcloud", "auth", "print-access-token"], text=True).strip()
    headers = {"Authorization": f"Bearer {token}", "Content-Type": "application/json"}
    profiles = read_collection("perfiles", headers)
    claims = read_collection("nombres", headers)
    writes = plan(profiles, claims)
    print(f"Perfiles revisados: {len(profiles)}. Reservas pendientes: {len(writes)}.")
    if not writes:
        print("Todos los perfiles ya tienen una reserva.")
    elif args.apply:
        request = Request(f"{API}:commit", json.dumps({"writes": writes}).encode(), headers)
        with urlopen(request, timeout=60) as response:
            count = len(json.load(response)["writeResults"])
        print(f"Reservas confirmadas: {count}.")
    else:
        print("Vista previa. No se enviaron escrituras.")


if __name__ == "__main__":
    try:
        main()
    except HTTPError as error:
        raise SystemExit(f"Firestore devolvió HTTP {error.code}. Revisa los permisos y el estado de las reservas.")
    except (ValueError, KeyError, OSError) as error:
        raise SystemExit(str(error))
