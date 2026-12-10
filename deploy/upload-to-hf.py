"""Uploads the backend + ML API to the Hugging Face Space (free hosting). Step by step: deploy/README.md.

Run from the project folder, after "hf auth login" (the token is kept by Hugging Face's tool, never here):
    python deploy/upload-to-hf.py Y-S330/ai-doctor

Only what the container needs is sent, exactly as saved in git (branch main), so nothing unsaved or
secret (.env, local databases) can slip in. Videos and documents stay on GitHub only.
LINKED: Dockerfile (what it builds), deploy/hf-space-README.md (the Space's front page).
"""
import io
import shutil
import subprocess
import sys
import tempfile
import zipfile
from pathlib import Path

from huggingface_hub import HfApi

ROOT = Path(__file__).resolve().parents[1]
PARTS = ["Dockerfile", "backend", "ml-api", "ml-model/model", "deploy/start.sh", "deploy/db_backup.py"]
LEAVE_OUT = ("backend/tests/", "ml-api/tests/")


def main(space):
    archive = subprocess.run(
        ["git", "-c", "core.autocrlf=false", "archive", "--format=zip", "main", *PARTS],
        cwd=ROOT, capture_output=True, check=True,
    ).stdout
    with tempfile.TemporaryDirectory() as folder:
        with zipfile.ZipFile(io.BytesIO(archive)) as files:
            for name in files.namelist():
                if not name.startswith(LEAVE_OUT):
                    files.extract(name, folder)
        shutil.copyfile(ROOT / "deploy" / "hf-space-README.md", Path(folder) / "README.md")

        api = HfApi()
        api.create_repo(space, repo_type="space", space_sdk="docker", exist_ok=True)
        api.upload_folder(
            folder_path=folder, repo_id=space, repo_type="space", delete_patterns="*",
            commit_message="Update from GitHub main",
        )
    print(f"Uploaded. Build progress: https://huggingface.co/spaces/{space}?logs=build")


if __name__ == "__main__":
    main(sys.argv[1])
