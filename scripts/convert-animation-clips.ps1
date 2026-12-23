# Converts any unconverted clips-raw/*.webm to clips/*.mp4 and builds
# 2 fps contact sheets in frames/<name>-sheet.png. Safe to re-run.
$ErrorActionPreference = "Continue"
New-Item -ItemType Directory -Force tests\animation-audit\clips, tests\animation-audit\frames | Out-Null
Get-ChildItem tests\animation-audit\clips-raw\*.webm | ForEach-Object {
  $n = $_.BaseName
  $mp4 = "tests\animation-audit\clips\$n.mp4"
  if (-not (Test-Path $mp4)) {
    ffmpeg -y -v error -i $_.FullName -c:v libx264 -pix_fmt yuv420p -r 30 -crf 23 -movflags +faststart $mp4
    "CONVERTED $n"
  }
  $sheet = "tests\animation-audit\frames\$n-sheet.png"
  if (-not (Test-Path $sheet)) {
    ffmpeg -y -v error -i $mp4 -vf "fps=2,scale=320:180,tile=6x7:padding=2:margin=2" -frames:v 1 $sheet
    "SHEET $n"
  }
}
"DONE"
