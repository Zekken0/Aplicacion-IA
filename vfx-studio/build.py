"""Crea el ejecutable en dist/.  Uso:  pip install pyinstaller  y luego  python build.py"""
import os

import PyInstaller.__main__

PyInstaller.__main__.run([
    "main.py", "--name", "VFX Studio", "--onefile", "--windowed", "--noconfirm", "--clean",
    "--add-data", f"data{os.pathsep}data", "--exclude-module", "tkinter", "--hidden-import", "_miniaudio", "--hidden-import", "_cffi_backend",
])
