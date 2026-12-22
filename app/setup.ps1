# One-time: register the app in Thomas's developer space and deploy it to production.
# Thomas agreed to the Atlassian Developer Terms on 2026-12-22 ("낼거임"), which `register --accept-terms` accepts.
param([Parameter(Mandatory)][switch]$TermsApprovedByThomas, [string]$Space = 'Thomas Kim', [string]$AppName = 'Before You')
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
$forge = (Resolve-Path '..\_tools\forge.cmd').Path
function Step($t) { "`n=== $t  $(Get-Date -Format HH:mm:ss)" }
Step 'whoami'; & $forge whoami; if ($LASTEXITCODE) { throw 'not logged in' }
Step 'developer space'
$list = & $forge developer-spaces list --non-interactive 2>&1 | Out-String; $list
$id = [regex]::Match($list, '[0-9a-fA-F]{8}(-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}').Value
if (-not $id) { $c = & $forge developer-spaces create $Space --non-interactive 2>&1 | Out-String; $c; $id = [regex]::Match($c, '[0-9a-fA-F]{8}(-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}').Value }
if (-not $id) { throw 'no developer space id' }
Step 'register'
if ((Get-Content manifest.yml -Raw) -match '__APP_ID__') {
  (Get-Content manifest.yml -Raw).Replace('__APP_ID__', 'ari:cloud:ecosystem::app/00000000-0000-0000-0000-000000000000') | Set-Content manifest.yml -NoNewline
  & $forge register $AppName -s $id --accept-terms --non-interactive; if ($LASTEXITCODE) { throw 'register failed' }
}
Select-String -Path manifest.yml -Pattern 'id: ari' | ForEach-Object { $_.Line.Trim() }
Step 'deploy'; & $forge deploy -e production --non-interactive; if ($LASTEXITCODE) { throw 'deploy failed' }
"done $(Get-Date -Format HH:mm:ss)"
