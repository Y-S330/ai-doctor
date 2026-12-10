"""Keeps AI Doctor's database (one SQLite file) safe on a free Hugging Face Space.

A free Space's disk is wiped on every restart, and Spaces may not reach outside databases
(only web ports 80/443/8080 are open). So the database lives inside the container and is copied
to a PRIVATE Hugging Face dataset over HTTPS:
  restore  at start: download the last copy (or start empty if there is none yet)
  watch    while running: upload a fresh copy at most once a minute, only when something changed,
           and one last time when the Space stops.

Settings (Space secrets / variables): HF_TOKEN (write access), DB_BACKUP_REPO (default: <space>-data).
LINKED: deploy/start.sh runs "restore" then "watch"; Dockerfile sets DB_DATABASE.
"""
import os
import shutil
import signal
import sqlite3
import sys
import tempfile
import time

from huggingface_hub import HfApi, hf_hub_download
from huggingface_hub.errors import EntryNotFoundError, RepositoryNotFoundError

DB_PATH = os.environ.get("DB_DATABASE", "/app/backend/database/database.sqlite")
TOKEN = os.environ.get("HF_TOKEN")
REPO = os.environ.get("DB_BACKUP_REPO") or (os.environ.get("SPACE_ID", "") + "-data")
FILE_IN_REPO = "database.sqlite"
EVERY_SECONDS = 60


def log(message):
    print(f"[db-backup] {message}", flush=True)


def download():
    """Path of the last copy, or None if there is no copy yet. Other errors stop the start."""
    try:
        return hf_hub_download(REPO, FILE_IN_REPO, repo_type="dataset", token=TOKEN)
    except EntryNotFoundError:
        return None


def restore():
    if not TOKEN or REPO == "-data":
        log("HF_TOKEN or DB_BACKUP_REPO missing: the database is NOT kept between restarts.")
        return
    try:
        copy = download()
    except RepositoryNotFoundError:
        # First start (or a token that cannot see it): make the private dataset. A token that
        # cannot create it fails here, so an empty database never replaces a real copy.
        HfApi(token=TOKEN).create_repo(REPO, repo_type="dataset", private=True, exist_ok=True)
        copy = download()
    if copy:
        os.makedirs(os.path.dirname(DB_PATH), exist_ok=True)
        shutil.copyfile(copy, DB_PATH)
        log(f"restored the database from {REPO}")
    else:
        log(f"no copy in {REPO} yet: starting with an empty database")


def changed_since(last):
    """A cheap fingerprint of the database files (size + time), to skip uploads when nothing changed."""
    parts = []
    for path in (DB_PATH, DB_PATH + "-wal"):
        if os.path.exists(path):
            info = os.stat(path)
            parts.append((info.st_size, info.st_mtime_ns))
    return tuple(parts), tuple(parts) != last


def upload():
    """Upload a consistent copy (SQLite's own backup, safe while the site is writing)."""
    with tempfile.TemporaryDirectory() as folder:
        copy = os.path.join(folder, FILE_IN_REPO)
        source = sqlite3.connect(DB_PATH)
        target = sqlite3.connect(copy)
        with target:
            source.backup(target)
        source.close()
        target.close()
        HfApi(token=TOKEN).upload_file(
            path_or_fileobj=copy, path_in_repo=FILE_IN_REPO, repo_id=REPO,
            repo_type="dataset", commit_message="database backup",
        )


def watch():
    if not TOKEN or REPO == "-data":
        while True:  # nothing to back up, but stay running: start.sh restarts the container if a part stops
            time.sleep(3600)
    last, _ = changed_since(None)
    stopping = False

    def stop(*_):
        nonlocal stopping
        stopping = True

    signal.signal(signal.SIGTERM, stop)
    signal.signal(signal.SIGINT, stop)
    waited = 0
    while True:
        time.sleep(1)
        waited += 1
        if waited < EVERY_SECONDS and not stopping:
            continue
        waited = 0
        fingerprint, changed = changed_since(last)
        if changed and os.path.exists(DB_PATH):
            try:
                upload()
                last = fingerprint
                log("backed up the database")
            except Exception as error:  # keep the site running; the next round tries again
                log(f"backup failed, will retry: {error}")
        if stopping:
            return


if __name__ == "__main__":
    {"restore": restore, "watch": watch}[sys.argv[1]]()
