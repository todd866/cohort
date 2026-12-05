"""Render wrapper: applies the ffmpeg shim, renders, writes a manifest.

Usage (from studio/):
    .venv/Scripts/python -m ebbifold_studio.render ebbifold_studio/scenes/casino_house_edge.py CasinoHouseEdge -ql

The manim CLI does not write render manifests; this wrapper does, under
renders/manifests/. Exports require them.
"""
import os
import shutil
import subprocess
import sys
from pathlib import Path

STUDIO = Path(__file__).resolve().parents[1]


def ensure_ffmpeg_shim():
    """Manim shells out to `ffmpeg`; imageio-ffmpeg ships the binary under a
    versioned name. Copy it once into .venv/ffmpeg-bin/ffmpeg.exe."""
    bin_dir = STUDIO / ".venv" / "ffmpeg-bin"
    binary = "ffmpeg.exe" if sys.platform == "win32" else "ffmpeg"
    target = bin_dir / binary
    if target.exists():
        return bin_dir
    import imageio_ffmpeg

    bin_dir.mkdir(parents=True, exist_ok=True)
    shutil.copy(imageio_ffmpeg.get_ffmpeg_exe(), target)
    return bin_dir


QUALITIES = {"-ql", "-qm", "-qh", "-qk", "-qp"}


def parse_args(argv):
    """Parse and validate CLI input so nothing untrusted reaches subprocess argv."""
    if len(argv) < 3:
        print(__doc__)
        return None
    scene_file, scene_class = argv[1], argv[2]
    rest = list(argv[3:])
    quality = "-ql"
    if rest and rest[0].startswith("-q"):
        quality = rest.pop(0)
    inputs = []
    i = 0
    while i < len(rest):
        if rest[i] == "--input" and i + 1 < len(rest):
            inputs.append(rest[i + 1])
            i += 2
        else:
            i += 1
    if quality not in QUALITIES:
        raise ValueError(f"quality must be one of {sorted(QUALITIES)}")
    if not scene_class.isidentifier():
        raise ValueError(f"scene class must be a valid identifier, got {scene_class!r}")
    scene_path = (STUDIO / scene_file).resolve()
    if not str(scene_path).startswith(str(STUDIO)) or scene_path.suffix != ".py":
        raise ValueError("scene file must be a .py file inside the studio tree")
    return scene_file, scene_class, quality, inputs


def resolve_output(scene_class):
    """Find the concrete MP4 manim produced — newest match wins."""
    matches = sorted(
        (STUDIO / "renders" / "videos").glob(f"**/{scene_class}.mp4"),
        key=lambda p: p.stat().st_mtime,
    )
    if not matches:
        raise FileNotFoundError(f"no rendered output found for {scene_class}")
    return str(matches[-1].relative_to(STUDIO))


def main(argv):
    parsed = parse_args(argv)
    if parsed is None:
        return 2
    scene_file, scene_class, quality, inputs = parsed

    from ebbifold_studio import manifest as mf

    bin_dir = ensure_ffmpeg_shim()
    env = dict(os.environ)
    # Append the shim: a system ffmpeg stays preferred, the bundled binary is the fallback.
    env["PATH"] = os.pathsep.join(filter(None, (env.get("PATH", ""), str(bin_dir))))
    entry = mf.new_manifest(
        scene_module=str(scene_file), scene_class=scene_class,
        quality=quality, inputs=inputs, output="",
    )
    result = subprocess.run(  # NOSONAR python:S5883 - local CLI tool; argv is validated above, user is the input source
        [sys.executable, "-m", "manim", "render", quality, "--config_file", "manim.cfg",
         "--media_dir", "renders", scene_file, scene_class],
        cwd=STUDIO, env=env,
    )
    if result.returncode != 0:
        return result.returncode
    import manim

    entry["output"] = resolve_output(scene_class)
    mf.finalize(entry, manim.__version__)
    path = mf.write_manifest(entry, STUDIO / "renders" / "manifests")
    print(f"manifest: {path}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
