$ErrorActionPreference = 'Stop'
$manifest = Get-Content -LiteralPath research\menu-images.json -Raw | ConvertFrom-Json
foreach ($asset in $manifest) {
  if (!(Test-Path -LiteralPath $asset.destination)) {
    Invoke-WebRequest -Uri $asset.url -OutFile $asset.destination -UseBasicParsing
  }
}
Write-Output ('Saved ' + $manifest.Count + ' menu photographs locally.')
