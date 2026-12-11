"""Check a private D426 attempt with a disposable native MySQL server."""

import os
import re
import shutil
import subprocess
import sys
import tempfile
import time
from pathlib import Path

HERE = Path(__file__).resolve().parent
ATTEMPT = HERE / ".attempts" / "AIModel.sql"


def read_attempt():
    ATTEMPT.parent.mkdir(exist_ok=True)
    try:
        with ATTEMPT.open("x", encoding="utf-8") as new_file:
            new_file.write((HERE / "starter.sql").read_text(encoding="utf-8"))
    except FileExistsError:
        pass
    return ATTEMPT.read_text(encoding="utf-8-sig")


def mysql_programs():
    server = shutil.which("mysqld")
    if not server and os.name == "nt":
        cache = Path(os.environ["LOCALAPPDATA"]) / "ebbifold/toolchains/mysql"
        server = next(cache.glob("mysql-8.4.*-winx64/bin/mysqld.exe"), None)
    if server:
        client = Path(server).with_name("mysql.exe" if os.name == "nt" else "mysql")
        if client.is_file():
            return server, client
        if client_path := shutil.which("mysql"):
            return server, client_path
    raise RuntimeError(
        "Install the MySQL 8.4 server and client using the exercise guide."
    )


def check_definition(client, answer):
    setup = (
        "CREATE DATABASE practice; CREATE USER 'learner'@'localhost'; "
        "GRANT CREATE, SELECT ON practice.* TO 'learner'@'localhost';"
    )
    subprocess.run([*client, "--user=root", "-e", setup], check=True)
    practice = [*client, "--user=learner", "practice"]
    if subprocess.run(practice, input=answer.encode("utf-8"), check=False).returncode:
        return 1
    feedback = subprocess.check_output(
        practice, input=(HERE / "check.sql").read_bytes()
    )
    message = feedback.decode("utf-8").strip()
    if message == "PASS":
        print(
            "Schema check passed. Explain the two digit counts for Accuracy in your notebook."
        )
        return 0
    print(message)
    return 1


def check_mysql(answer, scratch):
    server, mysql = mysql_programs()
    options = [
        server,
        "--no-defaults",
        f"--datadir={scratch / 'data'}",
        "--skip-networking",
        "--mysqlx=OFF",
        "--skip-log-bin",
        "--secure-file-priv=NULL",
    ]
    if os.name == "nt":
        address = f"--shared-memory-base-name={scratch.name}"
        options.extend(["--console", "--shared-memory", address])
        transport = ["--protocol=MEMORY", address]
    else:
        address = f"--socket={scratch / 'mysql.sock'}"
        options.append(address)
        transport = ["--protocol=SOCKET", address]
    client = [
        mysql,
        "--no-defaults",
        "--no-login-paths",
        *transport,
        "--batch",
        "--skip-column-names",
        "--binary-mode",
        "--default-character-set=utf8mb4",
    ]
    logfile = scratch / "server.log"
    with logfile.open("w") as log:
        init = subprocess.run(
            [*options, "--initialize-insecure"], stdout=log, stderr=log, check=False
        )
        if init.returncode:
            raise RuntimeError(
                "MySQL could not initialize. "
                + logfile.read_text(errors="replace")[-1500:]
            )
        with subprocess.Popen(options, stdout=log, stderr=log) as process:
            try:
                for _ in range(60):
                    if process.poll() is not None:
                        break
                    probe = subprocess.run(
                        [*client, "--user=root", "-e", "SELECT 1"],
                        capture_output=True,
                        check=False,
                    )
                    if probe.returncode == 0:
                        return check_definition(client, answer)
                    time.sleep(0.5)
                raise RuntimeError(
                    "MySQL failed to start. "
                    + logfile.read_text(errors="replace")[-1500:]
                )
            finally:
                if process.poll() is None:
                    subprocess.run(
                        [*client, "--user=root", "-e", "SHUTDOWN"],
                        capture_output=True,
                        check=False,
                    )
                    try:
                        process.wait(timeout=10)
                    except subprocess.TimeoutExpired:
                        process.kill()


def main():
    answer = read_attempt()
    if not re.sub(
        r"/\*(?!!).*?\*/|(?:--(?=\s|$)|#)[^\n]*", "", answer, flags=re.DOTALL
    ).strip():
        print(
            "Unfinished. Write your first statement in .attempts/AIModel.sql, save it and run this check again."
        )
        return 2
    print("Starting a fresh MySQL 8.4 practice database...", flush=True)
    try:
        with tempfile.TemporaryDirectory(prefix="ebbifold-sql-") as scratch:
            return check_mysql(answer, Path(scratch))
    except (OSError, subprocess.CalledProcessError, RuntimeError) as error:
        print(f"Could not run the exercise check. {error}", file=sys.stderr)
        return 3


if __name__ == "__main__":
    raise SystemExit(main())
