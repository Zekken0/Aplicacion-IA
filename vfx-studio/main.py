"""VFX Studio: editor independiente de efectos de partículas."""
import sys


def smoke(argv):
    """Arranque de comprobación para CI: deja cualquier error en <salida>.log."""
    import faulthandler
    import os
    import traceback
    log = open(argv[argv.index("--smoke") + 1] + ".log", "w", encoding="utf-8")
    faulthandler.enable(log)
    faulthandler.dump_traceback_later(60, exit=True, file=log)

    def hook(kind, value, tb):
        traceback.print_exception(kind, value, tb, file=log)
        log.flush()
        os._exit(1)
    sys.excepthook = hook
    from vfx.app import main
    code = main(argv)
    log.write(f"fin {code}\n")
    return code


if __name__ == "__main__":
    if "--smoke" in sys.argv:
        sys.exit(smoke(sys.argv))
    from vfx.app import main
    sys.exit(main())
