$ErrorActionPreference = 'Stop'
$vereumRoot = Split-Path $PSScriptRoot -Parent
$vereumVersion = (Get-Content (Join-Path $vereumRoot '.node-version') -Raw).Trim()
if ($vereumVersion -notmatch '^24\.\d+\.\d+$' -or [version]$vereumVersion -lt [version]'24.22.1') { throw 'Invalid pinned Node 24 security release.' }
$vereumArchive = "node-v$vereumVersion-win-x64.zip"
$vereumBase = "https://nodejs.org/dist/v$vereumVersion"
$vereumTemp = Join-Path $vereumRoot '.tmp'
$vereumRuntime = Join-Path $vereumRoot '.runtime'
New-Item -ItemType Directory -Path $vereumTemp,$vereumRuntime -Force | Out-Null
$vereumChecksums = (Invoke-WebRequest -Uri "$vereumBase/SHASUMS256.txt" -TimeoutSec 30).Content
$vereumLine = $vereumChecksums -split "`n" | Where-Object { $_ -match "  $([regex]::Escape($vereumArchive))\s*$" }
$vereumExpected = ($vereumLine -split '\s+')[0]
if ($vereumExpected -notmatch '^[a-fA-F0-9]{64}$') { throw 'Official SHA-256 not found.' }
$vereumArchivePath = Join-Path $vereumTemp $vereumArchive
Invoke-WebRequest -Uri "$vereumBase/$vereumArchive" -OutFile $vereumArchivePath -TimeoutSec 90
if ((Get-FileHash -LiteralPath $vereumArchivePath -Algorithm SHA256).Hash -ne $vereumExpected) { throw 'Node archive SHA-256 mismatch.' }
Expand-Archive -LiteralPath $vereumArchivePath -DestinationPath $vereumRuntime -Force
$vereumNode = Join-Path $vereumRuntime "node-v$vereumVersion-win-x64/node.exe"
$vereumSignature = Get-AuthenticodeSignature -LiteralPath $vereumNode
if ($vereumSignature.Status -ne 'Valid' -or $vereumSignature.SignerCertificate.Subject -notmatch 'OpenJS|Node.js') { throw 'Node executable signature verification failed.' }
$vereumActual = & $vereumNode --version
if ($vereumActual -ne "v$vereumVersion") { throw 'Installed Node version mismatch.' }
@{ version=$vereumActual; executable=$vereumNode; archiveSha256=$vereumExpected; signature='Valid'; scope='VEREUM only'; installedAt=(Get-Date).ToString('o') } | ConvertTo-Json | Set-Content (Join-Path $vereumTemp 'node-runtime-result.json')
Write-Output "VEREUM Node runtime ready: $vereumActual (official SHA-256 and signature verified)"
