# Backs up everything to GitHub: copies Claude's memory into claude-memory/,
# commits whatever changed, and pushes. Run it after each working session:
#   powershell -ExecutionPolicy Bypass -File D:\1New_Attempt\Claude1\backup.ps1
#
# The keys (web/.env.local), the Vercel login (.vercel-config/) and Claude's
# transcripts never go - the transcripts contain real keys. See MOVING.md.

$root = $PSScriptRoot
$memory = Join-Path $env:USERPROFILE '.claude\projects\D--1New-Attempt-Claude1\memory'

if (Test-Path $memory) {
  robocopy $memory (Join-Path $root 'claude-memory') /MIR /NFL /NDL /NJH /NJS | Out-Null
}

git -C $root add -A
git -C $root diff --cached --quiet
if ($LASTEXITCODE -ne 0) {
  git -C $root commit -m "Backup $(Get-Date -Format 'yyyy-MM-dd HH:mm')"
}
git -C $root push -u origin main
