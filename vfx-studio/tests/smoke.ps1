# Arranca el ejecutable en una carpeta aparte y comprueba el informe que escribe.
param([string]$Dir, [string]$Mesa = "", [switch]$NeedGL, [switch]$NeedAudio)
New-Item -ItemType Directory -Force $Dir | Out-Null
Copy-Item "dist/VFX Studio.exe" $Dir
if ($Mesa) {
  Copy-Item "$Mesa/*.dll" $Dir
  $env:PATH = "$Dir;$env:PATH"      # PyOpenGL busca la DLL en PATH
  $env:GALLIUM_DRIVER = "llvmpipe"
}
$p = Start-Process -FilePath "$Dir/VFX Studio.exe" -ArgumentList "--smoke", "$Dir/humo" -PassThru
$ok = $p.WaitForExit(100000)
if (-not $ok) {
  Add-Type -AssemblyName System.Windows.Forms, System.Drawing
  $b = [System.Windows.Forms.SystemInformation]::VirtualScreen
  $i = New-Object System.Drawing.Bitmap $b.Width, $b.Height
  [System.Drawing.Graphics]::FromImage($i).CopyFromScreen($b.Location, [System.Drawing.Point]::Empty, $b.Size)
  $i.Save("$Dir/humo-escritorio.png")
  taskkill /F /T /PID $p.Id | Out-Null
}
Get-Content "$Dir/humo.log", "$Dir/humo.txt" -Encoding utf8 -ErrorAction SilentlyContinue
if (-not $ok) { throw "El ejecutable no terminó" }
if ($p.ExitCode -ne 0) { throw "El ejecutable terminó con código $($p.ExitCode)" }
if (-not (Select-String -Path "$Dir/humo.txt" -Pattern "prefabs=181")) { throw "Biblioteca incompleta" }
if (-not (Select-String -Path "$Dir/humo.txt" -Pattern "sonidos=384")) { throw "Faltan sonidos" }
if (Select-String -Path "$Dir/humo.txt" -Pattern "Falta el componente") { throw "El componente de audio no se incluyó" }
if ($NeedAudio) {
  if (-not (Select-String -Path "$Dir/humo.txt" -Pattern "audio=ok")) { throw "El sonido no se inició" }
  if (Select-String -Path "$Dir/humo.txt" -Pattern "nivel=0.000") { throw "El sonido no llegó al dispositivo" }
}
if ($NeedGL -and -not (Select-String -Path "$Dir/humo.txt" -Pattern "gl=ok")) { throw "La vista 3D no funciona" }
