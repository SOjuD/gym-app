import json
import subprocess
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from scripts import deploy


def container_labels(directory="/srv/trainings", project="personal"):
    return {
        deploy.LABEL + "project.working_dir": directory,
        deploy.LABEL + "project": project,
        deploy.LABEL + "project.config_files": directory + "/compose.yaml",
    }


class TestDeployment(unittest.TestCase):
    def test_discovers_existing_project_and_directory(self):
        with patch.object(deploy, "ssh", side_effect=["abc\n", json.dumps(container_labels())]):
            self.assertEqual(deploy.destination("beelink", "", ""), ("/srv/trainings", "personal"))

    def test_ambiguous_projects_require_selection(self):
        labels = [container_labels(), container_labels("/srv/other", "other")]
        output = "\n".join(json.dumps(item) for item in labels)
        with patch.object(deploy, "ssh", side_effect=["abc\ndef\n", output]):
            with self.assertRaisesRegex(ValueError, "Multiple containers"):
                deploy.destination("beelink", "", "")
        with patch.object(deploy, "ssh", side_effect=["abc\ndef\n", output]):
            self.assertEqual(
                deploy.destination("beelink", "/srv/other", ""), ("/srv/other", "other")
            )

    def test_missing_container_does_not_guess_directory(self):
        with patch.object(deploy, "ssh", return_value=""):
            with self.assertRaisesRegex(ValueError, "No Compose container"):
                deploy.destination("beelink", "", "")

    def test_explicit_project_cannot_silently_switch_existing_volume(self):
        with patch.object(deploy, "ssh", side_effect=["abc\n", json.dumps(container_labels())]):
            with self.assertRaisesRegex(ValueError, "does not match"):
                deploy.destination("beelink", "/srv/trainings", "wrong-project")

    def test_storage_change_blocks_container_replacement(self):
        config = {
            "services": {
                "trainings": {
                    "volumes": [
                        {
                            "type": "volume",
                            "target": "/var/lib/trainings",
                            "source": "trainings-data",
                        }
                    ]
                }
            },
            "volumes": {"trainings-data": {"name": "personal_trainings-data"}},
        }
        for current_name in ("personal_trainings-data", "other_trainings-data"):
            mounts = [{"Type": "volume", "Destination": "/var/lib/trainings", "Name": current_name}]
            with patch.object(
                deploy, "ssh", side_effect=["abc\n", json.dumps(config), json.dumps(mounts)]
            ):
                if current_name == "personal_trainings-data":
                    deploy.validate_storage("beelink", ["docker", "compose"])
                else:
                    with self.assertRaisesRegex(ValueError, "changes database storage"):
                        deploy.validate_storage("beelink", ["docker", "compose"])

    def test_different_compose_file_requires_review(self):
        labels = container_labels()
        labels[deploy.LABEL + "project.config_files"] = "/srv/trainings/docker-compose.yml"
        with patch.object(deploy, "ssh", side_effect=["abc\n", json.dumps(labels)]):
            with self.assertRaisesRegex(ValueError, "deployment stopped"):
                deploy.destination("beelink", "", "")

    def test_rejects_unsafe_destinations(self):
        for directory in ("/", "/srv/../", "/srv/app;rm", "relative", "/srv/my app"):
            with self.subTest(directory=directory), patch.object(deploy, "ssh", return_value=""):
                with self.assertRaises(ValueError):
                    deploy.destination("beelink", directory, "")

    def test_failed_connection_never_transfers_files(self):
        with (
            patch.dict("os.environ", {}, clear=True),
            patch.object(deploy.shutil, "which", return_value="/usr/bin/tool"),
            patch.object(deploy, "ssh", side_effect=subprocess.CalledProcessError(255, "ssh")),
            patch.object(deploy.subprocess, "run") as transfer,
        ):
            with self.assertRaises(subprocess.CalledProcessError):
                deploy.run("deploy")
            transfer.assert_not_called()

    def test_deploy_preserves_project_and_runs_server_only_after_transfer(self):
        events = []

        def ssh(host, *command, **kwargs):
            events.append(command)
            return ""

        with (
            patch.dict("os.environ", {}, clear=True),
            patch.object(deploy.shutil, "which", return_value="/usr/bin/tool"),
            patch.object(deploy, "destination", return_value=("/srv/trainings", "personal")),
            patch.object(deploy, "validate_storage"),
            patch.object(deploy, "ssh", side_effect=ssh),
            patch.object(
                deploy.subprocess, "run", side_effect=lambda *a, **k: events.append("sync")
            ),
        ):
            deploy.run("deploy")
        self.assertEqual(events[-2], "sync")
        self.assertEqual(
            events[-1], ("sh", "-c", "cd /srv/trainings && sh scripts/server.sh personal")
        )

    def test_rsync_updates_code_and_preserves_server_data(self):
        with tempfile.TemporaryDirectory() as temporary:
            source, target = Path(temporary) / "source", Path(temporary) / "target"
            files = {
                ".env": "secret",
                ".env.example": "example",
                "compose.yaml": 'ports: ["192.168.2.65:8000:8000"]',
                "compose.override.yaml": "private proxy",
                "backend/main.py": "old code",
                "backend/obsolete.py": "old code",
                "backend/.env": "backend secret",
                "data/trainings.sqlite3": "personal history",
                "data/trainings.sqlite3-wal": "pending writes",
                "data/initial_plan.json": "old seed",
                "data/backups/history.sqlite3": "backup",
                "frontend/node_modules/package/index.js": "dependency",
                "frontend/src/obsolete.ts": "old code",
                "custom-server-file": "keep",
            }
            for name, value in files.items():
                path = target / name
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_text(value)
            for name, value in {
                ".env": "local secret must not transfer",
                ".env.example": "new example",
                "compose.yaml": 'ports: ["127.0.0.1:8000:8000"]',
                "backend/main.py": "new code",
                "data/initial_plan.json": "new seed",
                "frontend/src/main.ts": "new code",
                "scripts/server.sh": "new launcher",
            }.items():
                path = source / name
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_text(value)
            subprocess.run(
                [
                    "rsync",
                    "-r",
                    "--checksum",
                    "--delete",
                    "--filter",
                    f"merge {deploy.ROOT / 'scripts/deploy.filter'}",
                    f"{source}/",
                    f"{target}/",
                ],
                check=True,
                capture_output=True,
            )
            for name, value in files.items():
                if name in ("backend/obsolete.py", "frontend/src/obsolete.ts"):
                    self.assertFalse((target / name).exists())
                elif name not in (
                    ".env.example",
                    "backend/main.py",
                    "data/initial_plan.json",
                ):
                    self.assertEqual((target / name).read_text(), value)
            self.assertEqual((target / ".env.example").read_text(), "new example")
            self.assertEqual((target / "backend/main.py").read_text(), "new code")
            self.assertEqual((target / "scripts/server.sh").read_text(), "new launcher")
            self.assertEqual((target / "data/initial_plan.json").read_text(), "new seed")


if __name__ == "__main__":
    unittest.main()
