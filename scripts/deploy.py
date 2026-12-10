import argparse
import json
import os
import re
import shlex
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
LABEL = "com.docker.compose."


def ssh(host, *command, capture=False):
    return subprocess.run(
        [
            "ssh",
            "-o",
            "BatchMode=yes",
            "-o",
            "ConnectTimeout=10",
            host,
            shlex.join(command),
        ],
        check=True,
        text=True,
        stdout=subprocess.PIPE if capture else None,
    ).stdout


def destination(host, directory, project):
    if directory != "/":
        directory = directory.rstrip("/")
    ids = ssh(
        host,
        "docker",
        "ps",
        "-a",
        "--filter",
        "label=com.docker.compose.service=trainings",
        "-q",
        capture=True,
    ).split()
    labels = []
    if ids:
        result = ssh(
            host, "docker", "inspect", "--format", "{{json .Config.Labels}}", *ids, capture=True
        )
        labels = [json.loads(line) for line in result.splitlines()]
    if directory:
        labels = [item for item in labels if item.get(LABEL + "project.working_dir") == directory]
    if project:
        matching = [item for item in labels if item.get(LABEL + "project") == project]
        if directory and labels and not matching:
            raise ValueError("DEPLOY_PROJECT does not match the project in the selected directory.")
        labels = matching
    if len(labels) > 1:
        raise ValueError("Multiple containers found. Set DEPLOY_DIR and DEPLOY_PROJECT.")
    if labels:
        directory = directory or labels[0].get(LABEL + "project.working_dir", "")
        project = project or labels[0].get(LABEL + "project", "")
        config = labels[0].get(LABEL + "project.config_files", "").split(",")[0]
        if config and config != f"{directory}/compose.yaml":
            raise ValueError(
                f"The server uses {config}. Reconcile it with the repository's compose.yaml "
                "before retrying; automatic deployment stopped."
            )
    elif not directory:
        raise ValueError(
            "No Compose container found for the trainings service. Set DEPLOY_DIR to the "
            "existing directory and DEPLOY_PROJECT to the project name. "
            "Containers launched with docker run require data migration first."
        )
    if not directory or not re.fullmatch(r"/[A-Za-z0-9_./-]+", directory):
        raise ValueError("DEPLOY_DIR must be an absolute path without spaces.")
    if directory == "/" or ".." in directory.split("/"):
        raise ValueError("Set DEPLOY_DIR to a dedicated application directory.")
    if project and not re.fullmatch(r"[a-z0-9][a-z0-9_-]*", project):
        raise ValueError("Invalid DEPLOY_PROJECT name.")
    return directory.rstrip("/"), project


def validate_storage(host, compose):
    ids = ssh(host, *compose, "ps", "-a", "-q", "trainings", capture=True).split()
    if not ids:
        raise ValueError("Existing container not found; check the directory and project name.")
    config = json.loads(ssh(host, *compose, "config", "--format", "json", capture=True))
    service = config["services"]["trainings"]
    data = service.get("environment", {}).get("TRAININGS_DATA", "/var/lib/trainings")
    mounts = json.loads(
        ssh(host, "docker", "inspect", "--format", "{{json .Mounts}}", ids[0], capture=True)
    )
    current = next((mount for mount in mounts if mount["Destination"] == data), None)
    desired = next((mount for mount in service.get("volumes", []) if mount["target"] == data), None)
    if current and desired and current["Type"] == desired["type"]:
        source = desired["source"]
        if desired["type"] == "volume":
            source = config["volumes"][source]["name"]
            if source == current.get("Name"):
                return
        elif desired["type"] == "bind" and source == current.get("Source"):
            return
    raise ValueError(
        "The new Compose configuration changes database storage. The container was not replaced. "
        "Preserve the existing data mount in compose.override.yaml and retry."
    )


def run(action):
    host = os.environ.get("DEPLOY_HOST", "beelink")
    if not re.fullmatch(r"[A-Za-z0-9_][A-Za-z0-9_.@-]*", host):
        raise ValueError("Set DEPLOY_HOST to the server's SSH alias.")
    for executable in ("ssh", "rsync"):
        if not shutil.which(executable):
            raise ValueError(f"Required command not found on this computer: {executable}.")
    print(f"Connecting to {host}…", flush=True)
    directory, project = destination(
        host, os.environ.get("DEPLOY_DIR", ""), os.environ.get("DEPLOY_PROJECT", "")
    )
    print(f"Directory: {directory}; project: {project or 'from Compose configuration'}", flush=True)
    ssh(host, "test", "-f", f"{directory}/compose.yaml")
    compose = ["docker", "compose", "--project-directory", directory]
    if project:
        compose.extend(["--project-name", project])
    if action != "deploy":
        arguments = ["ps"] if action == "status" else ["logs", "--tail=100", "trainings"]
        ssh(host, *compose, *arguments)
        return
    ssh(host, "docker", "compose", "version")
    ssh(host, "docker", "info", "--format", "{{.ServerVersion}}")
    ssh(host, "rsync", "--version", capture=True)
    subprocess.run(
        [
            "rsync",
            "-rz",
            "--times",
            "--checksum",
            "--delete",
            "--itemize-changes",
            "-e",
            "ssh -o BatchMode=yes -o ConnectTimeout=10",
            "--filter",
            f"merge {ROOT / 'scripts/deploy.filter'}",
            f"{ROOT}/",
            f"{host}:{directory}/",
        ],
        check=True,
    )
    validate_storage(host, compose)
    command = "cd " + shlex.quote(directory) + " && sh scripts/server.sh"
    if project:
        command += " " + shlex.quote(project)
    ssh(host, "sh", "-c", command)


def main():
    parser = argparse.ArgumentParser(
        description="Update an existing Docker Compose application over SSH."
    )
    parser.add_argument("action", choices=("deploy", "status", "logs"), default="deploy", nargs="?")
    args = parser.parse_args()
    try:
        run(args.action)
    except (ValueError, OSError, subprocess.CalledProcessError) as error:
        print(f"Operation stopped: {error}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
