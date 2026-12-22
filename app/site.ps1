# Provisions the free demo site (or shows the existing one) and installs the production app on its Confluence.
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
$forge = (Resolve-Path '..\_tools\forge.cmd').Path
"=== provision $(Get-Date -Format HH:mm:ss)"
$p = & $forge site provision --non-interactive 2>&1 | Out-String; $p
$site = [regex]::Match($p, '[a-z0-9-]+\.atlassian\.net').Value; if (-not $site) { throw 'no site yet; run again later' }
Set-Content .site $site
"=== install on $site $(Get-Date -Format HH:mm:ss)"
& $forge install --demo-site -p Confluence -e production --confirm-scopes --non-interactive
"site $site  $(Get-Date -Format HH:mm:ss)"
